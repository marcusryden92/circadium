"use client";

import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "@circadium/shared/state/store";
import { markCalendarLoaded } from "@circadium/shared/state/slices/calendarSourceSlice";
import {
  hydrateSchedulingPreferences,
  hydrateSyncSnapshot,
} from "@circadium/shared/state/hydrateSnapshot";
import type { BootstrapPayload } from "@circadium/shared/contracts";
import { fetchCalendarBootstrap } from "@/lib/api/calendar";
import { retry } from "@/lib/retry";

// The bootstrap is the one initial-load source: the calendar groups,
// locations, travel times and scheduling preferences all seed from the same
// snapshot, and the sync baseline is initialized from that same payload so
// nothing races.
export function useFetchCalendarData(
  userId: string | undefined,
  initializeState: (bootstrap: BootstrapPayload) => void,
) {
  const dispatch = useDispatch<AppDispatch>();
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!userId) return;

      setLoading(true);
      setError(null);

      try {
        // Retry through a cold-start window: a failed first call would
        // otherwise leave isLoaded false and strand the app on the loading
        // screen until a manual refresh.
        const bootstrap = await retry(fetchCalendarBootstrap);

        setData(bootstrap);
        hydrateSyncSnapshot(dispatch, bootstrap);
        hydrateSchedulingPreferences(dispatch, bootstrap.schedulingPreferences);
        dispatch(markCalendarLoaded());
        initializeState(bootstrap);
      } catch (err) {
        setError(err as Error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId, dispatch, initializeState]);

  return { data, loading, error };
}
