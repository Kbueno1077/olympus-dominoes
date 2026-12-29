import { activeTeamNumbers, winnerFromGameTotals } from "@/utils/matchSettings";
import { FREE_FOR_ALL } from "./modeFormat";
import { getMatchDetail, type MatchDetail, type StoredHistoryGame } from "./history";
import { recomputeAggregatesFromMatches } from "./recomputeFromMatches";
import type { OlympusExportData } from "./types";

export type HistoricalTeamHands = {
  teamNumber: HistoricalTeamNumber;
  hands: number[];
  taken: number[];
};

type HistoricalTeamNumber = 1 | 2 | 3 | 4;

export function historicalTeamNumbers(match: MatchDetail): HistoricalTeamNumber[] {
  return activeTeamNumbers(
    match.playersAmount,
    match.modeLabel === FREE_FOR_ALL
  ) as HistoricalTeamNumber[];
}

function sameNumbers(a: readonly number[], b: readonly number[]) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function previewHistoricalHands(
  match: MatchDetail,
  game: StoredHistoryGame,
  edits: readonly HistoricalTeamHands[]
) {
  const teamNumbers = historicalTeamNumbers(match);
  let updatedGame = game;
  const changes = new Map<number, HistoricalTeamHands & { total: number }>();

  for (const { teamNumber, hands, taken } of edits) {
    if (!teamNumbers.includes(teamNumber) || changes.has(teamNumber)) return null;
    const originalHands = game[`t${teamNumber}Datas`];
    const originalTaken = game[`t${teamNumber}Taken`];
    const pointsChanged = !sameNumbers(hands, originalHands);
    if (!pointsChanged && sameNumbers(taken, originalTaken)) continue;

    const storedTotal = game[`t${teamNumber}TotalPoints`];
    const total = pointsChanged
      ? hands.reduce((sum, points) => sum + points, 0)
      : storedTotal;
    if (
      (pointsChanged && (
        hands.some((points) => !Number.isSafeInteger(points) || points <= 0) ||
        !Number.isSafeInteger(total)
      )) ||
      (taken.length !== 0 && taken.length !== hands.length) ||
      taken.some((order) => !Number.isSafeInteger(order) || order < 0)
    ) {
      return null;
    }
    changes.set(teamNumber, { teamNumber, hands, taken, total });
    updatedGame = { ...updatedGame, [`t${teamNumber}TotalPoints`]: total };
  }

  const totalsChanged = teamNumbers.some((team) =>
    game[`t${team}TotalPoints`] !== updatedGame[`t${team}TotalPoints`]
  );
  const winner = totalsChanged && Number.isFinite(match.maxPoints) && match.maxPoints > 0
    ? winnerFromGameTotals(updatedGame, match.maxPoints, teamNumbers)
    : game.winner;
  return { game: updatedGame, changes, winner: winner && winner !== "none" ? winner : null };
}

export function editHistoricalHands(
  data: OlympusExportData,
  matchId: number,
  gameId: number,
  edits: readonly HistoricalTeamHands[]
): OlympusExportData {
  const match = getMatchDetail(data, matchId);
  const game = match?.games.find((entry) => entry.id === gameId);
  if (!match || !game) throw new Error("history_edit_missing_game");

  const preview = previewHistoricalHands(match, game, edits);
  if (!preview) throw new Error("history_edit_invalid_hands");
  if (!preview.changes.size) return data;

  const pending = new Map(preview.changes);
  const scoreFields = ({ hands, taken, total }: HistoricalTeamHands & { total: number }) => ({
    total_points: total,
    hands_json: JSON.stringify(hands),
    hands_taken_json: JSON.stringify(taken),
    hand_count: hands.length,
  });
  const scores = (data.tables.game_team_scores ?? []).map((row) => {
    if (Number(row.game_id) !== gameId) return row;
    const teamNumber = Number(row.team_number);
    const edit = pending.get(teamNumber);
    if (!edit) return row;
    pending.delete(teamNumber);
    return { ...row, ...scoreFields(edit) };
  });
  for (const edit of pending.values()) {
    scores.push({
      game_id: gameId,
      team_number: edit.teamNumber,
      ...scoreFields(edit),
    });
  }

  return recomputeAggregatesFromMatches({
    ...data,
    tables: {
      ...data.tables,
      games: data.tables.games?.map((row) =>
        Number(row.id) === gameId ? { ...row, winner_team: preview.winner } : row
      ),
      game_team_scores: scores,
    },
  });
}
