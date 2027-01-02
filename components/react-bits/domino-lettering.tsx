"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Ref,
} from "react";
import { cn } from "@/lib/utils";

export type DominoLetteringTag = "span" | "div" | "p" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
export type DominoLetteringFall = "side" | "back";
export type DominoLetteringDirection = "right" | "left";
export type DominoLetteringTrigger = "view" | "mount";
export type DominoLetteringArea = "self" | "parent";

export interface DominoLetteringProps {
  text?: string;
  as?: DominoLetteringTag;
  color?: string;
  fall?: DominoLetteringFall;
  direction?: DominoLetteringDirection;
  intro?: boolean;
  trigger?: DominoLetteringTrigger;
  delay?: number;
  stagger?: number;
  gravity?: number;
  lean?: number;
  stiffness?: number;
  damping?: number;
  hold?: number;
  push?: number;
  toppleAt?: number;
  chain?: boolean;
  clickTopple?: boolean;
  shade?: number;
  loop?: boolean;
  loopDelay?: number;
  area?: DominoLetteringArea;
  paused?: boolean;
  className?: string;
  style?: CSSProperties;
}

export interface DominoLetteringHandle {
  rise: () => void;
  topple: () => void;
}

interface Letter {
  node: HTMLElement;
  index: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  height: number;
  line: number;
  a: number;
  w: number;
  mode: number;
  dir: number;
  wave: number;
  rest: number;
  riseAt: number;
  passed: boolean;
  origin: number;
  ghost: boolean;
}

interface Settings {
  fall: DominoLetteringFall;
  direction: DominoLetteringDirection;
  intro: boolean;
  trigger: DominoLetteringTrigger;
  delay: number;
  stagger: number;
  gravity: number;
  lean: number;
  stiffness: number;
  damping: number;
  hold: number;
  push: number;
  toppleAt: number;
  chain: boolean;
  clickTopple: boolean;
  shade: number;
  loop: boolean;
  loopDelay: number;
  area: DominoLetteringArea;
}

interface Controller {
  rise: () => void;
  topple: () => void;
  destroy: () => void;
}

const UP = 0;
const FALL = 1;
const DOWN = 2;
const RISE = 3;
const FLAT = Math.PI / 2;
const BACK_REST = (88 * Math.PI) / 180;
const PIVOT = "calc(100% - 0.18em)";

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const segment = (value: string) =>
  typeof Intl === "undefined" || typeof Intl.Segmenter === "undefined"
    ? Array.from(value)
    : Array.from(
        new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value),
        (part) => part.segment,
      );

const splitWords = (value: string) =>
  value
    .split(/(\s+)/)
    .filter((part) => part.length > 0)
    .map((part) => ({ value: part, space: /^\s+$/.test(part), glyphs: segment(part) }));

const subscribeToMotion = (notify: () => void) => {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

const readMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const hiddenStyle: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

const stageStyle: CSSProperties = {
  position: "relative",
  display: "inline-block",
  isolation: "isolate",
};

const spaceStyle: CSSProperties = { whiteSpace: "pre-wrap" };

const wordStyle: CSSProperties = { display: "inline-block", whiteSpace: "nowrap" };

const letterStyle: CSSProperties = {
  position: "relative",
  display: "inline-block",
  willChange: "transform",
};

const toDegrees = (radians: number) => (radians * 180) / Math.PI;

const pose = (angle: number, fall: DominoLetteringFall, shade: number, reveal = 1) => {
  const tilt = Math.min(Math.abs(angle) / FLAT, 1);
  const opacity = (1 - clamp(shade, 0, 1) * 0.65 * Math.pow(tilt, 1.3)) * reveal;
  if (fall === "back") {
    return {
      transform: `perspective(8em) rotateX(${toDegrees(angle).toFixed(2)}deg)`,
      transformOrigin: `50% ${PIVOT}`,
      opacity,
    };
  }
  return {
    transform: `rotate(${toDegrees(angle).toFixed(2)}deg)`,
    transformOrigin: `${angle >= 0 ? "100%" : "0%"} ${PIVOT}`,
    opacity,
  };
};

const createController = (
  root: HTMLElement,
  stage: HTMLElement,
  read: () => Settings,
): Controller => {
  const letters: Letter[] = Array.from(
    stage.querySelectorAll<HTMLElement>("[data-domino-letter]"),
  ).map((node, index) => ({
    node,
    index,
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    height: 1,
    line: 0,
    a: 0,
    w: 0,
    mode: UP,
    dir: 1,
    wave: 1,
    rest: FLAT,
    riseAt: Infinity,
    passed: false,
    origin: 0,
    ghost: false,
  }));
  const count = letters.length;
  let clock = 0;
  let frame = 0;
  let last = 0;
  let awake = false;
  let introPlayed = false;
  let loopTimer = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerVX = 0;
  let pointerVY = 0;
  let pointerTime = 0;
  let pointerInside = false;

  const measure = () => {
    let line = -1;
    let lineTop = -Infinity;
    for (const letter of letters) {
      const node = letter.node;
      const left = node.offsetLeft;
      const top = node.offsetTop;
      if (top > lineTop + 2) {
        line++;
        lineTop = top;
      }
      letter.left = left;
      letter.right = left + node.offsetWidth;
      letter.top = top;
      letter.bottom = top + node.offsetHeight;
      letter.height = Math.max(node.offsetHeight, 1);
      letter.line = line;
    }
  };

  const neighbour = (letter: Letter, step: number) => {
    const next = letters[letter.index + step];
    return next ?? null;
  };

  const restFor = (letter: Letter, dir: number) => {
    const settings = read();
    if (settings.fall === "back") return BACK_REST;
    const next = neighbour(letter, dir);
    if (settings.chain && next && next.line === letter.line) {
      return (clamp(settings.lean, 20, 88) * Math.PI) / 180;
    }
    return FLAT;
  };

  const contactFor = (letter: Letter) => {
    const settings = read();
    if (settings.fall === "back") return 0.42;
    const next = neighbour(letter, letter.wave);
    if (!next) return FLAT;
    if (next.line !== letter.line) return 0.6;
    const gap = letter.wave > 0 ? next.left - letter.right : letter.left - next.right;
    return 0.16 + Math.asin(clamp(gap / letter.height, 0, 0.9)) * 1.3;
  };

  const paint = () => {
    const settings = read();
    for (const letter of letters) {
      const style = letter.node.style;
      if (letter.mode === UP && Math.abs(letter.a) < 0.0005) {
        if (letter.origin !== 0) {
          style.transform = "";
          style.transformOrigin = "";
          style.opacity = "";
          style.zIndex = "";
          letter.origin = 0;
        }
        continue;
      }
      const reveal = letter.ghost
        ? clamp((1 - Math.abs(letter.a) / letter.rest) * 1.7, 0, 1)
        : 1;
      const next = pose(letter.a, settings.fall, settings.shade, reveal);
      style.transform = next.transform;
      style.opacity = next.opacity.toFixed(3);
      const side = settings.fall === "back" ? 2 : letter.a >= 0 ? 1 : -1;
      if (side !== letter.origin) {
        style.transformOrigin = next.transformOrigin;
        letter.origin = side;
      }
      if (settings.fall === "side" && Math.abs(letter.a) > 0.05) {
        style.zIndex = String(letter.a > 0 ? 1 + count - letter.index : 1 + letter.index);
      } else {
        style.zIndex = "";
      }
    }
  };

  const startFall = (letter: Letter, dir: number, wave: number, spin: number) => {
    if (letter.mode === FALL || letter.mode === DOWN) return;
    letter.ghost = false;
    letter.mode = FALL;
    letter.dir = dir;
    letter.wave = wave;
    letter.passed = false;
    letter.rest = restFor(letter, dir);
    letter.w = dir * Math.max(Math.abs(spin), 0.9);
    const hold = read().hold;
    letter.riseAt = hold >= 30 ? Infinity : clock + Math.max(hold, 0.2) + 0.35;
  };

  const startRise = (letter: Letter, at: number) => {
    if (letter.mode !== DOWN && letter.mode !== FALL) return;
    letter.riseAt = Math.min(letter.riseAt, at);
  };

  const step = (dt: number) => {
    const settings = read();
    clock += dt;
    const omega = 2 * Math.PI * 2.2 * clamp(settings.stiffness, 0.1, 5);
    const zeta = clamp(settings.damping, 0.05, 2);
    const gravity = 80 * clamp(settings.gravity, 0.05, 5);
    const toppleAt = (clamp(settings.toppleAt, 1, 90) * Math.PI) / 180;
    for (const letter of letters) {
      if (letter.mode === UP || letter.mode === RISE) {
        const accel = -omega * omega * letter.a - 2 * zeta * omega * letter.w;
        letter.w += accel * dt;
        letter.a += letter.w * dt;
        if (letter.mode === RISE && !letter.passed && Math.abs(letter.a) < letter.rest * 0.9) {
          letter.passed = true;
          const next = neighbour(letter, letter.wave);
          if (next && next.mode === DOWN) startRise(next, clock + clamp(settings.stagger, 0, 2));
        }
        if (letter.mode === RISE && Math.abs(letter.a) < 0.004 && Math.abs(letter.w) < 0.05) {
          letter.mode = UP;
        }
        if (letter.ghost && Math.abs(letter.a) < letter.rest * 0.35) letter.ghost = false;
        if (letter.mode === UP && Math.abs(letter.a) > toppleAt) {
          const dir = settings.fall === "back" ? 1 : Math.sign(letter.a);
          const wave = settings.fall === "back" ? (pointerVX >= 0 ? 1 : -1) : dir;
          startFall(letter, dir, wave, letter.w);
        }
      } else if (letter.mode === FALL) {
        letter.w += letter.dir * gravity * Math.sin(Math.abs(letter.a) + 0.08) * dt;
        letter.a += letter.w * dt;
        if (!letter.passed && Math.abs(letter.a) >= contactFor(letter)) {
          letter.passed = true;
          const next = neighbour(letter, letter.wave);
          if (settings.chain && next && (next.mode === UP || next.mode === RISE)) {
            const dir = settings.fall === "back" ? 1 : letter.wave;
            startFall(next, dir, letter.wave, letter.w * 0.55);
          }
        }
        if (letter.a * letter.dir >= letter.rest) {
          letter.a = letter.dir * letter.rest;
          letter.w = -letter.w * 0.22;
          letter.mode = DOWN;
        }
      } else if (letter.mode === DOWN) {
        const target = letter.dir * letter.rest;
        const settle = omega * 1.6;
        letter.w += (-settle * settle * (letter.a - target) - 2 * settle * letter.w) * dt;
        letter.a += letter.w * dt;
        if (Math.abs(letter.a) > letter.rest) {
          letter.a = target;
          letter.w = 0;
        }
        if (clock >= letter.riseAt) {
          letter.mode = RISE;
          letter.passed = false;
          letter.riseAt = Infinity;
          letter.w = 0;
        }
      }
    }
  };

  const busy = () =>
    letters.some(
      (letter) =>
        letter.mode === FALL ||
        letter.mode === RISE ||
        (letter.mode === DOWN && (letter.riseAt !== Infinity || Math.abs(letter.w) > 0.01)) ||
        (letter.mode === UP && (Math.abs(letter.a) > 0.0005 || Math.abs(letter.w) > 0.01)),
    );

  const scheduleLoop = () => {
    window.clearTimeout(loopTimer);
    const settings = read();
    if (!settings.loop) return;
    loopTimer = window.setTimeout(() => {
      if (!busy()) topple();
      scheduleLoop();
    }, clamp(settings.loopDelay, 1, 120) * 1000);
  };

  const tick = (now: number) => {
    const elapsed = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    const steps = Math.max(1, Math.ceil(elapsed / (1 / 240)));
    for (let k = 0; k < steps; k++) step(elapsed / steps);
    paint();
    if (busy()) {
      frame = requestAnimationFrame(tick);
    } else {
      awake = false;
    }
  };

  const wake = () => {
    if (awake) return;
    awake = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const lay = () => {
    const settings = read();
    const dir = settings.direction === "left" ? -1 : 1;
    for (const letter of letters) {
      letter.mode = DOWN;
      letter.dir = settings.fall === "back" ? 1 : dir;
      letter.wave = dir;
      letter.rest = settings.fall === "back" ? BACK_REST : FLAT;
      letter.a = letter.dir * letter.rest;
      letter.w = 0;
      letter.riseAt = Infinity;
      letter.passed = false;
      letter.ghost = true;
    }
    paint();
  };

  const rise = () => {
    const settings = read();
    if (count === 0) return;
    measure();
    if (letters.every((letter) => letter.mode === UP)) lay();
    const first = settings.direction === "left" ? letters[count - 1] : letters[0];
    for (const letter of letters) {
      letter.wave = settings.direction === "left" ? -1 : 1;
    }
    startRise(first, clock + clamp(settings.delay, 0, 10));
    wake();
  };

  const topple = () => {
    const settings = read();
    if (count === 0) return;
    measure();
    const dir = settings.direction === "left" ? -1 : 1;
    const first = dir > 0 ? letters[0] : letters[count - 1];
    startFall(first, settings.fall === "back" ? 1 : dir, dir, 1.5);
    wake();
  };

  const knock = (clientX: number, clientY: number) => {
    const settings = read();
    if (!settings.clickTopple || count === 0) return;
    measure();
    const box = stage.getBoundingClientRect();
    const x = clientX - box.left;
    const y = clientY - box.top;
    let nearest = letters[0];
    let best = Infinity;
    for (const letter of letters) {
      const distance = Math.hypot(
        (letter.left + letter.right) / 2 - x,
        (letter.top + letter.bottom) / 2 - y,
      );
      if (distance < best) {
        best = distance;
        nearest = letter;
      }
    }
    const away = x < (nearest.left + nearest.right) / 2 ? 1 : -1;
    const back = settings.fall === "back";
    startFall(nearest, back ? 1 : away, away, 2.2);
    const other = neighbour(nearest, -away);
    if (other && other.line === nearest.line) startFall(other, back ? 1 : -away, -away, 2.2);
    wake();
  };

  const surface = read().area === "parent" ? (root.parentElement ?? root) : root;
  const sweep = (x0: number, y0: number, x1: number, y1: number, vx: number, vy: number) => {
    const settings = read();
    if (settings.push <= 0) return;
    const length = Math.hypot(x1 - x0, y1 - y0);
    if (length < 0.5) return;
    const speed = Math.hypot(vx, vy);
    const drive = settings.fall === "back" ? speed : vx;
    const samples = Math.min(48, Math.max(2, Math.ceil(length / 4)));
    const ds = length / samples;
    let touched = false;
    for (const letter of letters) {
      if (letter.mode !== UP) continue;
      const spread = (letter.right - letter.left) * 0.6 + 6;
      const centerX = (letter.left + letter.right) / 2;
      const centerY = (letter.top + letter.bottom) / 2;
      let coverage = 0;
      let lever = 0;
      for (let k = 0; k < samples; k++) {
        const t = (k + 0.5) / samples;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        const rx = (x - centerX) / spread;
        const ry = (y - centerY) / (letter.height * 0.65);
        const weight = Math.exp(-rx * rx - ry * ry) * ds;
        coverage += weight;
        lever += weight * clamp((letter.bottom - y) / letter.height, 0.15, 1.2);
      }
      if (coverage < 0.01) continue;
      lever /= coverage;
      coverage /= Math.sqrt(Math.PI) * spread;
      const impulse =
        settings.push * 0.5 * (drive / letter.height) * Math.sqrt(speed / 600) * coverage * lever;
      letter.w += impulse;
      touched = true;
    }
    if (touched) wake();
  };

  const onMove = (event: Event) => {
    const pointer = event as PointerEvent;
    if (pointer.pointerType === "touch") return;
    const box = stage.getBoundingClientRect();
    const x = pointer.clientX - box.left;
    const y = pointer.clientY - box.top;
    const now = performance.now();
    const since = now - pointerTime;
    if (pointerInside && pointerTime > 0 && since < 120) {
      const dt = Math.max(since, 4) / 1000;
      pointerVX += ((x - pointerX) / dt - pointerVX) * 0.6;
      pointerVY += ((y - pointerY) / dt - pointerVY) * 0.6;
      sweep(pointerX, pointerY, x, y, pointerVX, pointerVY);
    } else {
      pointerVX = 0;
      pointerVY = 0;
      measure();
    }
    pointerX = x;
    pointerY = y;
    pointerTime = now;
    pointerInside = true;
  };
  const onLeave = () => {
    pointerInside = false;
  };
  const onDown = (event: Event) => {
    const pointer = event as PointerEvent;
    knock(pointer.clientX, pointer.clientY);
  };

  surface.addEventListener("pointermove", onMove, { passive: true });
  surface.addEventListener("pointerleave", onLeave, { passive: true });
  surface.addEventListener("pointerdown", onDown, { passive: true });

  const resizer =
    typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => measure());
  resizer?.observe(stage);
  measure();

  const settings = read();
  const play = () => {
    if (introPlayed) return;
    introPlayed = true;
    rise();
  };
  let observer: IntersectionObserver | null = null;
  if (settings.intro) {
    lay();
    if (settings.trigger === "view" && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) play();
        },
        { threshold: 0.35 },
      );
      observer.observe(root);
    } else {
      play();
    }
  } else {
    paint();
  }
  scheduleLoop();

  return {
    rise: () => {
      introPlayed = true;
      lay();
      rise();
    },
    topple,
    destroy: () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(loopTimer);
      resizer?.disconnect();
      observer?.disconnect();
      surface.removeEventListener("pointermove", onMove);
      surface.removeEventListener("pointerleave", onLeave);
      surface.removeEventListener("pointerdown", onDown);
      for (const letter of letters) {
        const style = letter.node.style;
        style.transform = "";
        style.transformOrigin = "";
        style.opacity = "";
        style.zIndex = "";
      }
    },
  };
};

export const DominoLettering = forwardRef<DominoLetteringHandle, DominoLetteringProps>(
  function DominoLettering(
    {
      text = "One good move",
      as: Tag = "span",
      color = "currentColor",
      fall = "side",
      direction = "right",
      intro = true,
      trigger = "view",
      delay = 0.2,
      stagger = 0.03,
      gravity = 1,
      lean = 58,
      stiffness = 1,
      damping = 0.55,
      hold = 1.2,
      push = 1,
      toppleAt = 30,
      chain = true,
      clickTopple = true,
      shade = 0.6,
      loop = false,
      loopDelay = 8,
      area = "parent",
      paused = false,
      className,
      style,
    },
    ref,
  ) {
    const rootRef = useRef<HTMLElement>(null);
    const stageRef = useRef<HTMLSpanElement>(null);
    const controllerRef = useRef<Controller | null>(null);
    const reduced = useSyncExternalStore(subscribeToMotion, readMotion, () => false);
    const still = reduced || paused;
    const words = useMemo(() => splitWords(text), [text]);
    const settings: Settings = {
      fall,
      direction,
      intro,
      trigger,
      delay,
      stagger,
      gravity,
      lean,
      stiffness,
      damping,
      hold,
      push,
      toppleAt,
      chain,
      clickTopple,
      shade,
      loop,
      loopDelay,
      area,
    };
    const settingsRef = useRef(settings);

    useEffect(() => {
      settingsRef.current = settings;
    });

    useEffect(() => {
      const root = rootRef.current;
      const stage = stageRef.current;
      if (!root || !stage || still) return;
      const controller = createController(root, stage, () => settingsRef.current);
      controllerRef.current = controller;
      return () => {
        controller.destroy();
        if (controllerRef.current === controller) controllerRef.current = null;
      };
    }, [text, still, fall, direction, intro, trigger, area, loop]);

    useImperativeHandle(
      ref,
      () => ({
        rise: () => controllerRef.current?.rise(),
        topple: () => controllerRef.current?.topple(),
      }),
      [],
    );

    const [initialPose] = useState(() => ({ intro, shade, fall, direction }));
    const fallen = !still && initialPose.intro;
    const sign = initialPose.direction === "left" ? -1 : 1;

    return (
      <Tag
        ref={
          rootRef as Ref<
            HTMLSpanElement &
              HTMLDivElement &
              HTMLParagraphElement &
              HTMLHeadingElement
          >
        }
        className={cn("relative inline-block", className)}
        style={style}
      >
        <span style={hiddenStyle}>{text}</span>
        <span aria-hidden="true" key={text} ref={stageRef} style={{ ...stageStyle, color }}>
          {words.map((word, wordIndex) =>
            word.space ? (
              <span key={wordIndex} style={spaceStyle}>
                {word.value}
              </span>
            ) : (
              <span key={wordIndex} style={wordStyle}>
                {word.glyphs.map((glyph, glyphIndex) => {
                  let initial: CSSProperties = letterStyle;
                  if (fallen) {
                    const angle = initialPose.fall === "back" ? BACK_REST : sign * FLAT;
                    const next = pose(angle, initialPose.fall, initialPose.shade, 0);
                    initial = {
                      ...letterStyle,
                      transform: next.transform,
                      transformOrigin: next.transformOrigin,
                      opacity: next.opacity,
                    };
                  }
                  return (
                    <span key={glyphIndex} data-domino-letter="" style={initial}>
                      {glyph}
                    </span>
                  );
                })}
              </span>
            ),
          )}
        </span>
      </Tag>
    );
  },
);

export default DominoLettering;
