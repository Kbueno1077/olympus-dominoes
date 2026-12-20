"use client";

import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import {
  woodContainedSx,
  woodMute,
  woodOutlinedSx,
  woodPaperSx,
} from "@/modules/Play/woodChrome";
import { useTranslation } from "@/i18n/useTranslation";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import PersonOutlined from "@mui/icons-material/PersonOutlined";
import SortOutlined from "@mui/icons-material/SortOutlined";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from "@mui/material";

type Props = {
  wood?: boolean;
  open: boolean;
  onChooseYou: () => void;
  onChoosePartner: () => void;
  onOrganize: () => void;
};

/**
 * 2v2: when your team owns the open, pick You vs Partner.
 * Hand stays visible behind the dialog backdrop.
 */
export default function PlayOpenerDialog({
  wood = false,
  open,
  onChooseYou,
  onChoosePartner,
  onOrganize,
}: Props) {
  const { t } = useTranslation();

  return (
    <Dialog
      open={open}
      onClose={() => {
        /* must pick You or Partner */
      }}
      disableEscapeKeyDown
      aria-labelledby="play-opener-title"
      aria-describedby="play-opener-desc"
      maxWidth="xs"
      fullWidth
      PaperProps={{
        sx: wood ? woodPaperSx : {
          bgcolor: "background.paper",
          backgroundImage: "none",
        },
      }}
      BackdropProps={wood ? { sx: { backgroundColor: "#120c0acc" } } : undefined}
    >
      <DialogTitle id="play-opener-title" sx={wood ? { color: "#fff6dc" } : undefined}>
        {t("playChooseOpenerTitle")}
      </DialogTitle>
      <DialogContent>
        <Typography id="play-opener-desc" variant="body2" sx={{ color: wood ? woodMute : "text.secondary" }}>
          {t("playChooseOpenerBody")}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: "wrap" }}>
        <Stack spacing={1} sx={{ width: "100%" }}>
          <Button
            fullWidth
            variant="outlined"
            color="inherit"
            startIcon={<SortOutlined sx={{ fontSize: 18 }} />}
            onPointerDown={tapFeedback}
            onClick={onOrganize}
            sx={{ ...pressableSx, ...(wood && woodOutlinedSx) }}
          >
            {t("playOrganize")}
          </Button>
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{ width: "100%" }}
          >
            <Button
              fullWidth
              variant="contained"
              color="primary"
              onPointerDown={tapFeedback}
              onClick={onChooseYou}
              startIcon={<PersonOutlined sx={{ fontSize: 18 }} />}
              sx={{ ...pressableSx, ...(wood && woodContainedSx) }}
            >
              {t("playChooseOpenerYou")}
            </Button>
            <Button
              fullWidth
              variant="outlined"
              color="primary"
              startIcon={<GroupsOutlined sx={{ fontSize: 18 }} />}
              onPointerDown={tapFeedback}
              onClick={onChoosePartner}
              sx={{ ...pressableSx, ...(wood && woodOutlinedSx) }}
            >
              {t("playChooseOpenerPartner")}
            </Button>
          </Stack>
        </Stack>
      </DialogActions>
    </Dialog>
  );
}
