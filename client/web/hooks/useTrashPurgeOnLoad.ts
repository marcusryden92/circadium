"use client";

import { useEffect, useRef } from "react";
import type { AppDispatch, RootState } from "@circadium/shared/state/store";
import { updateAllCalendarStates } from "@circadium/shared/state/thunks/calendarThunks";
import { purgeExpiredTrash } from "@circadium/shared/domain/precedence/permanentDelete";
import {
  lifecycleStateOf,
  trashPurgeAt,
} from "@circadium/shared/domain/plannerLifecycle";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";

type PurgeSource = {
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
};

// Never while inspecting a snapshot (nothing may be written for the account
// being inspected, nor to the admin's own rows), never before the account's
// calendar has hydrated (an empty store has nothing to judge by), and only
// once per load.
export function shouldStartTrashPurge({
  disabled,
  isCalendarLoaded,
  userId,
  alreadyStarted,
}: {
  disabled: boolean;
  isCalendarLoaded: boolean;
  userId: string | undefined;
  alreadyStarted: boolean;
}): boolean {
  return !disabled && isCalendarLoaded && !!userId && !alreadyStarted;
}

// The arrays to write, or null when there is nothing to do. Every row the
// purge removes must itself be in Trash with its retention run out; if the
// result would take anything else (a live row left under a trashed one by
// some other client), nothing is written at all and the rows wait.
export function planTrashPurge(
  source: PurgeSource,
  now: Date,
): PurgeSource | null {
  const result = purgeExpiredTrash(
    source.planner,
    source.queues,
    source.dependencies,
    now,
  );
  if (result.deletedIds.length === 0) return null;
  const byId = new Map(source.planner.map((row) => [row.id, row]));
  const onlyExpiredTrash = result.deletedIds.every((id) => {
    const row = byId.get(id);
    if (!row || lifecycleStateOf(row) !== "TRASHED") return false;
    const purgeAt = trashPurgeAt(row);
    return purgeAt !== null && purgeAt.getTime() <= now.getTime();
  });
  if (!onlyExpiredTrash) {
    console.warn(
      "Trash purge skipped: an expired item holds rows that are not expired Trash",
    );
    return null;
  }
  return {
    planner: result.planner,
    queues: result.queues,
    dependencies: result.dependencies,
  };
}

// Reads the store at dispatch time, so the purge works on exactly the arrays
// it replaces. It goes through the normal update thunk, so the sync sends
// the deletions and the repointed dependencies. It records no undo step: the
// user did nothing to undo, and a deletion for good is not taken back.
const purgeExpiredTrashNow =
  (now: Date) => (dispatch: AppDispatch, getState: () => RootState) => {
    const commit = planTrashPurge(getState().calendarSource, now);
    if (!commit) return;
    void dispatch(updateAllCalendarStates({ ...commit, history: "skip" }));
  };

// Trash purge, once per app load: every item in Trash for longer than the
// retention period is deleted for good, with its order repointed. Nothing is
// dispatched when nothing has expired. `disabled` is the
// snapshot-impersonation gate.
export function useTrashPurgeOnLoad({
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
      !shouldStartTrashPurge({
        disabled,
        isCalendarLoaded,
        userId,
        alreadyStarted: started.current,
      })
    ) {
      return;
    }
    started.current = true;
    dispatch(purgeExpiredTrashNow(new Date()));
  }, [isCalendarLoaded, userId, dispatch, disabled]);
}
