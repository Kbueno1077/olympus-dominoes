"use client";

import type { LaidTile } from "@/lib/play/layoutChain";
import { passKnockPose, type KnockSeat } from "@/lib/play/passKnock";
import { JOLT_MS, SLAM_IMPACT } from "@/lib/play/slam";
import { randomWaitMotion, waitSpinPose, type WaitSpinMotion } from "@/lib/play/waitSpin";
import type { TablePose, TableView } from "@/lib/play/tableView";
import type { TileFlight } from "../PlayTileFlight";
import { useLayoutEffect, useRef } from "react";
import { WebGLRenderer } from "three";
import type { TableFelt } from "./felt";
import type { TileBack } from "./tileBack";
import { createTable, type RackCounts } from "./tableScene";

export type SceneStatus = "loading" | "ready" | "fallback";

export type TablePresentation = {
  felt: TableFelt;
  tileBack: TileBack;
  coloredPips: boolean;
  racks: RackCounts | null;
  flight: TileFlight | null;
  slam: boolean;
  onImpact: () => void;
  durationMs: number;
  onComplete: () => void;
  waitSpin: {
    tileId: string;
    from: { x: number; y: number };
  } | null;
  onWaitComplete: () => void;
  passKnock: {
    token: number;
    seat: KnockSeat;
    handRightX: number | null;
  } | null;
  onKnockComplete: () => void;
};

type Props = TablePresentation & {
  view: TableView;
  pose: TablePose;
  tiles: LaidTile[];
  flyingId: string | null;
  onStatus: (status: SceneStatus) => void;
};

export default function TableCanvas({
  view, pose, felt, tileBack, coloredPips, tiles, flyingId, racks, flight, slam, durationMs, onImpact, onComplete, onStatus,
  waitSpin, onWaitComplete, passKnock, onKnockComplete,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<WebGLRenderer | null>(null);
  const table = useRef<ReturnType<typeof createTable> | null>(null);
  const waitClock = useRef<{ id: string; start: number; motion: WaitSpinMotion } | null>(null);
  const knockClock = useRef<{ token: number; start: number } | null>(null);
  const { top = 0, left = 0, right = 0, slots = 0 } = racks ?? {};

  useLayoutEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const fallback = () => onStatus("fallback");
    const context = el.getContext("webgl2", { antialias: true, alpha: true });
    if (!context) return fallback();
    try {
      renderer.current = new WebGLRenderer({ canvas: el, context, alpha: true });
    } catch {
      return fallback();
    }
    el.addEventListener("webglcontextlost", fallback);
    return () => {
      el.removeEventListener("webglcontextlost", fallback);
      // React may immediately reuse this canvas and its texture upload flags.
      renderer.current?.resetState();
      renderer.current?.dispose();
      renderer.current = null;
    };
  }, [onStatus]);

  useLayoutEffect(() => {
    if (!renderer.current) return;
    try {
      table.current = createTable(renderer.current, view);
    } catch {
      onStatus("fallback");
    }
    return () => {
      table.current?.dispose();
      table.current = null;
    };
  }, [view, onStatus]);

  useLayoutEffect(() => {
    const scene = table.current;
    if (!scene) return;
    try {
      scene.setFelt(felt);
      scene.setBack(tileBack);
      scene.setPose(pose);
      scene.render();
    } catch {
      onStatus("fallback");
    }
  }, [felt, tileBack, pose, onStatus]);

  // No render loop while a player is thinking. Only a moving bone needs frames.
  useLayoutEffect(() => {
    const scene = table.current;
    if (!scene) return;
    let frame = 0;
    let reveal = 0;
    const fits = (box: HTMLCanvasElement | null) => !!box
      && Math.abs(box.clientWidth - view.width) <= 1
      && Math.abs(box.clientHeight - view.height) <= 1;
    try {
      const piece = scene.place(tiles, { top, left, right, slots }, flyingId, coloredPips);
      const waitSize = tiles[0] ? Math.min(tiles[0].width, tiles[0].height) : 34;
      const waitingPiece = waitSpin ? scene.placeWait(waitSize) : null;
      const knockingPiece = passKnock ? scene.placeKnock(Math.max(36, waitSize * 1.45)) : null;
      if (!waitSpin) waitClock.current = null;
      if (!passKnock) knockClock.current = null;
      if (waitSpin && waitingPiece) {
        const elapsed = waitClock.current?.id === waitSpin.tileId
          ? performance.now() - waitClock.current.start
          : 0;
        scene.applyWait(
          waitingPiece,
          waitSpin.from,
          waitSpinPose(elapsed, waitClock.current?.motion)
        );
      }
      if (passKnock && knockingPiece) {
        const elapsed = knockClock.current?.token === passKnock.token
          ? performance.now() - knockClock.current.start
          : 0;
        scene.applyKnock(knockingPiece, passKnock.seat, passKnock.handRightX, passKnockPose(elapsed));
      }
      scene.render();
      if (fits(canvas.current)) onStatus("ready");
      else {
        reveal = requestAnimationFrame(() => {
          if (fits(canvas.current)) onStatus("ready");
        });
      }
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const activeFlight = flight && piece && !reduce ? flight : null;
      if (flight && !activeFlight) onComplete();
      if (waitSpin && (!waitingPiece || reduce)) onWaitComplete();
      if (passKnock && (!knockingPiece || reduce)) onKnockComplete();
      const activeWait = waitSpin && waitingPiece && !reduce ? waitSpin : null;
      const activeKnock = passKnock && knockingPiece && !reduce ? passKnock : null;
      if (!activeFlight && !activeWait && !activeKnock && !scene.tick(performance.now())) return;
      const move = activeFlight && piece
        ? scene.flightPath(piece, activeFlight.from, slam)
        : null;
      const duration = slam ? Math.max(760, durationMs * 1.35) : Math.max(1, durationMs);
      let impacted = false;
      let landed = false;
      const start = performance.now();
      let waitDone = false;
      let knockDone = false;
      const animate = (now: number) => {
        const sliding = scene.tick(now);
        let flying = false;
        let waiting = false;
        let knocking = false;
        if (activeKnock && knockingPiece) {
          if (!knockClock.current || knockClock.current.token !== activeKnock.token) {
            knockClock.current = { token: activeKnock.token, start: now };
          }
          const pose = passKnockPose(now - knockClock.current.start);
          scene.applyKnock(knockingPiece, activeKnock.seat, activeKnock.handRightX, pose);
          knocking = !pose.done;
          if (pose.done && !knockDone) {
            knockDone = true;
            knockClock.current = null;
            onKnockComplete();
          }
        }
        if (activeWait && waitingPiece) {
          if (!waitClock.current || waitClock.current.id !== activeWait.tileId) {
            waitClock.current = { id: activeWait.tileId, start: now, motion: randomWaitMotion() };
          }
          const pose = waitSpinPose(now - waitClock.current.start, waitClock.current.motion);
          scene.applyWait(waitingPiece, activeWait.from, pose);
          waiting = !pose.done;
          if (pose.done && !waitDone) {
            waitDone = true;
            waitClock.current = null;
            onWaitComplete();
          }
        }
        if (move) {
          const progress = Math.min(1, Math.max(0, now - start) / duration);
          move(progress);
          if (slam && !impacted && progress >= SLAM_IMPACT) {
            impacted = true;
            scene.jolt();
            onImpact();
            canvas.current?.animate?.(
              {
                transform: [
                  "translate(0, 0) rotate(0deg)",
                  "translate(8px, 20px) rotate(1.12deg)",
                  "translate(-8px, -12px) rotate(-0.88deg)",
                  "translate(4px, 8px) rotate(0.48deg)",
                  "translate(-4px, -4px) rotate(-0.24deg)",
                  "translate(0, 0) rotate(0deg)",
                ],
              },
              { duration: JOLT_MS, easing: "ease-out" }
            );
          }
          flying = progress < 1;
          if (!flying && !landed) {
            landed = true;
            onComplete();
          }
        }
        scene.render();
        if (sliding || flying || waiting || knocking) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    } catch {
      onStatus("fallback");
    }
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(reveal);
    };
  }, [view, tiles, top, left, right, slots, coloredPips, flight, flyingId, slam, durationMs, onImpact, onComplete, onStatus, waitSpin, onWaitComplete, passKnock, onKnockComplete]);

  return (
    <canvas
      aria-hidden
      ref={canvas}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: view.width,
        height: view.height,
        maxWidth: "100%",
        maxHeight: "100%",
        pointerEvents: "none",
      }}
    />
  );
}
