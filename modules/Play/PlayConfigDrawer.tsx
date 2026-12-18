"use client";

import { LANGUAGES } from "@/i18n/translations";
import { useTranslation } from "@/i18n/useTranslation";
import type { BotBrainId } from "@/lib/play/botBrain";
import type { GameLogEntry } from "@/lib/play/types";
import PlayLog from "@/modules/Play/PlayLog";
import PlayPaceSliders from "@/modules/Play/PlayPaceSliders";
import {
  animLevelFromMs,
  botLevelFromMs,
  paceSpeedLabelKey,
} from "@/modules/Play/paceLevels";
import { pressableRowSx, pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import FeltCanvas from "@/modules/Play/three/FeltCanvas";
import { FELTS, type TableFelt } from "@/modules/Play/three/felt";
import TileBackCanvas from "@/modules/Play/three/TileBackCanvas";
import { TILE_BACKS, type TileBack } from "@/modules/Play/three/tileBack";
import { woodBrass, woodMute, woodPaperSx, woodSectionSx } from "@/modules/Play/woodChrome";
import CheckOutlined from "@mui/icons-material/CheckOutlined";
import CloseIcon from "@mui/icons-material/Close";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import PaletteOutlined from "@mui/icons-material/PaletteOutlined";
import ReceiptLongOutlined from "@mui/icons-material/ReceiptLongOutlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import SpeedOutlined from "@mui/icons-material/SpeedOutlined";
import TranslateOutlined from "@mui/icons-material/TranslateOutlined";
import VolumeOffOutlined from "@mui/icons-material/VolumeOffOutlined";
import VolumeUpOutlined from "@mui/icons-material/VolumeUpOutlined";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Drawer,
  IconButton,
  List,
  Switch,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { ReactNode } from "react";
import {
  useEffect,
  useMemo,
  useState,
  type SyntheticEvent,
} from "react";

export type PlayPaceControls = {
  botDelayMs: number;
  onBotDelay: (ms: number) => void;
  animMs: number;
  onAnimMs: (ms: number) => void;
};

export type PlayBotBrainControls = {
  id: BotBrainId;
  onChange: (id: BotBrainId) => void;
  /** True once a match has started — brain locked until setup again. */
  locked?: boolean;
};

export type PlayDebugLogControls = {
  logs: GameLogEntry[];
  open: boolean;
  onToggle: () => void;
};

/** Wide screens only. Hides the other hands so the table can use that space. */
export type PlayWideTableControls = {
  hideOtherHands: boolean;
  onChange: (next: boolean) => void;
};

type Props = {
  open: boolean;
  onClose: () => void;
  /** Bot think + animation. */
  pace?: PlayPaceControls | null;
  /** Bot difficulty — locked once a match is underway. */
  botBrain?: PlayBotBrainControls | null;
  /** Hand event log — only while a match is in progress. */
  debugLog?: PlayDebugLogControls | null;
  /** Present only while the wide table is on screen. */
  wideTable?: PlayWideTableControls | null;
  sound?: { enabled: boolean; onChange: (enabled: boolean) => void };
  felt?: { value: TableFelt; onChange: (value: TableFelt) => void };
  tileBack?: { value: TileBack; onChange: (value: TileBack) => void };
  coloredPips?: { enabled: boolean; onChange: (enabled: boolean) => void };
  /** Dark walnut chrome for Play with Bots 3D. */
  wood?: boolean;
};

type ConfigSection = "style" | "pace" | "difficulty" | "debug" | "language";

function FeltChoices({ value, onChange }: NonNullable<Props["felt"]>) {
  const { t } = useTranslation();
  return (
    <Box
      role="group"
      aria-label={t("playTableFelt")}
      sx={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 1 }}
    >
      {(Object.keys(FELTS) as TableFelt[]).map((id) => {
        const selected = id === value;
        return (
          <Box
            component="button"
            type="button"
            key={id}
            aria-pressed={selected}
            onPointerDown={tapFeedback}
            onClick={() => onChange(id)}
            sx={{
              ...pressableSx,
              gridColumn: id === "flag" || id === "map" ? "span 3" : "span 2",
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              p: "3px",
              borderRadius: "9px",
              border: "1px solid",
              borderColor: selected ? woodBrass : "#85603c",
              bgcolor: selected ? woodBrass : "#1c110e",
              color: selected ? "#1c110e" : woodMute,
              "&:hover": { borderColor: "#ffe0a3" },
              "&:focus-visible": { outline: "2px solid #fff6dc", outlineOffset: 2 },
            }}
          >
            <Box component="span" sx={{ width: "100%", aspectRatio: "16 / 9", borderRadius: "6px", overflow: "hidden" }}>
              <FeltCanvas felt={id} />
            </Box>
            <Typography component="span" variant="caption" sx={{ fontWeight: 700, py: 0.5, lineHeight: 1.3 }}>
              {t(FELTS[id].label)}
            </Typography>
            {selected && (
              <CheckOutlined
                sx={{
                  position: "absolute", right: 6, top: 6, p: "2px",
                  fontSize: 18, borderRadius: "50%", bgcolor: woodBrass,
                }}
              />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

function BackChoices({ value, onChange }: NonNullable<Props["tileBack"]>) {
  const { t } = useTranslation();
  return (
    <Box
      role="group"
      aria-label={t("playTileBacks")}
      sx={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 1 }}
    >
      {(Object.keys(TILE_BACKS) as TileBack[]).map((id) => {
        const selected = id === value;
        return (
          <Box
            component="button"
            type="button"
            key={id}
            aria-pressed={selected}
            onPointerDown={tapFeedback}
            onClick={() => onChange(id)}
            sx={{
              ...pressableSx,
              position: "relative",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              cursor: "pointer",
              p: "3px",
              borderRadius: "9px",
              border: "1px solid",
              borderColor: selected ? woodBrass : "#85603c",
              bgcolor: selected ? woodBrass : "#1c110e",
              color: selected ? "#1c110e" : woodMute,
              "&:hover": { borderColor: "#ffe0a3" },
              "&:focus-visible": { outline: "2px solid #fff6dc", outlineOffset: 2 },
            }}
          >
            <Box
              component="span"
              sx={{
                width: "70%",
                aspectRatio: "1 / 2",
                borderRadius: "4px",
                overflow: "hidden",
                boxShadow: "0 2px 4px #0006",
              }}
            >
              <TileBackCanvas back={id} />
            </Box>
            <Typography component="span" variant="caption" sx={{ fontWeight: 700, py: 0.5, lineHeight: 1.2 }}>
              {t(TILE_BACKS[id].label)}
            </Typography>
            {selected && (
              <CheckOutlined
                sx={{
                  position: "absolute", right: 4, top: 4, p: "1px",
                  fontSize: 16, borderRadius: "50%", bgcolor: woodBrass,
                }}
              />
            )}
          </Box>
        );
      })}
    </Box>
  );
}

function SectionHeading({
  icon,
  title,
  caption,
  wood = false,
}: {
  icon: ReactNode;
  title: string;
  caption?: string;
  wood?: boolean;
}) {
  return (
    <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
      <Box
        sx={{
          color: wood ? "#e8c27a" : "primary.main",
          display: "flex",
          flexShrink: 0,
          "& .MuiSvgIcon-root": { fontSize: 20 },
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        {caption ? (
          <Typography variant="caption" sx={{ color: wood ? woodMute : "text.secondary" }}>
            {caption}
          </Typography>
        ) : null}
      </Box>
    </Stack>
  );
}

const accordionSx = {
  before: {
    boxShadow: "none",
    border: "1px solid",
    borderColor: "divider",
    borderRadius: "12px !important",
    overflow: "hidden",
    bgcolor: "background.paper",
    "&:before": { display: "none" },
    "&.Mui-expanded": { margin: 0 },
  },
  summary: {
    minHeight: 48,
    px: 1.5,
    "&.Mui-expanded": { minHeight: 48 },
    "& .MuiAccordionSummary-content": {
      my: 1,
      "&.Mui-expanded": { my: 1 },
    },
  },
  details: {
    px: 1.5,
    pt: 0,
    pb: 1.75,
  },
} as const;

/**
 * Play table settings: pace, difficulty, site nav, and language.
 */
export default function PlayConfigDrawer({
  open,
  onClose,
  pace = null,
  botBrain = null,
  debugLog = null,
  wideTable = null,
  sound,
  felt,
  tileBack,
  coloredPips,
  wood = false,
}: Props) {
  const { t, language, setLanguage } = useTranslation() as {
    t: (key: string, values?: Record<string, string | number>) => string;
    language: string;
    setLanguage: (code: string) => void;
  };
  const defaultSection: ConfigSection = pace
    ? "pace"
    : botBrain
      ? "difficulty"
      : "language";
  const [expanded, setExpanded] = useState<ConfigSection | false>(defaultSection);

  useEffect(() => {
    if (!open) return;
    setExpanded(defaultSection);
  }, [open, defaultSection]);

  const difficultyOptions = useMemo(
    () =>
      [
        {
          id: "pimc" as const,
          label: t("playBotBrainPimc"),
        },
        {
          id: "table_sense" as const,
          label: t("playBotBrainTableSense"),
        },
      ] satisfies { id: BotBrainId; label: string }[],
    [t]
  );

  const selectedDifficulty = difficultyOptions.find(
    (option) => option.id === botBrain?.id
  );

  const handleSection =
    (section: ConfigSection) =>
    (_event: SyntheticEvent, isExpanded: boolean) => {
      setExpanded(isExpanded ? section : false);
    };

  const languageName =
    LANGUAGES.find((entry) => entry.code === language)?.name ?? language;
  const panelSx = wood
    ? {
        ...accordionSx.before,
        ...woodSectionSx,
        flexShrink: 0,
        "& .MuiAccordionSummary-expandIconWrapper": { color: "#e8c27a" },
      }
    : accordionSx.before;

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 400 },
          maxWidth: "100%",
          height: "100dvh",
          maxHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          ...(wood ? woodPaperSx : { backgroundColor: "background.paper" }),
        },
      }}
    >
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={1}
        sx={{
          flexShrink: 0,
          px: { xs: 2, sm: 2.5 },
          pt: { xs: 1.5, sm: 2.5 },
          pb: 1.25,
          borderBottom: "1px solid",
          borderColor: wood ? "#966534" : "divider",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="h5"
            sx={{ mb: 0.25, fontSize: { xs: 18, sm: undefined } }}
          >
            {t("playConfigTitle")}
          </Typography>
          <Typography variant="body2" sx={{ color: wood ? woodMute : "text.secondary" }}>
            {t("playConfigSubtitle")}
          </Typography>
        </Box>
        <Tooltip title={t("playCloseConfig")}>
          <IconButton
            onPointerDown={tapFeedback}
            onClick={onClose}
            aria-label={t("playCloseConfig")}
            sx={{ ...pressableSx, flexShrink: 0, ...(wood && { color: "#fff6dc" }) }}
          >
            <CloseIcon />
          </IconButton>
        </Tooltip>
      </Stack>

      <Box
        sx={{
          flex: "1 1 auto",
          minHeight: 0,
          overflowX: "hidden",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          overscrollBehavior: "contain",
          touchAction: "pan-y",
          px: { xs: 2, sm: 2.5 },
          py: 1.75,
          pb: { xs: "max(24px, env(safe-area-inset-bottom))", sm: 2.5 },
          display: "flex",
          flexDirection: "column",
          gap: 1.25,
        }}
      >
        {sound && (
          <Stack
            component="label"
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ ...panelSx, flexShrink: 0, px: 1.5, py: 0.75, cursor: "pointer" }}
          >
            <SectionHeading
              wood={wood}
              icon={sound.enabled ? <VolumeUpOutlined /> : <VolumeOffOutlined />}
              title={t("playTableSound")}
            />
            <Switch
              checked={sound.enabled}
              onChange={(_event, checked) => sound.onChange(checked)}
              inputProps={{ "aria-label": t("playTableSound") }}
            />
          </Stack>
        )}
        {(felt || tileBack || coloredPips) && (
          <Accordion
            disableGutters
            expanded={expanded === "style"}
            onChange={handleSection("style")}
            TransitionProps={{ unmountOnExit: true }}
            sx={panelSx}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={accordionSx.summary}>
              <SectionHeading
                wood={wood}
                icon={<PaletteOutlined />}
                title={t("playTableStyle")}
                caption={[
                  felt ? t(FELTS[felt.value].label) : "",
                  tileBack ? t(TILE_BACKS[tileBack.value].label) : "",
                ].filter(Boolean).join(" · ")}
              />
            </AccordionSummary>
            <AccordionDetails sx={accordionSx.details}>
              <Stack spacing={2}>
                {coloredPips && (
                  <Stack
                    component="label"
                    direction="row"
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ cursor: "pointer" }}
                  >
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {t("playColoredPips")}
                    </Typography>
                    <Switch
                      checked={coloredPips.enabled}
                      onChange={(_event, checked) => coloredPips.onChange(checked)}
                      inputProps={{ "aria-label": t("playColoredPips") }}
                    />
                  </Stack>
                )}
                {felt && (
                  <Stack spacing={0.75}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {t("playTableFelt")}
                    </Typography>
                    <FeltChoices {...felt} />
                  </Stack>
                )}
                {tileBack && (
                  <Stack spacing={0.75}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                      {t("playTileBacks")}
                    </Typography>
                    <BackChoices {...tileBack} />
                  </Stack>
                )}
              </Stack>
            </AccordionDetails>
          </Accordion>
        )}
        {wideTable ? (
          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            spacing={1.5}
            sx={{
              px: 1.5,
              py: 1.1,
              border: "1px solid",
              borderColor: wood ? "#8a6238" : "divider",
              borderRadius: "12px",
              bgcolor: wood ? "#2a1a14" : "background.paper",
              color: wood ? "#fff6dc" : undefined,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                {t("playHideOtherHands")}
              </Typography>
              <Typography variant="caption" sx={{ color: wood ? woodMute : "text.secondary" }}>
                {t("playHideOtherHandsHint")}
              </Typography>
            </Box>
            <Switch
              checked={wideTable.hideOtherHands}
              onChange={(_event, checked) => wideTable.onChange(checked)}
              inputProps={{ "aria-label": t("playHideOtherHands") }}
              sx={{ flexShrink: 0 }}
            />
          </Stack>
        ) : null}

        {pace && (
          <Accordion
            disableGutters
            expanded={expanded === "pace"}
            onChange={handleSection("pace")}
            sx={panelSx}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={accordionSx.summary}
            >
              <SectionHeading
                wood={wood}
                icon={<SpeedOutlined />}
                title={t("playConfigPace")}
                caption={`${t("playBotSpeed")} · ${t(paceSpeedLabelKey(botLevelFromMs(pace.botDelayMs)))} · ${t("playAnimSpeed")} · ${t(paceSpeedLabelKey(animLevelFromMs(pace.animMs)))}`}
              />
            </AccordionSummary>
            <AccordionDetails sx={accordionSx.details}>
              <PlayPaceSliders
                wood={wood}
                botDelayMs={pace.botDelayMs}
                onBotDelay={pace.onBotDelay}
                animMs={pace.animMs}
                onAnimMs={pace.onAnimMs}
              />
            </AccordionDetails>
          </Accordion>
        )}

        {botBrain && (
          <Accordion
            disableGutters
            expanded={expanded === "difficulty"}
            onChange={handleSection("difficulty")}
            sx={panelSx}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={accordionSx.summary}
            >
              <SectionHeading
                wood={wood}
                icon={<SmartToyOutlined />}
                title={t("playConfigBotBrain")}
                caption={selectedDifficulty?.label ?? t("playBotBrainPimc")}
              />
            </AccordionSummary>
            <AccordionDetails sx={accordionSx.details}>
              <Stack spacing={1}>
                {difficultyOptions.map((option) => {
                  const selected = botBrain.id === option.id;
                  const locked = !!botBrain.locked;
                  return (
                    <Box
                      key={option.id}
                      component="button"
                      type="button"
                      disabled={locked}
                      onPointerDown={locked ? undefined : tapFeedback}
                      onClick={() => {
                        if (locked) return;
                        botBrain.onChange(option.id);
                      }}
                      sx={{
                        ...pressableSx,
                        appearance: "none",
                        WebkitAppearance: "none",
                        font: "inherit",
                        textAlign: "left",
                        color: "inherit",
                        m: 0,
                        boxSizing: "border-box",
                        display: "block",
                        width: "100%",
                        cursor: locked ? "default" : "pointer",
                        opacity: locked && !selected ? 0.55 : 1,
                        px: 1.25,
                        py: 1.1,
                        borderRadius: 2,
                        border: "1px solid",
                        borderColor: selected
                          ? (wood ? "#e8c27a" : "primary.main")
                          : (theme) => alpha(theme.palette.grey[600], wood ? 0.45 : 0.2),
                        backgroundColor: selected
                          ? (wood ? "#5c3b24" : (theme) => alpha(theme.palette.primary.main, 0.08))
                          : "transparent",
                        "&:disabled": { cursor: "default" },
                      }}
                    >
                      <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        spacing={1}
                      >
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: selected ? 700 : 600,
                            color: wood ? "#fff6dc" : "text.primary",
                          }}
                        >
                          {option.label}
                        </Typography>
                        {selected ? (
                          <CheckOutlined
                            sx={{
                              fontSize: 20,
                              color: wood ? "#e8c27a" : "primary.main",
                              flexShrink: 0,
                            }}
                          />
                        ) : null}
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>

              {botBrain.locked ? (
                <Typography
                  variant="body2"
                  sx={{ color: wood ? woodMute : "text.secondary", mt: 1.25 }}
                >
                  {t("playBotBrainLocked")}
                </Typography>
              ) : null}
            </AccordionDetails>
          </Accordion>
        )}

        {debugLog && (
          <Accordion
            disableGutters
            expanded={expanded === "debug"}
            onChange={handleSection("debug")}
            sx={panelSx}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={accordionSx.summary}
            >
              <SectionHeading
                wood={wood}
                icon={<ReceiptLongOutlined />}
                title={t("playConfigDebug")}
              />
            </AccordionSummary>
            <AccordionDetails sx={accordionSx.details}>
              <PlayLog
                wood={wood}
                logs={debugLog.logs}
                open={debugLog.open}
                onToggle={debugLog.onToggle}
              />
            </AccordionDetails>
          </Accordion>
        )}

        <Accordion
          disableGutters
          expanded={expanded === "language"}
          onChange={handleSection("language")}
          sx={panelSx}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={accordionSx.summary}
          >
            <SectionHeading
              wood={wood}
              icon={<TranslateOutlined />}
              title={t("language")}
              caption={languageName}
            />
          </AccordionSummary>
          <AccordionDetails sx={{ ...accordionSx.details, px: 0.75 }}>
            <List disablePadding dense>
              {LANGUAGES.map((entry) => {
                const selected = entry.code === language;
                return (
                  <ListItemButton
                    key={entry.code}
                    selected={selected}
                    onPointerDown={tapFeedback}
                    onClick={() => setLanguage(entry.code)}
                    sx={{
                      ...pressableRowSx,
                      borderRadius: 1,
                      py: 1,
                      ...(wood && {
                        color: "#fff6dc",
                        "&.Mui-selected": { backgroundColor: "#5c3b24" },
                      }),
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 36, fontSize: 18 }}>
                      <Box component="span" aria-hidden>
                        {entry.flag}
                      </Box>
                    </ListItemIcon>
                    <ListItemText
                      primary={entry.name}
                      secondary={entry.region}
                      primaryTypographyProps={{
                        fontWeight: selected ? 700 : 500,
                        fontSize: 14,
                        ...(wood && { color: "#fff6dc" }),
                      }}
                      secondaryTypographyProps={{
                        fontSize: 11,
                        ...(wood && { color: woodMute }),
                      }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </AccordionDetails>
        </Accordion>
      </Box>
    </Drawer>
  );
}
