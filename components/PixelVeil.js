"use client";

import { Box } from "@mui/material";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

const PIXEL = 11;

function makeCell() {
  const alpha = 0.12 + Math.random() * 0.78;
  return { alpha, target: alpha, speed: 0.18 + Math.random() * 0.45 };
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
    let viewW = 1;
    let viewH = 1;
    let bitmapW = 0;
    let bitmapH = 0;
    let frame = 0;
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

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(1, Math.round(rect.width * dpr));
      const nextH = Math.max(1, Math.round(rect.height * dpr));
      const nextCols = Math.max(1, Math.ceil(rect.width / PIXEL));
      const nextRows = Math.max(1, Math.ceil(rect.height / PIXEL));
      const count = nextCols * nextRows;
      const sizeChanged = nextW !== bitmapW || nextH !== bitmapH;
      const gridChanged = count !== cells.length || nextCols !== cols;
      if (!sizeChanged && !gridChanged) return;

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
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    if (reduceMotion) {
      return () => observer.disconnect();
    }

    let last = performance.now();
    const tick = (now) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      paint(dt);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      running = false;
      cancelAnimationFrame(frame);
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
      }}
    />
  );
}
