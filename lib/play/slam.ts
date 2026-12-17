export const SLAM_IMPACT = 0.68;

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
