"use client";

import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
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
  open: boolean;
  onClose: () => void;
  onEndMatch: () => void;
  onLeave: () => void;
};

export default function PlayLeaveDialog({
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
        sx: {
          bgcolor: "background.paper",
          backgroundImage: "none",
        },
      }}
    >
      <DialogTitle id="play-leave-title">{t("playLeaveTitle")}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.25} sx={{ pb: 1 }}>
          <Button
            fullWidth
            variant="contained"
            color="secondary"
            onPointerDown={tapFeedback}
            onClick={onEndMatch}
            sx={{ ...pressableSx, minHeight: 52 }}
          >
            {t("playEndMatch")}
          </Button>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("playEndMatchBody")}
          </Typography>
          <Button
            fullWidth
            variant="outlined"
            color="primary"
            onPointerDown={tapFeedback}
            onClick={onLeave}
            sx={{ ...pressableSx, minHeight: 52, mt: 0.5 }}
          >
            {t("playPauseMatch")}
          </Button>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("playPauseMatchBody")}
          </Typography>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
