import { useMemo, useState } from "react";
import { v4 as uuidv4 } from "uuid";
import { useCalendarActions, useCalendarUserId } from "@/context/CalendarProvider";
import {
  useCategories,
  useDependencies,
  useAllPlanner,
  useQueues,
} from "@/hooks/useCalendarData";
import {
  addQueueMember,
  removeQueueMember,
  reorderQueueMember,
} from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";
import {
  describeCycle,
  describeCycleRefusal,
} from "@circadium/shared/domain/precedence/describeCycle";
import { compareBySortOrder } from "@circadium/shared/domain/queue-handlers/sortOrderKeys";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import {
  buildNewQueueRow,
  plannerTitle,
  reorderedQueues,
  renumberQueuesDense,
  selectionAfterDelete,
} from "../_utils/queueRows";

export function useQueueActions() {
  const userId = useCalendarUserId();
  // Every row: loop checks must see order running through hidden items, and
  // the member list addresses the full member order. The list and the
  // picker hide non-active items themselves.
  const planner = useAllPlanner();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const { updateQueueArray } = useCalendarActions();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cycleError, setCycleError] = useState<string | null>(null);

  const orderedQueues = useMemo(
    () => [...queues].sort(compareBySortOrder),
    [queues],
  );

  const effectiveSelectedId =
    selectedId ?? (orderedQueues.length > 0 ? orderedQueues[0].id : null);
  const selected = useMemo(
    () =>
      effectiveSelectedId
        ? queues.find((q) => q.id === effectiveSelectedId) ?? null
        : null,
    [queues, effectiveSelectedId],
  );

  const deletingQueue = deletingId
    ? queues.find((q) => q.id === deletingId)
    : undefined;

  // All queue-member writes go through the mutateQueueMembers choke point so
  // the merged-graph cycle validator has exactly one seam; a refused mutation
  // surfaces the closing path in the banner instead of applying.
  const handleAddMember = (plannerId: string) => {
    if (!selected) return;
    const result = addQueueMember({
      queues,
      dependencies,
      queueId: selected.id,
      plannerId,
      userId,
      planner,
    });
    if (!result.ok) {
      setCycleError(describeCycle(result.cycle, planner, queues));
      return;
    }
    setCycleError(null);
    updateQueueArray(
      result.queues,
      historyMessages.queue.addMember(plannerTitle(planner, plannerId)),
    );
  };

  const handleReorderMember = (plannerId: string, toIndex: number) => {
    if (!selected) return;
    const result = reorderQueueMember({
      queues,
      dependencies,
      queueId: selected.id,
      plannerId,
      toIndex,
      planner,
    });
    if (!result.ok) {
      setCycleError(
        describeCycleRefusal("order", result.cycle, planner, queues),
      );
      return;
    }
    setCycleError(null);
    updateQueueArray(
      result.queues,
      historyMessages.queue.reorderMember(plannerTitle(planner, plannerId)),
    );
  };

  const handleRemoveMember = (plannerId: string) => {
    setCycleError(null);
    updateQueueArray(
      (prev) => removeQueueMember(prev, plannerId),
      historyMessages.queue.removeMember(plannerTitle(planner, plannerId)),
    );
  };

  const handleCreate = () => {
    const created = buildNewQueueRow({
      id: uuidv4(),
      userId,
      queues,
      now: new Date().toISOString(),
    });
    updateQueueArray(
      (prev) => [...prev, created],
      historyMessages.queue.create(created.title),
    );
    setSelectedId(created.id);
  };

  const handleRename = (title: string) => {
    if (!selected) return;
    updateQueueArray(
      (prev) => prev.map((q) => (q.id === selected.id ? { ...q, title } : q)),
      historyMessages.queue.rename(title),
    );
  };

  const handleChangeCategory = (categoryId: string | null) => {
    if (!selected) return;
    updateQueueArray(
      (prev) =>
        prev.map((q) => (q.id === selected.id ? { ...q, categoryId } : q)),
      historyMessages.queue.recategorize(selected.title),
    );
  };

  const handleChangeColor = (color: string) => {
    if (!selected) return;
    updateQueueArray(
      (prev) => prev.map((q) => (q.id === selected.id ? { ...q, color } : q)),
      historyMessages.queue.recolor(selected.title),
    );
  };

  // Dense-int renumber on rail reorder (categories-rail precedent) — the
  // queue list is short and queue-row updates are cheap.
  const handleReorderQueue = (queueId: string, toIndex: number) => {
    const ordered = reorderedQueues(orderedQueues, queueId, toIndex);
    if (!ordered) return;
    updateQueueArray(
      (prev) => renumberQueuesDense(prev, ordered),
      historyMessages.queue.reorderQueues,
    );
  };

  const handleConfirmDelete = () => {
    if (!deletingId) return;
    if (effectiveSelectedId === deletingId) {
      setSelectedId(selectionAfterDelete(orderedQueues, deletingId));
    }
    updateQueueArray(
      (prev) => prev.filter((q) => q.id !== deletingId),
      historyMessages.queue.delete(
        queues.find((q) => q.id === deletingId)?.title,
      ),
    );
    setDeletingId(null);
  };

  const selectQueue = (id: string) => {
    setSelectedId(id);
    setCycleError(null);
  };

  return {
    planner,
    categories,
    queues,
    dependencies,
    orderedQueues,
    selected,
    effectiveSelectedId,
    deletingQueue,
    deletingId,
    setDeletingId,
    cycleError,
    selectQueue,
    handleAddMember,
    handleReorderMember,
    handleRemoveMember,
    handleCreate,
    handleRename,
    handleChangeCategory,
    handleChangeColor,
    handleReorderQueue,
    handleConfirmDelete,
  };
}
