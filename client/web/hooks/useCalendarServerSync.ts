"use client";

import { useRef, useEffect, useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "@circadium/shared/state/store";
import { markSaved } from "@circadium/shared/state/slices/syncStatusSlice";
import { pushToast } from "@circadium/shared/state/slices/toastSlice";
import {
  createSyncLoop,
  emptySyncSnapshot,
  hasPendingChanges,
  pickSyncSnapshot,
  SOURCE_SYNC_KEYS,
  type SyncLoop,
  type SyncSnapshot,
} from "@circadium/shared/sync/syncLoop";
import {
  hydrateSchedulingPreferences,
  hydrateSyncSnapshot,
} from "@circadium/shared/state/hydrateSnapshot";
import type { BootstrapPayload } from "@circadium/shared/contracts";
import { syncCalendarChanges } from "@/lib/api/calendar";
import { useCalendarRealtimeCatchUp } from "@/hooks/useCalendarRealtimeCatchUp";

// Groups a direct server call can write outside the diff.
type DirectlySyncedKey = "categories" | "locations" | "travelTimes";

const SYNC_DEBOUNCE_MS = 300;

const useCalendarServerSync = (
  userId: string | undefined,
  // Must keep its identity while its groups are unchanged (CalendarProvider
  // memoizes it): every new object re-runs the pending check below.
  calendarState: SyncSnapshot,
  // Hard off-switch for snapshot impersonation: Redux holds ANOTHER user's
  // data, so a diff against the admin's own baseline must never reach the
  // server. Belt and braces — inspection also never calls initializeState, so
  // isInitialized stays false — but the invariant deserves to be explicit.
  disabled = false,
) => {
  const dispatch = useDispatch<AppDispatch>();
  const [isInitialized, setIsInitialized] = useState(false);

  // What the server has: the last confirmed snapshot. Always replaced, never
  // mutated, so a sync in flight keeps diffing against the object it read.
  const baseline = useRef<SyncSnapshot>(emptySyncSnapshot());
  // OCC token. Every successful sync bumps the server-side User.dataVersion
  // by 1; we send the version we think is current and the server rejects the
  // sync if it has moved on. Seeded by initializeState from the bootstrap.
  const knownDataVersion = useRef(0);
  const getDataVersion = useCallback(() => knownDataVersion.current, []);

  // The loop and its callbacks are created once, so the values they need are
  // mirrored into refs instead of read from a first-render closure.
  const latestStateRef = useRef(calendarState);
  latestStateRef.current = calendarState;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  // The baseline seeds from the exact payload the slices were hydrated with,
  // locations and travel times included, so nothing races.
  const initializeState = useCallback((bootstrap: BootstrapPayload) => {
    baseline.current = pickSyncSnapshot(bootstrap);
    knownDataVersion.current = bootstrap.dataVersion;
    setIsInitialized(true);
  }, []);

  // Direct server actions that bypass the diff (createLocation needs Google
  // Places; refreshAllTravelTimes / fetchMissingTravelTimes need Google
  // distance) should call this after their dispatch so the next sync pass
  // doesn't see them as missing-on-server.
  const markSynced = useCallback(
    <K extends DirectlySyncedKey>(kind: K, rows: SyncSnapshot[K]) => {
      baseline.current = { ...baseline.current, [kind]: rows };
    },
    [],
  );

  // Snap Redux back to the last server-confirmed state. Called when a sync
  // transaction fails so the client doesn't keep diverging optimistically from
  // the DB. Without this, the same failing diff would re-fire indefinitely
  // against a stale baseline.
  const rollbackToLastConfirmedState = useCallback(() => {
    hydrateSyncSnapshot(dispatch, baseline.current);
  }, [dispatch]);

  // Replace Redux and the baseline with the server's fresh snapshot. Used when
  // the sync is rejected as stale (OCC mismatch) — the client's in-flight edit
  // is discarded because applying it on top of a divergent DAG would corrupt
  // state. The baseline advances to the new dataVersion so the next sync
  // starts clean.
  const adoptFreshServerState = useCallback(
    (fresh: BootstrapPayload) => {
      // A wholesale adopt discards local state. When the tab held an unsaved
      // source edit — a lost OCC race, or a realtime catch-up landing mid-edit
      // — surface it rather than letting the change vanish silently. Only the
      // source groups count: a two-tab cold load whose only diff is a freshly
      // regenerated calendar must not read as a discarded user edit.
      if (
        hasPendingChanges(
          latestStateRef.current,
          baseline.current,
          SOURCE_SYNC_KEYS,
        )
      ) {
        dispatch(
          pushToast(
            "A newer change from another session replaced an unsaved edit here.",
          ),
        );
      }
      baseline.current = pickSyncSnapshot(fresh);
      knownDataVersion.current = fresh.dataVersion;
      hydrateSyncSnapshot(dispatch, fresh);
      // Preferences ride the same payload; adopting them keeps a behind tab's
      // buffer/week-start in step with the session that changed them.
      hydrateSchedulingPreferences(dispatch, fresh.schedulingPreferences);
    },
    [dispatch],
  );

  // The host-agnostic sync loop (serialization guard, stale/error branches,
  // transport retry) lives in @circadium/shared; this hook wires it to the
  // baseline + Redux dispatch and injects the web transport. Created once so
  // its in-flight/retry state persists across renders.
  const loopRef = useRef<SyncLoop | null>(null);
  if (!loopRef.current) {
    loopRef.current = createSyncLoop({
      transport: syncCalendarChanges,
      getSnapshot: () => latestStateRef.current,
      getBaseline: () => baseline.current,
      getDataVersion,
      isDisabled: () => disabledRef.current,
      onSuccess: (sent, newDataVersion) => {
        baseline.current = sent;
        knownDataVersion.current = newDataVersion;
        dispatch(markSaved());
      },
      onStale: adoptFreshServerState,
      onError: rollbackToLastConfirmedState,
    });
  }

  useEffect(() => {
    if (disabled || !isInitialized || !userId) return;
    if (!hasPendingChanges(calendarState, baseline.current)) return;

    const timeout = setTimeout(
      () => void loopRef.current?.runSync(),
      SYNC_DEBOUNCE_MS,
    );
    return () => clearTimeout(timeout);
  }, [calendarState, isInitialized, userId, disabled]);

  useEffect(() => () => loopRef.current?.dispose(), []);

  useCalendarRealtimeCatchUp({
    userId,
    isInitialized,
    disabled,
    getDataVersion,
    adoptFreshServerState,
  });

  return { initializeState, markSynced };
};

export default useCalendarServerSync;
