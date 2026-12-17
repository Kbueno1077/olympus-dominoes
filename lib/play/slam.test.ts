import { describe, expect, it } from "vitest";
import { SLAM_IMPACT, slamMotion } from "./slam";

describe("winning throw", () => {
  it("accelerates down and reaches the slot exactly at the bang", () => {
    expect(slamMotion(0).travel).toBe(0);
    const peak = slamMotion(SLAM_IMPACT / 2);
    const descent = slamMotion(SLAM_IMPACT * 0.75);
    expect(peak.height).toBeGreaterThan(4);
    expect(descent.height).toBeGreaterThan(peak.height / 2);
    expect(slamMotion(SLAM_IMPACT)).toEqual({ travel: 1, height: 0, tip: 0, twist: 0 });
  });

  it("rebounds in place and settles flat before the result is shown", () => {
    const rebound = slamMotion(SLAM_IMPACT + 0.06);
    expect(rebound.travel).toBe(1);
    expect(rebound.height).toBeGreaterThan(0);
    expect(rebound.height).toBeLessThan(0.33);
    expect(slamMotion(1)).toEqual({ travel: 1, height: 0, tip: 0, twist: 0 });
  });
});
