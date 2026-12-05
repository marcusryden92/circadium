import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { vars } from "@/lib/theme";
import type { Planner } from "@/types/prisma";
import { useCalendarActions, useCalendarLookups } from "@/context/CalendarProvider";
import {
  usePlanner,
  useAllPlanner,
  useCategories,
  useQueues,
  useDependencies,
} from "@/hooks/useCalendarData";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { useFlashBoolean } from "@/hooks/useFlashAnimation";
import { NEW_SUBTASK_TITLE } from "@/components/tasks/task-item-subcomponents/TaskHeader";
import {
  deleteGoal,
  duplicateSubtree,
  getEffectiveCategory,
  getRootItem,
  getSubtasksById,
  isSubtaskCompletionLocked,
} from "@circadium/shared/domain/goalPageHandlers";
import { promoteSubtree } from "@circadium/shared/domain/goal-handlers/promoteSubtree";
import { withHiddenRows } from "@circadium/shared/domain/plannerLifecycle";
import {
  setSubtaskCompletedAt,
  toggleSubtaskCompletion,
} from "@circadium/shared/domain/goal-handlers/subtaskCompletion";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import { plannerHasFlexibleRecurrence } from "@circadium/shared/domain/planRecurrence";
import {
  patchPlanner,
  setPlannerLocation,
} from "@circadium/shared/domain/plannerPatch";
import {
  serializeTaskSplitting,
  setSplitCompletedMinutes,
  type TaskSplittingSettings,
} from "@circadium/shared/domain/taskSplitting";
import { parseDatetimeLocal } from "@circadium/shared/domain/datetime/index";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { SHAKE_DURATION_MS } from "../../../../_constants";
import { buildLinkTargets } from "../_utils/buildLinkTargets";

export function useSubtaskEditor(task: Planner) {
  const planner = usePlanner();
  // Every row: link loops are checked over hidden items too, and edits built
  // from the visible rows are written back with the hidden ones kept.
  const allPlanner = useAllPlanner();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const { updatePlannerArray, updateAll } = useCalendarActions();
  const { queueCategoryByRootId } = useCalendarLookups();
  const router = useRouter();
  const { setFocusedTask } = useDraggableContext();

  const isLeaf = useMemo(
    () => getSubtasksById(planner, task.id).length === 0,
    [planner, task.id],
  );

  const completionLocked = useMemo(
    () => isSubtaskCompletionLocked(planner, task.id),
    [planner, task.id],
  );

  // A recurring goal completes per period, not per row — its leaves are checked
  // off in the "Manage completion" modal, so hide the row-level completion
  // controls here (they would write inert row columns the engine ignores).
  const rootIsRecurring = useMemo(() => {
    const root = getRootItem(planner, task.id);
    return root ? plannerHasFlexibleRecurrence(root) : false;
  }, [planner, task.id]);

  const linkTargets = useMemo(
    () => buildLinkTargets(allPlanner, task.id, queues, dependencies),
    [allPlanner, task.id, queues, dependencies],
  );

  const [titleDraft, setTitleDraft] = useState("");
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showPromoteConfirm, setShowPromoteConfirm] = useState(false);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitleDraft(task.title ?? "");
  }, [task.id, task.title]);

  useEffect(() => {
    setNotesDraft(null);
  }, [task.id]);

  // Escape closes the drawer. defaultPrevented check yields to any open Radix
  // Dialog above (the delete confirm) — Radix's dismissable-layer calls
  // preventDefault on Escape when it consumes it.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.defaultPrevented) return;
      if (e.key === "Escape") setFocusedTask(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setFocusedTask]);

  // Auto-focus + select the title input for freshly created subtasks.
  useEffect(() => {
    if (task.title === NEW_SUBTASK_TITLE && titleInputRef.current) {
      titleInputRef.current.focus();
      titleInputRef.current.select();
    }
  }, [task.id, task.title]);

  const [shakeLocked, flashShake] = useFlashBoolean(SHAKE_DURATION_MS);

  const effectiveCategory = getEffectiveCategory(
    planner,
    task.id,
    new Map(categories.map((c) => [c.id, c])),
    queueCategoryByRootId,
  );
  const progressColor = effectiveCategory?.color ?? vars.accent.primary;

  // A paused target keeps its link, so the placeholder still names it.
  const linkedTarget = task.linkedItemId
    ? allPlanner.find((p) => p.id === task.linkedItemId)
    : undefined;

  const close = () => setFocusedTask(null);

  const patch = (changes: Partial<Planner>, message: string) => {
    updatePlannerArray(
      (prev) => patchPlanner(prev, task.id, changes),
      message,
    );
  };

  const patchField = (changes: Partial<Planner>, label: string) => {
    patch(changes, historyMessages.item.field(label, task.title));
  };

  const setLinkedItem = (targetId: string | null) => {
    if (targetId && linkTargets.blocked.has(targetId)) return;
    patch(
      { linkedItemId: targetId },
      targetId
        ? historyMessages.item.link(
            task.title,
            planner.find((p) => p.id === targetId)?.title ?? "item",
          )
        : historyMessages.item.unlink(task.title),
    );
  };

  const commitTitle = () => {
    const t = titleDraft.trim();
    if (!t || t === task.title) return;
    patch({ title: t }, historyMessages.item.rename(t));
  };

  const commitNotes = () => {
    if (notesDraft === null) return;
    patchField({ notes: notesDraft.trim() ? notesDraft : null }, "notes");
    setNotesDraft(null);
  };

  const onTitleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.currentTarget.blur();
    }
    if (e.key === "Escape") {
      setTitleDraft(task.title);
      e.currentTarget.blur();
    }
  };

  const setDuration = (next: number) => {
    patch({ duration: next }, historyMessages.item.duration(task.title, next));
  };

  const applySplitting = (next: TaskSplittingSettings | null) => {
    patchField(
      { splitting: next ? serializeTaskSplitting(next) : null },
      "splitting",
    );
  };

  const commitSplitCompleted = (minutes: number) => {
    const now = new Date();
    updatePlannerArray(
      (prev) =>
        prev.map((p) => {
          if (p.id !== task.id) return p;
          const nextSegments = setSplitCompletedMinutes(p, minutes, now);
          if (nextSegments === (p.completedSegments ?? null)) return p;
          return {
            ...p,
            completedSegments: nextSegments,
            updatedAt: now.toISOString(),
          };
        }),
      historyMessages.item.field("completed minutes", task.title),
    );
  };

  const onDateInput = (value: string) => {
    patchField({ deadline: parseDatetimeLocal(value) || null }, "deadline");
  };

  const onEarliestStartInput = (value: string) => {
    patchField(
      { earliestStartDate: parseDatetimeLocal(value) || null },
      "earliest start",
    );
  };

  const onLocationChange = (locationId: string | null) => {
    updatePlannerArray(
      (prev) => setPlannerLocation(prev, task.id, locationId),
      historyMessages.item.field("location", task.title),
    );
  };

  const onCompletedAtChange = (value: string) => {
    if (completionLocked) {
      flashShake();
      return;
    }
    const iso = parseDatetimeLocal(value) || null;
    updatePlannerArray(
      (prev) => setSubtaskCompletedAt(prev, task.id, iso),
      historyMessages.item.field("completion time", task.title),
    );
  };

  const toggleCompletion = () => {
    if (completionLocked) {
      flashShake();
      return;
    }
    updatePlannerArray(
      (prev) => toggleSubtaskCompletion(prev, task.id),
      plannerIsCompleted(task)
        ? historyMessages.item.uncomplete(task.title)
        : historyMessages.item.complete(task.title),
    );
  };

  const handleDelete = () => {
    deleteGoal({ updateAll, taskId: task.id, title: task.title });
    setShowDeleteConfirm(false);
    setFocusedTask(null);
  };

  const handleDuplicate = () => {
    const result = duplicateSubtree({ planner, taskId: task.id });
    if (!result) return;
    updatePlannerArray(
      withHiddenRows(allPlanner, result.newPlanner),
      historyMessages.item.duplicate(task.title),
    );
    setFocusedTask(result.newRootId);
  };

  const handlePromote = () => {
    const result = promoteSubtree(planner, task.id);
    setShowPromoteConfirm(false);
    if (!Array.isArray(result)) return;
    updatePlannerArray(
      withHiddenRows(allPlanner, result),
      historyMessages.item.promote(task.title),
    );
    setFocusedTask(null);
    router.push(`/items/${task.id}`);
  };

  return {
    isLeaf,
    completionLocked,
    rootIsRecurring,
    linkTargets,
    linkedTarget,
    effectiveCategory,
    progressColor,
    titleDraft,
    setTitleDraft,
    notesDraft,
    setNotesDraft,
    showDeleteConfirm,
    setShowDeleteConfirm,
    showPromoteConfirm,
    setShowPromoteConfirm,
    titleInputRef,
    shakeLocked,
    close,
    setLinkedItem,
    commitTitle,
    commitNotes,
    onTitleKey,
    setDuration,
    applySplitting,
    commitSplitCompleted,
    onDateInput,
    onEarliestStartInput,
    onLocationChange,
    onCompletedAtChange,
    toggleCompletion,
    handleDelete,
    handleDuplicate,
    handlePromote,
  };
}

export type SubtaskEditor = ReturnType<typeof useSubtaskEditor>;
