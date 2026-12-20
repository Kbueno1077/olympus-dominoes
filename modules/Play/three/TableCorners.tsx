"use client";

import { useTranslation } from "@/i18n/useTranslation";
import { LEVEL, type TablePose, type TableTilt } from "@/lib/play/tableView";
import { Box } from "@mui/material";
import { useRef } from "react";

type Props = {
  pose: TablePose;
  tilt: TableTilt;
  onTilt: (value: TableTilt) => void;
};

const limit = (value: number) => Math.max(-1, Math.min(1, value));

export default function TableCorners({ pose, tilt, onTilt }: Props) {
  const { t } = useTranslation();
  const drag = useRef<{
    x: number;
    y: number;
    start: TableTilt;
    sx: number;
    sy: number;
  } | null>(null);
  const hint = t("playTiltTable");

  return pose.corners.map(({ x, y }, index) => (
    <Box
      key={index}
      component="button"
      type="button"
      aria-label={hint}
      title={hint}
      style={{ left: x, top: y }}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          x: event.clientX,
          y: event.clientY,
          start: tilt,
          sx: index < 2 ? -1 : 1,
          sy: index % 2 === 0 ? -1 : 1,
        };
      }}
      onPointerMove={(event) => {
        const origin = drag.current;
        if (!origin || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
        onTilt({
          x: limit(origin.start.x + origin.sx * (event.clientX - origin.x) / 120),
          y: limit(origin.start.y - origin.sy * (event.clientY - origin.y) / 120),
        });
      }}
      onLostPointerCapture={() => { drag.current = null; }}
      onDoubleClick={() => onTilt(LEVEL)}
      onKeyDown={(event) => {
        const { key } = event;
        if (key === "Home" || key === "Enter" || key === " ") {
          event.preventDefault();
          onTilt(LEVEL);
        } else if (key === "ArrowUp" || key === "ArrowDown") {
          event.preventDefault();
          onTilt({ ...tilt, y: limit(tilt.y + (key === "ArrowUp" ? -0.2 : 0.2)) });
        } else if (key === "ArrowLeft" || key === "ArrowRight") {
          event.preventDefault();
          onTilt({ ...tilt, x: limit(tilt.x + (key === "ArrowLeft" ? -0.2 : 0.2)) });
        }
      }}
      sx={{
        position: "absolute", transform: "translate(-50%, -50%)",
        width: 44, height: 44, p: 0, zIndex: 3, border: 0, borderRadius: "50%",
        background: "transparent", cursor: "grab", touchAction: "none", userSelect: "none",
        "&::after": {
          content: '""', position: "absolute", inset: 12, borderRadius: "50%",
          border: "1px solid #ffda8caa", boxShadow: "0 0 6px #26150666",
        },
        "&:hover, &:focus-visible, &:active": { background: "#ffce711f", outline: "1px solid #ffda8c" },
        "&:active": { cursor: "grabbing" },
      }}
    />
  ));
}
