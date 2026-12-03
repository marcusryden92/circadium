"use client";

import { useEffect, useRef } from "react";
import type { AppDispatch } from "@circadium/shared/state/store";
import { hydrateOccurrenceCompletions } from "@circadium/shared/state/slices/occurrenceCompletionsSlice";
import { getOccurrenceCompletions } from "@/lib/api/occurrenceCompletions";
import { hydrateHabits } from "@circadium/shared/state/slices/habitsSlice";
import { getHabitData } from "@/lib/api/habits";

// Occurrence-completion + habit-tracker bootstrap, once per app load:
// hydrate the completion log from the DB, then regen once so completed
// occurrences render frozen (and are skipped for rescheduling) this
// session. Habit trackers ride the same boot but never trigger a regen —
// the engine does not read them. Out-of-band, like the external-calendar
// boot. `disabled` is the snapshot-impersonation gate.
export function useOccurrenceCompletionBootstrap({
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
        const rows = await getOccurrenceCompletions();
        dispatch(hydrateOccurrenceCompletions(rows));
        if (rows.length > 0) updateAll();
      } catch {
        // Completions degrade gracefully; they load on the next visit.
      }
    })();
    void (async () => {
      try {
        dispatch(hydrateHabits(await getHabitData()));
      } catch {
        // The habits page shows its loading state until the next visit.
      }
    })();
  }, [isCalendarLoaded, userId, dispatch, updateAll, disabled]);
}
