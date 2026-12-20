import { describe, expect, it } from "vitest";
import {
  DEFAULT_WAIT_MOTION,
  WAIT_BEAT_MS,
  WAIT_FLY_MS,
  WAIT_LAND_MS,
  WAIT_SETTLE_MS,
  WAIT_SPIN_TOTAL_MS,
  randomWaitMotion,
  waitSpinDuration,
  waitSpinPose,
} from "./waitSpin";

describe("waiting spin", () => {
  it("places the tile, holds briefly, then spins twice and returns", () => {
    expect(waitSpinPose(0)).toMatchObject({ travel: 0, spin: 0, done: false });
    expect(waitSpinPose(WAIT_FLY_MS / 2).spin).toBe(0);
    expect(waitSpinPose(WAIT_FLY_MS)).toMatchObject({ travel: 1, spin: 0 });
    expect(waitSpinPose(WAIT_FLY_MS + WAIT_LAND_MS - 1)).toMatchObject({ travel: 1, spin: 0 });

    const spinStart = WAIT_FLY_MS + WAIT_LAND_MS;
    const firstEnd = spinStart + DEFAULT_WAIT_MOTION.spinMs;
    expect(Math.abs(waitSpinPose(firstEnd).spin)).toBeGreaterThan(Math.PI * 2);
    expect(waitSpinPose(firstEnd).travel).toBe(1);

    const afterBeat = waitSpinPose(firstEnd + WAIT_BEAT_MS);
    expect(afterBeat.spin).toBeCloseTo(Math.PI * 2);
    expect(afterBeat.travel).toBe(1);

    const secondEnd = firstEnd + WAIT_BEAT_MS + DEFAULT_WAIT_MOTION.spinMs;
    expect(Math.abs(waitSpinPose(secondEnd).spin)).toBeGreaterThan(Math.PI * 4);
    expect(waitSpinPose(secondEnd + WAIT_SETTLE_MS).spin).toBeCloseTo(Math.PI * 4);
    expect(waitSpinPose(WAIT_SPIN_TOTAL_MS)).toMatchObject({ travel: 0, done: true });
    expect(Math.abs(waitSpinPose(WAIT_SPIN_TOTAL_MS).spin)).toBeCloseTo(Math.PI * 4);
  });

  it("gives each wait its own spin speed, direction, and leftover turn", () => {
    const first = randomWaitMotion(() => 0.1);
    const second = randomWaitMotion(() => 0.9);
    expect(first.direction).toBe(-1);
    expect(second.direction).toBe(1);
    expect(first.spinMs).not.toBe(second.spinMs);
    expect(first.secondOvershoot).not.toBe(second.secondOvershoot);
    expect(waitSpinDuration(first)).not.toBe(waitSpinDuration(second));

    const spinStart = WAIT_FLY_MS + WAIT_LAND_MS;
    expect(waitSpinPose(spinStart + first.spinMs, first).spin).toBeLessThan(-Math.PI * 2);
    expect(waitSpinPose(spinStart + second.spinMs, second).spin).toBeGreaterThan(Math.PI * 2);
  });
});
