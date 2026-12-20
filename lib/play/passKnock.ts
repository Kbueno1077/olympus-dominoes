/** Second knock in the pass sound, in milliseconds. */
export const PASS_KNOCK_GAP_MS = 200;
export const PASS_KNOCK_GAP_S = PASS_KNOCK_GAP_MS / 1000;
/** Fist drops onto the table just as the knock is heard. */
export const PASS_KNOCK_DROP_MS = 64;
export const PASS_KNOCK_LIFT_MS = PASS_KNOCK_GAP_MS - PASS_KNOCK_DROP_MS;
export const PASS_KNOCK_SETTLE_MS = 130;
export const PASS_KNOCK_LEAVE_MS = 240;

export const PASS_KNOCK_TOTAL_MS =
  PASS_KNOCK_DROP_MS
  + PASS_KNOCK_LIFT_MS
  + PASS_KNOCK_DROP_MS
  + PASS_KNOCK_SETTLE_MS
  + PASS_KNOCK_LEAVE_MS;

export type KnockSeat = "bottom" | "top" | "left" | "right";

export type PassKnockPose = {
  /** 1 is raised, 0 is on the table. */
  lift: number;
  /** 1 at the moment the fist meets the wood. */
  press: number;
  /** 0 still knocking, 1 withdrawn toward the player. */
  leave: number;
  done: boolean;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function sineInOut(progress: number) {
  return 0.5 - 0.5 * Math.cos(clamp01(progress) * Math.PI);
}

function knockPose(lift: number, press: number, leave = 0): PassKnockPose {
  return { lift, press, leave, done: false };
}

/** Two hits, spaced like the pass knock, then the fist pulls back. */
export function passKnockPose(elapsed: number): PassKnockPose {
  const t = Math.max(0, elapsed);
  if (t <= PASS_KNOCK_DROP_MS) {
    const progress = t / PASS_KNOCK_DROP_MS;
    const strike = sineInOut(progress);
    return knockPose(1 - strike, strike > 0.72 ? (strike - 0.72) / 0.28 : 0);
  }

  let rest = t - PASS_KNOCK_DROP_MS;
  if (rest < PASS_KNOCK_LIFT_MS) {
    return knockPose(sineInOut(rest / PASS_KNOCK_LIFT_MS), 0);
  }

  rest -= PASS_KNOCK_LIFT_MS;
  if (rest <= PASS_KNOCK_DROP_MS) {
    const progress = rest / PASS_KNOCK_DROP_MS;
    const strike = sineInOut(progress);
    return knockPose(1 - strike, strike > 0.72 ? (strike - 0.72) / 0.28 : 0);
  }

  rest -= PASS_KNOCK_DROP_MS;
  if (rest < PASS_KNOCK_SETTLE_MS) {
    const rebound = Math.sin((rest / PASS_KNOCK_SETTLE_MS) * Math.PI) * 0.08;
    return knockPose(rebound, 1 - sineInOut(rest / PASS_KNOCK_SETTLE_MS));
  }

  rest -= PASS_KNOCK_SETTLE_MS;
  if (rest < PASS_KNOCK_LEAVE_MS) {
    const gone = sineInOut(rest / PASS_KNOCK_LEAVE_MS);
    return knockPose(0.28 * gone, 0, gone);
  }

  return { lift: 0, press: 0, leave: 1, done: true };
}
