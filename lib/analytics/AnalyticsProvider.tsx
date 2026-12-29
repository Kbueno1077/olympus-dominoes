"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  clearCompareLaunch,
  peekCompareLaunch,
  stashCompareLaunch,
} from "./compareLaunch";
import {
  EMPTY_REGISTRY,
  loadDatasetData,
  loadDatasetRegistry,
  registerNewDatasetInRegistry,
  removeDatasetFromRegistryLocal,
  renameDatasetInRegistry,
  saveDatasetData,
  saveDatasetRegistry,
  setActiveDatasetInRegistry,
  suggestedDatasetNameFromFile,
  touchDatasetInRegistry,
  type CompareLaunch,
  type DatasetMeta,
  type DatasetRegistry,
} from "./datasets";
import { parseOlympusExport } from "./parseExport";
import {
  needsJosesRecompute,
  normalizeImportedTileSet,
  schemaVersionFromExport,
} from "./schemaVersion";
import {
  withDbMetaLabel,
  withEnsuredDbMeta,
  withTouchedDbMeta,
} from "./dbMetaState";
import { withEnsuredMatchPublicIds } from "./matchIdentity";
import {
  analyzeMerge,
  materializeMergedExport,
  type MergeResolutions,
  type MergeSource,
} from "./mergeDatasets";
import {
  backfillSeatPlayerIds,
  withEnsuredPlayerPublicIds,
} from "./playerIdentity";
import { dedupeNights as collapseDuplicateNights } from "./dedupeNights";
import type { DedupeNightsResult } from "./dedupeNights";
import {
  editHistoricalHands,
  type HistoricalTeamHands,
} from "./editHistoricalHands";
import {
  extractDataset,
  type ExtractDatasetOptions,
} from "./extractDataset";
import {
  hidePlayer as hideRosterPlayer,
  restoreHiddenPlayer as unhidePlayer,
  setPlayersHidden as setRosterPlayersHidden,
} from "./playerVisibility";
import { recalculateAllJosesCoefficients } from "./joseCoefficient";
import { repairSave as rebuildSave } from "./repairSave";
import type { RepairSaveReport } from "./repairSave";
import {
  recomputeAggregatesFromMatches,
  withStatsFilledFromMatches,
} from "./recomputeFromMatches";
import type { OlympusExportData } from "./types";

type AnalyticsContextValue = {
  data: OlympusExportData | null;
  registry: DatasetRegistry;
  activeDataset: DatasetMeta | null;
  error: string | null;
  loading: boolean;
  /** Replace data in the active data set. */
  importFile: (file: File) => Promise<void>;
  importText: (contents: string, fileName: string) => void;
  /** Import file as a brand-new named data set and switch to it. */
  importAsNew: (file: File, displayName?: string) => Promise<void>;
  /** Import one or more new named data sets. Reuses an existing name if present. */
  importNewDatasets: (
    items: { contents: string; fileName: string; displayName: string }[]
  ) => DatasetMeta[];
  /**
   * Merge 2+ saved datasets into a brand-new dataset (never overwrites sources).
   * Switches active to the merged set.
   */
  createMergedDataset: (
    displayName: string,
    datasetIds: string[],
    resolutions: MergeResolutions,
    options?: { excludeMatchKeys?: Iterable<string> }
  ) => DatasetMeta;
  /** Slice the active save into a brand-new dataset. Sources stay untouched. */
  createExtractedDataset: (
    displayName: string,
    options: ExtractDatasetOptions
  ) => DatasetMeta;
  /** Drop same-night duplicates inside the active save. */
  dedupeNights: () => DedupeNightsResult;
  /** Recompute ids, seats, schema, and aggregates on the active save. */
  repairActiveSave: () => RepairSaveReport;
  saveHistoricalHands: (
    matchId: number,
    gameId: number,
    edits: readonly HistoricalTeamHands[]
  ) => void;
  switchDataset: (id: string) => void;
  renameDataset: (id: string, displayName: string) => void;
  deleteDataset: (id: string) => void;
  /** Mark one roster player as "You" (clears any previous mark). */
  setMyselfPlayer: (playerId: number) => void;
  /** Remove the "You" badge from every player in the active data set. */
  clearMyselfPlayer: () => void;
  /** Hide a roster player from pickers and the leaderboard. */
  hidePlayer: (playerId: number) => void;
  /** Hide or restore several roster players at once. */
  setPlayersHidden: (playerIds: readonly number[], hidden: boolean) => void;
  /** Un-hide a roster player so they show in pickers and the leaderboard again. */
  restoreHiddenPlayer: (playerId: number) => void;
  /** Recompute Jose's Coefficient for every player from saved aggregates. */
  syncJosesCoefficients: () => void;
  /**
   * Rebuild player_stats / h2h from the active save's matches, then Jose.
   * If there are no match rows, re-score the stored aggregates instead.
   */
  recomputeActiveAggregates: () => void;
  setPendingCompare: (launch: CompareLaunch | null) => void;
  peekPendingCompare: () => CompareLaunch | null;
  clearPendingCompare: () => void;
};

const AnalyticsContext = createContext<AnalyticsContextValue | null>(null);

function withEnsuredTileSets(data: OlympusExportData): OlympusExportData {
  const patchRows = (
    rows: Record<string, unknown>[] | undefined
  ): Record<string, unknown>[] | undefined =>
    rows?.map((row) => ({
      ...row,
      tile_set: normalizeImportedTileSet(row.tile_set),
    }));

  return {
    ...data,
    player_stats: data.player_stats.map((row) => ({
      ...row,
      tile_set: normalizeImportedTileSet(row.tile_set),
    })),
    player_h2h: data.player_h2h.map((row) => ({
      ...row,
      tile_set: normalizeImportedTileSet(row.tile_set),
    })),
    matches: data.matches.map((row) => ({
      ...row,
      tile_set: normalizeImportedTileSet(row.tile_set),
    })),
    tables: {
      ...data.tables,
      matches: patchRows(data.tables.matches),
      player_stats: patchRows(data.tables.player_stats),
      player_h2h: patchRows(data.tables.player_h2h),
    },
  };
}

/** Load + backfill public_id / db_meta / empty stats for legacy blobs. */
function hydrateDatasetData(
  id: string,
  data: OlympusExportData | null,
  label?: string
): OlympusExportData | null {
  if (!data) return null;
  const withPlayers = withEnsuredPlayerPublicIds(data);
  const withSeats = backfillSeatPlayerIds(withPlayers);
  const withMatches = withEnsuredMatchPublicIds(withSeats);
  const withTiles = withEnsuredTileSets(withMatches);
  const withStats = withStatsFilledFromMatches(withTiles);
  const withJoses = needsJosesRecompute(schemaVersionFromExport(data))
    ? recalculateAllJosesCoefficients(withStats)
    : withStats;
  const ensured = withEnsuredDbMeta(withJoses, {
    origin: "web",
    label: label ?? withJoses.db_meta?.label,
  });
  if (ensured !== data) {
    saveDatasetData(id, ensured);
  }
  return ensured;
}

function prepareImportedData(
  parsed: OlympusExportData,
  label?: string
): OlympusExportData {
  const withPlayers = withEnsuredPlayerPublicIds(parsed);
  const withSeats = backfillSeatPlayerIds(withPlayers);
  const withMatches = withEnsuredMatchPublicIds(withSeats);
  const withTiles = withEnsuredTileSets(withMatches);
  const withStats = withStatsFilledFromMatches(withTiles);
  const withMeta = withEnsuredDbMeta(withStats, {
    origin: "imported",
    label: label || withStats.db_meta?.label || "",
  });
  // Import is a meaningful write — refresh updated_at / app versions.
  return recalculateAllJosesCoefficients(
    withTouchedDbMeta(withMeta, {
      label: label || withMeta.db_meta?.label || "",
    })
  );
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const [registry, setRegistry] = useState<DatasetRegistry>(EMPTY_REGISTRY);
  const [data, setData] = useState<OlympusExportData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const next = loadDatasetRegistry();
    setRegistry(next);
    const active = next.datasets.find((d) => d.id === next.activeDatasetId);
    if (!active) {
      setData(null);
    } else {
      setData(
        hydrateDatasetData(
          next.activeDatasetId,
          loadDatasetData(next.activeDatasetId),
          active.displayName
        )
      );
    }
    setLoading(false);
  }, []);

  const setPendingCompare = useCallback((launch: CompareLaunch | null) => {
    stashCompareLaunch(launch);
  }, []);

  const peekPendingCompare = useCallback(() => peekCompareLaunch(), []);

  const clearPendingCompare = useCallback(() => {
    clearCompareLaunch();
  }, []);

  const persistRegistry = useCallback((next: DatasetRegistry) => {
    setRegistry(next);
    saveDatasetRegistry(next);
  }, []);

  const applyParsedToActive = useCallback(
    (parsed: OlympusExportData, current: DatasetRegistry) => {
      const active = current.datasets.find(
        (d) => d.id === current.activeDatasetId
      );
      if (!active) {
        const name =
          suggestedDatasetNameFromFile(parsed.fileName) || "Imported";
        const prepared = prepareImportedData(parsed, name);
        const { registry: next, dataset } = registerNewDatasetInRegistry(
          current,
          name,
          prepared.fileName
        );
        saveDatasetData(dataset.id, prepared);
        persistRegistry(next);
        setData(prepared);
        setError(null);
        return;
      }
      const prepared = prepareImportedData(parsed, active.displayName);
      const touched = touchDatasetInRegistry(
        current,
        current.activeDatasetId,
        prepared.fileName
      );
      saveDatasetData(current.activeDatasetId, prepared);
      persistRegistry(touched);
      setData(prepared);
      setError(null);
    },
    [persistRegistry]
  );

  const importText = useCallback(
    (contents: string, fileName: string) => {
      try {
        const parsed = parseOlympusExport(contents, fileName);
        applyParsedToActive(parsed, registry);
      } catch (err) {
        const code = err instanceof Error ? err.message : "parse_failed";
        setError(code);
        throw err;
      }
    },
    [applyParsedToActive, registry]
  );

  const importFile = useCallback(
    async (file: File) => {
      const contents = await file.text();
      importText(contents, file.name);
    },
    [importText]
  );

  const importAsNew = useCallback(
    async (file: File, displayName?: string) => {
      const contents = await file.text();
      const name =
        displayName?.trim() ||
        suggestedDatasetNameFromFile(file.name) ||
        "Imported";
      const prepared = prepareImportedData(
        parseOlympusExport(contents, file.name),
        name
      );
      const { registry: next, dataset } = registerNewDatasetInRegistry(
        registry,
        name,
        file.name
      );
      saveDatasetData(dataset.id, prepared);
      persistRegistry(next);
      setData(prepared);
      setError(null);
    },
    [persistRegistry, registry]
  );

  const importNewDatasets = useCallback(
    (
      items: { contents: string; fileName: string; displayName: string }[]
    ): DatasetMeta[] => {
      let current = registry;
      const out: DatasetMeta[] = [];
      let lastPrepared: OlympusExportData | null = null;
      for (const item of items) {
        const existing = current.datasets.find(
          (dataset) => dataset.displayName === item.displayName
        );
        if (existing) {
          out.push(existing);
          continue;
        }
        const prepared = prepareImportedData(
          parseOlympusExport(item.contents, item.fileName),
          item.displayName
        );
        const { registry: next, dataset } = registerNewDatasetInRegistry(
          current,
          item.displayName,
          item.fileName
        );
        saveDatasetData(dataset.id, prepared);
        current = next;
        lastPrepared = prepared;
        out.push(dataset);
      }
      persistRegistry(current);
      if (lastPrepared) {
        setData(lastPrepared);
        setError(null);
      }
      return out;
    },
    [persistRegistry, registry]
  );

  const createMergedDataset = useCallback(
    (
      displayName: string,
      datasetIds: string[],
      resolutions: MergeResolutions,
      options?: { excludeMatchKeys?: Iterable<string> }
    ): DatasetMeta => {
      const name = displayName.trim();
      if (!name) throw new Error("empty_name");
      if (datasetIds.length < 2) throw new Error("merge_need_two");

      const sources: MergeSource[] = [];
      for (const id of datasetIds) {
        const meta = registry.datasets.find((d) => d.id === id);
        const raw = loadDatasetData(id);
        if (!meta || !raw) throw new Error("merge_missing_source");
        const hydrated =
          hydrateDatasetData(id, raw, meta.displayName) ?? raw;
        sources.push({
          datasetId: id,
          displayName: meta.displayName,
          data: hydrated,
        });
      }

      const plan = analyzeMerge(sources);
      const merged = materializeMergedExport(sources, plan, resolutions, {
        displayName: name,
        fileName: `merged-${name}.csv`,
        excludeMatchKeys: options?.excludeMatchKeys,
      });

      const { registry: next, dataset } = registerNewDatasetInRegistry(
        registry,
        name,
        merged.fileName
      );
      saveDatasetData(dataset.id, merged);
      persistRegistry(next);
      setData(merged);
      setError(null);
      return dataset;
    },
    [persistRegistry, registry]
  );

  const createExtractedDataset = useCallback(
    (displayName: string, options: ExtractDatasetOptions): DatasetMeta => {
      if (!data) throw new Error("no_data");
      const name = displayName.trim();
      if (!name) throw new Error("empty_name");
      const extracted = extractDataset(data, options);
      if (!extracted.ok) throw new Error(`extract_${extracted.reason}`);

      const { registry: next, dataset } = registerNewDatasetInRegistry(
        registry,
        name,
        `extract-${name}.csv`
      );
      const prepared = withEnsuredMatchPublicIds(
        withEnsuredDbMeta(withEnsuredPlayerPublicIds(extracted.data), {
          origin: "web",
          label: name,
        })
      );
      saveDatasetData(dataset.id, prepared);
      persistRegistry(next);
      setData(prepared);
      setError(null);
      return dataset;
    },
    [data, persistRegistry, registry]
  );

  const switchDataset = useCallback(
    (id: string) => {
      const next = setActiveDatasetInRegistry(registry, id);
      const meta = next.datasets.find((d) => d.id === id);
      persistRegistry(next);
      setData(
        hydrateDatasetData(id, loadDatasetData(id), meta?.displayName)
      );
      setError(null);
    },
    [persistRegistry, registry]
  );

  const renameDataset = useCallback(
    (id: string, displayName: string) => {
      const next = renameDatasetInRegistry(registry, id, displayName);
      persistRegistry(next);
      // Active dataset rename is a meaningful write — sync db_meta.label.
      if (id === registry.activeDatasetId && data) {
        const labeled = withDbMetaLabel(data, displayName.trim());
        saveDatasetData(id, labeled);
        setData(labeled);
      } else if (id !== registry.activeDatasetId) {
        const stored = loadDatasetData(id);
        if (stored) {
          saveDatasetData(id, withDbMetaLabel(stored, displayName.trim()));
        }
      }
      setError(null);
    },
    [data, persistRegistry, registry]
  );

  const deleteDataset = useCallback(
    (id: string) => {
      const next = removeDatasetFromRegistryLocal(registry, id);
      saveDatasetData(id, null);
      persistRegistry(next);
      if (next.datasets.length === 0) {
        setData(null);
      } else {
        const active = next.datasets.find((d) => d.id === next.activeDatasetId);
        setData(
          hydrateDatasetData(
            next.activeDatasetId,
            loadDatasetData(next.activeDatasetId),
            active?.displayName
          )
        );
      }
      setError(null);
    },
    [persistRegistry, registry]
  );

  const persistActiveData = useCallback(
    (next: OlympusExportData, expected?: OlympusExportData) => {
      if (!registry.activeDatasetId) throw new Error("no_data");
      const current = expected ? loadDatasetRegistry() : registry;
      if (current.activeDatasetId !== registry.activeDatasetId) {
        throw new Error("history_edit_stale_dataset");
      }
      const touchedMeta = withTouchedDbMeta(next, {
        label: next.db_meta?.label,
      });
      const touched = touchDatasetInRegistry(
        current,
        current.activeDatasetId,
        touchedMeta.fileName
      );
      if (expected) {
        const stored = loadDatasetData(current.activeDatasetId);
        if (
          !stored ||
          stored.db_meta?.db_identifier !== expected.db_meta?.db_identifier ||
          stored.db_meta?.updated_at !== expected.db_meta?.updated_at
        ) {
          throw new Error("history_edit_stale_dataset");
        }
      }
      const saved = saveDatasetData(current.activeDatasetId, touchedMeta);
      if (expected && !saved) throw new Error("history_edit_save_failed");
      persistRegistry(touched);
      setData(touchedMeta);
      setError(null);
    },
    [persistRegistry, registry]
  );

  const dedupeNights = useCallback((): DedupeNightsResult => {
    if (!data) throw new Error("no_data");
    const result = collapseDuplicateNights(data);
    if (result.droppedCount > 0) {
      persistActiveData(result.data);
    }
    return result;
  }, [data, persistActiveData]);

  const repairActiveSave = useCallback((): RepairSaveReport => {
    if (!data) throw new Error("no_data");
    const result = rebuildSave(data);
    persistActiveData(result.data);
    return result.report;
  }, [data, persistActiveData]);

  const saveHistoricalHands = useCallback(
    (matchId: number, gameId: number, edits: readonly HistoricalTeamHands[]) => {
      if (!data) throw new Error("no_data");
      const next = editHistoricalHands(data, matchId, gameId, edits);
      if (next !== data) persistActiveData(next, data);
    },
    [data, persistActiveData]
  );

  const setMyselfPlayer = useCallback(
    (playerId: number) => {
      if (!data) throw new Error("no_data");
      persistActiveData({
        ...data,
        players: data.players.map((player) => ({
          ...player,
          is_myself: player.id === playerId ? 1 : 0,
        })),
      });
    },
    [data, persistActiveData]
  );

  const clearMyselfPlayer = useCallback(() => {
    if (!data) throw new Error("no_data");
    persistActiveData({
      ...data,
      players: data.players.map((player) => ({
        ...player,
        is_myself: 0,
      })),
    });
  }, [data, persistActiveData]);

  const hidePlayer = useCallback(
    (playerId: number) => {
      if (!data) throw new Error("no_data");
      persistActiveData(hideRosterPlayer(data, playerId));
    },
    [data, persistActiveData]
  );

  const setPlayersHidden = useCallback(
    (playerIds: readonly number[], hidden: boolean) => {
      if (!data) throw new Error("no_data");
      persistActiveData(setRosterPlayersHidden(data, playerIds, hidden));
    },
    [data, persistActiveData]
  );

  const restoreHiddenPlayer = useCallback(
    (playerId: number) => {
      if (!data) throw new Error("no_data");
      persistActiveData(unhidePlayer(data, playerId));
    },
    [data, persistActiveData]
  );

  const syncJosesCoefficients = useCallback(() => {
    if (!data) {
      throw new Error("no_data");
    }
    persistActiveData(recalculateAllJosesCoefficients(data));
  }, [data, persistActiveData]);

  const recomputeActiveAggregates = useCallback(() => {
    if (!data) {
      throw new Error("no_data");
    }
    const matchCount = (data.tables.matches ?? data.matches ?? []).length;
    persistActiveData(
      matchCount > 0
        ? recomputeAggregatesFromMatches(data)
        : recalculateAllJosesCoefficients(data)
    );
  }, [data, persistActiveData]);

  const activeDataset =
    registry.datasets.find((d) => d.id === registry.activeDatasetId) ?? null;

  const value = useMemo(
    () => ({
      data,
      registry,
      activeDataset,
      error,
      loading,
      importFile,
      importText,
      importAsNew,
      importNewDatasets,
      createMergedDataset,
      createExtractedDataset,
      dedupeNights,
      repairActiveSave,
      saveHistoricalHands,
      switchDataset,
      renameDataset,
      deleteDataset,
      setMyselfPlayer,
      clearMyselfPlayer,
      hidePlayer,
      setPlayersHidden,
      restoreHiddenPlayer,
      syncJosesCoefficients,
      recomputeActiveAggregates,
      setPendingCompare,
      peekPendingCompare,
      clearPendingCompare,
    }),
    [
      data,
      registry,
      activeDataset,
      error,
      loading,
      importFile,
      importText,
      importAsNew,
      importNewDatasets,
      createMergedDataset,
      createExtractedDataset,
      dedupeNights,
      repairActiveSave,
      saveHistoricalHands,
      switchDataset,
      renameDataset,
      deleteDataset,
      setMyselfPlayer,
      clearMyselfPlayer,
      hidePlayer,
      setPlayersHidden,
      restoreHiddenPlayer,
      syncJosesCoefficients,
      recomputeActiveAggregates,
      setPendingCompare,
      peekPendingCompare,
      clearPendingCompare,
    ]
  );

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
    </AnalyticsContext.Provider>
  );
}

export function useAnalytics() {
  const ctx = useContext(AnalyticsContext);
  if (!ctx) {
    throw new Error("useAnalytics must be used within AnalyticsProvider");
  }
  return ctx;
}
