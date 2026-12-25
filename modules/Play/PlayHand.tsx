"use client";

import DominoTile from "@/components/DominoTile";
import type { ChainSide, LegalMove, Tile } from "@/lib/play/types";
import { rackDisplayFaces } from "@/lib/play/tiles";
import { useTranslation } from "@/i18n/useTranslation";
import { Box, Typography, useMediaQuery } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";

export const DRAG_TILE_MIME = "application/x-olympus-tile";

type Props = {
  immersive?: boolean;
  coloredPips?: boolean;
  hand: Tile[];
  legal: LegalMove[];
  selectedId: string | null;
  /** Keyboard cursor. Outlined like a selection, without arming a play. */
  focusedId?: string | null;
  /** Tile currently out on the table for the waiting spin. */
  awayId?: string | null;
  disabled: boolean;
  /** Single / double tap. Parent decides select vs play. */
  onSelect: (tileId: string) => void;
  /** Pointer landed on this tile, so arrows continue from it. */
  onFocusTile?: (tileId: string) => void;
  /** Right-click, or a long press that stays inside the drag slop, opens the tile menu. */
  onTileMenu?: (tileId: string, x: number, y: number) => void;
  /** Drag start — select only; do not auto-play. */
  onArm?: (tileId: string) => void;
  /** Pointer drop onto board L·R / opening zones (`data-drop-side`). */
  onDropSide?: (side: ChainSide, tileId: string) => void;
  /**
   * Phone layout: smaller real tile/stand height (not CSS transform),
   * rack still spans full width.
   */
  compact?: boolean;
  onReorder?: (fromIndex: number, toIndex: number) => void;
  /**
   * Opening-hand slot count (e.g. 10 for double nine). Desktop stand width
   * hugs this many tiles; mobile stays full-bleed.
   */
  handSlots?: number;
  /** The tile row, used to place a pass knock just to its right. */
  anchorRef?: (el: HTMLDivElement | null) => void;
};

/** Rearrange / play: pixels before a press becomes a drag. Finger jitter stays inside this. */
const DRAG_THRESHOLD_PX = 12;
/** Touch jitter is wider than a mouse, and still counts as a still press. */
const TOUCH_DRAG_THRESHOLD_PX = 18;
/** Hold still this long to open the tile menu when there is no right-click. */
const LONG_PRESS_MS = 480;
/** iOS fires a follow-up click after a hold; ignore that tap so the menu stays. */
const MENU_CLICK_GUARD_MS = 500;
/** Ghost eases into the pocket, then the hand commits. */
const SETTLE_MS = 210;

const shoveSpring = {
  type: "spring" as const,
  stiffness: 520,
  damping: 28,
  mass: 0.68,
};

type Density = "desktop" | "portrait" | "landscape";

type PointerDrag = {
  tileId: string;
  top: number;
  bottom: number;
  x: number;
  y: number;
  pointerId: number;
  tilt: number;
  settling: boolean;
};

type HandTurn = { top: number; bottom: number; token: number };

function rackFaceSize(count: number, width: number, density: Density) {
  /** Shared bump for tile + stand height (lockstep — no CSS scale). */
  const bump = (face: number) => Math.round(face * 1.21);

  // Desktop stand hugs the opening hand — preferred face, not full-bleed shrink.
  if (density === "desktop") {
    return bump(count <= 0 ? 36 : 38);
  }

  if (count <= 0) {
    switch (density) {
      case "landscape":
        return bump(18);
      case "portrait":
        return bump(25);
      default: {
        const _exhaustive: never = density;
        return _exhaustive;
      }
    }
  }
  const pad = density === "landscape" ? 14 : 18;
  const usable = Math.max(100, width - pad);
  const raw = Math.floor(usable / count) - 1;
  // Face drives both tile and stand height — keep them in lockstep (no CSS scale).
  let max: number;
  let min: number;
  switch (density) {
    case "landscape":
      max = 20;
      min = 14;
      break;
    case "portrait":
      max = 26;
      min = 17;
      break;
    default: {
      const _exhaustive: never = density;
      return _exhaustive;
    }
  }
  return bump(Math.max(min, Math.min(max, raw)));
}

function dropSideAtPoint(x: number, y: number): ChainSide | null {
  const stack = document.elementsFromPoint(x, y);
  for (const node of stack) {
    if (!(node instanceof Element)) continue;
    const host = node.closest("[data-drop-side]");
    const side = host?.getAttribute("data-drop-side");
    if (side === "left" || side === "right") return side;
  }
  return null;
}

function clampIndex(index: number, max: number) {
  return Math.max(0, Math.min(max, index));
}

/**
 * Insert index among the tiles that stay on the rack.
 * `rowCenter` is the rack row's midpoint; the row is treated as if the
 * pocket is already open so the target does not chase the sliding tiles.
 */
function insertIndexFromPointer(
  clientX: number,
  rowCenter: number,
  others: number,
  face: number,
  gap: number
) {
  const cells = others + 1;
  const stride = face + gap;
  const width = cells * face + Math.max(0, cells - 1) * gap;
  const left = rowCenter - width / 2;
  if (stride <= 0) return 0;
  const rel = clientX - (left + face / 2);
  return clampIndex(Math.round(rel / stride), others);
}

function boneSx(immersive: boolean) {
  if (!immersive) return {};
  return {
    position: "relative",
    background: "linear-gradient(125deg, #fffcf4 25%, #f3e5cb)",
    boxShadow:
      "inset 1px 2px 2px #fff, inset -1px -2px 2px #d5bc98, 0 3px #aa8b65, 0 6px 5px #170d08",
    "&::after": {
      content: '""',
      position: "absolute",
      left: "50%",
      top: "50%",
      transform: "translate(-50%,-50%)",
      width: "17%",
      aspectRatio: 1,
      borderRadius: "50%",
      background:
        "radial-gradient(circle at 35% 28%, #fff3bd, #c48b32 54%, #573115 75%)",
    },
  };
}

/** Empty bone the held tile will drop into. */
function HandPocket({ face }: { face: number }) {
  const radius = Math.max(3, Math.round(face * 0.14));
  const divider = Math.max(1, Math.round(face * 0.06));
  return (
    <Box
      data-hand-slot=""
      aria-hidden
      sx={{
        width: face,
        height: face * 2,
        borderRadius: `${radius}px`,
        boxSizing: "border-box",
        position: "relative",
        background:
          "linear-gradient(165deg, rgba(255,253,248,0.88) 0%, rgba(243,226,196,0.62) 100%)",
        border: "2px solid rgba(255, 246, 220, 0.98)",
        boxShadow:
          "0 0 0 4px rgba(232, 176, 92, 0.42), 0 8px 16px rgba(0,0,0,0.28)",
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: "16%",
          right: "16%",
          top: "50%",
          height: divider,
          transform: "translateY(-50%)",
          borderRadius: 1,
          background: "rgba(36, 29, 20, 0.42)",
        }}
      />
    </Box>
  );
}

/**
 * Player rack: tiles stand close on a wooden lip, like a real mesa stand.
 * Mobile: full-bleed width. Desktop: width hugs the opening hand (handSlots).
 * Play: one tap rotates, a second tap plays, drag along the rack reorders,
 * drag onto L or R plays. Arrows move the keyboard cursor; space turns or plays.
 */
export default function PlayHand({
  immersive = false,
  coloredPips = false,
  hand,
  legal,
  selectedId,
  focusedId = null,
  awayId = null,
  disabled,
  onSelect,
  onFocusTile,
  onTileMenu,
  onArm,
  onDropSide,
  compact = false,
  onReorder,
  handSlots = 10,
  anchorRef,
}: Props) {
  const { t } = useTranslation();
  const shortLandscape = useMediaQuery(
    "(orientation: landscape) and (max-height: 520px)"
  );
  const density: Density = !compact
    ? "desktop"
    : shortLandscape
      ? "landscape"
      : "portrait";

  const playableIds = new Set(legal.map((m) => m.tileId));
  const reduceMotion = useReducedMotion();
  const [rackWidth, setRackWidth] = useState(360);
  const rackRef = useRef<HTMLDivElement | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);
  const pressRef = useRef<{
    tileId: string;
    startX: number;
    startY: number;
    dragging: boolean;
    lastX: number;
    startedAt: number;
    pointerId: number;
    pointerType: string;
    menuOpened: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const ignorePressUntil = useRef(0);
  const settlingRef = useRef(false);
  const settleTimer = useRef<number | null>(null);
  const menuTimer = useRef<number | null>(null);
  const handRef = useRef(hand);
  const insertRef = useRef<number | null>(null);
  const onReorderRef = useRef(onReorder);
  const flipRef = useRef(new Map<string, boolean>());
  const faceRef = useRef(new Map<string, { top: number; bottom: number }>());
  const turnTokenRef = useRef(0);
  const [turns, setTurns] = useState<Record<string, HandTurn>>({});
  const [pointerDrag, setPointerDrag] = useState<PointerDrag | null>(null);
  const [insertIndex, setInsertIndex] = useState<number | null>(null);
  const [optimisticIds, setOptimisticIds] = useState<string[] | null>(null);
  handRef.current = hand;
  insertRef.current = insertIndex;
  onReorderRef.current = onReorder;

  const clearPress = () => {
    pressRef.current = null;
  };

  const clearSettle = () => {
    if (settleTimer.current != null) {
      window.clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  };

  const clearMenuTimer = () => {
    if (menuTimer.current != null) {
      window.clearTimeout(menuTimer.current);
      menuTimer.current = null;
    }
  };

  const openTileMenu = (tileId: string, x: number, y: number) => {
    const press = pressRef.current;
    if (press && press.tileId === tileId) press.menuOpened = true;
    suppressClickRef.current = true;
    onFocusTile?.(tileId);
    onTileMenu?.(tileId, x, y);
  };

  const heldLongEnough = (press: { startedAt: number }) =>
    performance.now() - press.startedAt >= LONG_PRESS_MS;

  const dragSlop = (pointerType: string) =>
    pointerType === "touch" ? TOUCH_DRAG_THRESHOLD_PX : DRAG_THRESHOLD_PX;

  const releaseMenuPress = () => {
    ignorePressUntil.current = performance.now() + MENU_CLICK_GUARD_MS;
    suppressClickRef.current = true;
  };

  useEffect(() => {
    const el = rackRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect.width ?? 360;
      setRackWidth(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      clearSettle();
      clearMenuTimer();
    };
  }, []);

  useEffect(() => {
    if (!optimisticIds) return;
    const ids = hand.map((tile) => tile.id);
    const sameLength = ids.length === optimisticIds.length;
    const sameOrder = sameLength && ids.every((id, index) => id === optimisticIds[index]);
    if (!sameLength || sameOrder) setOptimisticIds(null);
  }, [hand, optimisticIds]);

  const tight = density !== "desktop";
  const landscape = density === "landscape";
  const tileGap = landscape ? 2 : tight ? 3 : immersive ? 6 : 2;
  const preferredFace = rackFaceSize(hand.length, rackWidth, density);
  const face = immersive && tight
    ? Math.min(preferredFace, Math.max(18, Math.floor((rackWidth - 10) / Math.max(1, hand.length)) - tileGap))
    : preferredFace;
  const lift = density === "landscape" ? 3 : density === "portrait" ? 5 : 8;
  const desktopSlots = Math.max(handSlots, hand.length, 1);
  const desktopRowWidth =
    desktopSlots * face + Math.max(0, desktopSlots - 1) * tileGap + 35;
  const stride = face + tileGap;
  const shove = reduceMotion ? { duration: 0 } : shoveSpring;
  const settleMs = reduceMotion ? 0 : SETTLE_MS;

  const restingHand = useMemo(() => {
    if (pointerDrag || !optimisticIds || optimisticIds.length !== hand.length) return hand;
    const byId = new Map(hand.map((tile) => [tile.id, tile]));
    const next: Tile[] = [];
    for (const id of optimisticIds) {
      const tile = byId.get(id);
      if (!tile) return hand;
      next.push(tile);
    }
    return next;
  }, [hand, optimisticIds, pointerDrag]);

  const dragId = pointerDrag?.tileId ?? null;
  const gapIndex = dragId ? insertIndex : null;
  const cellCount = dragId
    ? hand.length - (gapIndex == null ? 1 : 0)
    : restingHand.length;
  const rowWidth =
    cellCount <= 0 ? 0 : cellCount * face + Math.max(0, cellCount - 1) * tileGap;

  const rowCenter = () => {
    const row = rowRef.current?.getBoundingClientRect();
    if (!row) return null;
    return row.left + row.width / 2;
  };

  const overRack = (x: number, y: number) => {
    const rack = rackRef.current?.getBoundingClientRect();
    if (!rack) return false;
    return (
      x >= rack.left - 16 &&
      x <= rack.right + 16 &&
      y >= rack.top - face * 2.2 &&
      y <= rack.bottom + 28
    );
  };

  const indexAt = (clientX: number) => {
    const center = rowCenter();
    if (center == null) return 0;
    return insertIndexFromPointer(
      clientX,
      center,
      Math.max(0, handRef.current.length - 1),
      face,
      tileGap
    );
  };

  const slotCenter = (index: number) => {
    const row = rowRef.current?.getBoundingClientRect();
    if (!row) return null;
    const cells = handRef.current.length;
    const width = cells * face + Math.max(0, cells - 1) * tileGap;
    const left = row.left + row.width / 2 - width / 2;
    return {
      x: left + index * stride + face / 2,
      y: row.bottom - face,
    };
  };

  const xOf = (tileId: string) => {
    if (!dragId || !pointerDrag) {
      const index = restingHand.findIndex((tile) => tile.id === tileId);
      return Math.max(0, index) * stride;
    }
    if (tileId === dragId) return (gapIndex ?? 0) * stride;
    const others = hand.filter((tile) => tile.id !== dragId);
    let index = others.findIndex((tile) => tile.id === tileId);
    if (index < 0) return 0;
    if (gapIndex != null && index >= gapIndex) index += 1;
    return index * stride;
  };

  const rememberGap = (next: number | null) => {
    insertRef.current = next;
    setInsertIndex(next);
  };

  const finishDrag = (
    clientX: number,
    clientY: number,
    tileId: string,
    wasDragging: boolean
  ) => {
    clearSettle();
    clearPress();
    if (!wasDragging) {
      setPointerDrag(null);
      rememberGap(null);
      return;
    }

    const side = dropSideAtPoint(clientX, clientY);
    if (side && onDropSide && !disabled && playableIds.has(tileId)) {
      settlingRef.current = false;
      setPointerDrag(null);
      rememberGap(null);
      onDropSide(side, tileId);
      return;
    }

    const rackHit = overRack(clientX, clientY);
    const from = handRef.current.findIndex((tile) => tile.id === tileId);
    const to = rackHit ? (insertRef.current ?? indexAt(clientX)) : from;
    const spot = to >= 0 ? slotCenter(to) : null;
    if (rackHit) rememberGap(to);
    else if (from >= 0) rememberGap(from);

    settlingRef.current = true;
    setPointerDrag((current) =>
      current && current.tileId === tileId
        ? {
            ...current,
            x: spot?.x ?? clientX,
            y: spot?.y ?? clientY,
            tilt: 0,
            settling: true,
          }
        : current
    );

    clearSettle();
    settleTimer.current = window.setTimeout(() => {
      settleTimer.current = null;
      settlingRef.current = false;
      setPointerDrag(null);
      rememberGap(null);
      if (!rackHit || from < 0 || to < 0) return;
      const ids = handRef.current.map((tile) => tile.id);
      const next = ids.filter((id) => id !== tileId);
      next.splice(clampIndex(to, next.length), 0, tileId);
      setOptimisticIds(next);
      onReorderRef.current?.(from, to);
    }, settleMs);
  };

  const justTurned: Record<string, HandTurn> = {};
  for (const tile of hand) {
    const flipped = !!tile.rackFlip;
    const facesNow = rackDisplayFaces(tile);
    const prev = flipRef.current.get(tile.id);
    if (prev === undefined) {
      flipRef.current.set(tile.id, flipped);
      faceRef.current.set(tile.id, facesNow);
      continue;
    }
    if (prev === flipped) continue;
    const previousFaces = faceRef.current.get(tile.id) ?? facesNow;
    flipRef.current.set(tile.id, flipped);
    faceRef.current.set(tile.id, facesNow);
    if (reduceMotion) continue;
    turnTokenRef.current += 1;
    justTurned[tile.id] = {
      top: previousFaces.top,
      bottom: previousFaces.bottom,
      token: turnTokenRef.current,
    };
  }
  if (Object.keys(justTurned).length > 0) {
    setTurns((current) => ({ ...current, ...justTurned }));
  }
  const activeTurns = { ...turns, ...justTurned };

  const finishTurn = (tileId: string, token: number) => {
    setTurns((current) => {
      const entry = current[tileId];
      if (!entry || entry.token !== token) return current;
      const next = { ...current };
      delete next[tileId];
      return next;
    });
  };

  const turnSpring = { type: "spring" as const, stiffness: 520, damping: 32, mass: 0.45 };

  return (
    <Box
      ref={(el: HTMLDivElement | null) => {
        rackRef.current = el;
      }}
      sx={{
        position: "relative",
        zIndex: selectedId || focusedId || pointerDrag ? 30 : 1,
        width: density === "desktop" ? "fit-content" : "100%",
        maxWidth: "100%",
        mx: density === "desktop" ? "auto" : 0,
        borderRadius: landscape
          ? "6px 6px 4px 4px"
          : tight
            ? "8px 8px 6px 6px"
            : "10px 10px 8px 8px",
        background:
          "linear-gradient(180deg, #9A7350 0%, #7A5638 38%, #5C4028 100%)",
        boxShadow: (theme) =>
          `0 8px 22px -12px ${alpha(theme.palette.common.black, 0.5)}, inset 0 1px 0 ${alpha("#FBF5E9", 0.22)}`,
        px: landscape ? 0.35 : tight ? 0.45 : { xs: 0.6, sm: 1 },
        pt: landscape ? 0.3 : tight ? 0.45 : { xs: 0.75, sm: 0.9 },
        pb: landscape ? 0.2 : tight ? 0.3 : { xs: 0.55, sm: 0.7 },
        ...(immersive && {
          background: "linear-gradient(#825037, #47271b 35%, #2d170f 88%, #754329)",
          border: "1px solid #a57b40",
        }),
      }}
    >
      <Box
        sx={{
          position: "relative",
          borderRadius: landscape ? 0.5 : tight ? 0.75 : 1,
          background: `linear-gradient(180deg, ${alpha("#2A1C12", 0.35)} 0%, ${alpha("#1A120C", 0.5)} 100%)`,
          boxShadow: `inset 0 2px 6px ${alpha("#000", 0.35)}`,
          px: landscape ? 0.2 : tight ? 0.3 : 0.4,
          pt: (landscape ? 0.2 : tight ? 0.3 : 0.55) + lift / 8,
          pb: landscape ? 0.15 : tight ? 0.25 : 0.45,
          minHeight: face * 2 + lift + (landscape ? 3 : tight ? 5 : 10),
          ...(density === "desktop" ? { width: desktopRowWidth } : null),
          display: "flex",
          alignItems: "flex-end",
          justifyContent: immersive ? "safe center" : "center",
          overflow: "visible",
        }}
      >
        {hand.length === 0 ? (
          <Typography
            sx={{
              fontSize: tight ? 10 : 11,
              fontWeight: 700,
              color: alpha("#FBF5E9", 0.45),
              py: 0.5,
            }}
          >
            {t("playEmptyHand")}
          </Typography>
        ) : (
          <motion.div
            ref={(el: HTMLDivElement | null) => {
              rowRef.current = el;
              anchorRef?.(el);
            }}
            initial={false}
            animate={{ width: rowWidth }}
            transition={shove}
            style={{
              position: "relative",
              height: face * 2,
              flexShrink: 0,
            }}
          >
            {gapIndex != null && (
              <motion.div
                key="hand-pocket"
                initial={{ opacity: 0, scale: 0.92, left: gapIndex * stride }}
                animate={{ opacity: 1, scale: 1, left: gapIndex * stride }}
                transition={shove}
                style={{
                  position: "absolute",
                  bottom: 0,
                  zIndex: 1,
                  pointerEvents: "none",
                }}
              >
                <HandPocket face={face} />
              </motion.div>
            )}
            {hand.map((tile) => {
              const canPlay = playableIds.has(tile.id);
              const selected = selectedId === tile.id;
              const focused = focusedId === tile.id;
              const marked = selected || focused;
              const ghosting = pointerDrag?.tileId === tile.id || awayId === tile.id;
              const faces = rackDisplayFaces(tile);
              return (
                <motion.div
                  key={tile.id}
                  initial={false}
                  animate={{
                    left: xOf(tile.id),
                    y: marked && !ghosting ? -lift : 0,
                    opacity: ghosting ? 0 : 1,
                  }}
                  transition={{
                    left: shove,
                    y: shove,
                    opacity: { duration: ghosting ? 0.08 : 0 },
                  }}
                  style={{
                    position: "absolute",
                    bottom: 0,
                    zIndex: ghosting ? 0 : activeTurns[tile.id] ? 6 : marked ? 4 : 2,
                  }}
                >
                  <Box
                    component="button"
                    type="button"
                    draggable={false}
                    onClick={() => {
                      if (suppressClickRef.current) {
                        suppressClickRef.current = false;
                        return;
                      }
                      onFocusTile?.(tile.id);
                      onSelect(tile.id);
                    }}
                    onContextMenu={(event) => {
                      event.preventDefault();
                      clearMenuTimer();
                      const press = pressRef.current;
                      if (press?.dragging) return;
                      openTileMenu(tile.id, event.clientX, event.clientY);
                    }}
                    onPointerDown={(event) => {
                      if (settlingRef.current || event.button !== 0) return;
                      if (performance.now() < ignorePressUntil.current) return;
                      suppressClickRef.current = false;
                      clearMenuTimer();
                      try {
                        event.currentTarget.setPointerCapture(event.pointerId);
                      } catch {
                        /* synthetic or already released */
                      }
                      pressRef.current = {
                        tileId: tile.id,
                        startX: event.clientX,
                        startY: event.clientY,
                        lastX: event.clientX,
                        dragging: false,
                        startedAt: performance.now(),
                        pointerId: event.pointerId,
                        pointerType: event.pointerType,
                        menuOpened: false,
                      };
                      menuTimer.current = window.setTimeout(() => {
                        menuTimer.current = null;
                        const press = pressRef.current;
                        if (!press || press.tileId !== tile.id || press.dragging || press.menuOpened) {
                          return;
                        }
                        openTileMenu(tile.id, press.startX, press.startY);
                      }, LONG_PRESS_MS);
                    }}
                    onPointerMove={(event) => {
                      const press = pressRef.current;
                      if (!press || press.tileId !== tile.id || settlingRef.current) return;
                      const dist = Math.hypot(
                        event.clientX - press.startX,
                        event.clientY - press.startY
                      );
                      if (!press.dragging && dist < dragSlop(press.pointerType)) return;
                      if (press.menuOpened) return;
                      clearMenuTimer();
                      if (!press.dragging) {
                        press.dragging = true;
                        suppressClickRef.current = true;
                        if (canPlay) onArm?.(tile.id);
                      }
                      const tilt = Math.max(
                        -12,
                        Math.min(12, (event.clientX - press.lastX) * 0.55)
                      );
                      press.lastX = event.clientX;
                      const playingSide = dropSideAtPoint(event.clientX, event.clientY);
                      const onRack = !playingSide && overRack(event.clientX, event.clientY);
                      rememberGap(onRack ? indexAt(event.clientX) : null);
                      setPointerDrag({
                        tileId: tile.id,
                        top: faces.top,
                        bottom: faces.bottom,
                        x: event.clientX,
                        y: event.clientY,
                        pointerId: event.pointerId,
                        tilt,
                        settling: false,
                      });
                    }}
                    onPointerUp={(event) => {
                      const press = pressRef.current;
                      if (!press || press.tileId !== tile.id) return;
                      clearMenuTimer();
                      if (!press.dragging && !press.menuOpened && heldLongEnough(press)) {
                        openTileMenu(tile.id, press.startX, press.startY);
                      }
                      if (press.menuOpened) releaseMenuPress();
                      finishDrag(
                        event.clientX,
                        event.clientY,
                        tile.id,
                        press.dragging
                      );
                      try {
                        event.currentTarget.releasePointerCapture(
                          event.pointerId
                        );
                      } catch {
                        /* already released */
                      }
                    }}
                    onPointerCancel={() => {
                      clearMenuTimer();
                      const press = pressRef.current;
                      if (!press || press.tileId !== tile.id || settlingRef.current) return;
                      if (!press.dragging) {
                        if (!press.menuOpened && heldLongEnough(press)) {
                          openTileMenu(tile.id, press.startX, press.startY);
                        }
                        if (press.menuOpened) releaseMenuPress();
                        clearPress();
                        setPointerDrag(null);
                        rememberGap(null);
                        return;
                      }
                      const from = handRef.current.findIndex((item) => item.id === press.tileId);
                      clearPress();
                      if (from < 0) {
                        setPointerDrag(null);
                        rememberGap(null);
                        return;
                      }
                      rememberGap(from);
                      const spot = slotCenter(from);
                      settlingRef.current = true;
                      setPointerDrag((current) =>
                        current
                          ? {
                              ...current,
                              x: spot?.x ?? current.x,
                              y: spot?.y ?? current.y,
                              tilt: 0,
                              settling: true,
                            }
                          : current
                      );
                      clearSettle();
                      settleTimer.current = window.setTimeout(() => {
                        settleTimer.current = null;
                        settlingRef.current = false;
                        setPointerDrag(null);
                        rememberGap(null);
                      }, settleMs);
                    }}
                    aria-label={`${t("playTileAria", { a: tile.a, b: tile.b })}, ${t("playRearrangeDrag")}, ${t("playFlipTileHint")}, ${t("playKeyboardHint")}${
                      canPlay ? t("playTilePlayable") : ""
                    }`}
                    data-hand-tile={tile.id}
                    sx={{
                      p: 0,
                      m: 0,
                      border: "none",
                      background: "transparent",
                      cursor: "grab",
                      opacity: canPlay || disabled ? 1 : 0.72,
                      filter: marked
                        ? `drop-shadow(0 5px 7px ${alpha("#B4542F", 0.45)})`
                        : `drop-shadow(0 2px 3px ${alpha("#000", 0.35)})`,
                      outline: marked && !ghosting
                        ? `2px solid ${immersive ? "#ffd479" : alpha("#B4542F", 0.9)}`
                        : "1.5px solid transparent",
                      outlineOffset: 1,
                      borderRadius: 1,
                      lineHeight: 0,
                      touchAction: "none",
                      WebkitTouchCallout: "none",
                      WebkitUserSelect: "none",
                      userSelect: "none",
                      "&:active": {
                        cursor: "grabbing",
                      },
                    }}
                  >
                    {activeTurns[tile.id] ? (
                      <motion.div
                        key={activeTurns[tile.id].token}
                        initial={{ rotate: 0 }}
                        animate={{ rotate: 180 }}
                        transition={{ rotate: turnSpring }}
                        onAnimationComplete={() => finishTurn(tile.id, activeTurns[tile.id].token)}
                        style={{ transformOrigin: "50% 50%", lineHeight: 0 }}
                      >
                        <DominoTile
                          top={activeTurns[tile.id].top}
                          bottom={activeTurns[tile.id].bottom}
                          size={face}
                          highContrast
                          coloredPips={coloredPips}
                          sx={boneSx(immersive)}
                        />
                      </motion.div>
                    ) : (
                      <DominoTile
                        top={faces.top}
                        bottom={faces.bottom}
                        size={face}
                        highContrast
                        coloredPips={coloredPips}
                        sx={boneSx(immersive)}
                      />
                    )}
                  </Box>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </Box>
      <Box
        sx={{
          mt: landscape ? 0.15 : tight ? 0.2 : 0.4,
          height: landscape ? 3 : tight ? 4 : 7,
          borderRadius: landscape
            ? "0 0 3px 3px"
            : tight
              ? "0 0 4px 4px"
              : "0 0 5px 5px",
          background:
            "linear-gradient(180deg, #A67B52 0%, #6B4A2D 55%, #4A3320 100%)",
          boxShadow: `inset 0 1px 0 ${alpha("#FBF5E9", 0.2)}`,
        }}
      />

      {pointerDrag && (
        <motion.div
          initial={false}
          animate={{
            left: pointerDrag.x,
            top: pointerDrag.y,
            x: "-50%",
            y: pointerDrag.settling ? "-50%" : "-72%",
            rotate: pointerDrag.settling ? 0 : pointerDrag.tilt,
            scale: pointerDrag.settling ? 1 : 1.04,
          }}
          transition={
            pointerDrag.settling
              ? { duration: settleMs / 1000, ease: [0.22, 0.9, 0.3, 1] }
              : {
                  left: { duration: 0 },
                  top: { duration: 0 },
                  x: { duration: 0 },
                  y: { duration: 0 },
                  rotate: { duration: 0.08 },
                  scale: { duration: 0.08 },
                }
          }
          style={{
            position: "fixed",
            zIndex: 1400,
            pointerEvents: "none",
            filter: `drop-shadow(0 10px 16px ${alpha("#000", 0.5)})`,
          }}
        >
          <DominoTile
            top={pointerDrag.top}
            bottom={pointerDrag.bottom}
            size={face}
            highContrast
            coloredPips={coloredPips}
            sx={boneSx(immersive)}
          />
        </motion.div>
      )}
    </Box>
  );
}
