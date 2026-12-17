"use client";

import type { MatchSnapshot } from "@/lib/play/types";
import { useTranslation } from "@/i18n/useTranslation";
import PlayScorepad from "@/modules/Play/PlayScorepad";
import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import { woodMute, woodPaperSx } from "@/modules/Play/woodChrome";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Drawer,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";

type Props = {
  open: boolean;
  onClose: () => void;
  match: MatchSnapshot;
  wood?: boolean;
};

/**
 * Right-side notebook: match standing and finished games.
 * Pace, the hand log, and language live in PlayConfigDrawer.
 */
export default function PlayNotesDrawer({
  open,
  onClose,
  match,
  wood = false,
}: Props) {
  const { t } = useTranslation();

  return (
    <Drawer
        anchor="right"
        open={open}
        onClose={onClose}
        ModalProps={{
          keepMounted: true,
        }}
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
              {t("playNotesTitle")}
            </Typography>
            <Typography variant="body2" sx={{ color: wood ? woodMute : "text.secondary" }}>
              {t("gameNumber", { n: match.gameIndex })} ·{" "}
              {t("firstToPoints", { n: match.maxPoints })}
            </Typography>
          </Box>
          <Tooltip title={t("playCloseScorepad")}>
            <IconButton
              onPointerDown={tapFeedback}
              onClick={onClose}
              aria-label={t("playCloseScorepad")}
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
            overflowY: "scroll",
            WebkitOverflowScrolling: "touch",
            overscrollBehavior: "contain",
            touchAction: "pan-y",
            px: { xs: 2, sm: 2.5 },
            py: 2,
            pb: { xs: "max(24px, env(safe-area-inset-bottom))", sm: 2.5 },
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <PlayScorepad match={match} compact />
        </Box>
      </Drawer>
  );
}
