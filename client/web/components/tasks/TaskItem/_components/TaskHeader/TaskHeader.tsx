"use client";

import { useEffect } from "react";
import { Plus, Link2, Scissors } from "lucide-react";
import clsx from "clsx";

import TaskDisplay from "../TaskDisplay";
import { TaskHeaderProps } from "@/lib/taskItem";
import DurationDisplay from "../DurationDisplay";

import { useDraggableContext } from "@/components/draggable/DraggableContext";
import {
  useCalendarUserId,
  useCalendarActions,
} from "@/context/CalendarProvider";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { addSubtask } from "@circadium/shared/domain/goalPageHandlers";
import { parseTaskSplitting } from "@circadium/shared/domain/taskSplitting";
import { iconBtn } from "@/lib/theme";
import {
  headerRow,
  headerRowDragged,
  headerInner,
  headerInnerDim,
  addChildBtn,
  linkedIcon,
} from "@/components/tasks/lumenTasks.css";

export const NEW_SUBTASK_TITLE = "New subtask";

export const TaskHeader = ({
  task,
  subtasks,
  itemIsFocused,
  setItemIsFocused,
  focusedTask,
  setFocusedTask,
  devMode,
}: TaskHeaderProps) => {
  const { currentlyClickedItem, displayDragBox } = useDraggableContext();
  const userId = useCalendarUserId();
  // Only names a detour target, which keeps its link while it is paused.
  const planner = useAllPlanner();
  const { updatePlannerArray } = useCalendarActions();
  void devMode;

  const handleSetFocusedTask = () => {
    if (!(focusedTask === task.id)) setFocusedTask(task.id);
  };

  const handleAddChild = (e: React.MouseEvent) => {
    e.stopPropagation();
    const newId = addSubtask({
      userId,
      updatePlannerArray,
      task,
      taskDuration: 15,
      taskTitle: NEW_SUBTASK_TITLE,
      resetTaskState: () => {},
    });
    if (newId) setFocusedTask(newId);
  };

  useEffect(() => {
    setItemIsFocused(task.id === focusedTask);
  }, [focusedTask, task.id, setItemIsFocused]);

  if (!task.parentId) return null;

  const linkedTargetTitle = task.linkedItemId
    ? (planner.find((p) => p.id === task.linkedItemId)?.title ?? "Untitled")
    : null;

  // Splitting only means chunked placement on childless rows — a container's
  // stale settings shouldn't badge the row.
  const isSplit =
    subtasks.length === 0 && parseTaskSplitting(task.splitting) !== null;

  const dimInner = subtasks.length !== 0 && !itemIsFocused;
  const draggedSelf =
    displayDragBox && currentlyClickedItem?.parentId === task.id;

  return (
    <div
      className={clsx(headerRow, draggedSelf && headerRowDragged)}
      onClick={handleSetFocusedTask}
    >
      <div className={clsx(headerInner, dimInner && headerInnerDim)}>
        <TaskDisplay task={task} itemIsFocused={itemIsFocused} />
        {linkedTargetTitle !== null && (
          <span
            className={linkedIcon}
            title={`Redirects into "${linkedTargetTitle}"`}
            aria-label={`Redirects into "${linkedTargetTitle}"`}
          >
            <Link2 size={13} strokeWidth={2} />
          </span>
        )}
        {isSplit && (
          <span
            className={linkedIcon}
            title="Split into chunks"
            aria-label="Split into chunks"
          >
            <Scissors size={12} strokeWidth={2} />
          </span>
        )}
        <button
          type="button"
          className={`${iconBtn()} ${addChildBtn}`}
          onClick={handleAddChild}
          onMouseDown={(e) => e.stopPropagation()}
          aria-label="Add subtask"
        >
          <Plus size={16} strokeWidth={2.4} />
        </button>
      </div>

      <DurationDisplay
        task={task}
        itemIsFocused={itemIsFocused}
        subtasksLength={subtasks.length}
      />
    </div>
  );
};

export default TaskHeader;
