"use client";

import DominoTile from "@/components/DominoTile";
import Iconify from "@/components/Iconify";
import QrCodeDialog from "@/components/QrCodeDialog";
import {
  ANDROID_APK_FILENAME,
  ANDROID_APK_PATH,
  ANDROID_APP_URL,
  IOS_APP_URL,
  SITE_URL,
  androidApkHref,
} from "@/lib/appLinks";
import { useHasMounted } from "@/hooks/useHasMounted";
import { useTranslation } from "@/i18n/useTranslation";
import { useMatchStore } from "@/lib/matchStore";
import { readPlaySession } from "@/lib/play/playSession";
import ExpandMore from "@mui/icons-material/ExpandMore";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import PhoneIphoneOutlined from "@mui/icons-material/PhoneIphoneOutlined";
import QrCode2Outlined from "@mui/icons-material/QrCode2Outlined";
import SmartToyOutlined from "@mui/icons-material/SmartToyOutlined";
import {
  Box,
  Button,
  Card,
  Collapse,
  Container,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useState, useEffect } from "react";
import QRCode from "qrcode";

// The opening hand: a spread of tiles that doubles as the hero art.
const HERO_TILES = [
  { top: 9, bottom: 9, rotate: -9 },
  { top: 6, bottom: 3, rotate: -3 },
  { top: 5, bottom: 5, rotate: 3 },
  { top: 2, bottom: 7, rotate: 9 },
];

const FEATURES = [
  { kicker: "featurePlayersKicker", value: "featurePlayers" },
  { kicker: "featureModesKicker", value: "featureModes" },
  { kicker: "featureLocalKicker", value: "featureLocal" },
];

const HOW_STEPS = [
  { title: "howStep1Title", body: "howStep1Body" },
  { title: "howStep2Title", body: "howStep2Body" },
  { title: "howStep3Title", body: "howStep3Body" },
  { title: "howStep4Title", body: "howStep4Body", optional: true },
];

// The last bone is the optional step: it waits a beat, then tips a little less.
const HOW_TRAIN = [
  { top: 6, bottom: 3, rest: 36 },
  { top: 3, bottom: 5, rest: 38 },
  { top: 8, bottom: 4, rest: 40 },
  { top: 5, bottom: 1, rest: 32, apart: true },
];

const TRAIN_SIZE = 36;

const FOOTER_LINKS = [
  { href: "/privacy", key: "privacyLink" },
  { href: "/changelog", key: "changelogLink" },
  { href: "/how-to-use", key: "howToUseLink" },
];

const SPLIT_SIDES = [
  {
    id: "phone",
    title: "homeAppTitle",
    icon: PhoneIphoneOutlined,
    blurb: "homeAppBulletScore",
    bullets: [
      "homeAppBulletConcurrent",
      "homeAppBulletHistory",
      "homeAppBulletExport",
    ],
  },
  {
    id: "web",
    title: "homeWebTitle",
    icon: LanguageOutlined,
    blurb: "homeWebBulletAnalytics",
    bullets: [
      "homeWebBulletSingleGame",
      "homeWebBulletThrowaway",
      "homeWebBulletSourceOfTruth",
    ],
  },
];

const ANDROID_DISABLED = ANDROID_APP_URL == null;

/** Same side inset as the site header so home sections share one left edge. */
const PAGE_INSET = { xs: 1.5, sm: 2, md: 2.5 };
const PAGE_GAP = { xs: 5, md: 6 };

const SECTION_LABEL_SX = {
  color: "text.secondary",
  mb: 2,
};

function StoreLinkRow({
  t,
  href,
  label,
  icon,
  disabled = false,
  comingSoon = false,
  downloadName,
  onShowQr,
}) {
  const canNavigate = Boolean(href) && !disabled;
  const isHttp = canNavigate && /^https?:\/\//i.test(href);

  return (
    <Stack direction="row" spacing={1} alignItems="stretch" sx={{ width: "100%" }}>
      <Button
        component={canNavigate ? "a" : "button"}
        href={canNavigate ? href : undefined}
        target={isHttp ? "_blank" : undefined}
        rel={isHttp ? "noopener noreferrer" : undefined}
        download={downloadName || undefined}
        onClick={canNavigate || disabled ? undefined : onShowQr}
        disabled={disabled}
        variant="contained"
        size="large"
        startIcon={icon}
        fullWidth
        sx={{
          justifyContent: "flex-start",
          "& .MuiButton-startIcon": { mr: 1.25 },
        }}
      >
        <Box
          component="span"
          sx={{
            display: "flex",
            width: "100%",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <span>{label}</span>
          {comingSoon ? (
            <Typography
              component="span"
              variant="caption"
              sx={{
                textTransform: "uppercase",
                opacity: 0.85,
              }}
            >
              {t("qrComingSoon")}
            </Typography>
          ) : null}
        </Box>
      </Button>
      <IconButton
        onClick={onShowQr}
        disabled={disabled}
        aria-label={t("qrShowAria", { name: label })}
        sx={{
          width: 48,
          height: 48,
          flexShrink: 0,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 1.5,
          bgcolor: (theme) => alpha(theme.palette.common.white, 0.55),
        }}
      >
        <QrCode2Outlined />
      </IconButton>
    </Stack>
  );
}

function InlineQrStamp({ href, label, comingSoon = false, onOpen }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    if (!href || comingSoon) {
      setSrc(null);
      return;
    }
    let cancelled = false;
    void QRCode.toDataURL(href, {
      width: 176,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#241D14", light: "#FFFFFFFF" },
    }).then((dataUrl) => {
      if (!cancelled) setSrc(dataUrl);
    });
    return () => {
      cancelled = true;
    };
  }, [href, comingSoon]);

  return (
    <Box
      component="button"
      type="button"
      onClick={onOpen}
      disabled={comingSoon}
      aria-label={label}
      sx={{
        flexShrink: 0,
        p: 0.75,
        m: 0,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 1.5,
        bgcolor: "common.white",
        cursor: comingSoon ? "default" : "pointer",
        WebkitAppearance: "none",
        appearance: "none",
        "&:focus": { outline: "none" },
        "&:focus-visible": {
          outline: "2px solid",
          outlineColor: "primary.main",
          outlineOffset: 2,
        },
      }}
    >
      {comingSoon || !href ? (
        <Box
          sx={{
            width: 88,
            height: 88,
            display: "grid",
            placeItems: "center",
            borderRadius: 1,
            bgcolor: (theme) => alpha(theme.palette.grey[500], 0.08),
          }}
        />
      ) : src ? (
        <Box
          component="img"
          src={src}
          alt=""
          width={88}
          height={88}
          sx={{ display: "block" }}
        />
      ) : (
        <Box sx={{ width: 88, height: 88 }} />
      )}
    </Box>
  );
}

function SideActions({ sideId, t, onShowQr, apkHref }) {
  switch (sideId) {
    case "phone":
      return (
        <Stack spacing={1} sx={{ width: "100%" }}>
          <StoreLinkRow
            t={t}
            href={IOS_APP_URL}
            label={t("homeAppStore")}
            icon={
              <Iconify
                icon="ion:logo-apple-appstore"
                sx={{ width: 28, height: 28 }}
              />
            }
            onShowQr={() =>
              onShowQr({ title: t("qrIos"), href: IOS_APP_URL })
            }
          />
          <StoreLinkRow
            t={t}
            href={ANDROID_APP_URL ?? undefined}
            label={t("homePlayStore")}
            disabled={ANDROID_DISABLED}
            comingSoon={ANDROID_DISABLED}
            icon={
              <Iconify
                icon="ion:logo-google-playstore"
                sx={{ width: 26, height: 26 }}
              />
            }
            onShowQr={() =>
              onShowQr({
                title: t("qrAndroid"),
                href: ANDROID_APP_URL,
                comingSoon: ANDROID_DISABLED,
              })
            }
          />
          <StoreLinkRow
            t={t}
            href={ANDROID_APK_PATH}
            label={t("homeApk")}
            downloadName={ANDROID_APK_FILENAME}
            icon={
              <Iconify
                icon="ion:logo-android"
                sx={{ width: 26, height: 26 }}
              />
            }
            onShowQr={() =>
              onShowQr({
                title: t("qrApk"),
                href: apkHref,
                hint: t("qrApkBody"),
              })
            }
          />
        </Stack>
      );
    case "web":
      return (
        <Stack direction="row" spacing={1.5} alignItems="center">
          <InlineQrStamp
            href={SITE_URL}
            label={t("qrShowAria", { name: t("qrWebsite") })}
            onOpen={() =>
              onShowQr({ title: t("qrWebsite"), href: SITE_URL })
            }
          />
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {t("homeWebQrHint")}
          </Typography>
        </Stack>
      );
    default: {
      const _exhaustive = sideId;
      return _exhaustive;
    }
  }
}

function FeatureRow({ t }) {
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        width: "100%",
        maxWidth: 480,
        alignSelf: { xs: "center", md: "flex-start" },
        borderTop: "1px solid",
        borderColor: "divider",
      }}
    >
      {FEATURES.map((item, index) => (
        <Box
          key={item.kicker}
          sx={{
            minWidth: 0,
            py: 1.25,
            pl: { xs: 1, md: index === 0 ? 0 : 1.75 },
            pr: { xs: 1, md: 1.5 },
            textAlign: { xs: "center", md: "left" },
            borderLeft: index === 0 ? "none" : "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography
            variant="overline"
            component="p"
            sx={{ color: "text.disabled", lineHeight: 1.4, mb: 0.35 }}
          >
            {t(item.kicker)}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: "text.primary",
              fontWeight: 600,
              lineHeight: 1.35,
              textWrap: "balance",
            }}
          >
            {t(item.value)}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

function FallingTrain() {
  const reduceMotion = useReducedMotion();

  return (
    <Box
      aria-hidden
      sx={{
        position: "relative",
        display: "grid",
        gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
        alignItems: "end",
        height: { xs: 84, md: 100 },
        mb: { xs: 2.5, md: 3 },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: "1px",
          backgroundColor: (theme) => alpha(theme.palette.grey[600], 0.22),
        }}
      />
      {HOW_TRAIN.map((tile, index) => {
        const apart = Boolean(tile.apart);
        const rest = tile.rest;
        return (
          <Box
            key={`${tile.top}-${tile.bottom}`}
            sx={{
              display: "flex",
              alignItems: "flex-end",
              pl: apart ? { xs: 0.5, md: 2 } : 0,
              height: "100%",
            }}
          >
            <motion.div
              style={{ transformOrigin: "100% 100%" }}
              initial={{ rotate: reduceMotion ? rest : 0 }}
              whileInView={{
                rotate: reduceMotion ? rest : [0, rest + 8, rest],
              }}
              viewport={{ once: true, amount: 0.6 }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : {
                      delay: index * 0.18 + (apart ? 0.2 : 0),
                      duration: 0.55,
                      times: [0, 0.72, 1],
                      ease: ["easeIn", "easeOut"],
                    }
              }
            >
              <DominoTile
                top={tile.top}
                bottom={tile.bottom}
                size={TRAIN_SIZE}
              />
            </motion.div>
          </Box>
        );
      })}
    </Box>
  );
}

function HowItWorks({ t }) {
  const reduceMotion = useReducedMotion();

  return (
    <Box>
      <Typography
        variant="overline"
        component="p"
        sx={SECTION_LABEL_SX}
      >
        {t("howItWorksTitle")}
      </Typography>

      <FallingTrain />

      <Box
        sx={{
          display: "grid",
          gap: 2,
          gridTemplateColumns: {
            xs: "1fr",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(4, minmax(0, 1fr))",
          },
        }}
      >
        {HOW_STEPS.map((step, index) => (
          <motion.div
            key={step.title}
            initial={{ y: reduceMotion ? 0 : 12 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{
              duration: reduceMotion ? 0 : 0.45,
              delay: reduceMotion ? 0 : 0.14 + index * 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {step.optional ? (
              <Typography
                variant="overline"
                sx={{
                  display: "block",
                  color: "secondary.main",
                  mb: 0.5,
                }}
              >
                {t("howStep4Badge")}
              </Typography>
            ) : (
              <Typography
                sx={{
                  fontFamily: (theme) => theme.typography.h2.fontFamily,
                  fontWeight: 700,
                  fontSize: 28,
                  lineHeight: 1,
                  color: (theme) => alpha(theme.palette.primary.main, 0.28),
                  mb: 0.75,
                }}
              >
                {String(index + 1).padStart(2, "0")}
              </Typography>
            )}
            <Typography
              variant="subtitle1"
              sx={{ color: "text.primary", fontWeight: 600, mb: 0.5 }}
            >
              {t(step.title)}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t(step.body)}
            </Typography>
          </motion.div>
        ))}
      </Box>
    </Box>
  );
}

function AppVsWebDetails({ t }) {
  const [openId, setOpenId] = useState(null);
  const [qr, setQr] = useState(null);
  const hasMounted = useHasMounted();
  const apkHref = androidApkHref(
    hasMounted ? window.location.origin : null
  );

  return (
    <Box>
      <Typography variant="overline" component="p" sx={SECTION_LABEL_SX}>
        {t("homeSplitToggleTitle")}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gap: { xs: 1.5, md: 2 },
          alignItems: "start",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(2, minmax(0, 1fr))",
          },
        }}
      >
        {SPLIT_SIDES.map((side) => {
          const open = openId === side.id;
          const Icon = side.icon;
          return (
            <Card
              key={side.id}
              sx={{
                p: 2,
                borderColor: (theme) =>
                  open
                    ? alpha(theme.palette.primary.main, 0.28)
                    : "divider",
              }}
            >
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ mb: 0.75 }}
              >
                <Icon sx={{ fontSize: 22, color: "primary.main" }} />
                <Typography
                  variant="subtitle1"
                  sx={{ fontWeight: 700, flex: 1 }}
                >
                  {t(side.title)}
                </Typography>
              </Stack>
              <Typography
                variant="body2"
                sx={{ color: "text.secondary", mb: 0.5 }}
              >
                {t(side.blurb)}
              </Typography>
              <Box
                sx={{
                  mt: 1.5,
                  pt: 1.5,
                  borderTop: "1px solid",
                  borderColor: "divider",
                }}
              >
                <SideActions
                  sideId={side.id}
                  t={t}
                  onShowQr={setQr}
                  apkHref={apkHref}
                />
              </Box>
              <Button
                onClick={() => setOpenId(open ? null : side.id)}
                aria-expanded={open}
                endIcon={
                  <ExpandMore
                    sx={{
                      fontSize: 18,
                      transform: open ? "rotate(180deg)" : "none",
                      transition: "transform 160ms ease",
                    }}
                  />
                }
                sx={{
                  px: 0,
                  minWidth: 0,
                  mt: 1.25,
                  color: "primary.main",
                  textTransform: "none",
                  fontWeight: 700,
                  "&:hover": { backgroundColor: "transparent" },
                }}
              >
                {open ? t("howToUseClose") : t("howToUseSeeHow")}
              </Button>
              <Collapse in={open} timeout="auto" unmountOnExit>
                <Box
                  component="ul"
                  sx={{
                    m: 0,
                    mt: 0.75,
                    pl: 2.25,
                    color: "text.secondary",
                    "& li": { mb: 0.65 },
                    "& li:last-child": { mb: 0 },
                  }}
                >
                  {side.bullets.map((key) => (
                    <Typography
                      key={key}
                      component="li"
                      variant="body2"
                      sx={{ color: "inherit" }}
                    >
                      {t(key)}
                    </Typography>
                  ))}
                </Box>
              </Collapse>
            </Card>
          );
        })}
      </Box>
      <QrCodeDialog
        open={qr != null}
        onClose={() => setQr(null)}
        title={qr?.title ?? ""}
        href={qr?.href ?? null}
        comingSoon={Boolean(qr?.comingSoon)}
        hint={qr?.hint}
      />
    </Box>
  );
}

export default function Dashboard({
  onPlayWithBots,
  onStartScorepad,
}) {
  const { t } = useTranslation();
  const hasMounted = useHasMounted();
  const isGameStarted = useMatchStore((s) => s.isGameStarted);
  // Persist only after mount so SSR HTML matches the first client paint.
  const matchInProgress = hasMounted && isGameStarted;
  const playInProgress = hasMounted && readPlaySession() != null;

  return (
    <Container
      maxWidth="lg"
      disableGutters
      sx={{ px: PAGE_INSET, py: PAGE_GAP }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        <Stack spacing={PAGE_GAP}>
          <Box
            sx={{
              display: "grid",
              gap: PAGE_GAP,
              alignItems: "center",
              gridTemplateColumns: { xs: "1fr", md: "1.15fr 0.85fr" },
            }}
          >
            <Stack spacing={2.5}>
              <Stack
                direction="row"
                spacing={-0.5}
                justifyContent={{ xs: "center", md: "flex-start" }}
              >
                {HERO_TILES.map((tile, i) => (
                  <motion.div
                    key={`${tile.top}-${tile.bottom}`}
                    initial={{ opacity: 0, y: 18, rotate: 0 }}
                    animate={{ opacity: 1, y: 0, rotate: tile.rotate }}
                    transition={{
                      duration: 0.45,
                      delay: 0.08 * i,
                      ease: "easeOut",
                    }}
                  >
                    <DominoTile top={tile.top} bottom={tile.bottom} size={38} />
                  </motion.div>
                ))}
              </Stack>

              <Stack spacing={1.5}>
                <Typography
                  variant="h2"
                  sx={{
                    color: "text.primary",
                    textAlign: { xs: "center", md: "left" },
                  }}
                >
                  {t("heroTitle")}
                </Typography>
                <Typography
                  variant="body1"
                  sx={{ color: "text.secondary", maxWidth: 480 }}
                >
                  {t("heroSubtitle")}
                </Typography>
              </Stack>

              <FeatureRow t={t} />
            </Stack>

            <Card
              sx={{
                width: "100%",
                p: { xs: 2.5, sm: 3 },
                backgroundColor: "background.paper",
                borderColor: "divider",
              }}
            >
              <Stack spacing={2.5}>
                <Stack spacing={1}>
                  <Typography variant="h5" sx={{ color: "text.primary" }}>
                    {t("readyTitle")}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{ color: "text.secondary" }}
                  >
                    {t("readyBody")}
                  </Typography>
                </Stack>

                <Stack spacing={1.5}>
                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: 2,
                      border: "1px solid",
                      borderColor: (theme) =>
                        alpha(
                          theme.palette[playInProgress ? "secondary" : "primary"]
                            .main,
                          playInProgress ? 0.35 : 0.28
                        ),
                      backgroundColor: (theme) =>
                        alpha(
                          theme.palette[playInProgress ? "secondary" : "primary"]
                            .main,
                          playInProgress ? 0.08 : 0.06
                        ),
                    }}
                  >
                    <Typography
                      variant="subtitle2"
                      sx={{ fontWeight: 700, color: "text.primary", mb: 0.35 }}
                    >
                      {t("playWithBots")}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        color: "text.secondary",
                        display: "block",
                        mb: 1.25,
                        lineHeight: 1.4,
                      }}
                    >
                      {t(
                        playInProgress
                          ? "playWithBotsContinueBody"
                          : "playWithBotsBody"
                      )}
                    </Typography>
                    <Button
                      onClick={onPlayWithBots}
                      variant="contained"
                      color={playInProgress ? "secondary" : "primary"}
                      size="large"
                      fullWidth
                      startIcon={<SmartToyOutlined />}
                      sx={{ fontSize: 15 }}
                    >
                      {t(
                        playInProgress
                          ? "playWithBotsContinueCta"
                          : "playWithBotsCta"
                      )}
                    </Button>
                  </Box>

                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: 2,
                      border: "1px solid",
                      borderColor: (theme) =>
                        alpha(
                          theme.palette[
                            matchInProgress ? "secondary" : "grey"
                          ][matchInProgress ? "main" : 600],
                          matchInProgress ? 0.35 : 0.2
                        ),
                      backgroundColor: (theme) =>
                        matchInProgress
                          ? alpha(theme.palette.secondary.main, 0.08)
                          : alpha(theme.palette.grey[500], 0.04),
                    }}
                  >
                    <Typography
                      variant="subtitle2"
                      sx={{ fontWeight: 700, color: "text.primary", mb: 0.35 }}
                    >
                      {t("scoreNotepad")}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        color: "text.secondary",
                        display: "block",
                        mb: 1.25,
                        lineHeight: 1.4,
                      }}
                    >
                      {t(
                        matchInProgress
                          ? "continueReadyBody"
                          : "scoreNotepadBody"
                      )}
                    </Typography>
                    <Button
                      onClick={onStartScorepad}
                      variant={matchInProgress ? "contained" : "outlined"}
                      color={matchInProgress ? "secondary" : "primary"}
                      size="large"
                      fullWidth
                      startIcon={<EditNoteOutlined />}
                      sx={{ fontSize: 15 }}
                    >
                      {t(
                        matchInProgress
                          ? "continueScoreNotepad"
                          : "scoreNotepadCta"
                      )}
                    </Button>
                  </Box>
                </Stack>
              </Stack>
            </Card>
          </Box>

          <HowItWorks t={t} />

          <AppVsWebDetails t={t} />

          <Stack spacing={1.5} alignItems="center">
            <Typography
              variant="overline"
              sx={{ color: "text.disabled" }}
            >
              {t("madeForTheTable")}
            </Typography>
            <Stack
              direction="row"
              spacing={1.5}
              alignItems="center"
              justifyContent="center"
              flexWrap="wrap"
              useFlexGap
            >
              {FOOTER_LINKS.map(({ href, key }, index) => (
                <Stack
                  key={href}
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                >
                  {index > 0 && (
                    <Typography
                      component="span"
                      variant="caption"
                      sx={{ color: "text.disabled" }}
                    >
                      ·
                    </Typography>
                  )}
                  <Typography
                    component={Link}
                    href={href}
                    transitionTypes={["nav-forward"]}
                    variant="caption"
                    sx={{
                      color: "text.disabled",
                      textDecoration: "underline",
                      textUnderlineOffset: 2,
                      "&:hover": { color: "text.secondary" },
                    }}
                  >
                    {t(key)}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          </Stack>
        </Stack>
      </motion.div>
    </Container>
  );
}
