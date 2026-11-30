"use client";

import Iconify from "@/components/Iconify";
import PixelVeil from "@/components/PixelVeil";
import ActiveDatasetPlayersAccordion from "@/modules/Analytics/ActiveDatasetPlayersAccordion";
import DatasetsPanel from "@/modules/Analytics/DatasetsPanel";
import { GlassPanel, chromeReadabilitySx } from "@/modules/Analytics/dashboardChrome";
import { useTranslation } from "@/i18n/useTranslation";
import CloseIcon from "@mui/icons-material/Close";
import {
  Box,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";

type Props = {
  open: boolean;
  onClose: () => void;
};

/**
 * Dataset import / switch lives here so the dashboard stays about the numbers.
 */
export default function StatsDataDrawer({ open, onClose }: Props) {
  const { t } = useTranslation();

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{
        sx: {
          width: { xs: "100%", sm: 420 },
          maxWidth: "100%",
          height: "100%",
          maxHeight: "100%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          backgroundColor: "rgb(241 231 214 / 0.94)",
          backgroundImage: "none",
          backdropFilter: "blur(28px)",
          WebkitBackdropFilter: "blur(28px)",
        },
      }}
    >
      <Box
        sx={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          height: "100%",
          minHeight: 0,
          overflow: "hidden",
        }}
      >
      <PixelVeil />
      <Stack
        direction="row"
        alignItems="flex-start"
        justifyContent="space-between"
        spacing={1}
        sx={{
          position: "relative",
          zIndex: 1,
          flexShrink: 0,
          px: 2.5,
          pt: 2.5,
          pb: 1.5,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 0.25 }}>
            <Iconify
              icon="ion:folder-outline"
              sx={{
                width: 22,
                height: 22,
                color: "primary.main",
                flexShrink: 0,
              }}
            />
            <Typography variant="h5" sx={{ color: "#241D14" }}>
              {t("statsDataTitle")}
            </Typography>
          </Stack>
          <Typography variant="body2" sx={{ color: "#3D3427" }}>
            {t("statsDataHint")}
          </Typography>
        </Box>
        <IconButton
          onClick={onClose}
          aria-label={t("cancel")}
          sx={{ flexShrink: 0 }}
        >
          <CloseIcon />
        </IconButton>
      </Stack>
      <Box
        sx={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          minHeight: 0,
          overflowX: "hidden",
          overflowY: "auto",
          ...chromeReadabilitySx,
          WebkitOverflowScrolling: "touch",
          overscrollBehavior: "contain",
          px: 2.5,
          py: 2,
          pb: { xs: 4, sm: 2.5 },
        }}
      >
        <GlassPanel>
          <DatasetsPanel embedded />
        </GlassPanel>
      </Box>
      <Box sx={{ position: "relative", zIndex: 1 }}>
        <ActiveDatasetPlayersAccordion />
      </Box>
      </Box>
    </Drawer>
  );
}
