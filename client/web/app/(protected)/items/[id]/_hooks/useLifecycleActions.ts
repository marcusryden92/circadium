import { useCallback, useMemo } from "react";
import { useCalendarActions } from "@/context/CalendarProvider";
import { deleteGoal } from "@circadium/shared/domain/goalPageHandlers";
import {
  archiveItem,
  lifecycleStateOf,
  parkItem,
  pauseItem,
  restoreItem,
  resumeItem,
} from "@circadium/shared/domain/plannerLifecycle";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { setPausedReminder } from "../_utils/itemLifecycle";
import type { Planner } from "@/types/prisma";

// The lifecycle actions of the item detail page. Pause, Park and Archive act
// on `root` (a whole item); Delete on the item shown, a root or a single
// step. Every write runs on the store's own array.
export function useLifecycleActions(
  item: Planner | undefined,
  root: Planner | undefined,
) {
  const { updatePlannerArray, updateAll } = useCalendarActions();
  const rootId = root?.id;
  const rootTitle = root?.title;

  const pause = useCallback(() => {
    if (!rootId) return;
    updatePlannerArray(
      (prev) => pauseItem(prev, rootId),
      historyMessages.lifecycle.pause(rootTitle),
    );
  }, [rootId, rootTitle, updatePlannerArray]);

  const resume = useCallback(() => {
    if (!rootId) return;
    updatePlannerArray(
      (prev) => resumeItem(prev, rootId),
      historyMessages.lifecycle.resume(rootTitle),
    );
  }, [rootId, rootTitle, updatePlannerArray]);

  const park = useCallback(() => {
    if (!rootId) return;
    updatePlannerArray(
      (prev) => parkItem(prev, rootId),
      historyMessages.lifecycle.park(rootTitle),
    );
  }, [rootId, rootTitle, updatePlannerArray]);

  const archive = useCallback(() => {
    if (!rootId) return;
    updatePlannerArray(
      (prev) => archiveItem(prev, rootId, "LET_GO"),
      historyMessages.lifecycle.archive(rootTitle),
    );
  }, [rootId, rootTitle, updatePlannerArray]);

  const setReminder = useCallback(
    (remindAt: string | null) => {
      if (!rootId) return;
      updatePlannerArray(
        (prev) => setPausedReminder(prev, rootId, remindAt),
        historyMessages.lifecycle.remind(rootTitle, remindAt !== null),
      );
    },
    [rootId, rootTitle, updatePlannerArray],
  );

  const restore = useCallback(
    (target: Planner) => {
      const resuming = lifecycleStateOf(target) === "PAUSED";
      updatePlannerArray(
        (prev) => restoreItem(prev, target.id),
        resuming
          ? historyMessages.lifecycle.resume(target.title)
          : historyMessages.lifecycle.restore(target.title),
      );
    },
    [updatePlannerArray],
  );

  const itemId = item?.id;
  const itemTitle = item?.title;
  const remove = useCallback(() => {
    if (!itemId) return;
    deleteGoal({ updateAll, taskId: itemId, title: itemTitle });
  }, [itemId, itemTitle, updateAll]);

  return useMemo(
    () => ({ pause, resume, park, archive, setReminder, restore, remove }),
    [pause, resume, park, archive, setReminder, restore, remove],
  );
}

export type LifecycleActions = ReturnType<typeof useLifecycleActions>;
