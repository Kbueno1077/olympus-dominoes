import { isBotBrainId, type BotBrainId } from "@/lib/play/botBrain";
import type { DominoSetId, DrawRuleId, MatchSnapshot, PlayModeId } from "@/lib/play/types";

export type PlayTable = "classic" | "3d";

const SESSION_KEYS: Record<PlayTable, string> = {
  classic: "olympus-play-session",
  "3d": "olympus-play-session-3d",
};

export type SavedPlaySession = {
  match: MatchSnapshot;
  botBrain: BotBrainId;
  botDelayMs: number;
  animMs: number;
};

function isPlayModeId(value: unknown): value is PlayModeId {
  return value === "1v1" || value === "2v2" || value === "ffa4";
}

function isDominoSetId(value: unknown): value is DominoSetId {
  return value === "double_six" || value === "double_nine";
}

function isDrawRuleId(value: unknown): value is DrawRuleId {
  return (
    value === "classic" ||
    value === "wash" ||
    value === "gambler" ||
    value === "reversed"
  );
}

function isSavedPlaySession(value: unknown): value is SavedPlaySession {
  if (!value || typeof value !== "object") return false;
  const session = value as Partial<SavedPlaySession>;
  const match = session.match;
  if (!match || typeof match !== "object") return false;
  if (!isPlayModeId(match.modeId)) return false;
  if (!isDominoSetId(match.setId)) return false;
  if (!isDrawRuleId(match.drawRule)) return false;
  if (typeof session.botBrain !== "string" || !isBotBrainId(session.botBrain)) {
    return false;
  }
  if (typeof session.botDelayMs !== "number" || typeof session.animMs !== "number") {
    return false;
  }
  return true;
}

export function readPlaySession(table: PlayTable = "classic"): SavedPlaySession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEYS[table]);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSavedPlaySession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writePlaySession(session: SavedPlaySession, table: PlayTable = "classic") {
  try {
    sessionStorage.setItem(SESSION_KEYS[table], JSON.stringify(session));
  } catch {
    /* ignore quota / private mode */
  }
}

export function clearPlaySession(table: PlayTable = "classic") {
  try {
    sessionStorage.removeItem(SESSION_KEYS[table]);
  } catch {
    /* ignore */
  }
}
