"use client";

import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import { woodMute, woodOutlinedSx, woodPaperSx } from "@/modules/Play/woodChrome";
import { useTranslation } from "@/i18n/useTranslation";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

type Props = {
  immersive?: boolean;
  open: boolean;
  onClose: () => void;
  onEndMatch: () => void;
  onLeave: () => void;
};

export default function PlayLeaveDialog({
  immersive = false,
  open,
  onClose,
  onEndMatch,
  onLeave,
}: Props) {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="play-leave-title"
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: immersive ? woodPaperSx : {
          bgcolor: "background.paper",
          backgroundImage: "none",
        },
      }}
      BackdropProps={immersive ? { sx: { backgroundColor: "#120c0acc" } } : undefined}
    >
      <DialogTitle id="play-leave-title" sx={immersive ? { color: "#fff6dc" } : undefined}>
        {t("playLeaveTitle")}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1.25} sx={{ pb: 1 }}>
          <Button
            fullWidth
            variant="contained"
            color="secondary"
            onPointerDown={tapFeedback}
            onClick={onEndMatch}
            sx={{ ...pressableSx, minHeight: 52, ...(immersive && { color: "#fff6dc", backgroundColor: "#8c3e20", "&:hover": { backgroundColor: "#a34b28" } }) }}
          >
            {t("playEndMatch")}
          </Button>
          <Typography variant="body2" sx={{ color: immersive ? woodMute : "text.secondary" }}>
            {t("playEndMatchBody")}
          </Typography>
          <Button
            fullWidth
            variant="outlined"
            color="primary"
            onPointerDown={tapFeedback}
            onClick={onLeave}
            sx={{ ...pressableSx, minHeight: 52, mt: 0.5, ...(immersive && woodOutlinedSx) }}
          >
            {t("playPauseMatch")}
          </Button>
          <Typography variant="body2" sx={{ color: immersive ? woodMute : "text.secondary" }}>
            {t(immersive ? "playPauseMatch3DBody" : "playPauseMatchBody")}
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
