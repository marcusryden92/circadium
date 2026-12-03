"use client";

import { useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@circadium/shared/state/store";

// Empty-state autoregen, fired exactly once per cold load. Snapshots
// isCalendarLoaded at mount: if redux retained the loaded state from a
// prior navigation (we're remounting, not cold-loading), this hook is
// permanently inert — preventing a perpetual re-fire when categories
// exist but no engine output materializes (e.g. categories with no time
// windows defined).
export function useColdLoadAutoregen(
  userId: string | undefined,
  isCalendarLoaded: boolean,
  updateAll: () => void,
) {
  const planner = useSelector(
    (state: RootState) => state.calendarSource.planner,
  );
  const categories = useSelector(
    (state: RootState) => state.calendarSource.categories,
  );
  const categoryEventCount = useSelector(
    (state: RootState) => state.engineOutput.categoryEvents.length,
  );
  const travelEventCount = useSelector(
    (state: RootState) => state.engineOutput.travelEvents.length,
  );

  const isInitialColdLoadRef = useRef(!isCalendarLoaded);
  const autoregenFired = useRef(false);

  useEffect(() => {
    if (!isInitialColdLoadRef.current) return;
    if (!isCalendarLoaded || autoregenFired.current || !userId) return;
    const hasNoChrome = categoryEventCount === 0 && travelEventCount === 0;
    // Tighter than `categories.length > 0` — a category without time windows
    // produces nothing, so firing autoregen wouldn't change hasNoChrome and
    // the next render would re-evaluate as still-empty.
    const hasSomethingToMaterialize =
      categories.some((c) => c.timeSlots.length > 0) ||
      planner.some((p) => p.locationId);
    if (hasNoChrome && hasSomethingToMaterialize) {
      autoregenFired.current = true;
      updateAll();
    }
  }, [
    isCalendarLoaded,
    userId,
    updateAll,
    categoryEventCount,
    travelEventCount,
    categories,
    planner,
  ]);
}
