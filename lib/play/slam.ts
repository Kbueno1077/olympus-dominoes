export const SLAM_IMPACT = 0.68;
export const JOLT_MS = 1040;
/** Keep the knock and the scattered chain, then start putting tiles back. */
export const DISORDER_MS = 640;
export const SETTLE_STEP_MS = 42;
export const SETTLE_MS = 75;
/** The last tile takes a little longer to sit than the old shared return. */
export const LAST_SETTLE_MS = 560;

/** Sharp knock that rings out while the chain is still scattered. */
export function joltEnvelope(progress: number) {
  const t = Math.min(1, Math.max(0, progress));
  if (t >= 1) return 0;
  return Math.cos(t * Math.PI * 5) * (1 - t) ** 1.25;
}

export function joltSettleMs(tileCount: number) {
  if (tileCount <= 0) return DISORDER_MS;
  return DISORDER_MS + (tileCount - 1) * SETTLE_STEP_MS + LAST_SETTLE_MS;
}

/** 1 keeps the tile scattered, 0 means it is home. Tiles return from one end to the other. */
export function settleRemain(elapsedAfterDisorder: number, index: number, count: number) {
  const duration = index === count - 1 ? LAST_SETTLE_MS : SETTLE_MS;
  const local = (elapsedAfterDisorder - index * SETTLE_STEP_MS) / duration;
  if (local <= 0) return 1;
  if (local >= 1) return 0;
  return (1 - local) ** 2;
}

/** Wind up above the target, accelerate into the felt, then bounce in place. */
export function slamMotion(progress: number) {
  const t = Math.min(1, progress / SLAM_IMPACT);
  const bounce = Math.max(0, (progress - SLAM_IMPACT) / (1 - SLAM_IMPACT));
  const lift = 4 * t * (1 - t);
  const rebound = Math.abs(Math.sin(bounce * Math.PI * 2)) * (1 - bounce) ** 2;
  return {
    travel: 1 - (1 - t) ** 2,
    height: 5.2 * lift + 0.32 * rebound,
    tip: 0.8 * lift + 0.17 * rebound,
    twist: 0.55 * lift,
  };
}
