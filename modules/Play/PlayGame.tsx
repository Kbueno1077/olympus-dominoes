"use client";

import { chooseBotMove } from "@/lib/play/bot";
import {
  readBotBrain,
  writeBotBrain,
  type BotBrainId,
} from "@/lib/play/botBrain";
import {
  accountFinishedHand,
  chooseHandOpener,
  createMatch,
  dealNextHand,
  drawOrPass,
  legalMovesForSeat,
  openEnds,
  playMove,
  seatPositions,
  startNextGame,
  teamLabels,
} from "@/lib/play/engine";
import type {
  ChainSide,
  DominoSetId,
  DrawRuleId,
  GameSnapshot,
  LegalMove,
  MatchSnapshot,
  PlacedTile,
  PlayModeId,
} from "@/lib/play/types";
import PlayChain from "@/modules/Play/PlayChain";
import PlayHand from "@/modules/Play/PlayHand";
import PlayLeftoverCorner from "@/modules/Play/PlayLeftoverCorner";
import { clearPlaySession, readPlaySession, writePlaySession, type PlayTable } from "@/lib/play/playSession";
import PlayConfigDrawer from "@/modules/Play/PlayConfigDrawer";
import PlayLeaveDialog from "@/modules/Play/PlayLeaveDialog";
import PlayNotesDrawer from "@/modules/Play/PlayNotesDrawer";
import PlayOpenerDialog from "@/modules/Play/PlayOpenerDialog";
import PlaySeat from "@/modules/Play/PlaySeat";
import PlaySetup from "@/modules/Play/PlaySetup";
import type { KnockSeat } from "@/lib/play/passKnock";
import { readColoredPips, saveColoredPips } from "@/lib/play/pipColors";
import { readTableFelt, saveTableFelt, type TableFelt } from "@/modules/Play/three/felt";
import { readTileBack, saveTileBack, type TileBack } from "@/modules/Play/three/tileBack";
import { useTableSound } from "@/modules/Play/three/useTableSound";
import { woodBrass, woodContainedSx, woodMute, woodOutlinedSx, woodPaperSx } from "@/modules/Play/woodChrome";
import PlayTileFlight, {
  type TileFlight,
} from "@/modules/Play/PlayTileFlight";
import { pressableSx, tapFeedback } from "@/modules/Play/pressFeedback";
import {
  animMsFromLevel,
  botMsFromLevel,
  PACE_LEVEL_MAX,
} from "@/modules/Play/paceLevels";
import { useTranslation } from "@/i18n/useTranslation";
import { organizeHand, setConfig } from "@/lib/play/tiles";
import { useMatchStore } from "@/lib/matchStore";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import AutoModeOutlined from "@mui/icons-material/AutoModeOutlined";
import BoltOutlined from "@mui/icons-material/BoltOutlined";
import HourglassBottomOutlined from "@mui/icons-material/HourglassBottomOutlined";
import MenuBookOutlined from "@mui/icons-material/MenuBookOutlined";
import PlayArrowOutlined from "@mui/icons-material/PlayArrowOutlined";
import RotateRightOutlined from "@mui/icons-material/RotateRightOutlined";
import ScienceOutlined from "@mui/icons-material/ScienceOutlined";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import SortOutlined from "@mui/icons-material/SortOutlined";
import LogoutOutlined from "@mui/icons-material/LogoutOutlined";
import SettingsOutlined from "@mui/icons-material/SettingsOutlined";
import {
  Box,
  Button,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { alpha } from "@mui/material/styles";
import { AnimatePresence, motion } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

type SeatPos = "top" | "left" | "right" | "bottom";

const AUTO_PASS_KEY = "olympus-play-auto-pass";
const HIDE_OTHER_HANDS_KEY = "olympus-play-hide-other-hands";

type PendingFlight = {
  tileId: string;
  a: number;
  b: number;
  from: { x: number; y: number };
};

/** Push a game update; credit the scorepad as soon as a hand finishes. */
function withGame(match: MatchSnapshot, nextGame: GameSnapshot): MatchSnapshot {
  const next = { ...match, current: nextGame };
  if (nextGame.phase === "finished") return accountFinishedHand(next);
  return next;
}

/** Keep the tile menu on screen. The rack sits at the bottom, so flip above the press when needed. */
function tileMenuPosition(x: number, y: number) {
  const width = 208;
  const height = 236;
  const left = Math.max(8, Math.min(x, window.innerWidth - width));
  const below = y + 8;
  const top =
    below + height <= window.innerHeight - 8
      ? below
      : Math.max(8, y - height - 8);
  return { left, top };
}

/**
 * Side to play without asking: one legal placement, or both chain ends match
 * so L vs R is the same play.
 */
function autoPlaySide(
  moves: LegalMove[],
  ends: { left: number; right: number } | null
): ChainSide | null {
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0].side;
  if (ends && ends.left === ends.right) return moves[0].side;
  return null;
}

/** Below this width (px), Play uses the phone layout (chips, compact rack). */
const PLAY_MOBILE_MAX_PX = 768;

export default function PlayGame({ table = "classic" }: { table?: PlayTable }) {
  const immersive = table === "3d";
  const sound = useTableSound(immersive);
  const [felt, setFelt] = useState<TableFelt>(() => immersive ? readTableFelt() : "green");
  const [tileBack, setTileBack] = useState<TileBack>(() => immersive ? readTileBack() : "classic");
  const [coloredPips, setColoredPips] = useState(() => immersive ? readColoredPips() : false);
  const playSound = sound.play;
  const { t } = useTranslation();
  const narrowWidth = useMediaQuery(`(max-width:${PLAY_MOBILE_MAX_PX - 1}px)`);
  const shortHeight = useMediaQuery(`(max-height:${PLAY_MOBILE_MAX_PX - 1}px)`);
  const landscapePhone = useMediaQuery(
    `(max-height: 500px) and (min-width: ${PLAY_MOBILE_MAX_PX}px)`
  );
  const [cameraSlot, setCameraSlot] = useState<HTMLDivElement | null>(null);
  const compact = narrowWidth || shortHeight || landscapePhone;
  const tileScale =
    landscapePhone
      ? "landscape"
      : narrowWidth || shortHeight
        ? "portrait"
        : "default";
  const [modeId, setModeId] = useState<PlayModeId>("2v2");
  const [setId, setSetId] = useState<DominoSetId>("double_nine");
  const [maxPoints, setMaxPoints] = useState(150);
  const [drawRule, setDrawRule] = useState<DrawRuleId>("classic");
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [match, setMatch] = useState<MatchSnapshot | null>(null);
  const setPlayTableActive = useMatchStore((s) => s.setPlayTableActive);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [handFocusId, setHandFocusId] = useState<string | null>(null);
  const [sidePromptId, setSidePromptId] = useState<string | null>(null);
  const handFocusRef = useRef(handFocusId);
  handFocusRef.current = handFocusId;
  const sidePromptRef = useRef(sidePromptId);
  sidePromptRef.current = sidePromptId;
  const [logOpen, setLogOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [botDelayMs, setBotDelayMs] = useState(() =>
    botMsFromLevel(PACE_LEVEL_MAX)
  );
  const [botBrain, setBotBrain] = useState<BotBrainId>(() => readBotBrain());
  const [animMs, setAnimMs] = useState(() => animMsFromLevel(PACE_LEVEL_MAX));
  const botBrainRef = useRef(botBrain);
  botBrainRef.current = botBrain;
  const [autoPass, setAutoPass] = useState(() => {
    try {
      return sessionStorage.getItem(AUTO_PASS_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [hideOtherHands, setHideOtherHands] = useState(false);
  useEffect(() => {
    try {
      if (localStorage.getItem(HIDE_OTHER_HANDS_KEY) === "1") {
        setHideOtherHands(true);
      }
    } catch {
      /* private mode */
    }
  }, []);
  const [pendingFlight, setPendingFlight] = useState<PendingFlight | null>(
    null
  );
  const [flight, setFlight] = useState<TileFlight | null>(null);
  const [forceSlam, setForceSlam] = useState(false);
  const hardThrowRef = useRef(false);
  const [tileMenu, setTileMenu] = useState<{ tileId: string; x: number; y: number } | null>(null);
  const tileMenuGuardUntil = useRef(0);
  const tileMenuAwaitRelease = useRef(false);
  const tileMenuPointersDown = useRef(0);
  const [animMenuOpen, setAnimMenuOpen] = useState(false);
  const [previewTile, setPreviewTile] = useState<PlacedTile | null>(null);
  const localMode = process.env.NODE_ENV === "development";
  const [waitSpin, setWaitSpin] = useState<{
    tileId: string;
    from: { x: number; y: number };
  } | null>(null);
  const [passKnock, setPassKnock] = useState<{
    token: number;
    seat: KnockSeat;
    handRightX: number | null;
  } | null>(null);
  const handAnchorRef = useRef<HTMLElement | null>(null);
  const [peekTable, setPeekTable] = useState(false);
  const [passFlash, setPassFlash] = useState<{
    seatIndex: number;
    nameKey: string;
    token: number;
  } | null>(null);
  const passFlashTimerRef = useRef<number | null>(null);
  const passFlashTokenRef = useRef(0);
  /** Last pass signal we already surfaced — avoids re-arming on unrelated renders. */
  const passFlashSignalRef = useRef<string | null>(null);
  /** True while this hand was live, so a closing pass can still knock. */
  const passWatchLiveRef = useRef(false);
  const matchRef = useRef(match);
  matchRef.current = match;

  useEffect(() => {
    const saved = readPlaySession(table);
    if (saved) {
      setMatch(saved.match);
      setBotBrain(saved.botBrain);
      setBotDelayMs(saved.botDelayMs);
      setAnimMs(saved.animMs);
    }
    setHydrated(true);
  }, [table]);

  useEffect(() => {
    if (!hydrated || !match) return;
    writePlaySession({ match, botBrain, botDelayMs, animMs }, table);
  }, [hydrated, match, botBrain, botDelayMs, animMs, table]);

  useEffect(() => {
    setPlayTableActive(!!match);
    return () => setPlayTableActive(false);
  }, [match, setPlayTableActive]);

  const pauseMatch = useCallback(() => {
    if (match) {
      writePlaySession({ match, botBrain, botDelayMs, animMs }, table);
    }
    setLeaveOpen(false);
    router.push("/", { transitionTypes: ["nav-back"] });
  }, [animMs, botBrain, botDelayMs, match, router, table]);

  const seatAnchorRefs = useRef<Partial<Record<SeatPos, HTMLElement | null>>>(
    {}
  );

  const setSeatAnchor = useCallback((pos: SeatPos, el: HTMLElement | null) => {
    seatAnchorRefs.current[pos] = el;
  }, []);

  const game = match?.current ?? null;

  useEffect(() => {
    if (game?.phase !== "finished") setPeekTable(false);
  }, [game?.phase, game?.handIndex]);

  const clearPassFlashTimer = useCallback(() => {
    if (passFlashTimerRef.current != null) {
      window.clearTimeout(passFlashTimerRef.current);
      passFlashTimerRef.current = null;
    }
  }, []);

  const dismissPassFlash = useCallback(() => {
    clearPassFlashTimer();
    passFlashSignalRef.current = null;
    setPassFlash(null);
  }, [clearPassFlashTimer]);

  const endMatch = useCallback(() => {
    clearPlaySession(table);
    setLeaveOpen(false);
    setNotesOpen(false);
    setConfigOpen(false);
    setMatch(null);
    setSelectedId(null);
    setBusy(false);
    setPendingFlight(null);
    setFlight(null);
    setPassKnock(null);
    dismissPassFlash();
    router.push("/", { transitionTypes: ["nav-back"] });
  }, [dismissPassFlash, router, table]);

  const showPassFlash = useCallback(
    (seatIndex: number, nameKey: string) => {
      const token = passFlashTokenRef.current + 1;
      passFlashTokenRef.current = token;
      setPassFlash({ seatIndex, nameKey, token });
      playSound("knock");
      if (immersive) {
        const current = matchRef.current?.current;
        const seat = (current ? seatPositions(current.modeId)[seatIndex] : "bottom") ?? "bottom";
        const hand = handAnchorRef.current?.getBoundingClientRect();
        setPassKnock({
          token,
          seat,
          handRightX: seat === "bottom" && hand ? hand.right : null,
        });
      }
      clearPassFlashTimer();
      passFlashTimerRef.current = window.setTimeout(() => {
        setPassFlash((cur) => (cur?.token === token ? null : cur));
        passFlashTimerRef.current = null;
      }, 2000);
    },
    [clearPassFlashTimer, immersive, playSound]
  );

  const finishPassKnock = useCallback(() => setPassKnock(null), []);

  const start = useCallback(() => {
    playSound("deal");
    setSelectedId(null);
    setBusy(false);
    setPendingFlight(null);
    setFlight(null);
    setMatch(createMatch(modeId, setId, maxPoints, drawRule));
    setLogOpen(false);
    setNotesOpen(false);
    dismissPassFlash();
  }, [modeId, setId, maxPoints, drawRule, dismissPassFlash, playSound]);

  const handleMaxPoints = useCallback((n: number) => {
    setMaxPoints(Math.max(1, Math.round(n)));
  }, []);

  const handleBotBrain = useCallback((id: BotBrainId) => {
    setBotBrain(id);
    writeBotBrain(id);
  }, []);

  const humanTurn =
    !!game &&
    game.phase === "playing" &&
    !game.awaitingOpenerChoice &&
    game.seats[game.turn]?.kind === "human" &&
    !busy &&
    !pendingFlight &&
    !flight;

  const legal = useMemo(() => {
    if (!game || !humanTurn) return [];
    return legalMovesForSeat(game, game.turn);
  }, [game, humanTurn]);

  const selectedMoves = useMemo(
    () => legal.filter((m) => m.tileId === selectedId),
    [legal, selectedId]
  );

  const highlightSide: ChainSide | null =
    selectedMoves.length === 1 ? selectedMoves[0].side : null;

  const slam =
    immersive &&
    (forceSlam ||
      (game?.result?.reason === "emptied" && game.seats[0].hand.length === 0));
  // Resizes or a WebGL fallback may restart a flight, but the tile only lands once.
  const landed = useRef<TileFlight | null>(null);
  const onImpact = useCallback(() => {
    if (!immersive || !flight || landed.current === flight) return;
    landed.current = flight;
    playSound(slam ? "slam" : "place");
  }, [flight, immersive, playSound, slam]);

  const finishFlight = useCallback(() => {
    onImpact();
    setFlight(null);
    setPendingFlight(null);
    setForceSlam(false);
    setPreviewTile(null);
    setBusy(false);
  }, [onImpact]);

  const finishWait = useCallback(() => setWaitSpin(null), []);

  const startWaitSpin = (tileId: string) => {
    if (!immersive || waitSpin || flight || pendingFlight || !game) return;
    const tile = game.seats[0]?.hand.find((item) => item.id === tileId);
    if (!tile) return;
    const fromEl = document.querySelector(`[data-hand-tile="${tileId}"]`) as HTMLElement | null;
    const rect = fromEl?.getBoundingClientRect();
    setTileMenu(null);
    setWaitSpin({
      tileId,
      from: rect
        ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
        : { x: window.innerWidth / 2, y: window.innerHeight * 0.86 },
    });
  };

  const animPreviewBusy = !!waitSpin || !!flight || !!pendingFlight || !!passKnock;

  const previewPass = (seatIndex: number) => {
    const seat = game?.seats[seatIndex];
    if (!seat) return;
    setAnimMenuOpen(false);
    showPassFlash(seatIndex, seat.name);
  };

  const previewWait = () => {
    const tile = game?.seats[0]?.hand[0];
    if (!tile) return;
    setAnimMenuOpen(false);
    startWaitSpin(tile.id);
  };

  const previewFlight = (hard: boolean) => {
    if (!immersive || animPreviewBusy || !game) return;
    const handTile = game.seats[0]?.hand[0];
    if (!handTile) return;
    const fromEl = document.querySelector(
      `[data-hand-tile="${handTile.id}"]`
    ) as HTMLElement | null;
    const fromRect = fromEl?.getBoundingClientRect();
    const from = fromRect
      ? { x: fromRect.left + fromRect.width / 2, y: fromRect.top + fromRect.height / 2 }
      : { x: window.innerWidth / 2, y: window.innerHeight * 0.86 };
    const target = game.chain[game.chain.length - 1];
    setAnimMenuOpen(false);
    setForceSlam(hard);
    if (target) {
      setPendingFlight({ tileId: target.id, a: target.a, b: target.b, from });
      return;
    }
    const preview: PlacedTile = {
      id: "anim-preview",
      a: handTile.a,
      b: handTile.b,
      left: handTile.a,
      right: handTile.b,
      playedBy: 0,
    };
    setPreviewTile(preview);
    setPendingFlight({ tileId: preview.id, a: preview.a, b: preview.b, from });
  };

  // Resolve board destination after the played tile is laid (hidden).
  useLayoutEffect(() => {
    if (!pendingFlight || flight) return;
    let attempts = 0;
    let raf = 0;
    const resolve = () => {
      const el = document.querySelector(
        `[data-chain-tile="${pendingFlight.tileId}"]`
      ) as HTMLElement | null;
      if (!el) {
        attempts += 1;
        if (attempts < 12) {
          raf = window.requestAnimationFrame(resolve);
          return;
        }
        finishFlight();
        return;
      }
      const rect = el.getBoundingClientRect();
      const orientation: "horizontal" | "vertical" =
        rect.width >= rect.height ? "horizontal" : "vertical";
      const face = Math.max(
        18,
        Math.round(orientation === "horizontal" ? rect.height : rect.width)
      );
      const faceA = Number(el.dataset.faceA);
      const faceB = Number(el.dataset.faceB);
      setFlight({
        tileId: pendingFlight.tileId,
        a: Number.isFinite(faceA) ? faceA : pendingFlight.a,
        b: Number.isFinite(faceB) ? faceB : pendingFlight.b,
        from: pendingFlight.from,
        to: {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
        },
        face,
        orientation,
      });
    };
    raf = window.requestAnimationFrame(resolve);
    return () => window.cancelAnimationFrame(raf);
  }, [pendingFlight, flight, finishFlight]);

  // Pass callout: one live notice. Replace on each new pass, clear on play /
  // hand end / game end, otherwise auto-dismiss after 2s.
  useEffect(() => {
    if (!match || !game) {
      passWatchLiveRef.current = false;
      dismissPassFlash();
      return;
    }

    const live = game.phase === "playing" && !match.gameOver;
    // A blocking pass finishes the hand in the same update, so still knock.
    const closedByPass = !live && passWatchLiveRef.current && game.lastPasserIndex != null;
    passWatchLiveRef.current = live;

    if (!live && !closedByPass) {
      dismissPassFlash();
      return;
    }

    // A play (or new hand) cleared the passer — drop any leftover banner.
    if (game.lastPasserIndex == null) {
      dismissPassFlash();
      return;
    }

    const signal = `${match.gameIndex}:${game.handIndex}:${game.lastPasserIndex}:${game.passesInRow}`;
    if (passFlashSignalRef.current === signal) return;
    passFlashSignalRef.current = signal;

    const seat = game.seats[game.lastPasserIndex];
    if (!seat) return;
    showPassFlash(game.lastPasserIndex, seat.name);
  }, [
    match?.gameIndex,
    match?.gameOver,
    game?.lastPasserIndex,
    game?.passesInRow,
    game?.handIndex,
    game?.phase,
    showPassFlash,
    dismissPassFlash,
  ]);

  useEffect(() => {
    return () => {
      clearPassFlashTimer();
    };
  }, [clearPassFlashTimer]);

  useEffect(() => {
    if (!match || !game || game.phase !== "playing") return;
    if (game.awaitingOpenerChoice) return;
    if (pendingFlight || flight) return;
    const seat = game.seats[game.turn];
    if (!seat || seat.kind !== "bot") return;

    let cancelled = false;
    setBusy(true);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const current = matchRef.current;
      if (!current?.current || current.current.phase !== "playing") {
        setBusy(false);
        return;
      }
      const g = current.current;
      const botSeat = g.seats[g.turn];
      if (!botSeat || botSeat.kind !== "bot") {
        setBusy(false);
        return;
      }

      const decision = chooseBotMove(g, g.turn, botBrainRef.current);
      if (decision.type === "drawOrPass") {
        setMatch(withGame(current, drawOrPass(g, g.turn)));
        setBusy(false);
        return;
      }

      const tile = botSeat.hand.find((t) => t.id === decision.move.tileId);
      const positions = seatPositions(g.modeId);
      const pos = positions[g.turn] as SeatPos | undefined;
      const fromEl = pos ? seatAnchorRefs.current[pos] : null;
      const fromRect = fromEl?.getBoundingClientRect();
      const from = fromRect
        ? {
            x: fromRect.left + fromRect.width / 2,
            y: fromRect.top + fromRect.height / 2,
          }
        : {
            x: window.innerWidth / 2,
            y: Math.max(48, window.innerHeight * 0.12),
          };

      const nextGame = playMove(g, g.turn, decision.move, decision.reason);
      setMatch(withGame(current, nextGame));
      if (tile) {
        setPendingFlight({
          tileId: tile.id,
          a: tile.a,
          b: tile.b,
          from,
        });
      } else {
        setBusy(false);
      }
    }, botDelayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [match, game, botDelayMs, pendingFlight, flight]);

  const commitMove = useCallback(
    (side: ChainSide, tileId: string, hard = false) => {
      if (!match?.current || !humanTurn) return;
      const g = match.current;
      const moves = legalMovesForSeat(g, g.turn);
      const move = moves.find((m) => m.tileId === tileId && m.side === side);
      if (!move) return;
      const tile = g.seats[g.turn]?.hand.find((item) => item.id === tileId);
      const fromEl = document.querySelector(
        `[data-hand-tile="${tileId}"]`
      ) as HTMLElement | null;
      const fromRect = fromEl?.getBoundingClientRect();
      const from = fromRect
        ? {
            x: fromRect.left + fromRect.width / 2,
            y: fromRect.top + fromRect.height / 2,
          }
        : {
            x: window.innerWidth / 2,
            y: Math.max(120, window.innerHeight * 0.82),
          };

      setSelectedId(null);
      setTileMenu(null);
      setForceSlam(hard);
      hardThrowRef.current = false;
      setBusy(true);
      setMatch(withGame(match, playMove(g, g.turn, move)));
      if (tile) {
        setPendingFlight({
          tileId: tile.id,
          a: tile.a,
          b: tile.b,
          from,
        });
      } else {
        setBusy(false);
      }
    },
    [match, humanTurn]
  );

  const handleDropSide = (side: ChainSide, tileId: string) => {
    if (!humanTurn || !game) return;
    const moves = legalMovesForSeat(game, game.turn).filter(
      (m) => m.tileId === tileId && m.side === side
    );
    if (moves.length === 1) commitMove(side, tileId);
  };

  /** One tap rotates the bone. A second tap plays it, and asks which end only when both ends are different legal plays. */
  const DOUBLE_TAP_MS = 200;
  const lastSelectRef = useRef<{ id: string; at: number } | null>(null);
  const flipTimerRef = useRef<{ id: string; timer: number } | null>(null);
  const handleSelectTile = (tileId: string) => {
    const now = Date.now();
    const prev = lastSelectRef.current;
    const doubleTap = prev?.id === tileId && now - prev.at < DOUBLE_TAP_MS;
    lastSelectRef.current = { id: tileId, at: now };

    const pendingFlip = flipTimerRef.current;
    if (pendingFlip?.id === tileId) {
      window.clearTimeout(pendingFlip.timer);
      flipTimerRef.current = null;
    }

    if (!doubleTap) {
      flipTimerRef.current = {
        id: tileId,
        timer: window.setTimeout(() => {
          if (flipTimerRef.current?.id === tileId) flipTimerRef.current = null;
          handleFlipHandTile(tileId);
        }, DOUBLE_TAP_MS),
      };
      return;
    }

    if (!humanTurn || !game) {
      handleFlipHandTile(tileId);
      return;
    }
    const moves = legal.filter((m) => m.tileId === tileId);
    if (moves.length === 0) {
      handleFlipHandTile(tileId);
      return;
    }
    const side = autoPlaySide(moves, openEnds(game.chain));
    if (side) {
      commitMove(side, tileId);
      return;
    }
    hardThrowRef.current = false;
    setSelectedId(tileId);
    sidePromptRef.current = tileId;
    setSidePromptId(tileId);
  };

  useEffect(() => {
    const onDown = () => {
      tileMenuPointersDown.current += 1;
    };
    const onUp = () => {
      tileMenuPointersDown.current = Math.max(0, tileMenuPointersDown.current - 1);
      if (!tileMenuAwaitRelease.current || tileMenuPointersDown.current > 0) return;
      tileMenuAwaitRelease.current = false;
      tileMenuGuardUntil.current = performance.now() + 500;
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    window.addEventListener("pointercancel", onUp, true);
    return () => {
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onUp, true);
    };
  }, []);

  useEffect(() => {
    if (!tileMenu) return;
    const close = (event: PointerEvent) => {
      if (tileMenuAwaitRelease.current) return;
      if (performance.now() < tileMenuGuardUntil.current) return;
      const target = event.target;
      if (target instanceof Element && target.closest("[role='menu']")) return;
      setTileMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTileMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [tileMenu]);

  const playTileChoice = (tileId: string, hard: boolean) => {
    if (!humanTurn || !game) return;
    const moves = legal.filter((move) => move.tileId === tileId);
    if (moves.length === 0) return;
    const side = autoPlaySide(moves, openEnds(game.chain));
    setTileMenu(null);
    if (side) {
      commitMove(side, tileId, hard);
      return;
    }
    hardThrowRef.current = hard;
    setSelectedId(tileId);
    sidePromptRef.current = tileId;
    setSidePromptId(tileId);
  };

  /** Hold-drag arm: select only — drop / L·R chooses the side. */
  const handleArmTile = (tileId: string) => {
    if (!humanTurn || !game) return;
    const moves = legal.filter((m) => m.tileId === tileId);
    if (moves.length === 0) return;
    playSound("pick");
    setSelectedId(tileId);
  };

  const handlePassOrDraw = useCallback(() => {
    setMatch((current) => {
      if (!current?.current) return current;
      const g = current.current;
      if (g.phase !== "playing" || g.awaitingOpenerChoice) return current;
      const seat = g.seats[g.turn];
      if (!seat || seat.kind !== "human") return current;
      if (legalMovesForSeat(g, g.turn).length > 0) return current;
      return withGame(current, drawOrPass(g, g.turn));
    });
  }, []);

  const toggleAutoPass = () => {
    setAutoPass((prev) => {
      const next = !prev;
      try {
        sessionStorage.setItem(AUTO_PASS_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const handleReorderHand = (fromIndex: number, toIndex: number) => {
    setMatch((current) => {
      if (!current?.current) return current;
      const g = current.current;
      const seat = g.seats[0];
      if (fromIndex < 0 || fromIndex >= seat.hand.length) return current;
      const hand = [...seat.hand];
      const [tile] = hand.splice(fromIndex, 1);
      const clampedTo = Math.max(0, Math.min(toIndex, hand.length));
      hand.splice(clampedTo, 0, tile);
      if (seat.hand.every((t, i) => t.id === hand[i]?.id)) return current;
      const seats = g.seats.map((s) =>
        s.index === 0 ? { ...s, hand } : s
      );
      return withGame(current, { ...g, seats });
    });
  };

  const handleOrganizeHand = () => {
    setMatch((current) => {
      if (!current?.current) return current;
      const g = current.current;
      const seat = g.seats[0];
      if (seat.hand.length < 2) return current;
      const hand = organizeHand(seat.hand);
      if (
        seat.hand.every(
          (t, i) =>
            t.id === hand[i]?.id && !!t.rackFlip === !!hand[i]?.rackFlip
        )
      ) {
        return current;
      }
      const seats = g.seats.map((s) =>
        s.index === 0 ? { ...s, hand } : s
      );
      return withGame(current, { ...g, seats });
    });
    setSelectedId(null);
  };

  const handleFlipHandTile = (tileId: string) => {
    setMatch((current) => {
      if (!current?.current) return current;
      const g = current.current;
      const seat = g.seats[0];
      const tile = seat.hand.find((t) => t.id === tileId);
      if (!tile || tile.a === tile.b) return current;
      const hand = seat.hand.map((t) =>
        t.id === tileId ? { ...t, rackFlip: !t.rackFlip } : t
      );
      const seats = g.seats.map((s) =>
        s.index === 0 ? { ...s, hand } : s
      );
      return withGame(current, { ...g, seats });
    });
  };

  /** Keyboard: arrows move, one space turns, two spaces play, space+arrows reorder. */
  const KEY_DOUBLE_MS = 400;
  const keyGestureRef = useRef({
    spaceDown: false,
    spaceAt: 0,
    moved: false,
    played: false,
    lastSpaceUp: 0,
    flipTimer: 0,
  });

  const focusHandTile = (tileId: string) => {
    handFocusRef.current = tileId;
    setHandFocusId(tileId);
    const el = document.querySelector(`[data-hand-tile="${tileId}"]`);
    if (el instanceof HTMLElement) el.focus({ preventScroll: true });
  };

  useEffect(() => {
    const hand = game?.seats[0]?.hand ?? [];
    if (handFocusId && !hand.some((tile) => tile.id === handFocusId)) {
      setHandFocusId(null);
    }
    if (
      sidePromptId &&
      (!humanTurn || !hand.some((tile) => tile.id === sidePromptId))
    ) {
      setSidePromptId(null);
    }
  }, [game, handFocusId, sidePromptId, humanTurn]);

  useEffect(() => {
    return () => {
      const timer = keyGestureRef.current.flipTimer;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (!game || game.phase !== "playing") return;

    const clearFlipTimer = () => {
      const gesture = keyGestureRef.current;
      if (!gesture.flipTimer) return;
      window.clearTimeout(gesture.flipTimer);
      gesture.flipTimer = 0;
    };

    const keysBlocked = () =>
      notesOpen || configOpen || leaveOpen || !!game.awaitingOpenerChoice;

    const targetAllowsHandKeys = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return true;
      if (target.closest("input, textarea, select, [contenteditable='true']")) {
        return false;
      }
      if (target.closest("[role='dialog']") && !target.closest("[data-hand-keys]")) {
        return false;
      }
      const control = target.closest("button, a[href], [role='button']");
      if (!control) return true;
      if (control.hasAttribute("data-hand-tile")) return true;
      if (control.closest("[data-hand-keys]")) return true;
      return false;
    };

    const ensureFocus = () => {
      const hand = game.seats[0].hand;
      const current = handFocusRef.current;
      if (current && hand.some((tile) => tile.id === current)) return current;
      const first = hand[0]?.id ?? null;
      if (first) focusHandTile(first);
      return first;
    };

    const moveFocus = (dir: -1 | 1) => {
      const hand = game.seats[0].hand;
      if (hand.length === 0) return;
      const current = handFocusRef.current;
      const index = current ? hand.findIndex((tile) => tile.id === current) : -1;
      const nextIndex =
        index < 0
          ? dir === 1
            ? 0
            : hand.length - 1
          : Math.max(0, Math.min(hand.length - 1, index + dir));
      focusHandTile(hand[nextIndex].id);
    };

    const reorderFocused = (dir: -1 | 1) => {
      const hand = game.seats[0].hand;
      const id = ensureFocus();
      if (!id) return;
      const index = hand.findIndex((tile) => tile.id === id);
      const to = index + dir;
      if (index < 0 || to < 0 || to >= hand.length) return;
      handleReorderHand(index, to);
    };

    const playFocused = (tileId: string) => {
      if (!humanTurn) {
        handleFlipHandTile(tileId);
        return;
      }
      const moves = legal.filter((move) => move.tileId === tileId);
      if (moves.length === 0) {
        handleFlipHandTile(tileId);
        return;
      }
      const side = autoPlaySide(moves, openEnds(game.chain));
      if (side) {
        setSidePromptId(null);
        commitMove(side, tileId);
        return;
      }
      setSelectedId(tileId);
      sidePromptRef.current = tileId;
      setSidePromptId(tileId);
    };

    const choosePromptSide = (side: ChainSide) => {
      const tileId = sidePromptRef.current;
      if (!tileId || !humanTurn) return;
      const legalSide = legal.some(
        (move) => move.tileId === tileId && move.side === side
      );
      if (!legalSide) return;
      sidePromptRef.current = null;
      setSidePromptId(null);
      commitMove(side, tileId, hardThrowRef.current);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (keysBlocked()) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      if (sidePromptRef.current) {
        if (event.key === "Escape") {
          event.preventDefault();
          sidePromptRef.current = null;
          setSidePromptId(null);
          setSelectedId(null);
          return;
        }
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          choosePromptSide(event.key === "ArrowLeft" ? "left" : "right");
          return;
        }
        if (event.key === " " || event.code === "Space") {
          event.preventDefault();
        }
        return;
      }

      const inField =
        event.target instanceof HTMLElement &&
        !!event.target.closest("input, textarea, select, [contenteditable='true']");
      if (inField) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("[role='dialog']")
      ) {
        return;
      }

      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        const dir = event.key === "ArrowLeft" ? -1 : 1;
        if (keyGestureRef.current.spaceDown) {
          keyGestureRef.current.moved = true;
          keyGestureRef.current.lastSpaceUp = 0;
          clearFlipTimer();
          reorderFocused(dir);
        } else {
          moveFocus(dir);
        }
        return;
      }

      if (!targetAllowsHandKeys(event.target)) return;
      if (event.key !== " " && event.code !== "Space") return;
      event.preventDefault();
      if (event.repeat) return;
      const tileId = ensureFocus();
      if (!tileId) return;
      const gesture = keyGestureRef.current;
      const now = Date.now();
      gesture.spaceDown = true;
      gesture.spaceAt = now;
      gesture.moved = false;
      gesture.played = false;
      if (now - gesture.lastSpaceUp <= KEY_DOUBLE_MS) {
        clearFlipTimer();
        gesture.played = true;
        gesture.lastSpaceUp = 0;
        playFocused(tileId);
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== " " && event.code !== "Space") return;
      const gesture = keyGestureRef.current;
      if (!gesture.spaceDown) return;
      gesture.spaceDown = false;
      if (gesture.played || gesture.moved || sidePromptRef.current) {
        gesture.moved = false;
        gesture.played = false;
        return;
      }
      const tileId = handFocusRef.current;
      if (!tileId) return;
      const held = Date.now() - gesture.spaceAt;
      gesture.lastSpaceUp = Date.now();
      clearFlipTimer();
      if (held >= KEY_DOUBLE_MS) {
        handleFlipHandTile(tileId);
        return;
      }
      gesture.flipTimer = window.setTimeout(() => {
        gesture.flipTimer = 0;
        handleFlipHandTile(tileId);
      }, KEY_DOUBLE_MS - held);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [
    game,
    humanTurn,
    legal,
    notesOpen,
    configOpen,
    leaveOpen,
    commitMove,
  ]);

  const handleChooseOpener = (seatIndex: number) => {
    setMatch((current) => {
      if (!current?.current) return current;
      return withGame(current, chooseHandOpener(current.current, seatIndex));
    });
  };

  // Auto-pass/draw when you have nothing playable — no waiting on Pass.
  useEffect(() => {
    if (!autoPass || !match || !game) return;
    if (game.phase !== "playing" || game.awaitingOpenerChoice) return;
    if (pendingFlight || flight || busy) return;
    const seat = game.seats[game.turn];
    if (!seat || seat.kind !== "human") return;
    if (legalMovesForSeat(game, game.turn).length > 0) return;

    const timer = window.setTimeout(() => {
      handlePassOrDraw();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [
    autoPass,
    match,
    game,
    pendingFlight,
    flight,
    busy,
    handlePassOrDraw,
  ]);

  const continueAfterHand = () => {
    if (!match) return;
    playSound("deal");
    setSelectedId(null);
    dismissPassFlash();
    setMatch(dealNextHand(match));
  };

  const continueAfterGame = () => {
    if (!match) return;
    playSound("deal");
    setSelectedId(null);
    dismissPassFlash();
    setMatch(startNextGame(match));
  };

  if (!hydrated) {
    return <Box sx={{ flex: 1, minHeight: 0 }} />;
  }

  if (!match || !game) {
    return (
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          width: "100%",
          position: "relative",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
          overscrollBehaviorY: "contain",
          py: { xs: 2, md: 4 },
          px: { xs: 1.5, sm: 2, md: 3, lg: 4 },
          pb: { xs: 4, md: 6 },
          maxWidth: 1120,
          mx: "auto",
        }}
      >
        <PlaySetup
          immersive={immersive}
          modeId={modeId}
          setId={setId}
          maxPoints={maxPoints}
          drawRule={drawRule}
          botBrain={botBrain}
          botDelayMs={botDelayMs}
          animMs={animMs}
          onMode={setModeId}
          onSet={setSetId}
          onMaxPoints={handleMaxPoints}
          onDrawRule={setDrawRule}
          onBotBrain={handleBotBrain}
          onBotDelay={setBotDelayMs}
          onAnimMs={setAnimMs}
          onStart={start}
        />
      </Box>
    );
  }

  const positions = seatPositions(game.modeId);
  const seatByPosition = Object.fromEntries(
    game.seats.map((seat, i) => [positions[i], seat])
  ) as Record<string, (typeof game.seats)[0]>;

  const labels = teamLabels(game.modeId);

  const canPass = humanTurn && legal.length === 0;
  const humanTeam = game.seats[0]?.team ?? 1;
  const partnerSeat = game.seats.find(
    (s) => s.team === humanTeam && s.index !== 0
  );
  const turnActive = game.phase === "playing" && !game.awaitingOpenerChoice;
  /** Same height for every control in the table action bar. */
  /** Mobile layout: another 20% off the already-reduced phone controls. */
  const actionHeight = compact ? 23 : 36;
  const actionWidth = compact ? 23 : 36;
  const actionIconSize = compact ? 12 : 19;
  const actionBtnSx = {
    height: actionHeight,
    minHeight: actionHeight,
    minWidth: actionWidth,
    px: compact ? 0.5 : 1.15,
    py: 0,
    fontSize: compact ? 8 : 13,
    fontWeight: 800,
    borderRadius: 1,
    lineHeight: 1,
  };
  const actionIconSx = {
    width: actionWidth,
    height: actionHeight,
    borderRadius: 1,
  };
  /** Same clearance from every stand lip to the wood table edge. */
  const seatTableGap = { xs: 0.5, sm: 1.25 };
  /** Phones: corner chips; sm+ keeps wooden stands. */
  const handsHidden = !immersive && hideOtherHands;
  const useChips = immersive || compact || handsHidden;
  const resultMute = immersive ? "#efe1bf" : "text.secondary";
  const resultTitle = immersive ? "#fff6dc" : "primary.dark";
  const resultPoints = immersive ? "#f6d18b" : "secondary.main";
  const resultOutlined = {
    ...pressableSx,
    ...(immersive ? woodOutlinedSx : null),
    minHeight: 44,
  };
  const resultContained = {
    ...pressableSx,
    ...(immersive ? woodContainedSx : null),
    minHeight: 44,
  };

  const seatChip = (
    pos: SeatPos,
    seat: (typeof game.seats)[0]
  ) => (
    <PlaySeat
      seat={seat}
      isTurn={turnActive && game.turn === seat.index}
      passed={passFlash?.seatIndex === seat.index}
      position={pos}
      variant="chip"
      immersive={immersive}
      anchorRef={(el) => setSeatAnchor(pos, el)}
    />
  );

  const leftoverCorners = game.phase !== "finished"
    ? null
    : (["top", "left", "right", "bottom"] as const).map((pos) => {
        const seat = seatByPosition[pos];
        if (!seat) return null;
        const isWinner =
          !!game.result &&
          (game.result.winners.includes(seat.index) ||
            seat.team === game.result.winnerTeam);
        return (
          <PlayLeftoverCorner
            key={pos}
            seat={seat}
            position={pos}
            isWinner={isWinner}
            compact={compact}
            coloredPips={immersive && coloredPips}
          />
        );
      });

  return (
    <>
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          pointerEvents: peekTable ? "none" : "auto",
          px: { xs: 0.4, sm: 1, md: 1.5 },
          pt: { xs: 0.25, sm: 0.5 },
          pb: { xs: "max(4px, env(safe-area-inset-bottom))", sm: 0.75 },
          boxSizing: "border-box",
          ...(immersive && { background: "#1c110e", px: 0, pt: 0 }),
        }}
      >
        <Box
          sx={{
            width: "100%",
            maxWidth: "100%",
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            gap: useChips ? 0.4 : seatTableGap,
          }}
        >
          {!useChips && (
            <Box sx={{ display: "flex", justifyContent: "center", flexShrink: 0, transform: "translateY(5px)" }}>
              {seatByPosition.top && (
                <PlaySeat
                  seat={seatByPosition.top}
                  isTurn={
                    turnActive && game.turn === seatByPosition.top.index
                  }
                  passed={passFlash?.seatIndex === seatByPosition.top.index}
                  position="top"
                  handSlots={setConfig(game.setId).tilesPerHand}
                  anchorRef={(el) => setSeatAnchor("top", el)}
                />
              )}
            </Box>
          )}

          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              alignItems: "stretch",
              gap: useChips ? 0 : seatTableGap,
            }}
          >
            {!useChips && seatByPosition.left && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-end",
                  flexShrink: 0,
                  alignSelf: "center",
                  maxHeight: "100%",
                  transform: "translateX(5px)",
                }}
              >
                <PlaySeat
                  seat={seatByPosition.left}
                  isTurn={
                    turnActive && game.turn === seatByPosition.left.index
                  }
                  passed={passFlash?.seatIndex === seatByPosition.left.index}
                  position="left"
                  handSlots={setConfig(game.setId).tilesPerHand}
                  anchorRef={(el) => setSeatAnchor("left", el)}
                />
              </Box>
            )}

            <Box
              sx={{
                flex: 1,
                minWidth: 0,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                alignItems: "stretch",
                gap: { xs: 0.35, sm: 0.55 },
              }}
            >
              {/* Full-bleed wood table — uses all remaining width × height. */}
              <Box
                sx={{
                  flex: "1 1 0",
                  minHeight: { xs: landscapePhone ? 72 : 120, sm: 200 },
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  borderRadius: { xs: "10px", sm: "12px" },
                  p: { xs: landscapePhone ? "2px" : "4px", sm: "6px" },
                  background:
                    "linear-gradient(150deg, #8A6440 0%, #6B4A2D 45%, #4A3320 100%)",
                  boxShadow: (t) =>
                    `0 12px 32px -14px ${alpha(t.palette.common.black, 0.55)}`,
                  overflow: "hidden",
                  ...(immersive && { p: 0, borderRadius: 0, background: "transparent", minHeight: 0 }),
                }}
              >
                <Box
                  sx={{
                    position: "relative",
                    flex: "1 1 0",
                    minHeight: { xs: landscapePhone ? 56 : 88, sm: 160 },
                    width: "100%",
                    borderRadius: { xs: "6px", sm: "8px" },
                    overflow: "hidden",
                    background:
                      "radial-gradient(ellipse at 50% 42%, #2C8069 0%, #1F6B58 42%, #144B3D 100%)",
                    boxShadow: `inset 0 2px 10px ${alpha("#000", 0.4)}`,
                    ...(immersive && { background: "none", boxShadow: "none", minHeight: 0 }),
                  }}
                >
                  <Box
                    sx={{
                      position: "absolute",
                      inset: immersive ? 0 : { xs: 3, sm: 4 },
                      pointerEvents:
                        game.phase === "finished" ? "none" : "auto",
                    }}
                  >
                    <PlayChain
                      presentation={immersive ? {
                        felt,
                        tileBack,
                        coloredPips,
                        racks: handsHidden || peekTable ? null : {
                          top: seatByPosition.top?.hand.length ?? 0,
                          left: seatByPosition.left?.hand.length ?? 0,
                          right: seatByPosition.right?.hand.length ?? 0,
                          slots: setConfig(game.setId).tilesPerHand,
                        },
                        flight, slam, onImpact, durationMs: animMs, onComplete: finishFlight,
                        waitSpin, onWaitComplete: finishWait,
                        passKnock, onKnockComplete: finishPassKnock,
                      } : undefined}
                      chain={previewTile ? [...game.chain, previewTile] : game.chain}
                      openingTileId={game.openingTileId}
                      highlightSide={highlightSide}
                      dropEnabled={humanTurn}
                      onDropSide={handleDropSide}
                      onTapSide={(side) => {
                        if (!selectedId) return;
                        if (!selectedMoves.some((m) => m.side === side)) return;
                        commitMove(side, selectedId);
                      }}
                      activeSides={selectedMoves.map((m) => m.side)}
                      flyingTileId={
                        pendingFlight?.tileId ?? flight?.tileId ?? null
                      }
                      coloredPips={immersive && coloredPips}
                      tileScale={tileScale}
                      playedFaceScale={immersive && narrowWidth ? 0.69 : 1}
                      narrow={immersive && narrowWidth}
                      cameraSlot={immersive ? cameraSlot : null}
                    />
                  </Box>

                  {useChips && game.phase === "playing" && (
                    <>
                      {seatByPosition.top && (
                        <Box
                          sx={{
                            position: "absolute",
                            top: 0,
                            left: "50%",
                            transform: "translateX(-50%)",
                            zIndex: 3,
                            pointerEvents: "none",
                          }}
                        >
                          {seatChip("top", seatByPosition.top)}
                        </Box>
                      )}
                      {seatByPosition.left && (
                        <Box
                          sx={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            bottom: 0,
                            width: 26,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 3,
                            pointerEvents: "none",
                          }}
                        >
                          <Box
                            sx={{
                              transform: "rotate(90deg)",
                              flexShrink: 0,
                            }}
                          >
                            {seatChip("left", seatByPosition.left)}
                          </Box>
                        </Box>
                      )}
                      {seatByPosition.right && (
                        <Box
                          sx={{
                            position: "absolute",
                            right: 0,
                            top: 0,
                            bottom: 0,
                            width: 26,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            zIndex: 3,
                            pointerEvents: "none",
                          }}
                        >
                          <Box
                            sx={{
                              transform: "rotate(-90deg)",
                              flexShrink: 0,
                            }}
                          >
                            {seatChip("right", seatByPosition.right)}
                          </Box>
                        </Box>
                      )}
                      {seatByPosition.bottom &&
                        seatByPosition.bottom.kind !== "human" && (
                          <Box
                            sx={{
                              position: "absolute",
                              bottom: 0,
                              left: "50%",
                              transform: "translateX(-50%)",
                              zIndex: 3,
                              pointerEvents: "none",
                            }}
                          >
                            {seatChip("bottom", seatByPosition.bottom)}
                          </Box>
                        )}
                    </>
                  )}

                  <AnimatePresence>
                    {game.phase === "finished" && peekTable && leftoverCorners}
                    {game.phase === "finished" && !peekTable && !(immersive && (pendingFlight || flight)) && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        style={{
                          position: "absolute",
                          inset: 0,
                          display: "grid",
                          placeItems: "center",
                          background: alpha("#0B2E24", 0.55),
                          backdropFilter: "blur(3px)",
                          zIndex: 5,
                        }}
                      >
                        {leftoverCorners}
                        <Box
                          sx={{
                            position: "relative",
                            zIndex: 7,
                            px: { xs: 2, sm: 2.5 },
                            py: { xs: 1.75, sm: 2 },
                            borderRadius: 2,
                            ...(immersive
                              ? woodPaperSx
                              : { backgroundColor: alpha("#FDF8EE", 0.97) }),
                            textAlign: "center",
                            width: "min(444px, calc(100% - 24px))",
                            maxWidth: 444,
                            mx: 1.5,
                            boxShadow: `0 10px 28px ${alpha("#000", 0.28)}`,
                            border: immersive
                              ? "1px solid #966534"
                              : `1px solid ${alpha("#C08A2E", 0.35)}`,
                          }}
                        >
                          {match.gameOver ? (
                            <>
                              <Typography
                                sx={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  letterSpacing: "0.08em",
                                  textTransform: "uppercase",
                                  color: resultMute,
                                }}
                              >
                                {t("gameNumber", { n: match.gameIndex })}
                              </Typography>
                              <Typography
                                sx={{
                                  fontFamily: (theme) =>
                                    theme.typography.h2.fontFamily,
                                  fontWeight: 800,
                                  fontSize: { xs: 22, sm: 26 },
                                  color: resultTitle,
                                  lineHeight: 1.15,
                                  mt: 0.5,
                                }}
                              >
                                {t("tookIt", {
                                  team: match.gameWinnerTeams
                                    .map((team) => t(labels[team]))
                                    .join(" & "),
                                })}
                              </Typography>
                              <Typography
                                variant="body2"
                                sx={{ color: resultMute, mt: 0.5 }}
                              >
                                {t("playReached", {
                                  team: match.gameWinnerTeams
                                    .map((team) => t(labels[team]))
                                    .join(" & "),
                                  points: match.maxPoints,
                                })}
                              </Typography>
                              <Stack
                                direction="row"
                                spacing={1}
                                justifyContent="center"
                                sx={{ mt: 1.5 }}
                              >
                                <Button
                                  variant="outlined"
                                  onPointerDown={tapFeedback}
                                  onClick={() => setNotesOpen(true)}
                                  sx={resultOutlined}
                                >
                                  {t("playScorepad")}
                                </Button>
                                <Button
                                  variant="contained"
                                  onPointerDown={tapFeedback}
                                  onClick={continueAfterGame}
                                  sx={resultContained}
                                >
                                  {t("nextGame")}
                                </Button>
                              </Stack>
                            </>
                          ) : game.result ? (
                            <>
                              <Typography
                                sx={{
                                  fontSize: 11,
                                  fontWeight: 700,
                                  letterSpacing: "0.08em",
                                  textTransform: "uppercase",
                                  color: resultMute,
                                }}
                              >
                                {t("playHandDone", { n: game.handIndex })}
                              </Typography>
                              {game.result.reason === "blocked" &&
                              game.result.pointsAwarded === 0 &&
                              game.result.nextOpenerTeam != null ? (
                                <>
                                  <Typography
                                    sx={{
                                      fontFamily: (theme) =>
                                        theme.typography.h2.fontFamily,
                                      fontWeight: 800,
                                      fontSize: { xs: 22, sm: 26 },
                                      color: resultTitle,
                                      lineHeight: 1.15,
                                      mt: 0.5,
                                    }}
                                  >
                                    {t("playHandWash")}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      fontWeight: 700,
                                      fontSize: 14,
                                      color: resultMute,
                                      mt: 0.75,
                                    }}
                                  >
                                    {t("playHandWashNext", {
                                      team: t(
                                        labels[game.result.nextOpenerTeam]
                                      ),
                                    })}
                                  </Typography>
                                </>
                              ) : (
                                <>
                                  <Typography
                                    sx={{
                                      fontFamily: (theme) =>
                                        theme.typography.h2.fontFamily,
                                      fontWeight: 800,
                                      fontSize: { xs: 22, sm: 26 },
                                      color: resultTitle,
                                      lineHeight: 1.15,
                                      mt: 0.5,
                                    }}
                                  >
                                    {t("playHandWinner", {
                                      name: t(labels[game.result.winnerTeam]),
                                    })}
                                  </Typography>
                                  <Typography
                                    sx={{
                                      fontWeight: 800,
                                      fontSize: { xs: 28, sm: 32 },
                                      color: resultPoints,
                                      fontVariantNumeric: "tabular-nums",
                                      lineHeight: 1.1,
                                      mt: 0.5,
                                    }}
                                  >
                                    {t("playHandPoints", {
                                      points: game.result.pointsAwarded,
                                    })}
                                  </Typography>
                                </>
                              )}
                              <Stack
                                direction="row"
                                spacing={1}
                                justifyContent="center"
                                sx={{ mt: 1.5 }}
                              >
                                <Button
                                  variant="outlined"
                                  startIcon={
                                    <MenuBookOutlined sx={{ fontSize: 18 }} />
                                  }
                                  onPointerDown={tapFeedback}
                                  onClick={() => setNotesOpen(true)}
                                  sx={resultOutlined}
                                >
                                  {t("playScorepad")}
                                </Button>
                                <Button
                                  variant="contained"
                                  startIcon={
                                    <ArrowForward sx={{ fontSize: 18 }} />
                                  }
                                  onPointerDown={tapFeedback}
                                  onClick={continueAfterHand}
                                  sx={resultContained}
                                >
                                  {t("playNextHand")}
                                </Button>
                              </Stack>
                              <Button
                                variant="outlined"
                                fullWidth
                                startIcon={
                                  <VisibilityOutlined sx={{ fontSize: 18 }} />
                                }
                                onPointerDown={tapFeedback}
                                onClick={() => setPeekTable(true)}
                                sx={{ ...resultOutlined, mt: 1.25 }}
                              >
                                {t("playSeeTable")}
                              </Button>
                            </>
                          ) : null}
                        </Box>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: "1fr auto 1fr",
                    alignItems: "center",
                    columnGap: { xs: 0.35, sm: 0.5 },
                    flexShrink: 0,
                    mt: { xs: "2px", sm: "6px" },
                    px: { xs: 0.35, sm: 0.75 },
                    py: { xs: 0.15, sm: 0.45 },
                    borderRadius: { xs: "6px", sm: "8px" },
                    background: alpha("#1A120C", 0.42),
                    boxShadow: `inset 0 1px 3px ${alpha("#000", 0.3)}`,
                    minWidth: 0,
                    ...(immersive && {
                      background: "linear-gradient(#33201a, #1c110e)",
                      borderTop: "1px solid #966534",
                      borderRadius: 0, mt: 0,
                    }),
                    ...(peekTable && { pointerEvents: "auto" }),
                  }}
                >
                  <Box
                    sx={{
                      minWidth: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "flex-start",
                    }}
                  >
                    {peekTable ? (
                      <Button
                        size="small"
                        variant="contained"
                        color="inherit"
                        startIcon={<ArrowBack sx={{ fontSize: 16 }} />}
                        onPointerDown={tapFeedback}
                        onClick={() => setPeekTable(false)}
                        sx={{
                          ...pressableSx,
                          pointerEvents: "auto",
                          minHeight: actionHeight,
                          px: compact ? 0.75 : 1.25,
                          color: "#1A120C",
                          backgroundColor: "#FDF8EE",
                          fontWeight: 800,
                          fontSize: compact ? 11 : 13,
                          "&&:hover": {
                            color: "#1A120C",
                            backgroundColor: "#E5D5BA",
                          },
                        }}
                      >
                        {t("playSeeTableBack")}
                      </Button>
                    ) : immersive && !passFlash && turnActive ? (
                      <Typography
                        role="status"
                        noWrap
                        sx={{ pl: 0.5, fontSize: compact ? 10 : 14, fontWeight: 700, color: "#f6d18b" }}
                      >
                        {game.turn === 0 ? t("playYourTurn") : t("playTurnOf", { name: t(game.seats[game.turn].name) })}
                      </Typography>
                    ) : null}
                    {passFlash &&
                      game.phase === "playing" &&
                      !match.gameOver &&
                      game.seats[passFlash.seatIndex]?.kind === "human" && (
                      <Box
                        role="status"
                        aria-live="polite"
                        sx={{
                          display: "inline-flex",
                          alignItems: "center",
                          maxWidth: "100%",
                          height: compact ? 22 : 26,
                          px: compact ? 0.75 : 1,
                          borderRadius: "6px",
                          backgroundColor: immersive ? "#8a4036" : alpha("#C77465", 0.55),
                          border: `1.5px solid ${immersive ? "#e07a6a" : "#A63328"}`,
                          boxShadow: immersive
                            ? "0 0 14px #e07a6a99"
                            : `0 0 0 2px ${alpha("#A63328", 0.45)}`,
                          transition: "background-color 160ms ease, box-shadow 160ms ease",
                        }}
                      >
                        <Typography
                          noWrap
                          sx={{
                            fontWeight: 800,
                            fontSize: compact ? 10 : 12,
                            lineHeight: 1,
                            color: immersive ? "#fff6f4" : "#82241B",
                          }}
                        >
                          {t(passFlash.nameKey)}
                        </Typography>
                      </Box>
                    )}
                  </Box>

                  {/* Center: Auto-pass — Organize — Rearrange — Pass/Draw */}
                  <Stack
                    direction="row"
                    spacing={{ xs: 0.25, sm: 0.45 }}
                    alignItems="center"
                    justifyContent="center"
                    sx={{ flexShrink: 0 }}
                  >
                    <Tooltip
                      title={
                        autoPass ? t("playAutoPassOn") : t("playAutoPassOff")
                      }
                    >
                    <IconButton
                      size="small"
                      aria-label={
                        autoPass ? t("playAutoPassOn") : t("playAutoPassOff")
                      }
                      aria-pressed={autoPass}
                      onPointerDown={tapFeedback}
                      onClick={toggleAutoPass}
                      sx={{
                        ...pressableSx,
                        ...actionIconSx,
                        color: autoPass ? "#1A120C" : alpha("#FBF5E9", 0.92),
                        backgroundColor: autoPass
                          ? "#E8A04A"
                          : alpha("#FBF5E9", 0.14),
                        border: `1px solid ${
                          autoPass ? "#C8842E" : alpha("#FBF5E9", 0.42)
                        }`,
                        "&:hover": {
                          backgroundColor: autoPass
                            ? "#F0B25E"
                            : alpha("#FBF5E9", 0.22),
                        },
                      }}
                    >
                      <AutoModeOutlined sx={{ fontSize: actionIconSize }} />
                    </IconButton>
                    </Tooltip>
                    <Tooltip title={t("playOrganizeHand")}>
                    <span style={{ display: "inline-flex" }}>
                    <IconButton
                      size="small"
                      aria-label={t("playOrganizeHand")}
                      disabled={game.seats[0].hand.length < 2}
                      onPointerDown={tapFeedback}
                      onClick={handleOrganizeHand}
                      sx={{
                        ...pressableSx,
                        ...actionIconSx,
                        color: alpha("#FBF5E9", 0.92),
                        backgroundColor: alpha("#FBF5E9", 0.14),
                        border: `1px solid ${alpha("#FBF5E9", 0.42)}`,
                        "&:hover": {
                          backgroundColor: alpha("#FBF5E9", 0.22),
                        },
                        "&.Mui-disabled": {
                          color: alpha("#FBF5E9", 0.35),
                          backgroundColor: alpha("#FBF5E9", 0.08),
                          borderColor: alpha("#FBF5E9", 0.2),
                        },
                      }}
                    >
                      <SortOutlined sx={{ fontSize: actionIconSize }} />
                    </IconButton>
                    </span>
                    </Tooltip>
                    <Button
                      size="small"
                      variant="contained"
                      disabled={!canPass}
                      onPointerDown={tapFeedback}
                      onClick={handlePassOrDraw}
                      sx={{
                        ...pressableSx,
                        ...actionBtnSx,
                        minWidth: compact ? 41 : 64,
                        color: "#1A120C",
                        backgroundColor: "#FBF5E9",
                        boxShadow: "none",
                        "&&:hover": {
                          color: "#1A120C",
                          backgroundColor: "#EFE5D3",
                          boxShadow: "none",
                        },
                        "&.Mui-disabled": {
                          color: alpha("#FBF5E9", 0.45),
                          backgroundColor: alpha("#FBF5E9", 0.12),
                        },
                      }}
                    >
                      {game.allowDraw && game.boneyard.length > 0
                        ? t("playDraw")
                        : t("playPass")}
                    </Button>
                    {localMode && immersive && (
                      <Box sx={{ position: "relative" }}>
                        <Tooltip title={t("playAnimTest")}>
                          <span style={{ display: "inline-flex" }}>
                          <IconButton
                            size="small"
                            aria-label={t("playAnimTest")}
                            aria-expanded={animMenuOpen}
                            disabled={animPreviewBusy}
                            onPointerDown={tapFeedback}
                            onClick={() => setAnimMenuOpen((open) => !open)}
                            sx={{
                              ...pressableSx,
                              ...actionIconSx,
                              color: alpha("#FBF5E9", 0.92),
                              backgroundColor: alpha("#FBF5E9", 0.14),
                              border: `1px solid ${alpha("#FBF5E9", 0.42)}`,
                              "&:hover": {
                                backgroundColor: alpha("#FBF5E9", 0.22),
                              },
                              "&.Mui-disabled": {
                                color: alpha("#FBF5E9", 0.35),
                                backgroundColor: alpha("#FBF5E9", 0.08),
                                borderColor: alpha("#FBF5E9", 0.2),
                              },
                            }}
                          >
                            <ScienceOutlined sx={{ fontSize: actionIconSize }} />
                          </IconButton>
                          </span>
                        </Tooltip>
                        {animMenuOpen && (
                          <Box
                            role="menu"
                            aria-label={t("playAnimTest")}
                            sx={{
                              position: "absolute",
                              left: "50%",
                              bottom: "calc(100% + 8px)",
                              transform: "translateX(-50%)",
                              zIndex: 20,
                              minWidth: 168,
                              py: 0.75,
                              borderRadius: 1,
                              color: "#fff6dc",
                              backgroundColor: "#241611",
                              border: "1px solid #b89251",
                              boxShadow: "0 10px 24px rgba(20, 12, 8, 0.35)",
                            }}
                          >
                            {game.seats.map((seat) => (
                              <Box
                                key={`pass-${seat.index}`}
                                component="button"
                                type="button"
                                role="menuitem"
                                onClick={() => previewPass(seat.index)}
                                sx={{
                                  ...pressableSx,
                                  display: "block",
                                  width: "100%",
                                  px: 1.5,
                                  py: 0.7,
                                  border: 0,
                                  textAlign: "left",
                                  font: "inherit",
                                  fontSize: 13,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  color: "inherit",
                                  background: "transparent",
                                  "&:hover": { backgroundColor: "#ffffff14" },
                                }}
                              >
                                {t("playAnimTestPass")} · {t(seat.name)}
                              </Box>
                            ))}
                            {(
                              [
                                { id: "wait", label: t("playTileMenuWait"), run: previewWait },
                                { id: "place", label: t("playAnimTestPlace"), run: () => previewFlight(false) },
                                { id: "hard", label: t("playTileMenuHardThrow"), run: () => previewFlight(true) },
                              ] as const
                            ).map((item) => (
                              <Box
                                key={item.id}
                                component="button"
                                type="button"
                                role="menuitem"
                                onClick={item.run}
                                sx={{
                                  ...pressableSx,
                                  display: "block",
                                  width: "100%",
                                  px: 1.5,
                                  py: 0.7,
                                  border: 0,
                                  textAlign: "left",
                                  font: "inherit",
                                  fontSize: 13,
                                  fontWeight: 700,
                                  cursor: "pointer",
                                  color: "inherit",
                                  background: "transparent",
                                  "&:hover": { backgroundColor: "#ffffff14" },
                                }}
                              >
                                {item.label}
                              </Box>
                            ))}
                          </Box>
                        )}
                      </Box>
                    )}
                  </Stack>

                  {/* Right: Notebook — Settings — Leave */}
                  <Stack
                    direction="row"
                    spacing={{ xs: 0.25, sm: 0.45 }}
                    alignItems="center"
                    justifyContent="flex-end"
                    sx={{ justifySelf: "end" }}
                  >
                    {immersive && (
                      <Box
                        ref={setCameraSlot}
                        sx={{
                          display: "flex",
                          width: actionWidth,
                          height: actionHeight,
                          "& > span": { display: "flex", width: "100%", height: "100%" },
                        }}
                      />
                    )}
                    <Tooltip title={t("playScorepad")}>
                    <IconButton
                      size="small"
                      aria-label={t("playScorepad")}
                      onPointerDown={tapFeedback}
                      onClick={() => setNotesOpen(true)}
                      sx={{
                        ...pressableSx,
                        ...actionIconSx,
                        color: "#1A120C",
                        backgroundColor: "#FBF5E9",
                        border: `1px solid ${alpha("#FBF5E9", 0.7)}`,
                        "&:hover": {
                          backgroundColor: "#FFFBF3",
                        },
                      }}
                    >
                      <MenuBookOutlined sx={{ fontSize: actionIconSize }} />
                    </IconButton>
                    </Tooltip>
                    <Tooltip title={t("playConfigAria")}>
                    <IconButton
                      size="small"
                      aria-label={t("playConfigAria")}
                      onPointerDown={tapFeedback}
                      onClick={() => setConfigOpen(true)}
                      sx={{
                        ...pressableSx,
                        ...actionIconSx,
                        color: "#1A120C",
                        backgroundColor: "#FBF5E9",
                        border: `1px solid ${alpha("#FBF5E9", 0.7)}`,
                        "&:hover": {
                          backgroundColor: "#FFFBF3",
                        },
                      }}
                    >
                      <SettingsOutlined sx={{ fontSize: actionIconSize }} />
                    </IconButton>
                    </Tooltip>
                    <Tooltip title={t("playLeaveAria")}>
                    <IconButton
                      size="small"
                      aria-label={t("playLeaveAria")}
                      onPointerDown={tapFeedback}
                      onClick={() => setLeaveOpen(true)}
                      sx={{
                        ...pressableSx,
                        ...actionIconSx,
                        color: immersive ? "#ffe9b8" : "#FBF5E9",
                        backgroundColor: immersive ? "#132723" : "#B4542F",
                        border: `1px solid ${immersive ? "#b89251" : "#8C3E20"}`,
                        "&:hover": {
                          backgroundColor: immersive ? "#225248" : "#C4653C",
                        },
                      }}
                    >
                      <LogoutOutlined sx={{ fontSize: actionIconSize }} />
                    </IconButton>
                    </Tooltip>
                  </Stack>
                </Box>
              </Box>
            </Box>

            {!useChips && seatByPosition.right && (
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "flex-start",
                  flexShrink: 0,
                  alignSelf: "center",
                  maxHeight: "100%",
                  transform: "translateX(-5px)",
                }}
              >
                <PlaySeat
                  seat={seatByPosition.right}
                  isTurn={
                    turnActive && game.turn === seatByPosition.right.index
                  }
                  passed={passFlash?.seatIndex === seatByPosition.right.index}
                  position="right"
                  handSlots={setConfig(game.setId).tilesPerHand}
                  anchorRef={(el) => setSeatAnchor("right", el)}
                />
              </Box>
            )}
          </Box>

          {/* Keep the rack mounted after you go out — empty stand, not gone. */}
          {(game.phase === "playing" || game.phase === "finished") && (
            <Box
              sx={{
                flexShrink: 0,
                width: "100%",
                display: "flex",
                justifyContent: "center",
                position: "relative",
                zIndex: selectedId || handFocusId || sidePromptId ? 25 : 2,
                transform: "translateY(-5px)",
              }}
            >
              {sidePromptId && (
                <Box
                  data-hand-keys=""
                  role="dialog"
                  aria-label={t("playKeyboardEndPrompt")}
                  sx={{
                    position: "absolute",
                    bottom: "100%",
                    left: "50%",
                    transform: "translateX(-50%)",
                    mb: 1,
                    zIndex: 32,
                    display: "flex",
                    alignItems: "center",
                    gap: 0.75,
                    px: 1.25,
                    py: 0.75,
                    borderRadius: 1,
                    pointerEvents: "auto",
                    color: immersive ? "#fff6dc" : "#1A120C",
                    backgroundColor: immersive ? "#241611" : "#FBF5E9",
                    border: `1px solid ${immersive ? "#b89251" : "#C4B49A"}`,
                    boxShadow: "0 8px 18px rgba(20, 12, 8, 0.28)",
                  }}
                >
                  <Typography sx={{ fontSize: compact ? 11 : 13, fontWeight: 700, pr: 0.5 }}>
                    {t("playKeyboardEndPrompt")}
                  </Typography>
                  {(["left", "right"] as const)
                    .filter((side) => legal.some((move) => move.tileId === sidePromptId && move.side === side))
                    .map((side) => (
                    <Button
                      key={side}
                      size="small"
                      onPointerDown={tapFeedback}
                      onClick={() => {
                        if (!legal.some((move) => move.tileId === sidePromptId && move.side === side)) {
                          return;
                        }
                        sidePromptRef.current = null;
                        setSidePromptId(null);
                        commitMove(side, sidePromptId, hardThrowRef.current);
                      }}
                      sx={{
                        ...pressableSx,
                        minWidth: compact ? 52 : 72,
                        fontWeight: 800,
                        color: immersive ? "#1c110e" : "#1A120C",
                        backgroundColor: immersive ? "#e8c27a" : "#F4E4C4",
                        "&:hover": {
                          backgroundColor: immersive ? "#f3d7a0" : "#FFF6E4",
                        },
                      }}
                    >
                      {side === "left" ? t("playKeyboardLeft") : t("playKeyboardRight")}
                    </Button>
                  ))}
                </Box>
              )}
              <PlayHand
                immersive={immersive}
                anchorRef={(el) => {
                  handAnchorRef.current = el;
                }}
                hand={game.seats[0].hand}
                legal={legal}
                selectedId={selectedId}
                focusedId={handFocusId}
                disabled={!humanTurn || !!waitSpin}
                awayId={waitSpin?.tileId ?? null}
                onSelect={handleSelectTile}
                onFocusTile={(tileId) => {
                  handFocusRef.current = tileId;
                  setHandFocusId(tileId);
                }}
                onArm={handleArmTile}
                onDropSide={handleDropSide}
                compact={compact}
                coloredPips={immersive && coloredPips}
                onReorder={handleReorderHand}
                onTileMenu={(tileId, x, y) => {
                  if (tileMenuPointersDown.current > 0) {
                    tileMenuAwaitRelease.current = true;
                  } else {
                    tileMenuGuardUntil.current = performance.now() + 500;
                  }
                  setTileMenu({ tileId, x, y });
                }}
                handSlots={setConfig(game.setId).tilesPerHand}
              />
              {tileMenu && createPortal(
                <Box
                  role="menu"
                  aria-label={t("playTileMenu")}
                  onPointerDown={(event) => event.stopPropagation()}
                  sx={{
                    position: "fixed",
                    left: tileMenuPosition(tileMenu.x, tileMenu.y).left,
                    top: tileMenuPosition(tileMenu.x, tileMenu.y).top,
                    zIndex: 1500,
                    minWidth: 196,
                    py: 0.75,
                    borderRadius: 1,
                    color: immersive ? "#fff6dc" : "#1A120C",
                    backgroundColor: immersive ? "#241611" : "#FBF5E9",
                    border: `1px solid ${immersive ? "#b89251" : "#C4B49A"}`,
                    boxShadow: "0 10px 24px rgba(20, 12, 8, 0.35)",
                  }}
                >
                  {(
                    [
                      {
                        id: "actions",
                        label: t("playTileMenuActions"),
                        items: [
                          {
                            action: "play" as const,
                            label: t("playTileMenuPlay"),
                            disabled: !humanTurn || !legal.some((move) => move.tileId === tileMenu.tileId),
                            Icon: PlayArrowOutlined,
                          },
                          {
                            action: "rotate" as const,
                            label: t("playTileMenuRotate"),
                            disabled: false,
                            Icon: RotateRightOutlined,
                          },
                        ],
                      },
                      {
                        id: "animations",
                        label: t("playTileMenuAnimations"),
                        items: [
                          {
                            action: "hard" as const,
                            label: t("playTileMenuHardThrow"),
                            disabled: !humanTurn || !legal.some((move) => move.tileId === tileMenu.tileId),
                            Icon: BoltOutlined,
                          },
                          {
                            action: "wait" as const,
                            label: t("playTileMenuWait"),
                            disabled: !immersive || !!waitSpin || !!flight || !!pendingFlight,
                            Icon: HourglassBottomOutlined,
                          },
                        ],
                      },
                    ] as const
                  ).map((group, groupIndex) => (
                    <Box key={group.id} role="group" aria-label={group.label}>
                      {groupIndex > 0 && (
                        <Box
                          sx={{
                            mx: 1.25,
                            my: 0.5,
                            borderTop: `1px solid ${immersive ? "#b8925166" : "#C4B49A"}`,
                          }}
                        />
                      )}
                      <Typography
                        sx={{
                          px: 1.5,
                          pt: groupIndex === 0 ? 0.15 : 0.35,
                          pb: 0.35,
                          fontSize: 10,
                          fontWeight: 800,
                          letterSpacing: "0.12em",
                          textTransform: "uppercase",
                          color: immersive ? woodBrass : "#8A6A3E",
                        }}
                      >
                        {group.label}
                      </Typography>
                      {group.items.map(({ action, label, disabled, Icon }) => (
                        <Box
                          key={action}
                          component="button"
                          type="button"
                          role="menuitem"
                          disabled={disabled}
                          onClick={() => {
                            switch (action) {
                              case "rotate":
                                handleFlipHandTile(tileMenu.tileId);
                                setTileMenu(null);
                                return;
                              case "play":
                                playTileChoice(tileMenu.tileId, false);
                                return;
                              case "hard":
                                playTileChoice(tileMenu.tileId, true);
                                return;
                              case "wait":
                                startWaitSpin(tileMenu.tileId);
                                return;
                              default: {
                                const exhaustive: never = action;
                                return exhaustive;
                              }
                            }
                          }}
                          sx={{
                            ...pressableSx,
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                            width: "100%",
                            px: 1.5,
                            py: 0.8,
                            border: 0,
                            textAlign: "left",
                            font: "inherit",
                            fontSize: 14,
                            fontWeight: 700,
                            cursor: disabled ? "default" : "pointer",
                            color: "inherit",
                            background: "transparent",
                            opacity: disabled ? 0.4 : 1,
                            "&:hover": disabled
                              ? undefined
                              : { backgroundColor: immersive ? "#ffffff14" : "#0000000d" },
                          }}
                        >
                          <Icon
                            sx={{
                              fontSize: 18,
                              color: immersive ? woodMute : "#6B4E2A",
                            }}
                          />
                          {label}
                        </Box>
                      ))}
                    </Box>
                  ))}
                </Box>,
                document.body
              )}
            </Box>
          )}

          {!useChips &&
            seatByPosition.bottom &&
            seatByPosition.bottom.kind !== "human" && (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "center",
                  flexShrink: 0,
                  transform: "translateY(-5px)",
                }}
              >
                <PlaySeat
                  seat={seatByPosition.bottom}
                  isTurn={
                    turnActive && game.turn === seatByPosition.bottom.index
                  }
                  passed={passFlash?.seatIndex === seatByPosition.bottom.index}
                  position="bottom"
                  handSlots={setConfig(game.setId).tilesPerHand}
                  anchorRef={(el) => setSeatAnchor("bottom", el)}
                />
              </Box>
            )}
        </Box>
      </Box>

      {!immersive && flight && (
        <PlayTileFlight
          flight={flight}
          durationMs={animMs}
          onComplete={finishFlight}
        />
      )}

      <PlayOpenerDialog
        wood={immersive}
        open={game.awaitingOpenerChoice}
        onOrganize={handleOrganizeHand}
        onChooseYou={() => handleChooseOpener(0)}
        onChoosePartner={() => {
          if (partnerSeat) handleChooseOpener(partnerSeat.index);
        }}
      />

      <PlayNotesDrawer
        wood={immersive}
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        match={match}
      />

      <PlayLeaveDialog
        immersive={immersive}
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        onEndMatch={endMatch}
        onLeave={pauseMatch}
      />

      <PlayConfigDrawer
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        wood={immersive}
        sound={immersive ? sound : undefined}
        felt={immersive ? {
          value: felt,
          onChange: (next) => {
            setFelt(next);
            saveTableFelt(next);
          },
        } : undefined}
        tileBack={immersive ? {
          value: tileBack,
          onChange: (next) => {
            setTileBack(next);
            saveTileBack(next);
          },
        } : undefined}
        coloredPips={immersive ? {
          enabled: coloredPips,
          onChange: (next) => {
            setColoredPips(next);
            saveColoredPips(next);
          },
        } : undefined}
        pace={{
          botDelayMs,
          onBotDelay: setBotDelayMs,
          animMs,
          onAnimMs: setAnimMs,
        }}
        botBrain={{
          id: botBrain,
          onChange: handleBotBrain,
          locked: true,
        }}
        debugLog={
          process.env.NODE_ENV === "development"
            ? {
                logs: game.logs,
                open: logOpen,
                onToggle: () => setLogOpen((v) => !v),
              }
            : null
        }
        wideTable={
          immersive || compact
            ? null
            : {
                hideOtherHands,
                onChange: (next) => {
                  setHideOtherHands(next);
                  try {
                    localStorage.setItem(
                      HIDE_OTHER_HANDS_KEY,
                      next ? "1" : "0"
                    );
                  } catch {
                    /* private mode */
                  }
                },
              }
        }
      />
    </>
  );
}
