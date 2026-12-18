"use client";

import DominoTile from "@/components/DominoTile";
import type { BotBrainId } from "@/lib/play/botBrain";
import type { DominoSetId, DrawRuleId, PlayModeId } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import PlayPaceSliders from "@/modules/Play/PlayPaceSliders";
import {
  animLevelFromMs,
  animMsFromLevel,
  botLevelFromMs,
  botMsFromLevel,
  nearestPaceLevel,
  PACE_SPEEDS,
  type PaceSpeedLabelKey,
} from "@/modules/Play/paceLevels";
import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import { woodContainedSx, woodMute, woodPaperSx, woodToggleRootSx } from "@/modules/Play/woodChrome";
import AccessTimeOutlined from "@mui/icons-material/AccessTimeOutlined";
import AccountTreeOutlined from "@mui/icons-material/AccountTreeOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import FastForwardOutlined from "@mui/icons-material/FastForwardOutlined";
import FlagOutlined from "@mui/icons-material/FlagOutlined";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import HourglassBottomOutlined from "@mui/icons-material/HourglassBottomOutlined";
import LooksTwoOutlined from "@mui/icons-material/LooksTwoOutlined";
import PeopleOutlined from "@mui/icons-material/PeopleOutlined";
import PersonOutlined from "@mui/icons-material/PersonOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import SwapHorizOutlined from "@mui/icons-material/SwapHorizOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { useEffect, useMemo, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from "react";

type Props = {
  immersive?: boolean;
  modeId: PlayModeId;
  setId: DominoSetId;
  maxPoints: number;
  drawRule: DrawRuleId;
  botBrain: BotBrainId;
  botDelayMs: number;
  animMs: number;
  onMode: (mode: PlayModeId) => void;
  onSet: (set: DominoSetId) => void;
  onMaxPoints: (n: number) => void;
  onDrawRule: (id: DrawRuleId) => void;
  onBotBrain: (id: BotBrainId) => void;
  onBotDelay: (ms: number) => void;
  onAnimMs: (ms: number) => void;
  onStart: () => void;
};

const MODE_IDS: PlayModeId[] = ["1v1", "2v2", "ffa4"];
const DRAW_RULE_IDS: DrawRuleId[] = [
  "classic",
  "wash",
  "gambler",
  "reversed",
];
const TARGETS = [100, 150, 200] as const;
const FIRST_TO_MIN = 1;

function modeTitleKey(id: PlayModeId): string {
  switch (id) {
    case "1v1":
      return "playMode1v1Title";
    case "2v2":
      return "playMode2v2Title";
    case "ffa4":
      return "playModeFfaShort";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function drawRuleCopy(
  id: DrawRuleId
): { titleKey: string; bodyKey: string } {
  switch (id) {
    case "classic":
      return {
        titleKey: "playDrawRuleClassicTitle",
        bodyKey: "playDrawRuleClassicBody",
      };
    case "wash":
      return {
        titleKey: "playDrawRuleWashTitle",
        bodyKey: "playDrawRuleWashBody",
      };
    case "gambler":
      return {
        titleKey: "playDrawRuleGamblerTitle",
        bodyKey: "playDrawRuleGamblerBody",
      };
    case "reversed":
      return {
        titleKey: "playDrawRuleReversedTitle",
        bodyKey: "playDrawRuleReversedBody",
      };
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

const choiceButtonSx = {
  width: "100%",
  minWidth: 0,
  minHeight: 76,
  px: 1,
  py: 1.25,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: 0.75,
  textTransform: "none",
  fontWeight: 600,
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
    backgroundColor: (theme: Theme) => alpha(theme.palette.primary.main, 0.08),
    fontWeight: 700,
    "&:hover": {
      backgroundColor: (theme: Theme) =>
        alpha(theme.palette.primary.main, 0.12),
    },
  },
  "& .choice-icon": {
    color: "text.secondary",
    display: "flex",
  },
  "&.Mui-selected .choice-icon": {
    color: "primary.main",
  },
} as const;

/** Separate tiles, not a joined segmented control, so each one is a full tap. */
function choiceGroupSx(columns: { xs: string; sm?: string }, wood = false) {
  return {
    display: "grid",
    width: "100%",
    gap: 1,
    gridTemplateColumns: {
      xs: columns.xs,
      sm: columns.sm ?? columns.xs,
    },
    "& .MuiToggleButtonGroup-grouped": {
      "&:not(:first-of-type)": {
        marginLeft: 0,
        borderLeft: "1px solid",
        borderLeftColor: "divider",
      },
    },
    "& .MuiToggleButton-root": wood
      ? { ...choiceButtonSx, ...woodToggleRootSx }
      : choiceButtonSx,
  };
}

const pairGroupSx = (wood: boolean) => choiceGroupSx({ xs: "1fr 1fr" }, wood);
const formatGroupSx = (wood: boolean) =>
  choiceGroupSx({ xs: "repeat(3, minmax(0, 1fr))" }, wood);
const drawGroupSx = (wood: boolean) =>
  choiceGroupSx({ xs: "1fr 1fr", sm: "repeat(4, minmax(0, 1fr))" }, wood);

function presetGroupSx(wood: boolean) {
  return {
  display: "flex",
  flexWrap: "nowrap",
  gap: 1,
  width: "100%",
  "& .MuiToggleButtonGroup-grouped": {
    "&:not(:first-of-type)": {
      marginLeft: 0,
      borderLeft: "1px solid",
      borderLeftColor: "divider",
    },
  },
  "& .MuiToggleButton-root": {
    ...choiceButtonSx,
    ...(wood ? woodToggleRootSx : null),
    flex: "1 1 0",
    width: "auto",
    fontSize: 16,
  },
  };
}

function SetupSection({
  label,
  children,
  wood = false,
}: {
  label: string;
  children: ReactNode;
  wood?: boolean;
}) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        variant="overline"
        component="p"
        sx={{ color: wood ? "#e8c27a" : "text.secondary", lineHeight: 1.2, mb: 1 }}
      >
        {label}
      </Typography>
      {children}
    </Box>
  );
}

function ChoiceFace({
  icon,
  label,
  hint,
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
}) {
  return (
    <Stack
      spacing={0.6}
      alignItems="center"
      sx={{ minWidth: 0, width: "100%" }}
    >
      <Box
        className="choice-icon"
        sx={{ "& .MuiSvgIcon-root": { fontSize: 22 } }}
      >
        {icon}
      </Box>
      <Typography
        component="span"
        variant="body2"
        sx={{ fontWeight: "inherit", lineHeight: 1.25, textWrap: "balance" }}
      >
        {label}
      </Typography>
      {hint ? (
        <Typography
          component="span"
          variant="caption"
          sx={{
            color: "text.secondary",
            fontWeight: 500,
            lineHeight: 1.35,
            textWrap: "balance",
          }}
        >
          {hint}
        </Typography>
      ) : null}
    </Stack>
  );
}

function modeChoiceIcon(id: PlayModeId) {
  switch (id) {
    case "1v1":
      return <PersonOutlined />;
    case "2v2":
      return <GroupsOutlined />;
    case "ffa4":
      return <PeopleOutlined />;
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function drawRuleIcon(id: DrawRuleId) {
  switch (id) {
    case "classic":
      return <FlagOutlined />;
    case "wash":
      return <RestartAltOutlined />;
    case "gambler":
      return <LooksTwoOutlined />;
    case "reversed":
      return <SwapHorizOutlined />;
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function brainIcon(id: BotBrainId) {
  switch (id) {
    case "classic":
    case "table_sense":
      return <VisibilityOutlined />;
    case "pimc":
      return <AccountTreeOutlined />;
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function brainHintKey(id: BotBrainId): string {
  switch (id) {
    case "classic":
      return "playBotBrainClassicBlurb";
    case "table_sense":
      return "playBotBrainTableSenseBlurb";
    case "pimc":
      return "playBotBrainPimcBlurb";
    default: {
      const _exhaustive: never = id;
      return _exhaustive;
    }
  }
}

function setRuleKeys(setId: DominoSetId): string[] {
  switch (setId) {
    case "double_six":
      return [
        "playRulesSixDeal",
        "playRulesSixDraw",
        "playRulesPlayEnds",
        "playRulesPass",
        "playRulesOut",
        "playRulesBlocked",
        "playRulesDrawTie",
        "playRulesMatch",
        "playTrainBody",
      ];
    case "double_nine":
      return [
        "playRulesNineDeal",
        "playRulesNineBlock",
        "playRulesPlayEnds",
        "playRulesPass",
        "playRulesOut",
        "playRulesBlocked",
        "playRulesDrawTie",
        "playRulesMatch",
        "playTrainBody",
      ];
    default: {
      const _exhaustive: never = setId;
      return _exhaustive;
    }
  }
}

function paceChoiceIcon(key: PaceSpeedLabelKey) {
  switch (key) {
    case "playSpeedSlow":
      return <HourglassBottomOutlined />;
    case "playSpeedNormal":
      return <AccessTimeOutlined />;
    case "playSpeedFast":
      return <FastForwardOutlined />;
    default: {
      const _exhaustive: never = key;
      return _exhaustive;
    }
  }
}

const railLabelSx = {
  m: 0,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: "#e8c27a",
} as const;

const railTrackSx = {
  display: "grid",
  gap: "3px",
  p: "3px",
  borderRadius: "12px",
  background: "linear-gradient(180deg, #1a100c, #120c09)",
  boxShadow: "inset 0 1px 0 #5c3a24, inset 0 0 0 1px #6b4428",
} as const;

function railSegmentSx(selected: boolean) {
  return {
    m: 0,
    border: 0,
    cursor: "pointer",
    minHeight: 40,
    px: 0.75,
    borderRadius: "9px",
    font: "inherit",
    fontSize: 14,
    fontWeight: 700,
    lineHeight: 1.2,
    color: selected ? "#1c110e" : "#efe1bf",
    background: selected
      ? "linear-gradient(180deg, #f6e0b4, #e8c27a)"
      : "transparent",
    boxShadow: selected ? "inset 0 1px 0 #fff6dc" : "none",
    WebkitTapHighlightColor: "transparent",
    "&:hover": {
      background: selected
        ? "linear-gradient(180deg, #ffe7bc, #f0cc8a)"
        : "#ffffff14",
    },
  };
}

function ChoiceRail<T extends string | number>({
  label,
  value,
  options,
  onChange,
  template,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
  template?: { xs: string; sm: string };
}) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "11rem 1fr" },
        gap: { xs: 0.6, sm: 1.25 },
        alignItems: "center",
      }}
    >
      <Typography component="p" sx={railLabelSx}>
        {label}
      </Typography>
      <Box
        sx={{
          ...railTrackSx,
          gridTemplateColumns: template ?? `repeat(${options.length}, minmax(0, 1fr))`,
        }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Box
              key={String(option.value)}
              component="button"
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(option.value)}
              sx={{
                ...railSegmentSx(selected),
                display: "flex",
                width: "100%",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.6,
              }}
            >
              {option.icon ? (
                <Box
                  aria-hidden
                  sx={{ display: "flex", "& .MuiSvgIcon-root": { fontSize: 18 } }}
                >
                  {option.icon}
                </Box>
              ) : null}
              {option.label}
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

function RailHint({ children }: { children: ReactNode }) {
  return (
    <Typography
      variant="body2"
      sx={{
        color: woodMute,
        display: "block",
        mt: -0.25,
        pl: { sm: "12.25rem" },
        lineHeight: 1.4,
      }}
    >
      {children}
    </Typography>
  );
}

function ImmersiveRails({
  modeId,
  setId,
  maxPoints,
  drawRule,
  botBrain,
  botDelayMs,
  animMs,
  onMode,
  onSet,
  onMaxPoints,
  onDrawRule,
  onBotBrain,
  onBotDelay,
  onAnimMs,
}: Pick<
  Props,
  | "modeId"
  | "setId"
  | "maxPoints"
  | "drawRule"
  | "botBrain"
  | "botDelayMs"
  | "animMs"
  | "onMode"
  | "onSet"
  | "onMaxPoints"
  | "onDrawRule"
  | "onBotBrain"
  | "onBotDelay"
  | "onAnimMs"
>) {
  const { t } = useTranslation();
  const isPresetTarget = (TARGETS as readonly number[]).includes(maxPoints);
  const [firstToDraft, setFirstToDraft] = useState(
    isPresetTarget ? "" : String(maxPoints)
  );

  useEffect(() => {
    setFirstToDraft(isPresetTarget ? "" : String(maxPoints));
  }, [maxPoints, isPresetTarget]);

  const commitFirstTo = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setFirstToDraft(isPresetTarget ? "" : String(maxPoints));
      return;
    }
    onMaxPoints(Math.max(FIRST_TO_MIN, parsed));
  };

  const ruleKeys = setRuleKeys(setId);
  const rulesSummary = (() => {
    switch (setId) {
      case "double_six":
        return t("playRulesSummarySix");
      case "double_nine":
        return t("playRulesSummaryNine");
      default: {
        const _exhaustive: never = setId;
        return _exhaustive;
      }
    }
  })();
  const selectedDraw = drawRuleCopy(drawRule);
  const botHint = brainHintKey(botBrain);

  return (
    <Stack spacing={1.35}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "11rem 1fr" },
          gap: { xs: 0.6, sm: 1.25 },
          alignItems: "center",
        }}
      >
        <Typography component="p" sx={railLabelSx}>
          {t("mode")}
        </Typography>
        <Box sx={{ ...railTrackSx, gridTemplateColumns: "1fr 1fr" }}>
          {(
            [
              { id: "double_nine" as const, pips: 9, count: "55" },
              { id: "double_six" as const, pips: 6, count: "28" },
            ] as const
          ).map((set) => {
            const selected = setId === set.id;
            return (
              <Box
                key={set.id}
                component="button"
                type="button"
                aria-pressed={selected}
                aria-label={t("tileSetOption", { n: set.count })}
                onClick={() => onSet(set.id)}
                sx={{
                  ...railSegmentSx(selected),
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 1,
                  minHeight: 52,
                }}
              >
                <DominoTile top={set.pips} bottom={set.pips} size={18} />
                <Box component="span">{t("tileSetOption", { n: set.count })}</Box>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Accordion
        disableGutters
        elevation={0}
        sx={{
          bgcolor: "transparent",
          boxShadow: "none",
          "&:before": { display: "none" },
        }}
      >
        <AccordionSummary
          expandIcon={<ExpandMoreIcon sx={{ fontSize: 18, color: "#e8c27a" }} />}
          sx={{
            minHeight: 32,
            px: { sm: "12.25rem" },
            "&.Mui-expanded": { minHeight: 32 },
            "& .MuiAccordionSummary-content": {
              my: 0.25,
              "&.Mui-expanded": { my: 0.25 },
            },
          }}
        >
          <Typography variant="caption" sx={{ color: woodMute }}>
            {t("playRulesTitle")} · {rulesSummary}
          </Typography>
        </AccordionSummary>
        <AccordionDetails sx={{ px: { sm: "12.25rem" }, pt: 0, pb: 0.5 }}>
          <Stack spacing={0.85}>
            {ruleKeys.map((key) => (
              <Stack key={key} direction="row" spacing={1} alignItems="flex-start">
                <Box
                  sx={{
                    width: 5,
                    height: 5,
                    mt: "6px",
                    borderRadius: "50%",
                    bgcolor: "#e8c27a",
                    flexShrink: 0,
                  }}
                />
                <Typography variant="caption" sx={{ color: woodMute, lineHeight: 1.45 }}>
                  {t(key)}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </AccordionDetails>
      </Accordion>

      <ChoiceRail
        label={t("format")}
        value={modeId}
        onChange={onMode}
        options={MODE_IDS.map((id) => ({
          value: id,
          label: t(modeTitleKey(id)),
          icon: modeChoiceIcon(id),
        }))}
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "11rem 1fr" },
          gap: { xs: 0.6, sm: 1.25 },
          alignItems: "center",
        }}
      >
        <Typography component="p" sx={railLabelSx}>
          {t("playFirstToLabel")}
        </Typography>
        <Box sx={{ ...railTrackSx, gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
          {TARGETS.map((preset) => {
            const selected = maxPoints === preset;
            return (
              <Box
                key={preset}
                component="button"
                type="button"
                aria-pressed={selected}
                onClick={() => onMaxPoints(preset)}
                sx={railSegmentSx(selected)}
              >
                {preset}
              </Box>
            );
          })}
          <Box
            component="input"
            type="number"
            inputMode="numeric"
            min={FIRST_TO_MIN}
            aria-label={t("playFirstToCustom")}
            placeholder={t("playFirstToCustom")}
            value={firstToDraft}
            onChange={(event: ChangeEvent<HTMLInputElement>) =>
              setFirstToDraft(event.target.value)
            }
            onBlur={() => commitFirstTo(firstToDraft)}
            onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
              if (event.key === "Enter") {
                commitFirstTo(firstToDraft);
                event.currentTarget.blur();
              }
            }}
            sx={{
              ...railSegmentSx(!isPresetTarget),
              width: "100%",
              textAlign: "center",
              "&::placeholder": {
                color: isPresetTarget ? "#cbb892" : "#6a4a28",
                opacity: 1,
              },
            }}
          />
        </Box>
      </Box>

      <ChoiceRail
        label={t("playConfigBotBrain")}
        value={botBrain}
        onChange={onBotBrain}
        options={[
          { value: "pimc" as const, label: t("playBotBrainPimc"), icon: brainIcon("pimc") },
          {
            value: "table_sense" as const,
            label: t("playBotBrainTableSense"),
            icon: brainIcon("table_sense"),
          },
        ]}
      />
      <RailHint>{t(botHint)}</RailHint>

      <ChoiceRail
        label={t("playDrawRule")}
        value={drawRule}
        onChange={onDrawRule}
        template={{ xs: "1fr 1fr", sm: "repeat(4, minmax(0, 1fr))" }}
        options={DRAW_RULE_IDS.map((id) => ({
          value: id,
          label: t(drawRuleCopy(id).titleKey),
          icon: drawRuleIcon(id),
        }))}
      />
      <RailHint>{t(selectedDraw.bodyKey)}</RailHint>

      <ChoiceRail
        label={t("playBotSpeed")}
        value={nearestPaceLevel(botLevelFromMs(botDelayMs))}
        onChange={(level) => onBotDelay(botMsFromLevel(level))}
        options={PACE_SPEEDS.map((speed) => ({
          value: speed.level,
          label: t(speed.labelKey),
          icon: paceChoiceIcon(speed.labelKey),
        }))}
      />
      <ChoiceRail
        label={t("playAnimSpeed")}
        value={nearestPaceLevel(animLevelFromMs(animMs))}
        onChange={(level) => onAnimMs(animMsFromLevel(level))}
        options={PACE_SPEEDS.map((speed) => ({
          value: speed.level,
          label: t(speed.labelKey),
          icon: paceChoiceIcon(speed.labelKey),
        }))}
      />
    </Stack>
  );
}

export default function PlaySetup({
  immersive = false,
  modeId,
  setId,
  maxPoints,
  drawRule,
  botBrain,
  botDelayMs,
  animMs,
  onMode,
  onSet,
  onMaxPoints,
  onDrawRule,
  onBotBrain,
  onBotDelay,
  onAnimMs,
  onStart,
}: Props) {
  const { t } = useTranslation();
  const isPresetTarget = (TARGETS as readonly number[]).includes(maxPoints);
  const [firstToDraft, setFirstToDraft] = useState(
    isPresetTarget ? "" : String(maxPoints)
  );

  useEffect(() => {
    setFirstToDraft(isPresetTarget ? "" : String(maxPoints));
  }, [maxPoints, isPresetTarget]);

  const difficultyOptions = useMemo(
    () =>
      [
        { id: "pimc" as const, label: t("playBotBrainPimc") },
        { id: "table_sense" as const, label: t("playBotBrainTableSense") },
      ] satisfies { id: BotBrainId; label: string }[],
    [t]
  );

  const ruleKeys = useMemo(() => setRuleKeys(setId), [setId]);
  const rulesSummary = (() => {
    switch (setId) {
      case "double_six":
        return t("playRulesSummarySix");
      case "double_nine":
        return t("playRulesSummaryNine");
      default: {
        const _exhaustive: never = setId;
        return _exhaustive;
      }
    }
  })();

  const selectedDraw = drawRuleCopy(drawRule);

  const commitFirstTo = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) {
      setFirstToDraft(isPresetTarget ? "" : String(maxPoints));
      return;
    }
    const next = Math.max(FIRST_TO_MIN, parsed);
    onMaxPoints(next);
  };

  return (
    <Card
      sx={{
        p: { xs: 2, sm: 3 },
        width: "100%",
        maxWidth: { xs: "100%", sm: 720, md: 960, lg: 1040 },
        mx: "auto",
        ...(immersive && woodPaperSx),
      }}
    >
      <Stack spacing={{ xs: 2.5, md: 3 }}>
        <Box
          sx={immersive ? {
            p: { xs: 2, sm: 3 },
            pr: { xs: "32%", sm: "34%" },
            borderRadius: 2,
            background: {
              xs: "linear-gradient(90deg, #082a26 40%, #082a26eb 66%, transparent 90%), #103c34 url(/table-3d.webp) right center / auto 100% no-repeat",
              sm: "linear-gradient(90deg, #082a26 25%, #082a26e0 56%, transparent 90%), #103c34 url(/table-3d.webp) right center / auto 100% no-repeat",
            },
          } : undefined}
        >
          <Typography
            variant="h3"
            sx={{
              color: immersive ? "#fff6dc" : "text.primary",
              ...(immersive && { "@media (max-width:599px)": { fontSize: 21 } }),
            }}
          >
            {t(immersive ? "playWithBots3D" : "playSetupTitle")}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: immersive ? "#efe1bf" : "text.secondary",
              mt: 0.75,
              maxWidth: { xs: 42 * 8, md: 56 * 8 },
            }}
          >
            {t(immersive ? "playWithBots3DBody" : "playSetupBody")}
          </Typography>
        </Box>

        {immersive ? (
          <ImmersiveRails
            modeId={modeId}
            setId={setId}
            maxPoints={maxPoints}
            drawRule={drawRule}
            botBrain={botBrain}
            botDelayMs={botDelayMs}
            animMs={animMs}
            onMode={onMode}
            onSet={onSet}
            onMaxPoints={onMaxPoints}
            onDrawRule={onDrawRule}
            onBotBrain={onBotBrain}
            onBotDelay={onBotDelay}
            onAnimMs={onAnimMs}
          />
        ) : (
        <>
        <Box
          sx={{
            display: "grid",
            gap: { xs: 2.25, md: 2.5 },
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
            alignItems: "start",
          }}
        >
          <SetupSection wood={immersive} label={t("mode")}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={setId}
              onChange={(_e, next) => next && onSet(next)}
              sx={pairGroupSx(immersive)}
            >
              <ToggleButton
                value="double_nine"
                aria-label={t("tileSetOption", { n: "55" })}
              >
                <ChoiceFace
                  icon={
                    <DominoTile
                      top={9}
                      bottom={9}
                      size={16}
                      orientation="horizontal"
                    />
                  }
                  label={t("tileSetOption", { n: "55" })}
                />
              </ToggleButton>
              <ToggleButton
                value="double_six"
                aria-label={t("tileSetOption", { n: "28" })}
              >
                <ChoiceFace
                  icon={
                    <DominoTile
                      top={6}
                      bottom={6}
                      size={16}
                      orientation="horizontal"
                    />
                  }
                  label={t("tileSetOption", { n: "28" })}
                />
              </ToggleButton>
            </ToggleButtonGroup>

            <Accordion
              disableGutters
              elevation={0}
              sx={{
                mt: 1,
                bgcolor: "transparent",
                boxShadow: "none",
                "&:before": { display: "none" },
              }}
            >
              <AccordionSummary
                expandIcon={<ExpandMoreIcon sx={{ fontSize: 18, color: immersive ? "#e8c27a" : undefined }} />}
                sx={{
                  minHeight: 36,
                  px: 0.25,
                  "&.Mui-expanded": { minHeight: 36 },
                  "& .MuiAccordionSummary-content": {
                    my: 0.5,
                    "&.Mui-expanded": { my: 0.5 },
                  },
                }}
              >
                <Typography variant="caption" sx={{ color: immersive ? woodMute : "text.secondary" }}>
                  {t("playRulesTitle")} · {rulesSummary}
                </Typography>
              </AccordionSummary>
              <AccordionDetails sx={{ px: 0.25, pt: 0, pb: 0.5 }}>
                <Stack spacing={0.85}>
                  {ruleKeys.map((key) => (
                    <Stack
                      key={key}
                      direction="row"
                      spacing={1}
                      alignItems="flex-start"
                    >
                      <Box
                        sx={{
                          width: 5,
                          height: 5,
                          mt: "6px",
                          borderRadius: "50%",
                          bgcolor: "text.disabled",
                          flexShrink: 0,
                        }}
                      />
                      <Typography
                        variant="caption"
                        sx={{ color: immersive ? woodMute : "text.secondary", lineHeight: 1.45 }}
                      >
                        {t(key)}
                      </Typography>
                    </Stack>
                  ))}
                </Stack>
              </AccordionDetails>
            </Accordion>
          </SetupSection>

          <SetupSection wood={immersive} label={t("format")}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={modeId}
              onChange={(_e, next) => next && onMode(next)}
              sx={formatGroupSx(immersive)}
            >
              {MODE_IDS.map((id) => (
                <ToggleButton
                  key={id}
                  value={id}
                  aria-label={t(modeTitleKey(id))}
                >
                  <ChoiceFace icon={modeChoiceIcon(id)} label={t(modeTitleKey(id))} />
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </SetupSection>

          <SetupSection wood={immersive} label={t("playFirstToLabel")}>
            <Stack
              direction="row"
              spacing={1}
              alignItems="stretch"
              sx={{ minWidth: 0 }}
            >
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                value={isPresetTarget ? maxPoints : null}
                onChange={(_e, next) => {
                  if (next !== null) onMaxPoints(next);
                }}
                aria-label={t("playFirstToLabel")}
                sx={{ ...presetGroupSx(immersive), flex: 3, minWidth: 0 }}
              >
                {TARGETS.map((preset) => (
                  <ToggleButton key={preset} value={preset}>
                    {preset}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
              <TextField
                size="small"
                type="number"
                placeholder={t("playFirstToCustom")}
                value={firstToDraft}
                inputProps={{
                  min: FIRST_TO_MIN,
                  inputMode: "numeric",
                  "aria-label": t("playFirstToCustom"),
                }}
                onChange={(event) => setFirstToDraft(event.target.value)}
                onBlur={() => commitFirstTo(firstToDraft)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    commitFirstTo(firstToDraft);
                    (event.target as HTMLInputElement).blur();
                  }
                }}
                sx={{
                  flex: 1.15,
                  minWidth: 84,
                  "& .MuiOutlinedInput-root": {
                    minHeight: 76,
                    height: "100%",
                    borderRadius: "14px",
                    color: immersive ? "#fff6dc" : undefined,
                    backgroundColor: (theme: Theme) =>
                      immersive
                        ? "#241611"
                        : isPresetTarget
                          ? theme.palette.background.paper
                          : alpha(theme.palette.primary.main, 0.08),
                  },
                  "& .MuiOutlinedInput-notchedOutline": {
                    borderColor: (theme: Theme) =>
                      immersive
                        ? (isPresetTarget ? "#8a6238" : "#e8c27a")
                        : isPresetTarget
                          ? theme.palette.divider
                          : theme.palette.primary.main,
                  },
                  "& .MuiOutlinedInput-input": {
                    fontWeight: 700,
                    fontSize: 16,
                  },
                }}
              />
            </Stack>
          </SetupSection>

          <SetupSection wood={immersive} label={t("playConfigBotBrain")}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={botBrain}
              onChange={(_e, next) => next && onBotBrain(next)}
              sx={pairGroupSx(immersive)}
            >
              {difficultyOptions.map((option) => (
                <ToggleButton key={option.id} value={option.id}>
                  <ChoiceFace
                    icon={brainIcon(option.id)}
                    label={option.label}
                    hint={t(brainHintKey(option.id))}
                  />
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </SetupSection>
        </Box>

        <SetupSection wood={immersive} label={t("playDrawRule")}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            value={drawRule}
            onChange={(_e, next) => next && onDrawRule(next)}
            sx={drawGroupSx(immersive)}
          >
            {DRAW_RULE_IDS.map((id) => {
              const { titleKey } = drawRuleCopy(id);
              return (
                <ToggleButton key={id} value={id}>
                  <ChoiceFace icon={drawRuleIcon(id)} label={t(titleKey)} />
                </ToggleButton>
              );
            })}
          </ToggleButtonGroup>
          <Typography
            variant="body2"
            sx={{ color: immersive ? woodMute : "text.secondary", display: "block", mt: 1.25 }}
          >
            {t(selectedDraw.bodyKey)}
          </Typography>
        </SetupSection>

        <SetupSection wood={immersive} label={t("playConfigPace")}>
          <PlayPaceSliders
            wood={immersive}
            botDelayMs={botDelayMs}
            onBotDelay={onBotDelay}
            animMs={animMs}
            onAnimMs={onAnimMs}
          />
        </SetupSection>
        </>
        )}

        <Button
          variant="contained"
          size="large"
          fullWidth
          onPointerDown={tapFeedback}
          onClick={onStart}
          sx={{
            ...pressableSx,
            minHeight: 52,
            fontWeight: 700,
            ...(immersive && woodContainedSx),
          }}
        >
          {t("playDealMatch")}
        </Button>
      </Stack>
    </Card>
  );
}
