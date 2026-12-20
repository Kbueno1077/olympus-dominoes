export const WAIT_FLY_MS = 180;
export const WAIT_RETURN_MS = 280;
export const WAIT_LAND_MS = 150;
export const WAIT_SPIN_MS = 220;
export const WAIT_BEAT_MS = 260;
export const WAIT_SETTLE_MS = 240;

export type WaitSpinMotion = {
  direction: 1 | -1;
  spinMs: number;
  firstOvershoot: number;
  secondOvershoot: number;
};

export const DEFAULT_WAIT_MOTION: WaitSpinMotion = {
  direction: 1,
  spinMs: WAIT_SPIN_MS,
  firstOvershoot: 0.56,
  secondOvershoot: 0.5,
};

export function waitSpinDuration(motion: WaitSpinMotion = DEFAULT_WAIT_MOTION) {
  return (
    WAIT_FLY_MS
    + WAIT_LAND_MS
    + motion.spinMs
    + WAIT_BEAT_MS
    + motion.spinMs
    + WAIT_SETTLE_MS
    + WAIT_RETURN_MS
  );
}

export const WAIT_SPIN_TOTAL_MS = waitSpinDuration();

export type WaitSpinPose = {
  /** 0 is back in the hand, 1 is resting on the table. */
  travel: number;
  spin: number;
  lift: number;
  done: boolean;
};

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

function jitter(base: number, spread: number, rng: () => number) {
  return base * (1 - spread + rng() * spread * 2);
}

/** Each Wait gets its own speed, direction, and leftover spin. */
export function randomWaitMotion(rng: () => number = Math.random): WaitSpinMotion {
  return {
    direction: rng() < 0.5 ? -1 : 1,
    spinMs: jitter(WAIT_SPIN_MS, 0.18, rng),
    firstOvershoot: 0.42 + rng() * 0.32,
    secondOvershoot: 0.38 + rng() * 0.3,
  };
}

/** Flicks through the turn, then carries past the stop. */
function burstEase(progress: number) {
  const t = clamp01(progress);
  return t < 0.32
    ? (t / 0.32) ** 2 * 0.26
    : 0.26 + (1 - ((1 - t) / 0.68) ** 2.35) * 0.74;
}

function burstSpin(progress: number, from: number, turns: number, overshoot: number, direction: 1 | -1) {
  const target = turns * Math.PI * 2 + overshoot;
  return direction * (from + target * burstEase(progress));
}

/** Rocks back from the overshoot and settles on the upright rest angle. */
function settleSpin(progress: number, from: number, rest: number) {
  const t = clamp01(progress);
  const remain = (1 - t) ** 2;
  const rock = Math.sin(t * Math.PI * 2.4) * (from - rest) * 0.62 * (1 - t);
  return rest + (from - rest) * remain + rock;
}

function restPose(spin: number): WaitSpinPose {
  return { travel: 1, spin, lift: 0, done: false };
}

/** Fly out face down, sit still until placed, then spin twice. No turn starts during the flight or landing. */
export function waitSpinPose(elapsed: number, motion: WaitSpinMotion = DEFAULT_WAIT_MOTION): WaitSpinPose {
  const t = Math.max(0, elapsed);
  if (t < WAIT_FLY_MS) {
    const travel = 1 - (1 - t / WAIT_FLY_MS) ** 3;
    return { travel, spin: 0, lift: Math.sin(Math.PI * travel), done: false };
  }

  let rest = t - WAIT_FLY_MS;
  if (rest < WAIT_LAND_MS) {
    return restPose(0);
  }

  rest -= WAIT_LAND_MS;
  const turn = Math.PI * 2;
  if (rest < motion.spinMs) {
    return restPose(burstSpin(rest / motion.spinMs, 0, 1, motion.firstOvershoot, motion.direction));
  }

  rest -= motion.spinMs;
  const firstRest = motion.direction * turn;
  const firstOver = firstRest + motion.direction * motion.firstOvershoot;
  if (rest < WAIT_BEAT_MS) {
    return restPose(settleSpin(rest / WAIT_BEAT_MS, firstOver, firstRest));
  }

  rest -= WAIT_BEAT_MS;
  if (rest < motion.spinMs) {
    return restPose(burstSpin(rest / motion.spinMs, turn, 1, motion.secondOvershoot, motion.direction));
  }

  rest -= motion.spinMs;
  const secondRest = motion.direction * turn * 2;
  const secondOver = secondRest + motion.direction * motion.secondOvershoot;
  if (rest < WAIT_SETTLE_MS) {
    return restPose(settleSpin(rest / WAIT_SETTLE_MS, secondOver, secondRest));
  }

  rest -= WAIT_SETTLE_MS;
  if (rest < WAIT_RETURN_MS) {
    const gone = 1 - (1 - rest / WAIT_RETURN_MS) ** 2;
    return {
      travel: 1 - gone,
      spin: secondRest,
      lift: Math.sin(Math.PI * gone),
      done: false,
    };
  }

  return { travel: 0, spin: secondRest, lift: 0, done: true };
}
