"use client";

import { useEffect, useRef, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import {
  Alert, Box, Button, DialogActions, DialogContent,
  IconButton, Stack, TextField, Typography,
} from "@mui/material";
import useToast from "@/hooks/useToast";
import { useTranslation } from "@/i18n/useTranslation";
import { useAnalytics } from "@/lib/analytics/AnalyticsProvider";
import { historicalTeamNumbers, previewHistoricalHands } from "@/lib/analytics/editHistoricalHands";
import { seatNamesFromSeats, type MatchDetail, type StoredHistoryGame } from "@/lib/analytics/history";
import { FONT_HAND } from "@/muiTheme/typography";
import { teamNumberFrom } from "@/utils/matchSettings";
import { teamFullLabelsByNumber } from "@/utils/teams";
import { toolsPaperSx } from "./ToolsChrome";

type DraftHand = { key: string; points: string; order: number };

export default function HistoricalGameEditor({
  match,
  game,
  gameNumber,
  onBack,
}: {
  match: MatchDetail;
  game: StoredHistoryGame;
  gameNumber: number;
  onBack: () => void;
}) {
  const { t, teamName } = useTranslation();
  const { saveHistoricalHands } = useAnalytics();
  const toast = useToast();
  const teams = historicalTeamNumbers(match);
  const labels = teamFullLabelsByNumber(
    match.playersAmount,
    match.modeLabel,
    seatNamesFromSeats(game.seats)
  ) as Record<number, string>;
  const [draft, setDraft] = useState(() =>
    teams.map((team) => game[`t${team}Datas`].map((points, index): DraftHand => ({
      key: `${team}-${index}`,
      points: String(points),
      order: game[`t${team}Taken`][index] ?? 0,
    })))
  );
  const nextKey = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const edits = teams.map((teamNumber, index) => {
    const hands = draft[index];
    return {
      teamNumber,
      hands: hands.map((hand) => Number(hand.points)),
      taken: game[`t${teamNumber}Taken`].length > 0 || hands.some((hand) => hand.order > 0)
        ? hands.map((hand) => hand.order)
        : [],
    };
  });
  const preview = previewHistoricalHands(match, game, edits);
  const dirty = !preview || preview.changes.size > 0;
  const winner = teamNumberFrom(preview?.winner);
  const winnerLost = preview && !winner && teamNumberFrom(game.winner);

  const changePoints = (teamIndex: number, key: string, points: string) => {
    setDraft((current) => current.map((hands, index) => index === teamIndex
      ? hands.map((hand) => hand.key === key ? { ...hand, points } : hand)
      : hands
    ));
  };

  const addHand = (teamIndex: number) => {
    const key = `new-${nextKey.current++}`;
    setDraft((current) => {
      const lastOrder = current.flat().reduce((max, hand) => Math.max(max, hand.order), 0);
      const hand = { key, points: "", order: lastOrder > 0 ? lastOrder + 1 : 0 };
      return current.map((hands, index) => index === teamIndex ? [...hands, hand] : hands);
    });
  };

  const removeHand = (removed: DraftHand) => {
    setDraft((current) => current.map((hands) => hands
      .filter((hand) => hand.key !== removed.key)
      .map((hand) => removed.order > 0 && removed.order < hand.order
        ? { ...hand, order: hand.order - 1 }
        : hand
      )
    ));
  };

  const save = () => {
    if (!preview || !dirty) return;
    try {
      saveHistoricalHands(match.id, game.id, edits);
      toast(t("toolsMatchHistorySaved"), "success");
      onBack();
    } catch (err) {
      setError(err instanceof Error && err.message === "history_edit_stale_dataset"
        ? "toolsMatchHistoryStale"
        : "toolsMatchHistorySaveFailed"
      );
    }
  };

  return (
    <>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Stack direction="row" alignItems="baseline" justifyContent="space-between" flexWrap="wrap" gap={1}>
            <Typography ref={heading} component="h2" variant="h6" tabIndex={-1}>
              {t("gameNumber", { n: gameNumber })}
            </Typography>
            {preview && !winnerLost && (
              <Typography variant="body2" color="text.secondary">
                {winner
                  ? t("tookIt", { team: labels[winner] || teamName(winner) })
                  : t("toolsMatchHistoryNoWinner")}
              </Typography>
            )}
          </Stack>
          <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "repeat(2, minmax(0, 1fr))" }, alignItems: "start" }}>
            {teams.map((team, teamIndex) => {
              const label = labels[team] || teamName(team);
              const total = preview?.game[`t${team}TotalPoints`];
              return (
                <Box key={team} component="section" sx={[toolsPaperSx({ selected: winner === team }), { p: 1.5, minWidth: 0 }]}>
                  <Stack direction="row" alignItems="baseline" justifyContent="space-between" gap={1} sx={{ mb: 1 }}>
                    <Typography component="h3" variant="subtitle2" sx={{ overflowWrap: "anywhere" }}>{label}</Typography>
                    <Stack direction="row" alignItems="baseline" spacing={0.75} sx={{ flexShrink: 0 }}>
                      <Typography variant="caption" color="text.secondary">{t("total")}</Typography>
                      <Typography sx={{ fontFamily: FONT_HAND, fontSize: 21, fontWeight: 700, lineHeight: 1 }}>
                        {total ?? "—"}
                      </Typography>
                    </Stack>
                  </Stack>
                  {draft[teamIndex].map((hand, index) => {
                    const number = hand.order || index + 1;
                    return (
                      <Stack key={hand.key} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75, borderTop: "1px dashed", borderColor: "divider" }}>
                        <Typography variant="caption" color="text.secondary" sx={{ minWidth: 62 }}>
                          {t("toolsMatchHistoryHand", { n: number })}
                        </Typography>
                        <TextField
                          autoFocus={hand.key.startsWith("new-") && hand.points === ""}
                          fullWidth
                          size="small"
                          value={hand.points}
                          onChange={(event) => changePoints(teamIndex, hand.key, event.target.value)}
                          inputProps={{
                            inputMode: "numeric",
                            "aria-label": t("toolsMatchHistoryHandPoints", { team: label, n: number }),
                          }}
                          sx={{ "& input": { textAlign: "right", fontVariantNumeric: "tabular-nums" } }}
                        />
                        <IconButton onClick={() => removeHand(hand)} aria-label={t("toolsMatchHistoryRemoveHand", { team: label, n: number })}>
                          <DeleteOutlineIcon fontSize="small" />
                        </IconButton>
                      </Stack>
                    );
                  })}
                  <Button size="small" startIcon={<AddIcon />} onClick={() => addHand(teamIndex)} aria-label={t("toolsMatchHistoryAddTeamHand", { team: label })}>
                    {t("toolsMatchHistoryAddHand")}
                  </Button>
                </Box>
              );
            })}
          </Box>
          {!preview && <Alert severity="warning">{t("toolsMatchHistoryInvalid")}</Alert>}
          {winnerLost ? <Alert severity="warning">{t("toolsMatchHistoryWinnerCleared")}</Alert> : null}
          {error && <Alert severity="error">{t(error)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onBack}>{t(dirty ? "toolsMatchHistoryDiscard" : "toolsMatchHistoryBack")}</Button>
        <Button variant="contained" onClick={save} disabled={!dirty || !preview}>{t("toolsMatchHistorySave")}</Button>
      </DialogActions>
    </>
  );
}
