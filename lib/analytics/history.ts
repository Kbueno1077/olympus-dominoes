import { teamNumberFrom } from "@/utils/matchSettings";
import { teamInitialLabelsByNumber } from "@/utils/teams";
import {
  parseHandsTakenJson,
  stripTrailingPadHandsPair,
} from "./hands";
import { normalizeImportedTileSet } from "./schemaVersion";
import type { OlympusExportData } from "./types";

export type HistorySeat = {
  seat: number;
  displayName: string;
  playerId: number | null;
};

export type HistoryGame = {
  t1Datas: number[];
  t1TotalPoints: number;
  t1Taken: number[];
  t2Datas: number[];
  t2TotalPoints: number;
  t2Taken: number[];
  t3Datas: number[];
  t3TotalPoints: number;
  t3Taken: number[];
  t4Datas: number[];
  t4TotalPoints: number;
  t4Taken: number[];
  winner: string;
  seats: HistorySeat[];
};

export type MatchListItem = {
  id: number;
  title: string;
  endedAt: string;
  playersAmount: number;
  modeLabel: string;
  tileSet: "55" | "28";
  maxPoints: number;
  gameCount: number;
  isClosed: boolean;
  playerNames: string[];
  /** Seats 1..playersAmount with optional linked export player ids. */
  seats: HistorySeat[];
  /** Games won per active team (Team 1, Team 2, …). */
  teamWins: { teamNumber: number; wins: number }[];
};

export type MatchDetail = {
  id: number;
  title: string;
  endedAt: string;
  playersAmount: number;
  modeLabel: string;
  tileSet: "55" | "28";
  maxPoints: number;
  isClosed: boolean;
  seats: HistorySeat[];
  games: HistoryGame[];
};

export type StoredHistoryGame = HistoryGame & { id: number };
export type StoredMatchDetail = Omit<MatchDetail, "games"> & {
  games: StoredHistoryGame[];
};

function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value !== "" && !Number.isNaN(Number(value))) {
    return Number(value);
  }
  return fallback;
}

function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = asNumber(value, Number.NaN);
  return Number.isFinite(n) ? n : null;
}

function asString(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  return String(value);
}

function emptyGame(winner: string): HistoryGame {
  return {
    t1Datas: [],
    t1TotalPoints: 0,
    t1Taken: [],
    t2Datas: [],
    t2TotalPoints: 0,
    t2Taken: [],
    t3Datas: [],
    t3TotalPoints: 0,
    t3Taken: [],
    t4Datas: [],
    t4TotalPoints: 0,
    t4Taken: [],
    winner,
    seats: [],
  };
}

function gameFromScores(
  scores: {
    team_number: number;
    total_points: number;
    hands_json: string;
    hands_taken_json?: string | null;
  }[],
  winnerTeam: string | null
): HistoryGame {
  const game = emptyGame(winnerTeam ?? "none");

  for (const score of scores) {
    let rawHands: number[] = [];
    try {
      const parsed = JSON.parse(score.hands_json);
      rawHands = Array.isArray(parsed)
        ? parsed.map((n) => Number(n) || 0)
        : [];
    } catch {
      rawHands = [];
    }
    const rawTaken = parseHandsTakenJson(
      score.hands_taken_json,
      rawHands.length
    );
    const { hands, taken } = stripTrailingPadHandsPair(rawHands, rawTaken);

    switch (score.team_number) {
      case 1:
        game.t1Datas = hands;
        game.t1TotalPoints = score.total_points;
        game.t1Taken = taken;
        break;
      case 2:
        game.t2Datas = hands;
        game.t2TotalPoints = score.total_points;
        game.t2Taken = taken;
        break;
      case 3:
        game.t3Datas = hands;
        game.t3TotalPoints = score.total_points;
        game.t3Taken = taken;
        break;
      case 4:
        game.t4Datas = hands;
        game.t4TotalPoints = score.total_points;
        game.t4Taken = taken;
        break;
      default:
        break;
    }
  }

  return game;
}

/** Localized match timestamp for history titles. */
export function formatMatchDate(
  language: string,
  date: Date | string
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) {
    return typeof date === "string" ? date : "";
  }

  const locale = language === "es" ? "es-ES" : "en-US";

  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(value);
  } catch {
    return value.toISOString();
  }
}

function uniqueNamesPreserveOrder(names: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

function uniqueSeatsPreserveOrder(seats: HistorySeat[]): HistorySeat[] {
  const seen = new Set<string>();
  const out: HistorySeat[] = [];
  for (const seat of seats) {
    const nameKey = seat.displayName.trim().toLowerCase();
    const key =
      seat.playerId != null ? `id:${seat.playerId}` : `name:${nameKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(seat);
  }
  return out;
}

export function matchIsClosed(row: Record<string, unknown>): boolean {
  if (row.is_closed === 0 || row.is_closed === "0") return false;
  return true;
}

function rowToSeat(row: Record<string, unknown>): HistorySeat {
  return {
    seat: asNumber(row.seat),
    displayName: asString(row.display_name),
    playerId: asNullableNumber(row.player_id),
  };
}

/**
 * Phone saves store `title` as a formatted timestamp. Hermes and the browser
 * disagree on narrow spaces, commas, and hour padding, so an exact compare
 * treats that date as a custom name and the UI prints it again.
 */
function normalizeDateLabel(value: string): string {
  return value
    .replace(/[\u202f\u00a0\u2007\u2009\u200a]/g, " ")
    .replace(/[.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b0(\d)\b/g, "$1");
}

function sameDateLabel(a: string, b: string): boolean {
  return normalizeDateLabel(a) === normalizeDateLabel(b);
}

export function resolveMatchHeading(
  language: string,
  title: string,
  endedAt: Date | string
): { heading: string; showDateSubtitle: boolean } {
  const trimmed = title.trim();
  const localized = formatMatchDate(language, endedAt);
  if (!trimmed) {
    return { heading: localized, showDateSubtitle: false };
  }

  const en = formatMatchDate("en", endedAt);
  const es = formatMatchDate("es", endedAt);
  if (
    sameDateLabel(trimmed, en) ||
    sameDateLabel(trimmed, es) ||
    sameDateLabel(trimmed, localized)
  ) {
    return { heading: localized, showDateSubtitle: false };
  }

  return { heading: trimmed, showDateSubtitle: true };
}

export function listMatches(data: OlympusExportData): MatchListItem[] {
  const matches = data.tables.matches ?? data.matches;
  const seats = data.tables.match_players ?? [];
  const games = data.tables.games ?? [];
  const gamePlayers = data.tables.game_players ?? [];

  const seatsByMatch = new Map<number, HistorySeat[]>();
  for (const row of seats) {
    const matchId = asNumber(row.match_id);
    const list = seatsByMatch.get(matchId) ?? [];
    list.push(rowToSeat(row));
    seatsByMatch.set(matchId, list);
  }

  const gamesByMatch = new Map<number, { id: number; game_index: number }[]>();
  const gameCountByMatch = new Map<number, number>();
  const winsByMatch = new Map<number, Map<number, number>>();
  for (const row of games) {
    const matchId = asNumber(row.match_id);
    const gameId = asNumber(row.id);
    const list = gamesByMatch.get(matchId) ?? [];
    list.push({ id: gameId, game_index: asNumber(row.game_index) });
    gamesByMatch.set(matchId, list);
    gameCountByMatch.set(matchId, (gameCountByMatch.get(matchId) ?? 0) + 1);
    const team = teamNumberFrom(asString(row.winner_team));
    if (team == null) continue;
    const winMap = winsByMatch.get(matchId) ?? new Map<number, number>();
    winMap.set(team, (winMap.get(team) ?? 0) + 1);
    winsByMatch.set(matchId, winMap);
  }

  const seatsByGame = new Map<number, HistorySeat[]>();
  for (const row of gamePlayers) {
    const gameId = asNumber(row.game_id);
    const list = seatsByGame.get(gameId) ?? [];
    list.push(rowToSeat(row));
    seatsByGame.set(gameId, list);
  }

  return matches
    .map((row) => {
      const id = asNumber(row.id);
      const playersAmount = asNumber(row.players_amount);
      const modeLabel = asString(row.mode_label);
      const isClosed = matchIsClosed(row);
      const matchSeats = (seatsByMatch.get(id) ?? [])
        .slice()
        .sort((a, b) => a.seat - b.seat);
      const openSeats = (gamesByMatch.get(id) ?? [])
        .slice()
        .sort((a, b) => a.game_index - b.game_index)
        .flatMap((game) =>
          (seatsByGame.get(game.id) ?? [])
            .slice()
            .sort((a, b) => a.seat - b.seat)
        );
      const playerNames =
        matchSeats.length > 0
          ? matchSeats
              .filter((s) => s.seat >= 1 && s.seat <= playersAmount)
              .map((s) => s.displayName)
              .filter(Boolean)
          : uniqueNamesPreserveOrder(openSeats.map((s) => s.displayName));
      const filterSeats =
        matchSeats.length > 0
          ? matchSeats.filter((s) => s.seat >= 1 && s.seat <= playersAmount)
          : uniqueSeatsPreserveOrder(openSeats);

      const isFreeForAll = modeLabel === "Free For All";
      const teamNumbers =
        playersAmount > 2 && isFreeForAll
          ? playersAmount === 4
            ? [1, 2, 3, 4]
            : [1, 2, 3]
          : [1, 2];
      const winMap = winsByMatch.get(id) ?? new Map<number, number>();
      const teamWins = teamNumbers.map((teamNumber) => ({
        teamNumber,
        wins: winMap.get(teamNumber) ?? 0,
      }));

      return {
        id,
        title: asString(row.title),
        endedAt: asString(row.ended_at),
        playersAmount,
        modeLabel,
        tileSet: normalizeImportedTileSet(row.tile_set),
        maxPoints: asNumber(row.max_points),
        gameCount: gameCountByMatch.get(id) ?? 0,
        isClosed,
        playerNames,
        seats: filterSeats,
        teamWins,
      };
    })
    .sort((a, b) => {
      const at = new Date(a.endedAt).getTime();
      const bt = new Date(b.endedAt).getTime();
      if (Number.isFinite(bt) && Number.isFinite(at) && bt !== at) {
        return bt - at;
      }
      return b.id - a.id;
    });
}

export function getMatchDetail(
  data: OlympusExportData,
  matchId: number
): StoredMatchDetail | null {
  const matchRow = (data.tables.matches ?? data.matches).find(
    (row) => asNumber(row.id) === matchId
  );
  if (!matchRow) return null;

  const matchSeats = (data.tables.match_players ?? [])
    .filter((row) => asNumber(row.match_id) === matchId)
    .map(rowToSeat)
    .sort((a, b) => a.seat - b.seat);

  const gameRows = (data.tables.games ?? [])
    .filter((row) => asNumber(row.match_id) === matchId)
    .slice()
    .sort((a, b) => asNumber(a.game_index) - asNumber(b.game_index));

  const scores = data.tables.game_team_scores ?? [];
  const scoresByGame = new Map<
    number,
    {
      team_number: number;
      total_points: number;
      hands_json: string;
      hands_taken_json?: string | null;
    }[]
  >();
  for (const row of scores) {
    const gameId = asNumber(row.game_id);
    const list = scoresByGame.get(gameId) ?? [];
    list.push({
      team_number: asNumber(row.team_number),
      total_points: asNumber(row.total_points),
      hands_json: asString(row.hands_json, "[]"),
      hands_taken_json: asString(row.hands_taken_json, "[]"),
    });
    scoresByGame.set(gameId, list);
  }

  const seatsByGame = new Map<number, HistorySeat[]>();
  for (const row of data.tables.game_players ?? []) {
    const gameId = asNumber(row.game_id);
    const list = seatsByGame.get(gameId) ?? [];
    list.push(rowToSeat(row));
    seatsByGame.set(gameId, list);
  }

  const isClosed = matchIsClosed(matchRow);
  const games = gameRows.map((row) => {
    const id = asNumber(row.id);
    const game = gameFromScores(
      scoresByGame.get(id) ?? [],
      row.winner_team == null ? null : asString(row.winner_team)
    );
    const perGame = (seatsByGame.get(id) ?? [])
      .slice()
      .sort((a, b) => a.seat - b.seat);
    return {
      ...game,
      id,
      seats: perGame.length > 0 ? perGame : isClosed ? matchSeats : [],
    };
  });

  return {
    id: asNumber(matchRow.id),
    title: asString(matchRow.title),
    endedAt: asString(matchRow.ended_at),
    playersAmount: asNumber(matchRow.players_amount),
    modeLabel: asString(matchRow.mode_label),
    tileSet: normalizeImportedTileSet(matchRow.tile_set),
    maxPoints: asNumber(matchRow.max_points),
    isClosed,
    seats: matchSeats,
    games,
  };
}

export function seatNamesFromSeats(seats: HistorySeat[]): string[] {
  const names = ["", "", "", ""];
  for (const seat of seats) {
    if (seat.seat >= 1 && seat.seat <= 4) {
      names[seat.seat - 1] = seat.displayName;
    }
  }
  return names;
}

export function gameSeatNamesFromDetail(detail: MatchDetail): string[][] {
  return detail.games.map((game) => seatNamesFromSeats(game.seats));
}

export function seatNamesFromDetail(detail: MatchDetail): string[] {
  return seatNamesFromSeats(detail.seats);
}

export function playerNamesFromDetail(detail: MatchDetail): string[] {
  return sessionSeatsFromDetail(detail)
    .map((seat) => seat.displayName)
    .filter(Boolean);
}

/** People who sat this night — closed seats, or unique sitters across open games. */
export function sessionSeatsFromDetail(detail: MatchDetail): HistorySeat[] {
  if (detail.isClosed) {
    return detail.seats
      .filter((seat) => seat.seat >= 1 && seat.seat <= detail.playersAmount)
      .slice()
      .sort((a, b) => a.seat - b.seat);
  }
  return uniqueSeatsPreserveOrder(
    detail.games.flatMap((game) => game.seats)
  );
}

export function teamLabelsForDetail(
  detail: MatchDetail
): Record<number, string> {
  return teamInitialLabelsByNumber(
    detail.playersAmount,
    detail.modeLabel,
    seatNamesFromDetail(detail)
  ) as Record<number, string>;
}

/** Compact “KJ 3–1 RaRu” style scoreline for list cards. */
export function formatMatchScoreline(
  item: Pick<
    MatchListItem,
    "playersAmount" | "modeLabel" | "playerNames" | "teamWins"
  >,
  teamName: (n: number) => string
): string {
  const labels = teamInitialLabelsByNumber(
    item.playersAmount,
    item.modeLabel,
    [
      item.playerNames[0] ?? "",
      item.playerNames[1] ?? "",
      item.playerNames[2] ?? "",
      item.playerNames[3] ?? "",
    ]
  ) as Record<number, string>;

  return item.teamWins
    .map((row) => {
      const label = labels[row.teamNumber] || teamName(row.teamNumber);
      return `${label} ${row.wins}`;
    })
    .join(" – ");
}
