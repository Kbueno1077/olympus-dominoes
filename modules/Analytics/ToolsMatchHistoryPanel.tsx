"use client";

import { useMemo, useState } from "react";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
  List, ListItem, ListItemButton, Stack, TextField, Typography,
} from "@mui/material";
import { useTranslation } from "@/i18n/useTranslation";
import { useAnalytics } from "@/lib/analytics/AnalyticsProvider";
import { historicalTeamNumbers } from "@/lib/analytics/editHistoricalHands";
import { formatMatchDate, getMatchDetail, listMatches, resolveMatchHeading } from "@/lib/analytics/history";
import ToolsNeedData from "./ToolsNeedData";
import { ToolsPanelHeader, ToolsQuietCard, toolsPaperSx } from "./ToolsChrome";
import HistoricalGameEditor from "./HistoricalGameEditor";
import { ModeFormatMeta } from "./ModeFormatMark";

const PAGE_SIZE = 20;

export default function ToolsMatchHistoryPanel() {
  const { t } = useTranslation();
  const { activeDataset } = useAnalytics();

  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      <ToolsPanelHeader
        title={t("toolsMatchHistorySection")}
        hint={t("toolsMatchHistoryHint")}
        extra={activeDataset && (
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
            {t("dashboardViewingDataset", { name: activeDataset.displayName })}
          </Typography>
        )}
      />
      <MatchArchive key={activeDataset?.id} />
    </Stack>
  );
}

function MatchArchive() {
  const { t, language } = useTranslation();
  const { data } = useAnalytics();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [matchId, setMatchId] = useState<number | null>(null);
  const [selection, setSelection] = useState<{ gameId: number; editing: boolean } | null>(null);

  const matches = useMemo(() => data ? listMatches(data) : [], [data]);
  const needle = query.trim().toLocaleLowerCase(language);
  const results = useMemo(() => needle
    ? matches.filter(({ title, endedAt, playerNames }) =>
      [title, formatMatchDate(language, endedAt), endedAt, ...playerNames]
        .join(" ").toLocaleLowerCase(language).includes(needle)
    )
    : matches,
  [language, matches, needle]);
  if (!data) return <ToolsNeedData />;

  const match = matchId === null ? null : getMatchDetail(data, matchId);
  const game = selection?.editing
    ? match?.games.find((entry) => entry.id === selection.gameId)
    : undefined;
  const matchTitle = match && resolveMatchHeading(language, match.title, match.endedAt);
  const closeMatch = () => {
    setMatchId(null);
    setSelection(null);
  };

  return (
    <>
      {matches.length > 0 && (
        <TextField
          type="search"
          size="small"
          label={t("historySearch")}
          placeholder={t("historySearchHint")}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(PAGE_SIZE);
          }}
          sx={{ alignSelf: { sm: "flex-start" }, width: { sm: 340 } }}
        />
      )}
      {results.length > 0 ? (
        <List disablePadding sx={[toolsPaperSx(), { px: 0, py: 0, overflow: "hidden" }]}>
          {results.slice(0, limit).map((item) => {
            const { heading, showDateSubtitle } = resolveMatchHeading(language, item.title, item.endedAt);
            return (
              <ListItem key={item.id} disablePadding divider>
                <ListItemButton component="button" onClick={() => setMatchId(item.id)} sx={{ gap: 1.5, width: "100%" }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ overflowWrap: "anywhere" }}>{heading}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                      {[showDateSubtitle ? formatMatchDate(language, item.endedAt) : "", ...item.playerNames]
                        .filter(Boolean).join(" · ")}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      <ModeFormatMeta tileSet={item.tileSet} modeLabel={item.modeLabel} />
                      {" · "}{t(item.isClosed ? "closedMatch" : "openTable")}
                      {" · "}{t("historyGames", { n: item.gameCount })}
                    </Typography>
                  </Box>
                  <ChevronRightIcon color="action" aria-hidden />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      ) : (
        <ToolsQuietCard>{t(matches.length ? "toolsMatchHistoryNoResults" : "historyEmpty")}</ToolsQuietCard>
      )}
      {results.length > limit && (
        <Button sx={{ alignSelf: "center" }} onClick={() => setLimit((count) => count + PAGE_SIZE)}>
          {t("toolsMatchHistoryMore")}
        </Button>
      )}

      <Dialog
        open={match !== null}
        onClose={game ? undefined : closeMatch}
        fullWidth
        maxWidth="md"
        aria-labelledby="tools-match-history-title"
      >
        {match && matchTitle && (
          <>
            <DialogTitle component="div" sx={{ overflowWrap: "anywhere" }}>
              <Typography component="h2" variant="h6" id="tools-match-history-title">
                {matchTitle.heading}
              </Typography>
              <Typography component="p" variant="body2" color="text.secondary">
                {matchTitle.showDateSubtitle && `${formatMatchDate(language, match.endedAt)} · `}
                <ModeFormatMeta tileSet={match.tileSet} modeLabel={match.modeLabel} />
                {match.maxPoints > 0 && ` · ${t("firstTo", { n: match.maxPoints })}`}
              </Typography>
            </DialogTitle>
            {game ? (
              <HistoricalGameEditor
                key={game.id}
                match={match}
                game={game}
                gameNumber={match.games.indexOf(game) + 1}
                onBack={() => setSelection({ gameId: game.id, editing: false })}
              />
            ) : (
              <>
                <DialogContent dividers>
                  {match.games.length > 0 ? (
                    <List disablePadding>
                      {match.games.map((entry, index) => (
                        <ListItem key={entry.id} disablePadding divider>
                          <ListItemButton
                            component="button"
                            autoFocus={selection?.gameId === entry.id}
                            onClick={() => setSelection({ gameId: entry.id, editing: true })}
                            sx={{ gap: 1.5, width: "100%" }}
                          >
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography variant="subtitle2">{t("gameNumber", { n: index + 1 })}</Typography>
                              <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                                {entry.seats.map((seat) => seat.displayName).filter(Boolean).join(" · ")}
                              </Typography>
                            </Box>
                            <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>
                              {historicalTeamNumbers(match).map((team) => entry[`t${team}TotalPoints`]).join(" – ")}
                            </Typography>
                            <EditOutlinedIcon color="action" fontSize="small" aria-hidden />
                          </ListItemButton>
                        </ListItem>
                      ))}
                    </List>
                  ) : (
                    <ToolsQuietCard>{t("toolsMatchHistoryNoGames")}</ToolsQuietCard>
                  )}
                </DialogContent>
                <DialogActions>
                  <Button onClick={closeMatch}>{t("done")}</Button>
                </DialogActions>
              </>
            )}
          </>
        )}
      </Dialog>
    </>
  );
}
