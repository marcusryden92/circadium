"use client";

import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@circadium/shared/state/store";
import { markCalendarLoaded } from "@circadium/shared/state/slices/calendarSourceSlice";
import {
  hydrateSchedulingPreferences,
  hydrateSyncSnapshot,
} from "@circadium/shared/state/hydrateSnapshot";
import { hydrateExternalCalendar } from "@circadium/shared/state/slices/externalCalendarSlice";
import { hydrateOccurrenceCompletions } from "@circadium/shared/state/slices/occurrenceCompletionsSlice";
import { hydrateHabits } from "@circadium/shared/state/slices/habitsSlice";
import { getFeedbackReportSnapshot } from "@/lib/api/adminFeedback";
import {
  exitInspection,
  snapshotToInspectionData,
  type InspectionTarget,
} from "@/utils/inspection";

// Snapshot-impersonation hydration: replaces the whole normal bootstrap
// (useFetchCalendarData — calendar groups and scheduling settings alike —
// plus the external / completion / habit boots, all of which
// CalendarProvider skips while a target is set). Fires once per mount; a
// failed load exits inspection so the admin lands back in their own account
// instead of a blank app.
export function useInspectionData(target: InspectionTarget | null) {
  const dispatch = useDispatch<AppDispatch>();
  const fired = useRef(false);

  useEffect(() => {
    if (!target || fired.current) return;
    fired.current = true;

    void (async () => {
      try {
        const blob = await getFeedbackReportSnapshot(target.reportId);
        if (!blob) throw new Error("Snapshot missing");
        const data = snapshotToInspectionData(blob);

        if (data.preferences) {
          hydrateSchedulingPreferences(dispatch, data.preferences);
        }
        hydrateSyncSnapshot(dispatch, data);
        dispatch(
          hydrateExternalCalendar({
            sources: data.externalSources,
            events: data.externalEvents,
          }),
        );
        dispatch(hydrateOccurrenceCompletions(data.occurrenceCompletions));
        dispatch(hydrateHabits(data.habits));
        dispatch(markCalendarLoaded());
      } catch (error) {
        console.error("Failed to load inspection snapshot:", error);
        exitInspection();
      }
    })();
  }, [target, dispatch]);
}
