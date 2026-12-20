"use client";

import { useLayoutEffect, useRef } from "react";
import { paintTileBack, type TileBack } from "./tileBack";

/** Standing tile-back preview for the 3D settings. */
export default function TileBackCanvas({ back }: { back: TileBack }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (ctx) paintTileBack(ctx, back);
  }, [back]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      width={128}
      height={256}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        imageRendering: back === "red" ? "pixelated" : "auto",
      }}
    />
  );
}
