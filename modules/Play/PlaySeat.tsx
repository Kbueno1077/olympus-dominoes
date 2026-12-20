"use client";

import { TEAM_TINT } from "@/modules/Play/PlayChain";
import type { Seat } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";

type SeatPosition = "top" | "left" | "right" | "bottom";

type Props = {
  immersive?: boolean;
  seat: Seat;
  isTurn: boolean;
  /** This seat just passed. The name grows and turns red, the same way a turn grows it. */
  passed?: boolean;
  position: SeatPosition;
  /** Mobile stand densify (desktop unused when variant=chip). */
  compact?: boolean;
  /** Phone: corner pill instead of wooden stand. */
  variant?: "stand" | "chip";
  /** Dealt hand size. The stand stays this wide as tiles are played. */
  handSlots?: number;
  /** Anchor for bot tile fly-in (seat → board). */
  anchorRef?: (el: HTMLElement | null) => void;
};

/** Domino back — bone face you can count across the table. */
function TileBack({
  width,
  height,
}: {
  width: number;
  height: number;
}) {
  return (
    <Box
      aria-hidden
      sx={{
        width,
        height,
        flexShrink: 0,
        borderRadius: `${Math.max(2, Math.round(Math.min(width, height) * 0.14))}px`,
        background:
          "linear-gradient(152deg, #F6F0E2 0%, #E6D7BC 50%, #D0BC96 100%)",
        border: `1px solid ${alpha("#241D14", 0.4)}`,
        boxShadow: `inset 0 1px 0 ${alpha("#FFFDF8", 0.55)}, 0 1px 2px ${alpha("#000", 0.22)}`,
        position: "relative",
        "&::before": {
          content: '""',
          position: "absolute",
          left: "50%",
          top: "14%",
          bottom: "14%",
          width: 1,
          transform: "translateX(-50%)",
          backgroundColor: alpha("#241D14", 0.16),
        },
      }}
    />
  );
}

function SeatLabel({
  name,
  tint,
  isTurn,
  passed,
  compact,
}: {
  name: string;
  tint: string;
  isTurn: boolean;
  passed: boolean;
  compact?: boolean;
}) {
  const dot = passed ? "#A63328" : tint;
  return (
    <Stack
      direction="row"
      alignItems="center"
      spacing={0.35}
      sx={{ px: 0.2 }}
    >
      <Box
        aria-hidden
        sx={{
          width: compact ? 5 : 6,
          height: compact ? 5 : 6,
          borderRadius: "50%",
          backgroundColor: dot,
          flexShrink: 0,
          // Fixed ring — color only changes, no layout shift.
          boxShadow: isTurn && !passed
            ? `0 0 0 2px ${alpha(tint, 0.85)}, 0 0 6px ${alpha(tint, 0.55)}`
            : passed
              ? `0 0 0 2px ${alpha("#F4C7C2", 0.85)}`
              : `0 0 0 2px transparent`,
          animation: isTurn && !passed ? "seatTurnPulse 1.4s ease-in-out infinite" : "none",
          "@keyframes seatTurnPulse": {
            "0%, 100%": { opacity: 1 },
            "50%": { opacity: 0.55 },
          },
        }}
      />
      <Typography
        sx={{
          fontWeight: 700,
          fontSize: compact ? 9 : 12,
          color: passed ? "#82241B" : alpha("#241D14", 0.92),
          lineHeight: 1,
          whiteSpace: "nowrap",
          maxWidth: compact ? 52 : "none",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {name}
      </Typography>
    </Stack>
  );
}

/**
 * Seat stand facing the table — no CSS spin. Side seats are built vertical;
 * top/bottom stay horizontal. Chip variant is a corner tab for phones so the
 * baize keeps full width/height.
 */
function chipBorderRadius(position: SeatPosition): string {
  // Mild corners toward the baize; square the outer edge (away from the player).
  const r = 5;
  switch (position) {
    case "top":
      // Flat top (outer); rounded bottom toward the player / baize.
      return `0 0 ${r}px ${r}px`;
    case "bottom":
      // Flat bottom (outer); rounded top toward the baize.
      return `${r}px ${r}px 0 0`;
    case "left":
    case "right":
      // Sides are rotated ±90°; local bottom is the outer edge after transform.
      return `${r}px ${r}px 0 0`;
    default: {
      const _exhaustive: never = position;
      return _exhaustive;
    }
  }
}

/** Compact label for idle chips — "Bot 1" → "B1", "You" → "Y". */
function chipInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) {
    const word = parts[0];
    const letter = word.match(/[A-Za-zÀ-ÿ]/);
    const digit = word.match(/\d+/);
    if (letter && digit) return `${letter[0]}${digit[0]}`.toUpperCase();
    if (letter) return letter[0].toUpperCase();
    return word.slice(0, 2).toUpperCase();
  }
  return parts
    .map((part) => (/^\d+$/.test(part) ? part : part.charAt(0)))
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

export default function PlaySeat({
  immersive = false,
  seat,
  isTurn,
  passed = false,
  position,
  compact = false,
  variant = "stand",
  handSlots,
  anchorRef,
}: Props) {
  const { t } = useTranslation();
  const tint = TEAM_TINT[seat.team] ?? TEAM_TINT[1];
  const tiles = seat.hand.length;
  const slots = Math.max(handSlots ?? tiles, tiles, 1);
  const displayName = t(seat.name);
  const emphasized = isTurn || passed;
  const chipLabel = emphasized ? displayName : chipInitials(displayName);

  if (variant === "chip") {
    return (
      <Stack
        ref={anchorRef}
        direction="row"
        alignItems="center"
          spacing={emphasized ? 0.5 : 0.35}
        role="status"
        aria-label={`${displayName}, ${t("playTilesRemaining", { n: tiles })}${passed ? `, ${t("playPass")}` : isTurn ? ", turn" : ""}`}
        sx={{
          boxSizing: "border-box",
          width: emphasized ? 96 : "auto",
          minWidth: emphasized ? undefined : 48,
          maxWidth: emphasized ? 102 : 64,
          height: emphasized ? 26 : 22,
          px: emphasized ? 0.75 : 0.5,
          py: 0,
          borderRadius: chipBorderRadius(position),
          justifyContent: "flex-start",
          backgroundColor: passed
            ? alpha("#C77465", 0.55)
            : alpha("#FBF5E9", isTurn ? 0.98 : 0.72),
          border: `${emphasized ? 1.5 : 1}px solid ${
            passed ? "#A63328" : alpha(tint, isTurn ? 0.95 : 0.22)
          }`,
          boxShadow: passed
            ? `0 0 0 2px ${alpha("#A63328", 0.45)}, 0 2px 8px ${alpha("#000", 0.22)}`
            : isTurn
              ? `0 0 0 2px ${alpha(tint, 0.45)}, 0 2px 8px ${alpha("#000", 0.22)}`
              : "none",
          opacity: emphasized ? 1 : 0.5,
          ...(immersive && {
            width: "auto", maxWidth: 112, px: 1.2, height: 26,
            opacity: 1,
            backgroundColor: passed ? "#8a4036" : isTurn ? "#f2c47b" : "#18211c",
            border: `1px solid ${passed ? "#e07a6a" : "#b89251"}`,
            boxShadow: passed
              ? "0 0 14px #e07a6a99"
              : isTurn
                ? "0 0 14px #f6b85088"
                : "0 3px 6px #0005",
            "& .MuiTypography-root": {
              color: passed ? "#fff6f4" : isTurn ? "#241d14" : "#fff1d4",
              fontSize: 12,
            },
          }),
          transition:
            "width 160ms ease, max-width 160ms ease, height 160ms ease, box-shadow 160ms ease, border-color 160ms ease, opacity 160ms ease, background-color 160ms ease, padding 160ms ease",
        }}
      >
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: emphasized ? 11 : 10,
            letterSpacing: emphasized ? 0 : "0.02em",
            color: passed ? "#82241B" : alpha("#241D14", isTurn ? 0.95 : 0.8),
            lineHeight: 1,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            flex: emphasized ? 1 : "0 1 auto",
            minWidth: 0,
          }}
        >
          {immersive ? displayName : chipLabel}
        </Typography>
        <Typography
          sx={{
            fontWeight: 800,
            fontSize: emphasized ? 11 : 9,
            fontVariantNumeric: "tabular-nums",
            color: passed ? "#A63328" : alpha("#241D14", isTurn ? 0.55 : 0.45),
            lineHeight: 1,
            flexShrink: 0,
            minWidth: emphasized ? 14 : 10,
            textAlign: "right",
          }}
        >
          {tiles}
        </Typography>
      </Stack>
    );
  }

  const side = position === "left" || position === "right";
  const lipTowardTable =
    position === "top"
      ? "bottom"
      : position === "bottom"
        ? "bottom"
        : position === "left"
          ? "right"
          : "left";

  // Rivals (side): edge-on bones in a column.
  // Partner/top & bottom: upright bones, height-matched to that edge-on band
  // so the stand keeps the same outer dimensions.
  const edgeW = compact
    ? slots > 8
      ? 18
      : 20
    : slots > 8
      ? 27
      : 30;
  const edgeH = compact
    ? slots > 8
      ? 9
      : 10
    : slots > 8
      ? 14
      : 15;
  const backW = side ? edgeW : Math.max(6, Math.round(edgeH / 2));
  const backH = side ? edgeH : edgeH;
  const gap = compact ? 1 : side ? 3 : 2;
  /** Negative margin packs backs so height/width is real-smaller, not CSS scale. */
  const overlap = compact ? (side ? -5 : -3) : 0;
  const lip = compact ? 5 : 8;
  const woodPad = compact ? 0.35 : 0.55;
  const trayPadX = compact ? 0.35 : 0.55;
  const trayPadY = compact ? 0.4 : 0.6;

  const wood = {
    background: passed
      ? "#8A4036"
      : "linear-gradient(165deg, #9A7350 0%, #7A5638 42%, #5C4028 100%)",
    boxShadow: `0 2px 8px -3px ${alpha("#000", 0.45)}, inset 0 1px 0 ${alpha("#FBF5E9", 0.2)}`,
    transition: "background-color 160ms ease, background 160ms ease",
  } as const;

  const tray = {
    backgroundColor: passed
      ? alpha("#F4C7C2", 0.35)
      : alpha("#FBF5E9", isTurn ? 0.97 : 0.9),
    border: `${compact ? 1 : 1.5}px solid ${
      passed ? "#A63328" : alpha(tint, isTurn ? 0.9 : 0.28)
    }`,
    // Always reserve outer ring so turn highlight doesn't shift size.
    boxShadow: passed
      ? `0 0 0 1.5px ${alpha("#A63328", 0.45)}`
      : isTurn
        ? `0 0 0 1.5px ${alpha(tint, 0.35)}`
        : `0 0 0 1.5px transparent`,
    transition: "background-color 160ms ease, border-color 160ms ease, box-shadow 160ms ease",
  } as const;

  const lipSx =
    lipTowardTable === "bottom"
      ? {
          mt: compact ? 0.25 : 0.4,
          height: lip,
          width: "100%",
          borderRadius: `0 0 ${compact ? 3 : 5}px ${compact ? 3 : 5}px`,
        }
      : lipTowardTable === "right"
        ? {
            ml: compact ? 0.25 : 0.4,
            width: lip,
            alignSelf: "stretch",
            borderRadius: `0 ${compact ? 3 : 5}px ${compact ? 3 : 5}px 0`,
          }
        : {
            mr: compact ? 0.25 : 0.4,
            width: lip,
            alignSelf: "stretch",
            borderRadius: `${compact ? 3 : 5}px 0 0 ${compact ? 3 : 5}px`,
          };

  const tileList =
    tiles === 0 ? (
      <Typography
        sx={{
          fontSize: compact ? 9 : 10,
          fontWeight: 700,
          color: alpha("#241D14", 0.4),
          py: 0.35,
        }}
      >
        0
      </Typography>
    ) : (
      Array.from({ length: tiles }).map((_, i) => (
        <Box
          key={i}
          sx={{
            flexShrink: 0,
            mt: side && i > 0 ? `${overlap}px` : 0,
            ml: !side && i > 0 ? `${overlap}px` : 0,
          }}
        >
          <TileBack width={backW} height={backH} />
        </Box>
      ))
    );

  if (side) {
    return (
      <Stack
        ref={anchorRef}
        direction="row"
        alignItems="stretch"
        sx={{
          ...wood,
          borderRadius: compact ? 1 : 1.5,
          p: woodPad,
        }}
      >
        {lipTowardTable === "left" && (
          <Box
            sx={{
              ...lipSx,
              background:
                "linear-gradient(90deg, #4A3320 0%, #6B4A2D 40%, #A67B52 100%)",
              boxShadow: `inset 0 1px 0 ${alpha("#FBF5E9", 0.15)}`,
            }}
          />
        )}
        <Stack
          alignItems="center"
          spacing={compact ? 0.3 : 0.5}
          sx={{
            ...tray,
            borderRadius: compact ? 0.75 : 1,
            px: trayPadX,
            py: trayPadY,
            minWidth: backW + (compact ? 8 : 14),
          }}
        >
          <SeatLabel
            name={displayName}
            tint={tint}
            isTurn={isTurn}
            passed={passed}
            compact
          />
          <Stack
            direction="column"
            alignItems="center"
            spacing={overlap < 0 ? 0 : `${gap}px`}
            role="img"
            aria-label={t("playTilesRemaining", { n: tiles })}
            sx={{
              py: 0.1,
              minHeight: slots * backH + Math.max(0, slots - 1) * (overlap < 0 ? overlap : gap),
              maxHeight: compact ? 92 : { xs: 168, sm: 220 },
              overflowY: slots > (compact ? 10 : 8) ? "auto" : "visible",
              overscrollBehavior: "contain",
              justifyContent: "center",
            }}
          >
            {tileList}
          </Stack>
          <Typography
            sx={{
              fontSize: compact ? 9 : 11,
              fontWeight: 800,
              color: passed ? "#A63328" : alpha("#241D14", 0.55),
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}
          >
            {tiles}
          </Typography>
        </Stack>
        {lipTowardTable === "right" && (
          <Box
            sx={{
              ...lipSx,
              background:
                "linear-gradient(90deg, #A67B52 0%, #6B4A2D 60%, #4A3320 100%)",
              boxShadow: `inset 0 1px 0 ${alpha("#FBF5E9", 0.15)}`,
            }}
          />
        )}
      </Stack>
    );
  }

  const flipForTop = position === "top";

  return (
    <Box
      ref={anchorRef}
      sx={{
        ...wood,
        borderRadius: compact ? 1 : 1.5,
        p: woodPad,
        display: "flex",
        flexDirection: flipForTop ? "column-reverse" : "column",
      }}
    >
      <Stack
        alignItems="center"
        spacing={compact ? 0.3 : 0.5}
        sx={{
          ...tray,
          borderRadius: compact ? 0.75 : 1,
          px: trayPadX,
          py: trayPadY,
          // Match rival tray depth: tile height + same side padding.
          minHeight: backH + (compact ? 8 : 14),
        }}
      >
        <SeatLabel
          name={displayName}
          tint={tint}
          isTurn={isTurn}
          passed={passed}
          compact
        />
        <Stack
          direction="row"
          alignItems="center"
          spacing={overlap < 0 ? 0 : `${gap}px`}
          role="img"
          aria-label={t("playTilesRemaining", { n: tiles })}
          sx={{
            minHeight: backH,
            minWidth: slots * backW + Math.max(0, slots - 1) * (overlap < 0 ? overlap : gap),
            maxWidth: compact ? 168 : 220,
            overflowX: slots > (compact ? 10 : 8) ? "auto" : "visible",
            overscrollBehavior: "contain",
            justifyContent: "center",
          }}
        >
          {tileList}
        </Stack>
        <Typography
          sx={{
            fontSize: compact ? 9 : 11,
            fontWeight: 800,
            color: passed ? "#A63328" : alpha("#241D14", 0.55),
            fontVariantNumeric: "tabular-nums",
            lineHeight: 1,
          }}
        >
          {tiles}
        </Typography>
      </Stack>
      <Box
        sx={{
          ...lipSx,
          mt: flipForTop ? 0 : compact ? 0.25 : 0.4,
          mb: flipForTop ? (compact ? 0.25 : 0.4) : 0,
          background: flipForTop
            ? "linear-gradient(0deg, #A67B52 0%, #6B4A2D 60%, #4A3320 100%)"
            : "linear-gradient(180deg, #A67B52 0%, #6B4A2D 60%, #4A3320 100%)",
          boxShadow: `inset 0 1px 0 ${alpha("#FBF5E9", 0.18)}`,
          borderRadius: flipForTop
            ? `${compact ? 3 : 5}px ${compact ? 3 : 5}px 0 0`
            : `0 0 ${compact ? 3 : 5}px ${compact ? 3 : 5}px`,
        }}
      />
    </Box>
  );
}
