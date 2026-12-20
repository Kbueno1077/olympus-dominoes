import { describe, expect, it } from "vitest";
import {
  PASS_KNOCK_DROP_MS,
  PASS_KNOCK_GAP_MS,
  PASS_KNOCK_LEAVE_MS,
  PASS_KNOCK_LIFT_MS,
  PASS_KNOCK_SETTLE_MS,
  PASS_KNOCK_TOTAL_MS,
  passKnockPose,
} from "./passKnock";

describe("pass knock", () => {
  it("hits twice on the same gap as the pass sound, then pulls back", () => {
    expect(passKnockPose(0)).toMatchObject({ lift: 1, press: 0, leave: 0, done: false });

    const firstHit = passKnockPose(PASS_KNOCK_DROP_MS);
    expect(firstHit.lift).toBeCloseTo(0);
    expect(firstHit.press).toBeGreaterThan(0.8);

    const between = passKnockPose(PASS_KNOCK_DROP_MS + PASS_KNOCK_LIFT_MS);
    expect(between.lift).toBeCloseTo(1);

    const secondHit = passKnockPose(PASS_KNOCK_DROP_MS + PASS_KNOCK_GAP_MS);
    expect(secondHit.lift).toBeCloseTo(0);
    expect(secondHit.press).toBeGreaterThan(0.8);

    const leaving = passKnockPose(
      PASS_KNOCK_DROP_MS + PASS_KNOCK_GAP_MS + PASS_KNOCK_SETTLE_MS + PASS_KNOCK_LEAVE_MS / 2
    );
    expect(leaving.leave).toBeGreaterThan(0.4);
    expect(leaving.done).toBe(false);

    expect(passKnockPose(PASS_KNOCK_TOTAL_MS)).toMatchObject({ leave: 1, done: true });
  });
});
