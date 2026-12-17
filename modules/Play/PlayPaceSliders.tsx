"use client";

import { useTranslation } from "@/i18n/useTranslation";
import {
  animLevelFromMs,
  animMsFromLevel,
  botLevelFromMs,
  botMsFromLevel,
  nearestPaceLevel,
  PACE_SPEEDS,
  type PaceSpeedLabelKey,
} from "@/modules/Play/paceLevels";
import AccessTimeOutlined from "@mui/icons-material/AccessTimeOutlined";
import FastForwardOutlined from "@mui/icons-material/FastForwardOutlined";
import HourglassBottomOutlined from "@mui/icons-material/HourglassBottomOutlined";
import type { SvgIconComponent } from "@mui/icons-material";
import { woodToggleRootSx } from "@/modules/Play/woodChrome";
import { Box, Stack, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material";
import { alpha, type Theme } from "@mui/material/styles";

export type PlayPaceSlidersProps = {
  wood?: boolean;
  botDelayMs: number;
  onBotDelay: (ms: number) => void;
  animMs: number;
  onAnimMs: (ms: number) => void;
};

const paceGroupSx = {
  display: "grid",
  width: "100%",
  gap: 1,
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  "& .MuiToggleButtonGroup-grouped": {
    "&:not(:first-of-type)": {
      marginLeft: 0,
      borderLeft: "1px solid",
      borderLeftColor: "divider",
    },
  },
  "& .MuiToggleButton-root": {
    width: "100%",
    minWidth: 0,
    minHeight: 76,
    px: 1,
    py: 1.25,
    textTransform: "none",
    fontWeight: 600,
    fontSize: 16,
    lineHeight: 1.2,
    border: "1px solid",
    borderColor: "divider",
    borderRadius: "14px !important",
    color: "text.primary",
    backgroundColor: "background.paper",
    WebkitTapHighlightColor: "transparent",
    "&:hover": {
      backgroundColor: (theme: Theme) => alpha(theme.palette.grey[600], 0.08),
    },
    "&.Mui-selected": {
      color: "text.primary",
      borderColor: "primary.main",
      backgroundColor: (theme: Theme) =>
        alpha(theme.palette.primary.main, 0.08),
      fontWeight: 700,
      "&:hover": {
        backgroundColor: (theme: Theme) =>
          alpha(theme.palette.primary.main, 0.12),
      },
    },
  },
} as const;

function paceIcon(key: PaceSpeedLabelKey): SvgIconComponent {
  switch (key) {
    case "playSpeedSlow":
      return HourglassBottomOutlined;
    case "playSpeedNormal":
      return AccessTimeOutlined;
    case "playSpeedFast":
      return FastForwardOutlined;
    default: {
      const _exhaustive: never = key;
      return _exhaustive;
    }
  }
}

function PaceChoices({
  label,
  level,
  onLevel,
  wood = false,
}: {
  label: string;
  level: number;
  onLevel: (level: number) => void;
  wood?: boolean;
}) {
  const { t } = useTranslation();
  const selected = nearestPaceLevel(level);

  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        variant="body2"
        sx={{ fontWeight: 700, color: wood ? "#fff6dc" : "text.primary", mb: 1 }}
      >
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        value={selected}
        aria-label={label}
        onChange={(_event, next) => {
          if (typeof next === "number") onLevel(next);
        }}
        sx={wood ? {
          ...paceGroupSx,
          "& .MuiToggleButton-root": {
            ...paceGroupSx["& .MuiToggleButton-root"],
            ...woodToggleRootSx,
          },
        } : paceGroupSx}
      >
        {PACE_SPEEDS.map((speed) => {
          const Icon = paceIcon(speed.labelKey);
          return (
            <ToggleButton key={speed.level} value={speed.level}>
              <Stack spacing={0.5} alignItems="center">
                <Icon sx={{ fontSize: 22 }} />
                <span>{t(speed.labelKey)}</span>
              </Stack>
            </ToggleButton>
          );
        })}
      </ToggleButtonGroup>
    </Box>
  );
}

/** Bot think + tile animation pace — shared by setup and the in-match drawer. */
export default function PlayPaceSliders({
  wood = false,
  botDelayMs,
  onBotDelay,
  animMs,
  onAnimMs,
}: PlayPaceSlidersProps) {
  const { t } = useTranslation();

  return (
    <Stack spacing={2}>
      <PaceChoices
        label={t("playBotSpeed")}
        wood={wood}
        level={botLevelFromMs(botDelayMs)}
        onLevel={(level) => onBotDelay(botMsFromLevel(level))}
      />
      <PaceChoices
        label={t("playAnimSpeed")}
        wood={wood}
        level={animLevelFromMs(animMs)}
        onLevel={(level) => onAnimMs(animMsFromLevel(level))}
      />
    </Stack>
  );
}
