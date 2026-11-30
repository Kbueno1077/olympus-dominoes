"use client";

import NavMenu from "@/components/Header/NavMenu";
import { useTranslation } from "@/i18n/useTranslation";
import { useMatchStore } from "@/lib/matchStore";
import StatsDataDrawer from "@/modules/Analytics/StatsDataDrawer";
import FolderOpenOutlined from "@mui/icons-material/FolderOpenOutlined";
import {
  AppBar,
  Box,
  Container,
  IconButton,
  Stack,
  Toolbar,
  Typography,
} from "@mui/material";
import { alpha, useTheme } from "@mui/material/styles";
import PixelVeil from "@/components/PixelVeil";
import { chromeReadabilitySx } from "@/modules/Analytics/dashboardChrome";
import { motion } from "framer-motion";
import Link from "next/link";
import { useEffect, useState } from "react";

const HEADER_PX = 64;
const APP_ICON_SRC = "/app-icon.png";

/**
 * Site chrome for most routes. /play hides this bar only while a match is
 * dealt — setup keeps the navbar; see AppShell + playTableActive.
 */
export default function Header() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [isScrolled, setIsScrolled] = useState(false);
  const dataDrawerOpen = useMatchStore((s) => s.statsDataDrawerOpen);
  const setDataDrawerOpen = useMatchStore((s) => s.setStatsDataDrawerOpen);

  useEffect(() => {
    // Document scroll is locked; AppShell section owns scroll on mobile.
    const shell = document.getElementById("app-shell-scroll");
    const onScroll = () => {
      const shellTop = shell?.scrollTop ?? 0;
      setIsScrolled(window.scrollY > 8 || shellTop > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    shell?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      shell?.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--app-header-height",
      `${HEADER_PX}px`
    );
    return () => {
      document.documentElement.style.removeProperty("--app-header-height");
    };
  }, []);

  return (
    <>
      <AppBar
      position="fixed"
      elevation={0}
      color="inherit"
      sx={{
        backgroundColor: "rgb(241 231 214 / 0.94)",
        backgroundImage: "none",
        backdropFilter: "blur(28px)",
        WebkitBackdropFilter: "blur(28px)",
        color: "text.primary",
        borderBottom: `1px solid ${alpha(
          theme.palette.grey[600],
          isScrolled ? 0.16 : 0
        )}`,
        boxShadow: "none",
        height: HEADER_PX,
        overflow: "hidden",
        transition: "border-color 200ms ease",
        viewTransitionName: "site-header",
      }}
    >
      <PixelVeil />
      <Container
        maxWidth={false}
        sx={{
          position: "relative",
          zIndex: 1,
          px: { xs: 1.5, sm: 2, md: 2.5 },
          ...chromeReadabilitySx,
        }}
      >
        <Toolbar
          variant="regular"
          disableGutters
          sx={{
            justifyContent: "space-between",
            alignItems: "center",
            gap: { xs: 0.5, sm: 1.5 },
            "@media all": {
              minHeight: HEADER_PX,
              height: HEADER_PX,
            },
            minHeight: HEADER_PX,
            height: HEADER_PX,
            maxHeight: HEADER_PX,
            flexWrap: "nowrap",
          }}
        >
          <Box sx={{ minWidth: 0, flex: "1 1 auto" }}>
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              <Stack
                component={Link}
                href="/"
                transitionTypes={["nav-back"]}
                aria-label="Olympus Dominoes"
                direction="row"
                alignItems="center"
                spacing={{ xs: 1, sm: 1.5 }}
                sx={{
                  textDecoration: "none",
                  color: "inherit",
                  width: "fit-content",
                  maxWidth: "100%",
                }}
              >
                <Box
                  component="img"
                  src={APP_ICON_SRC}
                  alt=""
                  aria-hidden
                  sx={{
                    width: { xs: 32, sm: 36 },
                    height: { xs: 32, sm: 36 },
                    borderRadius: 1.25,
                    flexShrink: 0,
                    display: "block",
                    objectFit: "cover",
                    boxShadow: (muiTheme) =>
                      `0 0 0 1px ${alpha(muiTheme.palette.grey[600], 0.14)}`,
                  }}
                />
                <Box sx={{ display: { xs: "none", sm: "block" }, minWidth: 0 }}>
                  <Typography
                    component="p"
                    noWrap
                    sx={{
                      fontFamily: (muiTheme) =>
                        muiTheme.typography.h2.fontFamily,
                      fontWeight: 700,
                      fontSize: { xs: 16, sm: 22 },
                      lineHeight: 1.1,
                      letterSpacing: "-0.01em",
                      color: "primary.dark",
                    }}
                  >
                    Olympus Dominoes
                  </Typography>
                </Box>
              </Stack>
            </motion.div>
          </Box>

          <Stack
            direction="row"
            alignItems="center"
            spacing={{ xs: 0.35, sm: 1 }}
            sx={{
              flexShrink: 0,
              flexWrap: "nowrap",
            }}
          >
            <NavMenu />
            <IconButton
              size="small"
              color="inherit"
              aria-label={t("statsManageData")}
              onClick={() => setDataDrawerOpen(true)}
              sx={{
                color: "text.primary",
                backgroundColor: "#FDFAF4",
                border: "1px solid",
                borderColor: "rgba(61, 52, 39, 0.32)",
                borderRadius: 1.5,
                "&:hover": {
                  backgroundColor: "#E5D5BA",
                  color: "#241D14",
                  borderColor: "rgba(61, 52, 39, 0.32)",
                },
              }}
            >
              <FolderOpenOutlined sx={{ fontSize: 20 }} />
            </IconButton>
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
      <StatsDataDrawer
        open={dataDrawerOpen}
        onClose={() => setDataDrawerOpen(false)}
      />
    </>
  );
}
