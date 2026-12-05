"use client";

import { useEffect, useRef } from "react";
import type { AppDispatch, RootState } from "@circadium/shared/state/store";
import { updateAllCalendarStates } from "@circadium/shared/state/thunks/calendarThunks";
import { archiveCompletedGoals } from "@circadium/shared/domain/lifecycleCompletion";
import type { Planner } from "@/types/prisma";
import { shouldStartLoadSweep } from "./useTrashPurgeOnLoad";

// The planner to write, or null when no goal qualifies.
export function planArchiveSweep(planner: Planner[]): Planner[] | null {
  const next = archiveCompletedGoals(planner);
  return next === planner ? null : next;
}

// Reads the store at dispatch time and records no undo step, like the purge:
// the user did nothing to undo.
const sweepCompletedGoalsNow =
  () => (dispatch: AppDispatch, getState: () => RootState) => {
    const planner = planArchiveSweep(getState().calendarSource.planner);
    if (!planner) return;
    void dispatch(updateAllCalendarStates({ planner, history: "skip" }));
  };

// Once per app load, after the account's calendar has hydrated and never
// while inspecting a snapshot: every active goal that is complete with every
// step answered moves to the Archive as completed. The write-time coupling
// only sees goals a write touches; this catches the ones none has.
export function useArchiveSweepOnLoad({
  userId,
  isCalendarLoaded,
  disabled,
  dispatch,
}: {
  userId: string | undefined;
  isCalendarLoaded: boolean;
  disabled: boolean;
  dispatch: AppDispatch;
}) {
  const started = useRef(false);

  useEffect(() => {
    if (
      !shouldStartLoadSweep({
        disabled,
        isCalendarLoaded,
        userId,
        alreadyStarted: started.current,
      })
    ) {
      return;
    }
    started.current = true;
    dispatch(sweepCompletedGoalsNow());
  }, [isCalendarLoaded, userId, dispatch, disabled]);
}
