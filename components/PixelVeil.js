"use client";

import { Box } from "@mui/material";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

const PIXEL = 11;
const FRAME_MS = 1000 / 12;
const MAX_DT = 0.12;

function makeCell() {
  const alpha = 0.12 + Math.random() * 0.78;
  return { alpha, target: alpha, speed: 0.18 + Math.random() * 0.45 };
}

/** Static frost. The pixel canvas is a sibling, so this blur is not redrawn every frame. */
export const frostBackdropSx = {
  position: "absolute",
  inset: 0,
  zIndex: 0,
  pointerEvents: "none",
  backgroundColor: "rgb(241 231 214 / 0.94)",
  backgroundImage: "none",
  backdropFilter: "blur(28px)",
  WebkitBackdropFilter: "blur(28px)",
};

export function FrostBackdrop({ wood = false }) {
  return (
    <Box
      aria-hidden
      sx={{
        ...frostBackdropSx,
        ...(wood && { backgroundColor: "rgb(28 17 14 / 0.92)" }),
      }}
    />
  );
}

/** Paper-colored blocks over a blur. Opacity eases, with no hard cutoff. */
export default function PixelVeil() {
  const canvasRef = useRef(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion == null) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;

    let cells = [];
    let cols = 1;
    let viewW = 0;
    let viewH = 0;
    let bitmapW = 0;
    let bitmapH = 0;
    let timer = 0;
    let last = 0;
    let running = true;

    const paint = (dt) => {
      ctx.clearRect(0, 0, viewW, viewH);
      for (let i = 0; i < cells.length; i += 1) {
        const cell = cells[i];
        if (!reduceMotion) {
          const step = Math.min(1, cell.speed * dt);
          cell.alpha += (cell.target - cell.alpha) * step;
          if (Math.abs(cell.target - cell.alpha) < 0.03) {
            cell.target =
              Math.random() < 0.35
                ? 0.05 + Math.random() * 0.2
                : 0.45 + Math.random() * 0.55;
            cell.speed = 0.15 + Math.random() * 0.4;
          }
        }
        ctx.fillStyle = `rgba(214, 196, 168, ${0.05 + cell.alpha * 0.32})`;
        ctx.fillRect(
          (i % cols) * PIXEL,
          Math.floor(i / cols) * PIXEL,
          PIXEL - 1,
          PIXEL - 1
        );
      }
    };

    const stopLoop = () => {
      window.clearTimeout(timer);
      timer = 0;
    };

    const schedule = () => {
      if (!running || reduceMotion || timer) return;
      if (document.hidden || viewW < 1 || viewH < 1) return;
      timer = window.setTimeout(() => {
        timer = 0;
        if (!running || document.hidden || viewW < 1 || viewH < 1) return;
        const now = performance.now();
        const dt = Math.min(MAX_DT, (now - last) / 1000);
        last = now;
        paint(dt);
        schedule();
      }, FRAME_MS);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) {
        viewW = 0;
        viewH = 0;
        stopLoop();
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      const nextCols = Math.max(1, Math.ceil(rect.width / PIXEL));
      const nextRows = Math.max(1, Math.ceil(rect.height / PIXEL));
      const count = nextCols * nextRows;
      const sizeChanged = nextW !== bitmapW || nextH !== bitmapH;
      const gridChanged = count !== cells.length || nextCols !== cols;
      if (!sizeChanged && !gridChanged) {
        schedule();
        return;
      }

      if (sizeChanged) {
        canvas.width = nextW;
        canvas.height = nextH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bitmapW = nextW;
        bitmapH = nextH;
      }

      viewW = rect.width;
      viewH = rect.height;
      cols = nextCols;
      if (gridChanged) {
        const next = new Array(count);
        for (let i = 0; i < count; i += 1) {
          next[i] = cells[i] ?? makeCell();
        }
        cells = next;
      }
      paint(0);
      last = performance.now();
      schedule();
    };

    const onVisibility = () => {
      if (document.hidden) {
        stopLoop();
        return;
      }
      last = performance.now();
      schedule();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    if (reduceMotion) {
      return () => observer.disconnect();
    }

    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      running = false;
      stopLoop();
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
  }, [reduceMotion]);

  return (
    <Box
      component="canvas"
      ref={canvasRef}
      aria-hidden
      sx={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        transform: "translateZ(0)",
      }}
    />
  );
}
