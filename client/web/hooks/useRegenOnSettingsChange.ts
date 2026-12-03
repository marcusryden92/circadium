"use client";

import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@circadium/shared/state/store";

// Regenerate on engine-input settings that don't flow through the source
// arrays (buffer, week start, travel rows, transport mode, travel toggle).
// Safe as an effect because the thunk reads these but never writes them;
// watching categories/template instead would double-fire against source edits.
export function useRegenOnSettingsChange(
  userId: string | undefined,
  isCalendarLoaded: boolean,
  updateAll: () => void,
) {
  const bufferTimeMinutes = useSelector(
    (state: RootState) => state.schedulingSettings.bufferTimeMinutes,
  );
  const weekStartDay = useSelector(
    (state: RootState) => state.schedulingSettings.weekStartDay,
  );
  const travelTimes = useSelector(
    (state: RootState) => state.schedulingSettings.allTravelTimes,
  );
  const defaultTransportMode = useSelector(
    (state: RootState) => state.schedulingSettings.defaultTransportMode,
  );
  const enableTravelEvents = useSelector(
    (state: RootState) => state.schedulingSettings.enableTravelEvents,
  );

  const isInitialMount = useRef(true);
  // Ref (not a dep) so the effect skips hydration-time firings — regenerating
  // against a not-yet-loaded planner paints an empty calendar.
  const isCalendarLoadedRef = useRef(isCalendarLoaded);
  isCalendarLoadedRef.current = isCalendarLoaded;

  useEffect(() => {
    if (isInitialMount.current) {
      isInitialMount.current = false;
      return;
    }
    if (!userId || !isCalendarLoadedRef.current) return;
    updateAll();
  }, [
    bufferTimeMinutes,
    weekStartDay,
    travelTimes,
    defaultTransportMode,
    enableTravelEvents,
    updateAll,
    userId,
  ]);
}
