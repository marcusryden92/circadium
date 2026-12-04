"use client";

import { useDispatch } from "react-redux";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useServerAction } from "@/hooks/useServerAction";
import { fetchMissingTravelTimes } from "@/lib/api/locations";
import { setAllTravelTimes } from "@circadium/shared/state/slices/schedulingSettingsSlice";
import type { AppDispatch } from "@circadium/shared/state/store";
import type { TransportMode } from "@/types/prisma";

/**
 * Asks the API for the travel times the user does not have yet, puts the
 * returned rows into the store and advances the sync baseline so they are not
 * pushed back as a client change. Resolves with the API's result, or
 * undefined when the call failed (the sentence is in `status`).
 */
export function useFetchMissingTravelTimes() {
  const dispatch = useDispatch<AppDispatch>();
  const { markSynced } = useCalendarActions();
  const { run, status, isPending } = useServerAction(fetchMissingTravelTimes);

  const fetchMissing = async (mode: TransportMode) => {
    const result = await run(mode);
    if (!result) return undefined;
    dispatch(setAllTravelTimes(result.travelTimes));
    markSynced("travelTimes", result.travelTimes);
    return result;
  };

  return { fetchMissing, status, isPending };
}
