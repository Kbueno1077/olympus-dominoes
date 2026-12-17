"use client";

import { useHasMounted } from "@/hooks/useHasMounted";
import { LANGUAGES } from "@/i18n/translations";
import { useTranslation } from "@/i18n/useTranslation";
import { navTransitionTypes } from "@/lib/navTransition";
import { useMatchStore } from "@/lib/matchStore";
import BarChartOutlined from "@mui/icons-material/BarChartOutlined";
import CompareArrowsOutlined from "@mui/icons-material/CompareArrowsOutlined";
import EmojiEventsOutlined from "@mui/icons-material/EmojiEventsOutlined";
import ExpandMore from "@mui/icons-material/ExpandMore";
import HistoryOutlined from "@mui/icons-material/HistoryOutlined";
import HomeOutlined from "@mui/icons-material/HomeOutlined";
import LeaderboardOutlined from "@mui/icons-material/LeaderboardOutlined";
import CallMergeOutlined from "@mui/icons-material/CallMergeOutlined";
import LockOutlined from "@mui/icons-material/LockOutlined";
import ScienceOutlined from "@mui/icons-material/ScienceOutlined";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import ViewInArOutlined from "@mui/icons-material/ViewInArOutlined";
import {
  Box,
  Button,
  Divider,
  ListItemIcon,
  ListItemText,
  ListSubheader,
  Menu,
  MenuItem,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

/**
 * Standard nav dropdown — closed trigger shows the current section.
 * `dense` hides the label (icon-only) so /play landscape keeps chrome tiny.
 */
export default function NavMenu({ dense = false, wood = false }) {
  const { t, language, setLanguage } = useTranslation();
  const pathname = usePathname();
  const hasMounted = useHasMounted();
  const isGameStarted = useMatchStore((s) => s.isGameStarted);
  const [anchorEl, setAnchorEl] = useState(null);
  const open = Boolean(anchorEl);
  const matchInProgress = hasMounted && isGameStarted;
  const currentLanguage =
    LANGUAGES.find((entry) => entry.code === language) ?? LANGUAGES[0];

  const items = useMemo(
    () => [
      {
        href: "/",
        label: t("dashboard"),
        match: (p) => p === "/",
        Icon: HomeOutlined,
      },
      {
        href: "/play",
        label: t("navPlay"),
        match: (p) => p === "/play",
        Icon: SmartToyOutlined,
      },
      {
        href: "/play/3d",
        label: t("playWithBots3D"),
        match: (p) => p === "/play/3d",
        Icon: ViewInArOutlined,
      },
      {
        href: "/match",
        label: t("navMatch"),
        match: (p) => p.startsWith("/match"),
        inProgress: matchInProgress,
        Icon: EditNoteOutlined,
      },
      {
        href: "/history",
        label: t("historyNav"),
        match: (p) => p.startsWith("/history"),
        Icon: HistoryOutlined,
      },
      {
        href: "/leaderboard",
        label: t("leaderboardNav"),
        match: (p) => p === "/leaderboard" || p.startsWith("/leaderboard/"),
        Icon: LeaderboardOutlined,
      },
      {
        href: "/stats",
        label: t("statsNav"),
        match: (p) => p === "/stats" || p.startsWith("/stats/"),
        Icon: BarChartOutlined,
      },
      {
        href: "/compare",
        label: t("compareNav"),
        match: (p) => p.startsWith("/compare"),
        Icon: CompareArrowsOutlined,
      },
      {
        href: "/podium",
        label: t("podiumNav"),
        match: (p) => p === "/podium" || p.startsWith("/podium/"),
        Icon: EmojiEventsOutlined,
      },
      {
        href: "/tools",
        label: t("mergeNav"),
        match: (p) => p === "/tools" || p.startsWith("/tools/"),
        Icon: CallMergeOutlined,
        gated: true,
      },
      {
        href: "/f-lab",
        label: t("fLabNav"),
        match: (p) => p === "/f-lab" || p.startsWith("/f-lab/"),
        Icon: ScienceOutlined,
        gated: true,
      },
    ],
    [t, matchInProgress]
  );

  const activeItem = items.find((item) => item.match(pathname)) ?? items[0];
  const ActiveIcon = activeItem.Icon;

  return (
    <>
      <Button
        size="small"
        color="inherit"
        aria-label={`${activeItem.label}. ${t("language")}: ${currentLanguage.name}`}
        aria-haspopup="menu"
        aria-expanded={open ? "true" : undefined}
        onClick={(e) => setAnchorEl(e.currentTarget)}
        startIcon={<ActiveIcon sx={{ fontSize: dense ? 16 : 18 }} />}
        endIcon={
          <ExpandMore
            sx={{
              fontSize: dense ? 16 : 18,
              transform: open ? "rotate(180deg)" : "none",
              transition: "transform 160ms ease",
            }}
          />
        }
        sx={{
          color: wood ? "#fff6dc" : "text.primary",
          fontWeight: 600,
          px: dense ? 0.55 : { xs: 0.75, sm: 1.25 },
          py: dense ? 0.15 : undefined,
          minWidth: 0,
          minHeight: dense ? 28 : undefined,
          flexShrink: 0,
          textTransform: "none",
          border: "1px solid",
          borderColor: wood ? "#c49655" : "rgba(61, 52, 39, 0.32)",
          backgroundColor: wood ? "#2a1a14" : "#FDFAF4",
          "&:hover": {
            backgroundColor: wood ? "#3b241c" : "#E5D5BA",
            color: wood ? "#fff6dc" : "#241D14",
            borderColor: wood ? "#e8c27a" : "rgba(61, 52, 39, 0.32)",
          },
          "& .MuiButton-startIcon": {
            mr: dense ? 0 : 0.75,
            ml: 0,
          },
          "& .MuiButton-endIcon": {
            ml: dense ? 0.15 : { xs: 0.25, sm: 0.5 },
          },
        }}
      >
        <Box
          component="span"
          sx={{
            display: "inline-flex",
            alignItems: "center",
            gap: 0.65,
            minWidth: 0,
          }}
        >
          {dense ? null : (
            <Box
              component="span"
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {activeItem.label}
            </Box>
          )}
          {dense ? null : (
            <Box component="span" sx={{ color: "text.disabled" }}>
              ·
            </Box>
          )}
          <Box
            component="span"
            aria-hidden
            sx={{ fontSize: dense ? 14 : 16, lineHeight: 1 }}
          >
            {currentLanguage.flag}
          </Box>
          <Box component="span">{currentLanguage.short}</Box>
        </Box>
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 0.75,
              minWidth: 200,
              borderRadius: 1.5,
              border: "1px solid",
              borderColor: wood ? "#966534" : "divider",
              color: wood ? "#fff6dc" : "text.primary",
              bgcolor: wood ? "#241611" : "background.paper",
              backgroundImage: wood
                ? "linear-gradient(180deg, #3b241c 0%, #271812 46%, #1c110e 100%)"
                : "none",
              boxShadow: (theme) => theme.customShadows.z8,
            },
          },
        }}
      >
        {items.map((item) => {
          const active = item.href === activeItem.href;
          const Icon = item.Icon;
          return (
            <MenuItem
              key={item.href}
              component={Link}
              href={item.href}
              transitionTypes={navTransitionTypes(pathname, item.href)}
              onClick={() => setAnchorEl(null)}
              sx={{
                py: 1.1,
                px: 1.75,
                gap: 0.5,
                borderLeft: "3px solid",
                borderColor: active
                  ? (wood ? "#e8c27a" : "primary.main")
                  : item.inProgress
                    ? (theme) => alpha(theme.palette.secondary.main, 0.55)
                    : "transparent",
                backgroundColor: active
                  ? (wood ? "#5c3b24" : (theme) => alpha(theme.palette.primary.main, 0.07))
                  : "transparent",
                color: wood ? "#fff6dc" : active ? "primary.dark" : "text.primary",
                "&:hover": {
                  backgroundColor: wood
                    ? "#3b241c"
                    : (theme) => alpha(theme.palette.primary.main, 0.06),
                },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 34,
                  color: wood ? "#e8c27a" : active ? "primary.main" : "text.secondary",
                }}
              >
                <Icon sx={{ fontSize: 20 }} />
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                secondary={
                  item.inProgress && !active ? t("navMatchInProgress") : null
                }
                primaryTypographyProps={{
                  fontWeight: active ? 700 : 500,
                  fontSize: 14,
                  ...(wood && { color: "#fff6dc" }),
                }}
                secondaryTypographyProps={{
                  fontSize: 11,
                  color: wood ? "#efe1bf" : "text.secondary",
                }}
              />
              {item.gated ? (
                <LockOutlined
                  sx={{ fontSize: 16, color: "text.secondary", ml: 0.5 }}
                />
              ) : null}
            </MenuItem>
          );
        })}
        <Divider sx={{ my: 0.5 }} />
        <ListSubheader
          disableSticky
          sx={{
            lineHeight: 2,
            fontSize: 11,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: wood ? "#e8c27a" : "text.secondary",
          }}
        >
          {t("language")}
        </ListSubheader>
        {LANGUAGES.map((entry) => {
          const selected = entry.code === language;
          return (
            <MenuItem
              key={entry.code}
              selected={selected}
              onClick={() => setLanguage(entry.code)}
              sx={{
                py: 1.1,
                px: 1.75,
                gap: 0.5,
                ...(wood && {
                  color: "#fff6dc",
                  "&.Mui-selected": { backgroundColor: "#5c3b24" },
                }),
              }}
            >
              <ListItemIcon sx={{ minWidth: 34, fontSize: 18 }}>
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
                  color: wood ? "#efe1bf" : "text.secondary",
                }}
              />
            </MenuItem>
          );
        })}
      </Menu>
    </>
  );
}
