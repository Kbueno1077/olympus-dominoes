/** Pace sliders use levels 1 (slow) … 20 (fast); engine still runs on ms. */

export const PACE_LEVEL_MIN = 1;
export const PACE_LEVEL_MAX = 20;
export const PACE_LEVEL_NORMAL = 10;

/** The three speeds offered in setup. Intermediate slider values snap to the nearest. */
export const PACE_SPEEDS = [
  { level: PACE_LEVEL_MIN, labelKey: "playSpeedSlow" },
  { level: PACE_LEVEL_NORMAL, labelKey: "playSpeedNormal" },
  { level: PACE_LEVEL_MAX, labelKey: "playSpeedFast" },
] as const;

export type PaceSpeedLabelKey = (typeof PACE_SPEEDS)[number]["labelKey"];

export function nearestPaceLevel(level: number): number {
  let best: number = PACE_LEVEL_NORMAL;
  let bestDist = Infinity;
  for (const speed of PACE_SPEEDS) {
    const dist = Math.abs(speed.level - level);
    if (dist < bestDist) {
      best = speed.level;
      bestDist = dist;
    }
  }
  return best;
}

export function paceSpeedLabelKey(level: number): PaceSpeedLabelKey {
  const nearest = nearestPaceLevel(level);
  const match = PACE_SPEEDS.find((speed) => speed.level === nearest);
  if (match) return match.labelKey;
  return "playSpeedNormal";
}

const BOT_MS_SLOW = 2000;
const BOT_MS_FAST = 200;
const ANIM_MS_SLOW = 900;
const ANIM_MS_FAST = 200;

function clampLevel(level: number): number {
  return Math.min(PACE_LEVEL_MAX, Math.max(PACE_LEVEL_MIN, Math.round(level)));
}

function msFromLevel(
  level: number,
  slowMs: number,
  fastMs: number
): number {
  const t = (clampLevel(level) - PACE_LEVEL_MIN) / (PACE_LEVEL_MAX - PACE_LEVEL_MIN);
  return Math.round(slowMs + t * (fastMs - slowMs));
}

function levelFromMs(ms: number, slowMs: number, fastMs: number): number {
  const span = slowMs - fastMs;
  if (span <= 0) return PACE_LEVEL_NORMAL;
  const t = (slowMs - ms) / span;
  return clampLevel(PACE_LEVEL_MIN + t * (PACE_LEVEL_MAX - PACE_LEVEL_MIN));
}

export function botMsFromLevel(level: number): number {
  return msFromLevel(level, BOT_MS_SLOW, BOT_MS_FAST);
}

export function botLevelFromMs(ms: number): number {
  return levelFromMs(ms, BOT_MS_SLOW, BOT_MS_FAST);
}

export function animMsFromLevel(level: number): number {
  return msFromLevel(level, ANIM_MS_SLOW, ANIM_MS_FAST);
}

export function animLevelFromMs(ms: number): number {
  return levelFromMs(ms, ANIM_MS_SLOW, ANIM_MS_FAST);
}
