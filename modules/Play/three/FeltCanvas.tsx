"use client";

import { useLayoutEffect, useRef } from "react";
import { FELTS, paintFelt, type TableFelt } from "./felt";

/** Settings preview, also used as the playing surface without WebGL. */
export default function FeltCanvas({
  felt,
  width = 288,
  height = 162,
}: {
  felt: TableFelt;
  width?: number;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) paintFelt(ctx, felt);
  }, [felt, width, height]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      width={width}
      height={height}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        background: FELTS[felt].colors[1],
        pointerEvents: "none",
      }}
    />
  );
}
