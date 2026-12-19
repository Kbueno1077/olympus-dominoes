"use client";

import type { MatchSnapshot } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import { FONT_HAND } from "@/muiTheme/typography";
import PlayScorepad from "@/modules/Play/PlayScorepad";
import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import CloseIcon from "@mui/icons-material/Close";
import { Box, IconButton, Modal, Stack, Tooltip, Typography } from "@mui/material";
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  match: MatchSnapshot;
  wood?: boolean;
};

const pageEase = [0.16, 0.84, 0.24, 1] as const;
const PAGE_MS = 550;

type PageProps = {
  /** MUI Modal keeps the page mounted through the exit while this is set. */
  in: boolean;
  onEnter?: () => void;
  onExited?: () => void;
  tabIndex?: number;
  onClose: () => void;
  match: MatchSnapshot;
};

function NotebookPage({
  in: shown,
  onEnter,
  onExited,
  tabIndex,
  onClose,
  match,
}: PageProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion() === true;
  const onEnterRef = useRef(onEnter);
  const onExitedRef = useRef(onExited);
  onEnterRef.current = onEnter;
  onExitedRef.current = onExited;

  useEffect(() => {
    if (shown) {
      onEnterRef.current?.();
      return;
    }
    const ms = reduceMotion ? 200 : PAGE_MS + 40;
    const id = window.setTimeout(() => onExitedRef.current?.(), ms);
    return () => window.clearTimeout(id);
  }, [shown, reduceMotion]);

  const shut = reduceMotion ? { opacity: 0, rotateY: 0 } : { rotateY: 90, opacity: 0 };
  const ajar = reduceMotion ? { opacity: 0, rotateY: 0 } : { rotateY: 86, opacity: 0.7 };

  return (
    <Box
      tabIndex={tabIndex ?? -1}
      onClick={onClose}
      sx={{
        position: "fixed",
        inset: 0,
        outline: "none",
        perspective: "1600px",
      }}
    >
      <motion.div
        initial={ajar}
        animate={shown ? { rotateY: 0, opacity: 1 } : shut}
        transition={
          reduceMotion
            ? { duration: 0.16 }
            : { duration: PAGE_MS / 1000, ease: pageEase }
        }
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          height: "100%",
          width: "min(420px, 100%)",
          originX: 1,
          originY: 0.5,
          outline: "none",
        }}
      >
        <Box
          role="dialog"
          aria-modal="true"
          aria-label={t("playNotesTitle")}
          onClick={(event) => event.stopPropagation()}
          sx={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            color: "#2a2118",
            backgroundColor: "#f4ecd8",
            backgroundImage: `
              linear-gradient(90deg, transparent 36px, rgba(176, 74, 74, 0.55) 36px, rgba(176, 74, 74, 0.55) 37px, transparent 37px),
              repeating-linear-gradient(#f4ecd8, #f4ecd8 27px, rgba(120, 156, 186, 0.35) 28px)
            `,
            backgroundPosition: "0 72px",
            boxShadow: "-18px 0 36px rgba(36, 22, 12, 0.32), inset 0 0 0 1px rgba(120, 86, 48, 0.18)",
            "&::after": {
              content: '""',
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              width: 18,
              pointerEvents: "none",
              background: "linear-gradient(90deg, #e7d7b8, #cbb892 45%, #a88962)",
              boxShadow: "inset 3px 0 0 rgba(120, 78, 42, 0.35)",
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
              pl: { xs: 6, sm: 6.5 },
              pr: 4,
              pt: { xs: 1.5, sm: 2.25 },
              pb: 1.25,
            }}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography
                variant="h5"
                sx={{
                  mb: 0.25,
                  fontFamily: FONT_HAND,
                  fontSize: { xs: 26, sm: 30 },
                  fontWeight: 400,
                  color: "#3a2a1c",
                }}
              >
                {t("playNotesTitle")}
              </Typography>
              <Typography variant="body2" sx={{ color: "#7a6550" }}>
                {t("gameNumber", { n: match.gameIndex })} ·{" "}
                {t("firstToPoints", { n: match.maxPoints })}
              </Typography>
            </Box>
            <Tooltip title={t("playCloseScorepad")}>
              <IconButton
                onPointerDown={tapFeedback}
                onClick={onClose}
                aria-label={t("playCloseScorepad")}
                sx={{ ...pressableSx, flexShrink: 0, color: "#5c4634" }}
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
              pl: { xs: 6, sm: 6.5 },
              pr: 4,
              py: 1.5,
              pb: { xs: "max(24px, env(safe-area-inset-bottom))", sm: 2.5 },
            }}
          >
            <PlayScorepad match={match} compact />
          </Box>
        </Box>
      </motion.div>
    </Box>
  );
}

/**
 * Right-side notebook: the page swings open from its binding,
 * then folds shut the same way when it closes.
 */
export default function PlayNotesDrawer({ open, onClose, match }: Props) {
  return (
    <Modal open={open} onClose={onClose} closeAfterTransition>
      <NotebookPage in={open} onClose={onClose} match={match} />
    </Modal>
  );
}
