import { describe, expect, it } from "vitest";
import {
  DISORDER_MS,
  JOLT_MS,
  LAST_SETTLE_MS,
  SETTLE_MS,
  SETTLE_STEP_MS,
  SLAM_IMPACT,
  joltEnvelope,
  joltSettleMs,
  settleRemain,
  slamMotion,
} from "./slam";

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

  it("knocks the table and lets the chain settle", () => {
    expect(JOLT_MS).toBe(1040);
    expect(joltEnvelope(0)).toBe(1);
    expect(Math.abs(joltEnvelope(0.35))).toBeGreaterThan(0.2);
    expect(joltEnvelope(1)).toBe(0);
  });

  it("puts the chain back from one end to the other, and lets the last tile linger", () => {
    expect(settleRemain(0, 0, 4)).toBe(1);
    expect(settleRemain(SETTLE_MS, 0, 4)).toBe(0);
    expect(settleRemain(SETTLE_STEP_MS, 1, 4)).toBe(1);
    expect(settleRemain(SETTLE_STEP_MS + SETTLE_MS, 1, 4)).toBe(0);
    expect(settleRemain(3 * SETTLE_STEP_MS + SETTLE_MS, 3, 4)).toBeGreaterThan(0);
    expect(settleRemain(3 * SETTLE_STEP_MS + LAST_SETTLE_MS, 3, 4)).toBe(0);
    expect(LAST_SETTLE_MS).toBeGreaterThan(SETTLE_MS);
    expect(joltSettleMs(4)).toBe(DISORDER_MS + 3 * SETTLE_STEP_MS + LAST_SETTLE_MS);
  });
});
