"use client";

import type { LaidTile } from "@/lib/play/layoutChain";
import { SLAM_IMPACT } from "@/lib/play/slam";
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
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<WebGLRenderer | null>(null);
  const table = useRef<ReturnType<typeof createTable> | null>(null);
  const { top = 0, left = 0, right = 0 } = racks ?? {};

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
      const piece = scene.place(tiles, { top, left, right }, flyingId, coloredPips);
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
      if (!activeFlight && !scene.tick(performance.now())) return;
      const move = activeFlight && piece
        ? scene.flightPath(piece, activeFlight.from, slam)
        : null;
      const duration = slam ? Math.max(760, durationMs * 1.35) : Math.max(1, durationMs);
      let impacted = false;
      let landed = false;
      const start = performance.now();
      const animate = (now: number) => {
        const sliding = scene.tick(now);
        let flying = false;
        if (move) {
          const progress = Math.min(1, Math.max(0, now - start) / duration);
          move(progress);
          if (slam && !impacted && progress >= SLAM_IMPACT) {
            impacted = true;
            onImpact();
            canvas.current?.animate?.(
              { transform: ["translateY(0)", "translateY(5px)", "translateY(-3px)", "translateY(1px)", "translateY(0)"] },
              { duration: 160, easing: "ease-out" }
            );
          }
          flying = progress < 1;
          if (!flying && !landed) {
            landed = true;
            onComplete();
          }
        }
        scene.render();
        if (sliding || flying) frame = requestAnimationFrame(animate);
      };
      frame = requestAnimationFrame(animate);
    } catch {
      onStatus("fallback");
    }
    return () => {
      cancelAnimationFrame(frame);
      cancelAnimationFrame(reveal);
    };
  }, [view, tiles, top, left, right, coloredPips, flight, flyingId, slam, durationMs, onImpact, onComplete, onStatus]);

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
