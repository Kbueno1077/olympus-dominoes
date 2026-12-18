"use client";

import DominoTile from "@/components/DominoTile";
import {
  DEFAULT_LAYOUT_PREFS,
  layoutChain,
  prefsAfterRotate,
  type LayoutPrefs,
} from "@/lib/play/layoutChain";
import { layoutTableChain, LEVEL, tableView, TILE_DEPTH } from "@/lib/play/tableView";
import type { ChainSide, PlacedTile } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import PlayTileFlight from "./PlayTileFlight";
import FeltCanvas from "./three/FeltCanvas";
import type { SceneStatus, TablePresentation } from "./three/TableCanvas";
import TableCorners from "./three/TableCorners";
import CameraswitchOutlined from "@mui/icons-material/CameraswitchOutlined";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type DragEvent, type MouseEvent } from "react";

const TableCanvas = dynamic(() => import("./three/TableCanvas"), { ssr: false });

export const TEAM_TINT: Record<number, string> = {
  1: "#1F6B58",
  2: "#B4542F",
  3: "#3D6C8C",
  4: "#C08A2E",
};

type Props = {
  presentation?: TablePresentation;
  chain: PlacedTile[];
  openingTileId?: string | null;
  highlightSide?: ChainSide | null;
  dropEnabled: boolean;
  onDropSide: (side: ChainSide, tileId: string) => void;
  /** Tap L/R (or opening) when a hand tile is already selected. */
  onTapSide?: (side: ChainSide) => void;
  /** Sides the current selection can legally play (for tap + highlight). */
  activeSides?: ChainSide[];
  /** Hide while a fly-in animation covers this tile. */
  flyingTileId?: string | null;
  coloredPips?: boolean;
  /**
   * Board tile density:
   * - portrait: ~30% smaller than original (phones upright)
   * - landscape: original pre-shrink size
   * - default: desktop
   */
  tileScale?: "default" | "portrait" | "landscape";
  /** Starting size of 3D tiles already on the table. Narrow phones use 0.69. */
  playedFaceScale?: number;
  /** Phone-width 3D table: keep end buttons and the camera control off the tiles and seats. */
  narrow?: boolean;
  /** Stacking parent for the camera control, above the seat chips. */
  controlsRoot?: HTMLElement | null;
};

/**
 * Square board train: opening stays centered; arms snake both ways.
 * Tap a tile to pivot that arm 90° — no free dragging.
 */
export default function PlayChain({
  presentation,
  chain,
  openingTileId = null,
  highlightSide = null,
  dropEnabled,
  onDropSide,
  onTapSide,
  activeSides = [],
  flyingTileId = null,
  coloredPips = false,
  tileScale = "default",
  playedFaceScale = 1,
  narrow = false,
  controlsRoot = null,
}: Props) {
  const { t } = useTranslation();
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [boardSize, setBoardSize] = useState({ w: 0, h: 0 });
  const [settled, setSettled] = useState(false);
  const [status, setStatus] = useState<SceneStatus>("loading");
  const [overhead, setOverhead] = useState(false);
  const [tilt, setTilt] = useState(LEVEL);
  const measured = boardSize.w > 1 && boardSize.h > 1;
  const showScene = !!presentation && status !== "fallback" && measured && (settled || status === "ready");
  const showRacks = !!presentation?.racks;
  const view = useMemo(
    () => showScene ? tableView(boardSize.w, boardSize.h, overhead, showRacks) : null,
    [boardSize, overhead, showScene, showRacks]
  );
  const pose = useMemo(() => view?.pose(tilt), [view, tilt]);
  const [prefs, setPrefs] = useState<LayoutPrefs>(DEFAULT_LAYOUT_PREFS);
  const [flashId, setFlashId] = useState<string | null>(null);
  const openingKey = openingTileId ?? "";
  const openingRef = useRef(openingKey);

  // New hand (different opening tile) — reset pivots. Keep them when the train grows.
  useEffect(() => {
    if (openingKey !== openingRef.current) {
      openingRef.current = openingKey;
      setPrefs(DEFAULT_LAYOUT_PREFS);
      return;
    }
    if (chain.length === 0) {
      setPrefs(DEFAULT_LAYOUT_PREFS);
    }
  }, [openingKey, chain.length]);

  // Drop prefs for tiles that left the chain.
  useEffect(() => {
    const alive = new Set(chain.map((t) => t.id));
    setPrefs((prev) => {
      const entries = Object.entries(prev.dirById).filter(([id]) =>
        alive.has(id)
      );
      if (entries.length === Object.keys(prev.dirById).length) return prev;
      return { ...prev, dirById: Object.fromEntries(entries) };
    });
  }, [chain]);

  useLayoutEffect(() => {
    const el = boardRef.current;
    if (!el) return;
    let frame = 0;
    let hold = { w: 0, h: 0 };
    const measure = () => {
      const w = Math.floor(el.clientWidth);
      const h = Math.floor(el.clientHeight);
      if (w < 2 || h < 2) return;
      setBoardSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      if (hold.w === w && hold.h === h) return;
      hold = { w, h };
      setSettled(false);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (Math.floor(el.clientWidth) === w && Math.floor(el.clientHeight) === h) {
          setSettled(true);
        }
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, []);

  const boardW = measured ? boardSize.w : 420;
  const boardH = measured ? boardSize.h : 420;
  const short = Math.min(boardW, boardH);
  const base = Math.floor(short / 10);
  let flatFace: number;
  switch (tileScale) {
    case "portrait":
      // ~37% smaller than original (~10% under the prior portrait size).
      flatFace = Math.max(14, Math.min(23, Math.floor(base * 0.63)));
      break;
    case "landscape":
      // Original sizing (before the 50% cut).
      flatFace = Math.max(22, Math.min(36, base));
      break;
    case "default":
      flatFace = Math.max(20, Math.min(36, base));
      break;
    default: {
      const _exhaustive: never = tileScale;
      flatFace = _exhaustive;
      break;
    }
  }
  const { layout, face } = useMemo(
    () => view
      ? layoutTableChain(view, chain, prefs, openingTileId, playedFaceScale)
      : { layout: layoutChain(chain, boardW, boardH, flatFace, 2, prefs, openingTileId), face: flatFace },
    [view, chain, boardW, boardH, flatFace, playedFaceScale, prefs, openingTileId]
  );
  const dropAnchorSize = view
    ? Math.max(32, Math.round(face * 1.25))
    : Math.round(face * (tileScale === "default" ? 1.5 : 2.05 * 0.7));
  const openingIndex = Math.max(
    0,
    openingTileId ? chain.findIndex((t) => t.id === openingTileId) : 0
  );
  const leftAnchor = pose?.project(layout.leftAnchor, face * TILE_DEPTH) ?? layout.leftAnchor;
  const rightAnchor = pose?.project(layout.rightAnchor, face * TILE_DEPTH) ?? layout.rightAnchor;
  const leftTip = layout.tiles[0];
  const rightTip = layout.tiles[layout.tiles.length - 1];
  const endGap = narrow && view ? 7 : 0;
  const outward = (anchor: { x: number; y: number }, tile: typeof leftTip) => {
    if (!endGap || !tile) return anchor;
    const mid = pose?.project(
      { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 },
      face * TILE_DEPTH
    ) ?? { x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 };
    const dx = anchor.x - mid.x;
    const dy = anchor.y - mid.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: anchor.x + (dx / len) * endGap, y: anchor.y + (dy / len) * endGap };
  };
  const leftDrop = outward(leftAnchor, leftTip);
  const rightDrop = outward(rightAnchor, rightTip);
  const cameraLabel = t(overhead ? "playSeated" : "playOverhead");

  const rotateAt = (index: number) => {
    const laid = layout.tiles[index];
    if (!laid) return;
    setPrefs((prev) =>
      prefsAfterRotate(prev, chain, index, laid.dir, openingIndex)
    );
    setFlashId(laid.tile.id);
    window.setTimeout(() => setFlashId(null), 220);
  };

  const handleEndDrop = (side: ChainSide, event: DragEvent) => {
    if (!dropEnabled) return;
    event.preventDefault();
    const tileId =
      event.dataTransfer.getData("application/x-olympus-tile") ||
      event.dataTransfer.getData("text/plain");
    if (tileId) onDropSide(side, tileId);
  };

  return (
    <Box
      ref={boardRef}
      sx={{
        position: "relative",
        width: "100%",
        height: "100%",
        borderRadius: 1.5,
        overflow: "hidden",
        ...(presentation && {
          background: "radial-gradient(ellipse, #512f1c, #1c110e 78%)",
        }),
      }}
    >
      {view && pose && presentation && (
        <TableCanvas
          {...presentation}
          view={view}
          pose={pose}
          tiles={layout.tiles}
          flyingId={flyingTileId}
          onStatus={setStatus}
        />
      )}
      {presentation && status === "fallback" && (
        <FeltCanvas felt={presentation.felt} width={boardW} height={boardH} />
      )}
      {presentation?.flight && status === "fallback" && (
        <PlayTileFlight
          flight={presentation.flight}
          durationMs={presentation.durationMs}
          onComplete={presentation.onComplete}
        />
      )}
      {presentation && status === "loading" && (
        <Box
          role="status"
          aria-live="polite"
          sx={{
            position: "absolute",
            inset: 0,
            zIndex: 8,
            display: "grid",
            placeItems: "center",
            pointerEvents: "auto",
            background: "radial-gradient(ellipse, #3b241c, #1c110e 72%)",
          }}
        >
          <Box sx={{ display: "grid", justifyItems: "center", gap: 1.5 }}>
            <Box
              aria-hidden
              sx={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                border: "3px solid #8a6238",
                borderTopColor: "#e8c27a",
                animation: "play3dSpin 0.8s linear infinite",
                "@keyframes play3dSpin": { to: { transform: "rotate(360deg)" } },
              }}
            />
            <Typography sx={{ color: "#efe1bf", fontSize: 13, fontWeight: 700 }}>
              {t("play3DLoading")}
            </Typography>
          </Box>
        </Box>
      )}
      {status === "fallback" && (
        <Typography role="status" sx={{ position: "absolute", bottom: 3, left: 8, fontSize: 11, color: "#fff" }}>
          {t("play3DFallback")}
        </Typography>
      )}
      {status === "ready" && pose && (
        <TableCorners pose={pose} tilt={tilt} onTilt={setTilt} />
      )}
      {status === "ready" && (() => {
        const control = (
          <Tooltip title={cameraLabel}>
            <IconButton
              aria-label={cameraLabel}
              onClick={() => {
                setTilt(LEVEL);
                setOverhead((v) => !v);
              }}
              disabled={!!flyingTileId}
              sx={{
                position: "absolute",
                zIndex: 6,
                color: "#ffe9b8", bgcolor: "#132723", border: "1px solid #b89251",
                "&:hover": { bgcolor: "#225248" },
                ...(narrow
                  ? { left: "50%", bottom: 18, transform: "translateX(-50%)" }
                  : { right: "18%", top: 6 }),
              }}
            >
              <CameraswitchOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        );
        return controlsRoot ? createPortal(control, controlsRoot) : control;
      })()}
      {presentation && status === "loading" ? null : chain.length === 0 ? (
        <Box
          component="button"
          type="button"
          data-drop-side="right"
          onDragOver={(event: DragEvent) => {
            if (!dropEnabled) return;
            event.preventDefault();
          }}
          onDrop={(event: DragEvent) => handleEndDrop("right", event)}
          onClick={() => {
            if (!dropEnabled || !onTapSide || activeSides.length === 0) return;
            onTapSide(activeSides[0]);
          }}
          sx={{
            position: "absolute",
            left: "50%",
            top: "50%",
            transform: "translate(-50%, -50%)",
            minWidth: 140,
            minHeight: 72,
            display: "grid",
            placeItems: "center",
            px: 2,
            borderRadius: 2,
            border: `2px dashed ${alpha(
              "#FBF5E9",
              highlightSide || activeSides.length > 0 ? 0.95 : 0.45
            )}`,
            color: alpha("#FBF5E9", 0.9),
            fontSize: 13,
            fontWeight: 600,
            backgroundColor: alpha(
              "#0B2E24",
              highlightSide || activeSides.length > 0 ? 0.42 : 0.28
            ),
            cursor: dropEnabled && onTapSide && activeSides.length > 0
              ? "pointer"
              : "default",
            touchAction: "manipulation",
          }}
        >
          {t("playDropOpening")}
        </Box>
      ) : (
        <>
          {layout.tiles.map((laid, index) => {
            const flying = flyingTileId === laid.tile.id;
            return (
              <Box
                key={laid.tile.id}
                component="button"
                type="button"
                data-chain-tile={laid.tile.id}
                data-face-a={laid.faceA}
                data-face-b={laid.faceB}
                aria-label={t("playRotateTile", {
                  a: laid.faceA,
                  b: laid.faceB,
                })}
                onClick={() => rotateAt(index)}
                style={pose?.hitArea(laid) ?? {
                  left: Math.round(laid.x),
                  top: Math.round(laid.y),
                  width: laid.width,
                  height: laid.height,
                }}
                sx={{
                  position: "absolute",
                  display: "grid",
                  placeItems: "center",
                  p: 0,
                  m: 0,
                  border: "none",
                  background: "transparent",
                  cursor: flying ? "default" : "pointer",
                  touchAction: "manipulation",
                  zIndex: flashId === laid.tile.id ? 5 : 1,
                  opacity: flying ? 0 : 1,
                  transition: "filter 160ms ease",
                  filter:
                    flashId === laid.tile.id
                      ? "drop-shadow(0 0 8px rgba(251,245,233,0.55))"
                      : "none",
                  pointerEvents: flying ? "none" : "auto",
                  "&:focus-visible": {
                    outline: `2px solid ${alpha("#FBF5E9", 0.85)}`,
                    outlineOffset: 2,
                  },
                }}
              >
                {(!presentation || status === "fallback") && (
                  <DominoTile
                    top={laid.faceA}
                    bottom={laid.faceB}
                    size={face}
                    orientation={laid.orientation}
                    highContrast
                    coloredPips={coloredPips}
                  />
                )}
              </Box>
            );
          })}

          <DropAnchor
            x={leftDrop.x}
            y={leftDrop.y}
            side="left"
            label="L"
            immersive={!!view}
            active={
              highlightSide === "left" || activeSides.includes("left")
            }
            enabled={dropEnabled}
            size={dropAnchorSize}
            onDragOver={(e: DragEvent) => {
              if (!dropEnabled) return;
              e.preventDefault();
            }}
            onDrop={(e: DragEvent) => handleEndDrop("left", e)}
            onTap={
              onTapSide && activeSides.includes("left")
                ? () => onTapSide("left")
                : undefined
            }
          />
          <DropAnchor
            x={rightDrop.x}
            y={rightDrop.y}
            side="right"
            label="R"
            immersive={!!view}
            active={
              highlightSide === "right" || activeSides.includes("right")
            }
            enabled={dropEnabled}
            size={dropAnchorSize}
            onDragOver={(e: DragEvent) => {
              if (!dropEnabled) return;
              e.preventDefault();
            }}
            onDrop={(e: DragEvent) => handleEndDrop("right", e)}
            onTap={
              onTapSide && activeSides.includes("right")
                ? () => onTapSide("right")
                : undefined
            }
          />
        </>
      )}
    </Box>
  );
}

function DropAnchor({
  immersive,
  x,
  y,
  side,
  label,
  active,
  enabled,
  onDragOver,
  onDrop,
  onTap,
  size = 28,
}: {
  immersive: boolean;
  x: number;
  y: number;
  side: ChainSide;
  label: string;
  active: boolean;
  enabled: boolean;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onTap?: () => void;
  size?: number;
}) {
  const [over, setOver] = useState(false);
  const tapable = enabled && !!onTap;
  return (
    <Box
      component={tapable ? "button" : "div"}
      type={tapable ? "button" : undefined}
      data-drop-side={side}
      style={{ left: Math.round(x), top: Math.round(y) }}
      onClick={
        tapable
          ? (e: MouseEvent) => {
              e.stopPropagation();
              onTap();
            }
          : undefined
      }
      onDragOver={(e: DragEvent) => {
        onDragOver(e);
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e: DragEvent) => {
        setOver(false);
        onDrop(e);
      }}
      sx={{
        position: "absolute",
        transform: "translate(-50%, -50%)",
        width: size,
        height: size,
        p: 0,
        m: 0,
        borderRadius: `${Math.max(3, Math.round(size * 0.14))}px`,
        display: "grid",
        placeItems: "center",
        border: `2px dashed ${alpha("#FBF5E9", over || active ? 0.95 : 0.45)}`,
        backgroundColor: alpha("#C08A2E", over ? 0.5 : active ? 0.28 : 0.12),
        ...(immersive && {
          transition: "left 420ms cubic-bezier(0.22, 1, 0.36, 1), top 420ms cubic-bezier(0.22, 1, 0.36, 1)",
          borderRadius: "50%",
          border: `1px solid ${over || active ? "#fff3ce" : "#eacb8a88"}`,
          backgroundColor: over || active ? "#efbf6a" : "#112d29b8",
          boxShadow: over || active ? "0 0 16px #ffca6588" : "none",
        }),
        pointerEvents: enabled ? "auto" : "none",
        cursor: tapable ? "pointer" : "default",
        touchAction: "manipulation",
        zIndex: 4,
        appearance: "none",
        WebkitAppearance: "none",
        color: "inherit",
        font: "inherit",
      }}
    >
      <Typography
        sx={{
          color: immersive && (over || active) ? "#30200c" : "#FBF5E9",
          fontSize: Math.max(11, Math.round(size * 0.42)),
          fontWeight: 800,
          lineHeight: 1,
          textAlign: "center",
        }}
      >
        {label}
      </Typography>
    </Box>
  );
}
