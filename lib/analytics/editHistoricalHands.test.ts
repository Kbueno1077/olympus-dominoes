import { describe, expect, it } from "vitest";
import { editHistoricalHands } from "./editHistoricalHands";
import { getMatchDetail, listMatches } from "./history";
import { parseOlympusExport } from "./parseExport";
import { serializeOlympusExport } from "./serializeExport";

const fixture = `# players
id,name,name_key,public_id
1,Ana,ana,AnaPublicId00001
2,Luis,luis,LuisPublicId0001

# matches
id,title,ended_at,players_amount,mode_label,tile_set,max_points,is_closed
1,Friday,2025-04-09T23:00:00Z,2,1 vs 1,28,100,0
2,Saturday,2025-04-10T23:00:00Z,2,1 vs 1,55,150,1

# match_players
match_id,seat,display_name,player_id
2,1,Ana,1
2,2,Luis,2

# games
id,match_id,game_index,winner_team
40,1,0,Team 1
41,2,0,Team 2

# game_players
game_id,seat,display_name,player_id
40,1,Ana,1
40,2,Luis,2

# game_team_scores
id,game_id,team_number,total_points,hands_json,hands_taken_json,hand_count
10,40,1,100,"[65,40,-5]","[1,3,0]",2
11,40,2,40,[40],[2],1
12,41,1,60,[60],[],1
13,41,2,150,"[70,80]",[],2
`;

describe("editHistoricalHands", () => {
  it("round-trips the edited hands and updates match results and stats for the correct tile set", () => {
    const data = parseOlympusExport(fixture, "fixture.csv");
    const edited = editHistoricalHands(data, 1, 40, [
      { teamNumber: 1, hands: [65, 20], taken: [1, 3] },
      { teamNumber: 2, hands: [40, 70], taken: [2, 4] },
    ]);
    const saved = parseOlympusExport(serializeOlympusExport(edited), "edited.csv");

    expect(getMatchDetail(saved, 1)?.games[0]).toMatchObject({
      winner: "Team 2",
      t1Datas: [65, 20],
      t1TotalPoints: 85,
      t1Taken: [1, 3],
      t2Datas: [40, 70],
      t2TotalPoints: 110,
      t2Taken: [2, 4],
    });
    expect(listMatches(saved).find((match) => match.id === 1)?.teamWins).toEqual([
      { teamNumber: 1, wins: 0 }, { teamNumber: 2, wins: 1 },
    ]);
    expect(saved.player_stats).toEqual(expect.arrayContaining([
      expect.objectContaining({ player_id: 1, tile_set: "28", points_for: 85, games_lost: 1 }),
      expect.objectContaining({ player_id: 2, tile_set: "28", points_for: 110, games_won: 1, hands_for: 2 }),
      expect.objectContaining({ player_id: 1, tile_set: "55", points_for: 60, games_lost: 1 }),
    ]));
    expect(saved.player_h2h).toContainEqual(expect.objectContaining({
      player_id: 2, opponent_id: 1, tile_set: "28", wins: 1,
    }));
    expect(edited.tables.game_team_scores?.slice(2)).toEqual(data.tables.game_team_scores?.slice(2));
    expect(getMatchDetail(data, 1)?.games[0].winner).toBe("Team 1");
  });

  it("preserves a legacy score when only its take order changes and clears an invalidated winner", () => {
    const data = parseOlympusExport(fixture, "fixture.csv");
    const reordered = editHistoricalHands(data, 1, 40, [
      { teamNumber: 1, hands: [65, 40], taken: [1, 2] },
      { teamNumber: 2, hands: [], taken: [] },
    ]);
    expect(getMatchDetail(reordered, 1)?.games[0]).toMatchObject({
      t1TotalPoints: 100, t1Taken: [1, 2], t2TotalPoints: 0, winner: "Team 1",
    });

    const corrected = editHistoricalHands(reordered, 1, 40, [
      { teamNumber: 1, hands: [65], taken: [1] },
    ]);
    expect(getMatchDetail(corrected, 1)?.games[0].winner).toBe("none");
    expect(corrected.player_h2h.filter((row) => row.tile_set === "28")).toHaveLength(0);
  });

  it("rejects invalid points and games from a different match without changing the input", () => {
    const data = parseOlympusExport(fixture, "fixture.csv");
    const edits = [{ teamNumber: 1 as const, hands: [0], taken: [1] }];

    expect(() => editHistoricalHands(data, 1, 40, edits)).toThrow("history_edit_invalid_hands");
    expect(() => editHistoricalHands(data, 2, 40, edits)).toThrow("history_edit_missing_game");
    expect(editHistoricalHands(data, 1, 40, [
      { teamNumber: 1, hands: [65, 40], taken: [1, 3] },
    ])).toBe(data);
  });

  it("creates a score row when adding a hand for a team omitted from an older export", () => {
    const data = parseOlympusExport(fixture.replace("11,40,2,40,[40],[2],1\n", ""), "fixture.csv");
    const edited = editHistoricalHands(data, 1, 40, [
      { teamNumber: 2, hands: [22], taken: [4] },
    ]);

    expect(edited.tables.game_team_scores).toContainEqual({
      game_id: 40, team_number: 2, total_points: 22,
      hands_json: "[22]", hands_taken_json: "[4]", hand_count: 1,
    });
    expect(getMatchDetail(edited, 1)?.games[0].winner).toBe("Team 1");
  });
});
