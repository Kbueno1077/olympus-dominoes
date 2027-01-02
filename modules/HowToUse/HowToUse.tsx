"use client";

import { APP_UI_SIGNATURE } from "@/lib/analytics/dbMeta";
import { useTranslation } from "@/i18n/useTranslation";
import { useMatchStore } from "@/lib/matchStore";
import ArrowForward from "@mui/icons-material/ArrowForward";
import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import CompareArrowsOutlined from "@mui/icons-material/CompareArrowsOutlined";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import EmojiEventsOutlined from "@mui/icons-material/EmojiEventsOutlined";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import LeaderboardOutlined from "@mui/icons-material/LeaderboardOutlined";
import LiveTvOutlined from "@mui/icons-material/LiveTvOutlined";
import PhoneIphoneOutlined from "@mui/icons-material/PhoneIphoneOutlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import {
  Box,
  Button,
  ButtonBase,
  Container,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { Fragment, useState, useSyncExternalStore, type ComponentType } from "react";
import { HowToUseDemo, type HowToUseDemoId } from "./HowToUseDemos";

type TopicId = Exclude<HowToUseDemoId, "intro">;

type Topic = {
  id: TopicId;
  icon: ComponentType<{ sx?: object }>;
  title: string;
  blurb: string;
  detail: string;
};

const TOPICS: Topic[] = [
  {
    id: "notepad",
    icon: EditNoteOutlined,
    title: "howToUseNotepadTitle",
    blurb: "howToUseNotepadBody",
    detail: "howToUseNotepadDetail",
  },
  {
    id: "play",
    icon: SmartToyOutlined,
    title: "howToUsePlayTitle",
    blurb: "howToUsePlayBody",
    detail: "howToUsePlayDetail",
  },
  {
    id: "save",
    icon: CloudUploadOutlined,
    title: "howToUseSaveTitle",
    blurb: "howToUseSaveBody",
    detail: "howToUseSaveDetail",
  },
  {
    id: "liveWatch",
    icon: LiveTvOutlined,
    title: "howToUseLiveWatchTitle",
    blurb: "howToUseLiveWatchBody",
    detail: "howToUseLiveWatchDetail",
  },
  {
    id: "history",
    icon: HistoryOutlined,
    title: "historyNav",
    blurb: "howToUsePageHistory",
    detail: "howToUseHistoryDetail",
  },
  {
    id: "stats",
    icon: BarChartOutlined,
    title: "statsNav",
    blurb: "howToUsePageStats",
    detail: "howToUseStatsDetail",
  },
  {
    id: "leaderboard",
    icon: LeaderboardOutlined,
    title: "leaderboardNav",
    blurb: "howToUsePageLeaderboard",
    detail: "howToUseLeaderboardDetail",
  },
  {
    id: "compare",
    icon: CompareArrowsOutlined,
    title: "compareNav",
    blurb: "howToUsePageCompare",
    detail: "howToUseCompareDetail",
  },
  {
    id: "podium",
    icon: EmojiEventsOutlined,
    title: "podiumNav",
    blurb: "howToUsePagePodium",
    detail: "howToUsePodiumDetail",
  },
  {
    id: "phone",
    icon: PhoneIphoneOutlined,
    title: "howToUsePhoneTitle",
    blurb: "howToUsePhoneBody",
    detail: "howToUsePhoneDetail",
  },
];

const QUICK_STARTS = [
  {
    id: "notepad",
    title: "howToUseQuickScore",
    blurb: "howToUsePageMatch",
    href: "/match",
    icon: EditNoteOutlined,
  },
  {
    id: "play",
    title: "playWithBots",
    blurb: "playWithBots3DBody",
    href: "/play/3d",
    icon: SmartToyOutlined,
  },
  {
    id: "stats",
    title: "statsNav",
    blurb: "howToUsePageStats",
    href: "/stats",
    icon: BarChartOutlined,
  },
  {
    id: "save",
    title: "howToUseQuickImportTitle",
    blurb: "howToUseQuickImport",
    href: "#guide-save",
    icon: CloudUploadOutlined,
  },
] as const;

const IMPORT_STEPS = [
  { title: "howToUseExportStepTitle", body: "howToUseExportStepBody" },
  { title: "howToUseImportStepTitle", body: "howToUseImportStepBody" },
  { title: "howToUseStatsStepTitle", body: "howToUseStatsStepBody" },
] as const;

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function ImportSteps() {
  const { t } = useTranslation();
  const setDataDrawerOpen = useMatchStore((state) => state.setStatsDataDrawerOpen);

  return (
    <>
      <Stack component="ol" role="list" spacing={1.5} sx={{ listStyle: "none", m: 0, p: 0 }}>
        {IMPORT_STEPS.map(({ title, body }, index) => (
          <Box
            component="li"
            key={title}
            sx={{
              position: "relative",
              display: "grid",
              gridTemplateColumns: "1.75rem minmax(0, 1fr)",
              gap: 1.25,
              "&:not(:last-of-type)::before": {
                content: '""',
                position: "absolute",
                left: "calc(0.875rem - 0.5px)",
                top: "1.75rem",
                bottom: (theme) => theme.spacing(-1.5),
                width: "1px",
                bgcolor: "divider",
              },
            }}
          >
            <Box
              aria-hidden="true"
              sx={{
                display: "grid",
                placeItems: "center",
                width: "1.75rem",
                height: "1.75rem",
                borderRadius: "50%",
                bgcolor: "primary.main",
                color: "primary.contrastText",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              {index + 1}
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ pt: 0.25 }}>
                {t(title)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t(body)}
              </Typography>
            </Box>
          </Box>
        ))}
      </Stack>
      <Button
        variant="outlined"
        endIcon={<ArrowForward />}
        onClick={() => setDataDrawerOpen(true)}
        sx={{ alignSelf: "flex-start" }}
      >
        {t("howToUseOpenDataSets")}
      </Button>
    </>
  );
}

export default function HowToUse() {
  const { t } = useTranslation();
  const hash = useSyncExternalStore(
    subscribeToHash,
    () => window.location.hash,
    () => "",
  );
  const [selection, setSelection] = useState<{ hash: string; id: TopicId | null }>();
  const linkedTopic = TOPICS.find(({ id }) => hash === `#guide-${id}`);
  const openId = selection?.hash === hash ? selection.id : linkedTopic?.id ?? "notepad";

  return (
    <Container maxWidth="md" sx={{ py: { xs: 3, sm: 5 } }}>
      <Stack spacing={{ xs: 4, md: 5 }}>
        <Box component="header">
          <Typography
            component={Link}
            href="/"
            transitionTypes={["nav-back"]}
            variant="body2"
            sx={{
              display: "inline-block",
              mb: 1.5,
              color: "primary.main",
              fontWeight: 600,
              textDecoration: "none",
              textUnderlineOffset: 3,
              "&:hover": { textDecoration: "underline" },
            }}
          >
            ← Olympus Dominoes
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { md: "minmax(0, 1fr) 13rem" },
              gap: 4,
              alignItems: "center",
              pb: 2.5,
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <Box>
              <Typography component="h1" variant="h1" sx={{ mb: 1 }}>
                {t("howToUseTitle")}
              </Typography>
              <Typography color="text.secondary" sx={{ maxWidth: "62ch" }}>
                {t("howToUseIntro")}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.25 }}>
                {APP_UI_SIGNATURE}
              </Typography>
            </Box>
            <Box sx={{ display: { xs: "none", md: "block" } }}>
              <HowToUseDemo id="intro" />
            </Box>
          </Box>
        </Box>

        <Box component="nav" aria-labelledby="guide-quick-start">
          <Typography id="guide-quick-start" component="h2" variant="h3" sx={{ mb: 1.5 }}>
            {t("howToUseQuickStart")}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", md: "repeat(4, minmax(0, 1fr))" },
              "@media (max-width:359px)": { gridTemplateColumns: "1fr" },
              gap: "1px",
              bgcolor: "divider",
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 2,
              overflow: "hidden",
            }}
          >
            {QUICK_STARTS.map(({ id, title, blurb, href, icon: Icon }) => {
              const isGuideLink = href.startsWith("#");
              return (
                <Box
                  key={id}
                  component={isGuideLink ? "a" : Link}
                  href={href}
                  {...(isGuideLink ? {} : { transitionTypes: ["nav-forward"] })}
                  onClick={isGuideLink ? () => setSelection({ hash: href, id }) : undefined}
                  sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 0.75,
                    p: { xs: 1.5, sm: 2 },
                    bgcolor: "background.paper",
                    color: "text.primary",
                    textDecoration: "none",
                    "&:hover": { bgcolor: "action.hover" },
                    "&:focus-visible": { outlineOffset: -3 },
                  }}
                >
                  <Stack direction="row" justifyContent="space-between" color="primary.main" sx={{ mb: 0.5 }}>
                    <Icon fontSize="small" />
                    <ArrowForward sx={{ fontSize: 17 }} />
                  </Stack>
                  <Typography component="span" variant="subtitle1" sx={{ fontWeight: 700 }}>
                    {t(title)}
                  </Typography>
                  <Typography component="span" variant="body2" color="text.secondary">
                    {t(blurb)}
                  </Typography>
                </Box>
              );
            })}
          </Box>
        </Box>

        <Box component="section" aria-labelledby="guide-topics">
          <Typography id="guide-topics" component="h2" variant="h3" sx={{ mb: 1.5 }}>
            {t("howToUseGuideTitle")}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { md: "minmax(0, 0.8fr) minmax(0, 1.2fr)" },
              gridAutoRows: "min-content",
              columnGap: 3,
            }}
          >
            {TOPICS.map(({ id, icon: Icon, title, blurb, detail }) => {
              const open = openId === id;
              const triggerId = `guide-trigger-${id}`;
              const panelId = `guide-panel-${id}`;
              return (
                <Fragment key={id}>
                  <Typography
                    id={`guide-${id}`}
                    component="h3"
                    variant="subtitle1"
                    tabIndex={-1}
                    sx={{
                      gridColumn: 1,
                      scrollMarginTop: "calc(var(--app-header-height, 64px) + 1rem)",
                      borderBottom: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    <ButtonBase
                      id={triggerId}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => setSelection({ hash, id: open ? null : id })}
                      sx={{
                        display: "flex",
                        justifyContent: "flex-start",
                        gap: 1.25,
                        width: "100%",
                        minHeight: 48,
                        px: 1.25,
                        py: 0.75,
                        textAlign: "left",
                        fontWeight: 700,
                        color: open ? "primary.main" : "text.primary",
                        bgcolor: open ? (theme) => alpha(theme.palette.primary.main, 0.08) : "transparent",
                        "&:hover": { bgcolor: "action.hover" },
                        "&.Mui-focusVisible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: -2 },
                      }}
                    >
                      <Icon sx={{ fontSize: 20, color: "primary.main", flexShrink: 0 }} />
                      <Box component="span" sx={{ flex: 1 }}>{t(title)}</Box>
                      <ExpandMore
                        sx={{ fontSize: 19, flexShrink: 0, transform: open ? "rotate(180deg)" : undefined }}
                      />
                    </ButtonBase>
                  </Typography>
                  <Box
                    id={panelId}
                    role="region"
                    aria-labelledby={triggerId}
                    hidden={!open}
                    sx={{
                      display: open ? "block" : "none",
                      gridColumn: { md: 2 },
                      gridRow: { md: `1 / span ${TOPICS.length}` },
                      alignSelf: "start",
                      position: { md: "sticky" },
                      top: "calc(var(--app-header-height, 64px) + 1rem)",
                      minWidth: 0,
                      my: { xs: 1, md: 0 },
                      p: { xs: 1.75, md: 2.75 },
                      bgcolor: "background.paper",
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 2,
                    }}
                  >
                    {open && (
                      <Stack spacing={1.5}>
                        <Typography variant="h3" component="p" sx={{ display: { xs: "none", md: "block" } }}>
                          {t(title)}
                        </Typography>
                        {id === "save" ? (
                          <ImportSteps />
                        ) : (
                          <Typography color="text.secondary">{t(blurb)}</Typography>
                        )}
                        <Typography variant="body2" color="text.secondary">{t(detail)}</Typography>
                        <HowToUseDemo id={id} />
                      </Stack>
                    )}
                  </Box>
                </Fragment>
              );
            })}
          </Box>
        </Box>

        <Box
          component="aside"
          aria-labelledby="guide-jose-note"
          sx={{
            position: "relative",
            overflow: "hidden",
            py: { xs: 2, sm: 2.5 },
            pl: { xs: 4.5, sm: 7 },
            pr: { xs: 2, sm: 3 },
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1.25,
            "&::before": {
              content: '""',
              position: "absolute",
              inset: "0 auto 0 0",
              width: { xs: 22, sm: 36 },
              bgcolor: (theme) => alpha(theme.palette.primary.main, 0.035),
              backgroundImage: (theme) =>
                `repeating-linear-gradient(to bottom, transparent 0 23px, ${alpha(theme.palette.primary.main, 0.14)} 23px 24px)`,
              borderRight: "1px solid",
              borderColor: (theme) => alpha(theme.palette.secondary.main, 0.3),
            },
          }}
        >
          <Typography
            id="guide-jose-note"
            component="h2"
            variant="h3"
            color="primary.dark"
            sx={{ fontSize: { xs: 20, sm: 23 }, mb: 0.75 }}
          >
            {t("howToUseJoseNoteLabel")}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "68ch", lineHeight: 1.7 }}>
            {t("howToUseJoseNote")}
          </Typography>
        </Box>
      </Stack>
    </Container>
  );
}
