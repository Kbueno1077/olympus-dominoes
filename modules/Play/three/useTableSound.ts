"use client";

import { PASS_KNOCK_GAP_S } from "@/lib/play/passKnock";
import { useCallback, useEffect, useRef, useState } from "react";

const SOUND_KEY = "olympus-play-3d-sound";
type Sound = "deal" | "pick" | "place" | "slam" | "knock";

// Short, inharmonic bone clicks over a slower wooden tabletop resonance.
function makeHit(context: AudioContext, slam: boolean) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * (slam ? 0.62 : 0.19)), rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const phase = 2 * Math.PI * t;
    const attack = (Math.random() * 2 - 1) * Math.exp(-t * 230);
    const click = (Math.sin(phase * 1460) + 0.65 * Math.sin(phase * 2440)) * Math.exp(-t * 72);
    const wood = Math.sin(phase * 307) * Math.exp(-t * 32);
    const thump = slam ? (Math.sin(phase * 94) + 0.55 * Math.sin(phase * 153)) * Math.exp(-t * 10) : 0;
    samples[i] = 0.25 * attack + 0.14 * click + 0.16 * wood + 0.34 * thump;
  }
  return buffer;
}

/** A knuckle on the table rail: a short thud with a woody ring. */
function makeKnock(context: AudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * 0.14), rate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    const phase = 2 * Math.PI * t;
    const attack = (Math.random() * 2 - 1) * Math.exp(-t * 260);
    const knuckle = Math.sin(phase * 168) * Math.exp(-t * 26);
    const wood = Math.sin(phase * 390) * Math.exp(-t * 18);
    samples[i] = 0.42 * attack + 0.38 * knuckle + 0.22 * wood;
  }
  return buffer;
}

function createSounds() {
  const context = new AudioContext();
  const click = makeHit(context, false);
  const bang = makeHit(context, true);
  const knock = makeKnock(context);
  function hit(buffer: AudioBuffer, volume: number, pitch: number, delay = 0) {
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = pitch;
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.start(context.currentTime + delay);
  }
  return {
    context,
    play(sound: Sound) {
      switch (sound) {
        case "deal":
          for (let i = 0; i < 6; i++) hit(click, 0.32, 0.8 + Math.random() * 0.45, i * 0.046);
          break;
        case "pick":
          hit(click, 0.24, 1.36);
          break;
        case "place":
          hit(click, 0.65, 0.94 + Math.random() * 0.12);
          hit(click, 0.16, 1.13, 0.03);
          break;
        case "slam":
          hit(bang, 0.95, 1);
          hit(click, 0.4, 0.78, 0.075);
          break;
        case "knock":
          hit(knock, 0.72, 0.94);
          hit(knock, 0.58, 1.06, PASS_KNOCK_GAP_S);
          break;
        default: {
          const exhaustive: never = sound;
          return exhaustive;
        }
      }
    },
  };
}

export function useTableSound(immersive: boolean) {
  const [enabled, setEnabled] = useState(() => {
    if (!immersive) return false;
    try {
      return localStorage.getItem(SOUND_KEY) !== "off";
    } catch {
      return true;
    }
  });
  const player = useRef<ReturnType<typeof createSounds> | null>(null);

  const unlock = useCallback(() => {
    try {
      player.current ??= createSounds();
      const { context } = player.current;
      if (context.state !== "running") void context.resume().catch(() => {});
    } catch {
      // Browsers without Web Audio can still play the game.
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    // A restored match may start on a bot turn, before any user activation.
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    window.addEventListener("click", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      window.removeEventListener("click", unlock, true);
      void player.current?.context.close().catch(() => {});
      player.current = null;
    };
  }, [enabled, unlock]);

  const play = useCallback((sound: Sound) => {
    if (player.current?.context.state === "running") player.current.play(sound);
  }, []);

  function onChange(next: boolean) {
    setEnabled(next);
    if (next) {
      unlock();
      play("pick");
    }
    try {
      localStorage.setItem(SOUND_KEY, next ? "on" : "off");
    } catch {
      // The switch still works for the current table.
    }
  }

  return { enabled, onChange, play };
}
