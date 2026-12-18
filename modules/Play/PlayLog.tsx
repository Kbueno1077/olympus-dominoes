"use client";

import type { GameLogEntry } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import { woodMute } from "@/modules/Play/woodChrome";
import { Box, Button, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import { useEffect, useRef } from "react";

const LEVEL_COLOR: Record<GameLogEntry["level"], string> = {
  info: "#5F5341",
  play: "#1F6B58",
  bot: "#3D6C8C",
  warn: "#B4542F",
  win: "#C08A2E",
};

const WOOD_LEVEL_COLOR: Record<GameLogEntry["level"], string> = {
  info: "#efe1bf",
  play: "#8ed4c2",
  bot: "#9ec4dc",
  warn: "#f0b09a",
  win: "#f3d48a",
};

type Props = {
  logs: GameLogEntry[];
  open: boolean;
  onToggle: () => void;
  /** Dark walnut panel so the log stays readable inside the 3D settings drawer. */
  wood?: boolean;
};

export default function PlayLog({ logs, open, onToggle, wood = false }: Props) {
  const { t } = useTranslation();
  const endRef = useRef<HTMLDivElement | null>(null);
  const levelColor = wood ? WOOD_LEVEL_COLOR : LEVEL_COLOR;

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs, open]);

  return (
    <Box
      sx={{
        borderRadius: 2,
        border: wood
          ? "1px solid #8a6238"
          : (theme) => `1px solid ${alpha(theme.palette.grey[600], 0.22)}`,
        backgroundColor: wood ? "#1c110e" : alpha("#FDF8EE", 0.92),
        color: wood ? "#fff6dc" : "text.primary",
        overflow: "hidden",
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        justifyContent="space-between"
        sx={{
          px: 1.5,
          py: 1,
          borderBottom: open
            ? wood
              ? "1px solid #6b4428"
              : (theme) => `1px solid ${alpha(theme.palette.grey[600], 0.16)}`
            : "none",
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: "inherit" }}>
          {t("playDebugLog")}
        </Typography>
        <Button
          size="small"
          onClick={onToggle}
          sx={{
            minWidth: 0,
            px: 1.25,
            color: wood ? "#1c110e" : "primary.main",
            ...(wood && {
              backgroundColor: "#e8c27a",
              "&:hover": { backgroundColor: "#f3d7a0" },
            }),
          }}
        >
          {open ? t("playHide") : t("playShow")}
        </Button>
      </Stack>

      {open && (
        <Box
          sx={{
            maxHeight: { xs: 140, sm: 220 },
            overflowY: "auto",
            WebkitOverflowScrolling: "touch",
            px: 1.5,
            py: 1,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 12,
            lineHeight: 1.45,
          }}
        >
          {logs.length === 0 && (
            <Typography variant="caption" sx={{ color: wood ? woodMute : "text.secondary" }}>
              {t("playNoEvents")}
            </Typography>
          )}
          {logs.map((entry) => (
            <Box key={entry.id} sx={{ mb: 0.85 }}>
              <Box
                component="span"
                sx={{
                  color: levelColor[entry.level],
                  fontWeight: 700,
                  textTransform: "uppercase",
                  fontSize: 10,
                  letterSpacing: "0.06em",
                  mr: 1,
                }}
              >
                {entry.level}
              </Box>
              <Box component="span" sx={{ color: wood ? "#fff6dc" : "text.primary" }}>
                {entry.message}
              </Box>
              {entry.detail && (
                <Box sx={{ color: wood ? woodMute : "text.secondary", pl: 0.5, mt: 0.15 }}>
                  └ {entry.detail}
                </Box>
              )}
            </Box>
          ))}
          <div ref={endRef} />
        </Box>
      )}
    </Box>
  );
}
