"use client";

import Header from "@/components/Header/Header";
import { useMatchStore } from "@/lib/matchStore";
import { Box } from "@mui/material";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const FULL_BLEED_PATHS = new Set([
  "/stats",
  "/compare",
  "/history",
  "/podium",
  "/leaderboard",
  "/tools",
  "/play",
  "/play/3d",
  "/f-lab",
]);

/** Prefer dynamic viewport height on mobile browsers (URL chrome). */
const VIEWPORT_HEIGHT = {
  xs: "100dvh",
  md: "100vh",
};

/**
 * Single scroll owner for the site. Document scroll is disabled in globals.css
 * so mobile does not stack html/body scroll under this section (overscroll past
 * content). Full-bleed dashboards still use inner pane scroll on md+.
 *
 * /play keeps the site header on setup; once a match is dealt, the table owns
 * chrome via the config drawer and the header hides.
 */
export default function AppShell({ children }) {
  const pathname = usePathname();
  const playTableActive = useMatchStore((s) => s.playTableActive);
  const fullBleed =
    FULL_BLEED_PATHS.has(pathname) ||
    pathname.startsWith("/history/") ||
    pathname.startsWith("/watch/");
  const playPath = pathname === "/play" || pathname === "/play/3d";
  const playInMatch = playPath && playTableActive;
  const woodSetup = pathname === "/play/3d" && !playInMatch;

  useEffect(() => {
    if (!playInMatch) return;
    document.documentElement.style.setProperty("--app-header-height", "0px");
    document.documentElement.classList.add("play-match");
    const tuckChrome = () => {
      const extra = document.documentElement.scrollHeight - window.innerHeight;
      if (extra > 0) window.scrollTo(0, extra);
    };
    tuckChrome();
    const later = window.setTimeout(tuckChrome, 250);
    window.addEventListener("touchend", tuckChrome, { passive: true });
    return () => {
      window.clearTimeout(later);
      window.removeEventListener("touchend", tuckChrome);
      document.documentElement.classList.remove("play-match");
      document.documentElement.style.removeProperty("--app-header-height");
      window.scrollTo(0, 0);
    };
  }, [playInMatch]);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        height: VIEWPORT_HEIGHT,
        maxHeight: VIEWPORT_HEIGHT,
        width: "100%",
        maxWidth: "100%",
        overflow: "hidden",
      }}
    >
      {!playInMatch && <Header />}
      <Box
        id="app-shell-scroll"
        component="section"
        sx={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          pt: playInMatch ? 0 : 8,
          minHeight: 0,
          width: "100%",
          maxWidth: "100%",
          pb: playInMatch
            ? 0
            : fullBleed
              ? { xs: 2, md: 0 }
              : { xs: 10, sm: 8 },
          overflowX: "clip",
          overflowY: playInMatch
            ? "hidden"
            : fullBleed
              ? { xs: "auto", md: "hidden" }
              : "auto",
          WebkitOverflowScrolling: "touch",
          overscrollBehaviorY: "contain",
          ...(woodSetup && {
            backgroundColor: "#1c110e",
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgb(232 194 122 / 0.16) 1px, transparent 0)",
            backgroundSize: "22px 22px",
          }),
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
