"use client";

import DominoTile from "@/components/DominoTile";
import Iconify from "@/components/Iconify";
import QrCodeDialog from "@/components/QrCodeDialog";
import DominoLettering from "@/components/react-bits/domino-lettering";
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
import CloudUploadOutlined from "@mui/icons-material/CloudUploadOutlined";
import EditNoteOutlined from "@mui/icons-material/EditNoteOutlined";
import LanguageOutlined from "@mui/icons-material/LanguageOutlined";
import PhoneIphoneOutlined from "@mui/icons-material/PhoneIphoneOutlined";
import QrCode2Outlined from "@mui/icons-material/QrCode2Outlined";
import ViewInArOutlined from "@mui/icons-material/ViewInArOutlined";
import {
  Box,
  Button,
  Card,
  Container,
  IconButton,
  Stack,
  Typography,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import Link from "next/link";
import { useState, useEffect } from "react";
import QRCode from "qrcode";

const FEATURES = [
  { kicker: "featurePlayersKicker", value: "featurePlayers" },
  { kicker: "featureModesKicker", value: "featureModes" },
  { kicker: "featureLocalKicker", value: "featureLocal" },
];

const SCOREPAD_STEPS = [
  { title: "howStep1Title", body: "howStep1Body", top: 6, bottom: 3 },
  { title: "howStep2Title", body: "howStep2Body", top: 3, bottom: 8 },
  { title: "howStep3Title", body: "howStep3Body", top: 8, bottom: 4 },
];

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
  },
  {
    id: "web",
    title: "homeWebTitle",
    icon: LanguageOutlined,
    blurb: "homeWebBulletAnalytics",
  },
];

const ANDROID_DISABLED = ANDROID_APP_URL == null;

/** Same side inset as the site header so home sections share one left edge. */
const PAGE_INSET = { xs: 1.5, sm: 2, md: 2.5 };
const PAGE_GAP = { xs: 5, md: 6 };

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

function SideActions({ sideId, t, onShowQr, apkHref, onImport }) {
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
        <Stack spacing={1.5} alignItems="flex-start">
          <Button onClick={onImport} variant="outlined" startIcon={<CloudUploadOutlined />}>
            {t("howToUseSaveTitle")}
          </Button>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <InlineQrStamp
              href={SITE_URL}
              label={t("qrShowAria", { name: t("qrWebsite") })}
              onOpen={() => onShowQr({ title: t("qrWebsite"), href: SITE_URL })}
            />
            <Typography variant="body2" color="text.secondary">
              {t("homeWebQrHint")}
            </Typography>
          </Stack>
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
        gridColumn: "1 / -1",
        borderTop: "1px solid",
        borderColor: "divider",
        pt: { xs: 1.25, md: 1.5 },
      }}
    >
      {FEATURES.map((item, index) => (
        <Box
          key={item.kicker}
          sx={{
            minWidth: 0,
            pl: index === 0 ? 0 : { xs: 1, md: 2 },
            pr: 1,
            borderLeft: index === 0 ? "none" : "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography
            variant="overline"
            component="p"
            sx={{ color: "text.secondary", lineHeight: 1.4, mb: 0.35 }}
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

function HowItWorks({ t }) {
  return (
    <Box component="section" aria-labelledby="scorepad-steps-title">
      <Typography id="scorepad-steps-title" component="h2" variant="h3" sx={{ mb: 2 }}>
        {t("howItWorksTitle")}
      </Typography>
      <Box
        component="ol"
        role="list"
        sx={{
          display: "grid",
          gap: { xs: 2, sm: 3 },
          gridTemplateColumns: { sm: "repeat(3, minmax(0, 1fr))" },
          listStyle: "none",
          m: 0,
          p: 0,
        }}
      >
        {SCOREPAD_STEPS.map(({ title, body, top, bottom }) => (
          <Box
            key={title}
            component="li"
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "56px minmax(0, 1fr)", sm: "1fr" },
              gap: { xs: 1.5, sm: 1 },
              position: "relative",
              "&:not(:last-of-type)::before": {
                content: '""',
                position: "absolute",
                top: { xs: 12, sm: 13 },
                bottom: { xs: -19, sm: "auto" },
                left: { xs: 24, sm: 48 },
                right: { sm: -24 },
                width: { xs: "1px", sm: "auto" },
                height: { sm: "1px" },
                bgcolor: "divider",
              },
            }}
          >
            <Box sx={{ position: "relative", pt: 0.25 }}>
              <DominoTile top={top} bottom={bottom} size={24} orientation="horizontal" />
            </Box>
            <Box>
              <Typography component="h3" variant="subtitle1" sx={{ fontWeight: 700, mb: 0.35 }}>
                {t(title)}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ maxWidth: "34ch" }}>
                {t(body)}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

function AppVsWebDetails({ t }) {
  const [qr, setQr] = useState(null);
  const setDataDrawerOpen = useMatchStore((state) => state.setStatsDataDrawerOpen);
  const hasMounted = useHasMounted();
  const apkHref = androidApkHref(
    hasMounted ? window.location.origin : null
  );

  return (
    <Box component="section" aria-labelledby="app-and-web-title">
      <Typography id="app-and-web-title" component="h2" variant="h3" sx={{ mb: 2 }}>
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
          const Icon = side.icon;
          return (
            <Card key={side.id} sx={{ p: 2 }}>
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
                  onImport={() => setDataDrawerOpen(true)}
                />
              </Box>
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

function TableBanner({ icon, title, active, activeLabel, onClick, tone = "felt", image }) {
  const tones = {
    felt: {
      rest: "#1d6b56",
      ink: "#fff6dc",
      background: `linear-gradient(90deg, #1b6452 16%, #1b6452ee 46%, transparent 76%), url(${image}) right center / auto 100% no-repeat, linear-gradient(145deg, #348f76 0%, #1b6452 52%, #123e34 100%)`,
      hover: `linear-gradient(90deg, #21765f 16%, #21765fee 46%, transparent 76%), url(${image}) right center / auto 100% no-repeat, linear-gradient(145deg, #3ea184 0%, #21765f 52%, #164a3e 100%)`,
    },
    wood: {
      rest: "#bc9453",
      ink: "#fff6dc",
      activeInk: "#e8c27a",
      background: `linear-gradient(90deg, #082a26 22%, #082a26e0 54%, transparent 84%), #103c34 url(${image}) right center / auto 100% no-repeat`,
      hover: `linear-gradient(90deg, #0d3832 22%, #0d3832e0 54%, transparent 84%), #145046 url(${image}) right center / auto 100% no-repeat`,
    },
    paper: {
      rest: "#c4b296",
      ink: "#241d14",
      activeInk: "#70451b",
      background: `linear-gradient(90deg, #f6edd9 6%, #f6edd9f2 40%, transparent 70%), url(${image}) right 10px center / auto 92% no-repeat, linear-gradient(145deg, #fffdf8, #e7d3b4)`,
      hover: `linear-gradient(90deg, #efe2c8 6%, #efe2c8f2 40%, transparent 70%), url(${image}) right 10px center / auto 92% no-repeat, linear-gradient(145deg, #fffdf8, #dcc49e)`,
    },
  };
  const face = tones[tone] ?? tones.felt;

  return (
    <Button
      onClick={onClick}
      fullWidth
      startIcon={icon}
      sx={{
        justifyContent: "flex-start",
        minHeight: { xs: 78, sm: 90 },
        pl: 2.25,
        pr: image ? "28%" : 2.25,
        py: 1.5,
        color: face.ink,
        textAlign: "left",
        fontSize: { xs: 15, sm: 16 },
        fontWeight: 700,
        lineHeight: 1.2,
        textTransform: "none",
        borderRadius: 2,
        border: "1px solid",
        borderColor: active ? "#c49655" : face.rest,
        boxShadow: active ? "0 0 0 3px rgba(232, 194, 122, 0.45)" : "none",
        background: face.background,
        "&:hover": {
          color: face.ink,
          borderColor: "#c49655",
          background: face.hover,
        },
        "& .MuiButton-startIcon": {
          color: active ? "#a9782d" : face.ink,
          mr: 1.5,
        },
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Box
          component="span"
          sx={{ display: "block" }}
        >
          {title}
        </Box>
        {active ? (
          <Box
            component="span"
            sx={{
              display: "block",
              mt: 0.35,
              color: face.activeInk ?? face.ink,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            }}
          >
            {activeLabel}
          </Box>
        ) : null}
      </Box>
    </Button>
  );
}

export default function Dashboard({
  onPlayWithBots3D,
  onStartScorepad,
}) {
  const { t } = useTranslation();
  const hasMounted = useHasMounted();
  const isGameStarted = useMatchStore((s) => s.isGameStarted);
  // Persist only after mount so SSR HTML matches the first client paint.
  const matchInProgress = hasMounted && isGameStarted;
  const play3DInProgress = hasMounted && readPlaySession("3d") != null;
  const heroLead = t("heroTitleLead");
  const heroFinish = t("heroTitleFinish");

  return (
    <Container
      maxWidth="lg"
      disableGutters
      sx={{ px: PAGE_INSET, pt: { xs: 2, md: 3.5 }, pb: PAGE_GAP }}
    >
      <Stack spacing={PAGE_GAP}>
        <Box
          component="section"
          aria-labelledby="home-title"
          sx={{
            "--hero-title-size": {
              xs: "clamp(2.15rem, 9vw, 3.6rem)",
              md: "clamp(3.1rem, 5.4vw, 4.5rem)",
            },
            "--hero-inset": { xs: "16px", sm: "24px", md: "28px", lg: "32px" },
            display: "grid",
            gridTemplateColumns: {
              xs: "minmax(0, 1fr)",
              md: "minmax(0, 1.22fr) minmax(0, 0.78fr)",
            },
            columnGap: { md: 4, lg: 6 },
            rowGap: { xs: 2.75, md: 3.5 },
            alignItems: "center",
            mx: { xs: -1, sm: -1.5, lg: -2 },
            px: "var(--hero-inset)",
            py: { xs: 2, sm: 3, md: 3.5, lg: 4 },
            bgcolor: "background.paper",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: { xs: 2.25, md: 3 },
          }}
        >
          <Box
            sx={{
              // A letter can swing sideways by nearly its full height.
              "--letter-clearance": "max(0px, calc(var(--hero-title-size) - var(--hero-inset)))",
              minWidth: 0,
              pl: "var(--letter-clearance)",
              pr: { xs: "var(--letter-clearance)", md: 0 },
            }}
          >
            <Typography
              id="home-title"
              component="h1"
              variant="h1"
              aria-label={heroLead + " " + heroFinish}
              sx={{
                fontSize: "var(--hero-title-size)",
                lineHeight: 1.04,
                letterSpacing: "-0.045em",
                mb: 1.75,
              }}
            >
              <Box
                component="span"
                aria-hidden="true"
                sx={{ display: "block", color: "primary.dark" }}
              >
                <DominoLettering
                  text={heroLead}
                  area="self"
                  push={0}
                  delay={0.06}
                  hold={0.65}
                  damping={0.72}
                  shade={0.24}
                />
              </Box>
              <Box component="span" aria-hidden="true" sx={{ display: "block" }}>
                {heroFinish}
              </Box>
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ maxWidth: "44ch" }}>
              {t("heroSubtitle")}
            </Typography>
          </Box>

          <Stack role="group" aria-label={t("readyTitle")} spacing={1.25}>
            <TableBanner
              icon={<ViewInArOutlined />}
              title={t(play3DInProgress ? "playWithBots3DContinue" : "playWithBots3D")}
              active={play3DInProgress}
              activeLabel={t("playNowPlaying")}
              onClick={onPlayWithBots3D}
              tone="wood"
              image="/table-3d.webp"
            />
            <TableBanner
              icon={<EditNoteOutlined />}
              title={t(matchInProgress ? "continueScoreNotepad" : "scoreNotepad")}
              active={matchInProgress}
              activeLabel={t("playNowPlaying")}
              onClick={onStartScorepad}
              tone="paper"
              image="/scorepad.webp"
            />
          </Stack>

          <FeatureRow t={t} />
        </Box>

        <HowItWorks t={t} />

        <AppVsWebDetails t={t} />

        <Stack spacing={1.5} alignItems="center">
          <Typography variant="overline" sx={{ color: "text.disabled" }}>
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
              <Stack key={href} direction="row" spacing={1.5} alignItems="center">
                {index > 0 && (
                  <Typography component="span" variant="caption" sx={{ color: "text.disabled" }}>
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
    </Container>
  );
}
