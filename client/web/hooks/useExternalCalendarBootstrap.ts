"use client";

import { useEffect, useRef } from "react";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  hydrateExternalCalendar,
  applyExternalRefresh,
  upsertExternalSource,
} from "@circadium/shared/state/slices/externalCalendarSlice";
import {
  fetchExternalCalendarData,
  refreshExternalCalendarSource,
} from "@/lib/api/externalCalendars";

// External-calendar bootstrap, once per app load (login redirect and hard
// refresh both land here): hydrate the slice from the DB, refresh every
// enabled source, then regen once so busy blocks from imported events shape
// this session's placements. Best-effort — a dead feed keeps its lastError
// and stale rows. `disabled` is the snapshot-impersonation gate.
export function useExternalCalendarBootstrap({
  userId,
  isCalendarLoaded,
  disabled,
  dispatch,
  updateAll,
}: {
  userId: string | undefined;
  isCalendarLoaded: boolean;
  disabled: boolean;
  dispatch: AppDispatch;
  updateAll: () => void;
}) {
  const fired = useRef(false);

  useEffect(() => {
    if (disabled) return;
    if (!isCalendarLoaded || !userId || fired.current) return;
    fired.current = true;
    void (async () => {
      try {
        const result = await fetchExternalCalendarData();
        if (!result.success) return;
        dispatch(
          hydrateExternalCalendar({
            sources: result.sources,
            events: result.events,
          }),
        );
        for (const source of result.sources) {
          if (!source.enabled) continue;
          const refreshed = await refreshExternalCalendarSource(source.id);
          if (refreshed.success) {
            dispatch(
              applyExternalRefresh({
                source: refreshed.source,
                events: refreshed.events,
              }),
            );
          } else if (refreshed.source) {
            dispatch(upsertExternalSource(refreshed.source));
          }
        }
        if (result.sources.length > 0) updateAll();
      } catch {
        // The calendar works without external feeds until the next load.
      }
    })();
  }, [isCalendarLoaded, userId, dispatch, updateAll, disabled]);
}
