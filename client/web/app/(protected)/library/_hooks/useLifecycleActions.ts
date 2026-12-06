import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { useCalendarActions } from "@/context/CalendarProvider";
import {
  deletePermanently,
  restoreSubtrees,
} from "@circadium/shared/domain/plannerBulkActions";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";
import { buildPermanentDeleteManifest } from "../_lib/permanentDeleteManifest";
import { historyMessages } from "@circadium/shared/domain/historyMessages";

// Restore and Delete permanently for the lifecycle views. Both work on every
// row: restore is a functional update on the store's array, and the
// permanent delete is computed on the full planner, queues and dependencies
// and written as one update so the repointed order lands with the removal.
export function useLifecycleActions({
  allPlanner,
  queues,
  dependencies,
  setSelectedIds,
}: {
  allPlanner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  setSelectedIds: Dispatch<SetStateAction<Set<string>>>;
}) {
  const { updatePlannerArray, updateAll } = useCalendarActions();
  const [permanentTargets, setPermanentTargets] = useState<string[] | null>(
    null,
  );

  const titleOf = useMemo(() => {
    const byId = new Map(allPlanner.map((row) => [row.id, row]));
    return (id: string) => byId.get(id)?.title;
  }, [allPlanner]);

  const restore = (ids: string[]) => {
    if (ids.length === 0) return;
    updatePlannerArray(
      (prev) => restoreSubtrees(prev, ids),
      ids.length === 1
        ? historyMessages.lifecycle.restore(titleOf(ids[0]))
        : historyMessages.lifecycle.restoreMany(ids.length),
    );
    setSelectedIds(new Set());
  };

  // The confirm shows what the delete would do right now; it follows the
  // store while the dialog is open.
  const permanentManifest = useMemo(() => {
    if (!permanentTargets) return null;
    const preview = deletePermanently(
      allPlanner,
      queues,
      dependencies,
      permanentTargets,
      new Date(0).toISOString(),
    );
    return buildPermanentDeleteManifest(
      allPlanner,
      queues,
      permanentTargets,
      preview,
    );
  }, [permanentTargets, allPlanner, queues, dependencies]);

  const confirmPermanentDelete = () => {
    if (!permanentTargets) return;
    const result = deletePermanently(
      allPlanner,
      queues,
      dependencies,
      permanentTargets,
      new Date().toISOString(),
    );
    if (result.deletedIds.length > 0) {
      const deleted = permanentTargets.filter((id) =>
        result.deletedIds.includes(id),
      );
      updateAll(
        result.planner,
        undefined,
        undefined,
        undefined,
        result.queues,
        result.dependencies,
        {
          label:
            deleted.length === 1
              ? historyMessages.lifecycle.deletePermanently(titleOf(deleted[0]))
              : historyMessages.lifecycle.deletePermanentlyMany(deleted.length),
        },
      );
    }
    setSelectedIds(new Set());
    setPermanentTargets(null);
  };

  return {
    restore,
    requestPermanentDelete: (ids: string[]) =>
      setPermanentTargets(ids.length > 0 ? ids : null),
    cancelPermanentDelete: () => setPermanentTargets(null),
    confirmPermanentDelete,
    permanentManifest,
  };
}
