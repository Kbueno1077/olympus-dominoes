"use client";

import { Box } from "@mui/material";
import { useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

const PIXEL = 11;

/** Paper-colored blocks over a blur. Each one eases toward a new opacity. */
export default function PixelVeil() {
  const canvasRef = useRef(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cells = [];
    let frame = 0;
    let running = true;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(rect.width / PIXEL);
      const rows = Math.ceil(rect.height / PIXEL);
      cells = Array.from({ length: cols * rows }, () => {
        const alpha = 0.12 + Math.random() * 0.78;
        return { alpha, target: alpha, speed: 0.18 + Math.random() * 0.45 };
      });
    };

    const paint = (dt) => {
      const rect = canvas.getBoundingClientRect();
      const cols = Math.max(1, Math.ceil(rect.width / PIXEL));
      ctx.clearRect(0, 0, rect.width, rect.height);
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
        const solid = cell.alpha > 0.42;
        ctx.fillStyle = solid
          ? `rgba(214, 196, 168, ${0.22 + cell.alpha * 0.28})`
          : `rgba(241, 231, 214, ${cell.alpha * 0.2})`;
        ctx.fillRect(
          (i % cols) * PIXEL,
          Math.floor(i / cols) * PIXEL,
          PIXEL - 1,
          PIXEL - 1
        );
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();

    if (reduceMotion) {
      paint(0);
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
