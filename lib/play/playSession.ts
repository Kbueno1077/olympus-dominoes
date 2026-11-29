import { isBotBrainId, type BotBrainId } from "@/lib/play/botBrain";
import type { DominoSetId, DrawRuleId, MatchSnapshot, PlayModeId } from "@/lib/play/types";

const PLAY_SESSION_KEY = "olympus-play-session";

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

export function readPlaySession(): SavedPlaySession | null {
  try {
    const raw = sessionStorage.getItem(PLAY_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isSavedPlaySession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writePlaySession(session: SavedPlaySession) {
  try {
    sessionStorage.setItem(PLAY_SESSION_KEY, JSON.stringify(session));
  } catch {
    /* ignore quota / private mode */
  }
}

export function clearPlaySession() {
  try {
    sessionStorage.removeItem(PLAY_SESSION_KEY);
  } catch {
    /* ignore */
  }
}
