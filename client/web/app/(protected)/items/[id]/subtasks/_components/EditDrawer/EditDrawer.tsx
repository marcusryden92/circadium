"use client";

import { X } from "lucide-react";
import { Input, ConfirmModal } from "@/components/ui";
import type { Planner } from "@/types/prisma";
import { useMemo } from "react";
import { useWeekStartDay, usePlanner, useLocations } from "@/hooks/useCalendarData";
import { useDraggableContext } from "@/components/draggable/DraggableContext";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import {
  parseTaskSplitting,
  splitCompletedMinutes,
} from "@circadium/shared/domain/taskSplitting";
import { useSubtaskEditor } from "./_hooks/useSubtaskEditor";
import { LinkedItemSection } from "./_components/LinkedItemSection";
import { CompletionSection } from "./_components/CompletionSection";
import { SchedulingSection } from "./_components/SchedulingSection";
import { ConnectionsSection } from "./_components/ConnectionsSection";
import { NotesSection } from "./_components/NotesSection";
import { DrawerFooter } from "./_components/DrawerFooter";

import {
  drawer,
  drawerHeader,
  drawerHeaderLabel,
  drawerClose,
  drawerBody,
  drawerTitleInput,
} from "./EditDrawer.css";

export function EditDrawer() {
  const planner = usePlanner();
  const { focusedTask } = useDraggableContext();
  const task = useMemo(
    () => (focusedTask ? planner.find((p) => p.id === focusedTask) : undefined),
    [planner, focusedTask],
  );

  if (!task) return null;
  return <SubtaskEditorDrawer task={task} />;
}

function SubtaskEditorDrawer({ task }: { task: Planner }) {
  const weekStartDay = useWeekStartDay();
  const locations = useLocations();
  const editor = useSubtaskEditor(task);

  const splitSettings = parseTaskSplitting(task.splitting);
  const splitCompleted = splitCompletedMinutes(task);
  const isCompleted = plannerIsCompleted(task);
  const showCompletion = editor.isLeaf && !editor.rootIsRecurring;
  const promotedCategoryName = editor.effectiveCategory?.name ?? null;

  return (
    <aside className={drawer}>
      <div className={drawerHeader}>
        <span className={drawerHeaderLabel}>Edit subtask</span>
        <button
          type="button"
          className={drawerClose}
          onClick={editor.close}
          aria-label="Close"
        >
          <X size={14} strokeWidth={2.2} />
        </button>
      </div>

      <div className={drawerBody}>
        <Input
          ref={editor.titleInputRef}
          variant="titleInline"
          className={drawerTitleInput}
          value={editor.titleDraft}
          onChange={(e) => editor.setTitleDraft(e.target.value)}
          onBlur={editor.commitTitle}
          onKeyDown={editor.onTitleKey}
          placeholder="Subtask title"
        />

        {task.linkedItemId ? (
          <LinkedItemSection
            linkedTarget={editor.linkedTarget}
            onUnlink={() => editor.setLinkedItem(null)}
          />
        ) : (
          <>
            {showCompletion && (
              <CompletionSection
                task={task}
                editor={editor}
                splitSettings={splitSettings}
                splitCompleted={splitCompleted}
                isCompleted={isCompleted}
                weekStartDay={weekStartDay}
              />
            )}

            <SchedulingSection
              task={task}
              editor={editor}
              locations={locations}
              splitSettings={splitSettings}
              splitCompleted={splitCompleted}
              weekStartDay={weekStartDay}
            />

            {editor.isLeaf && <ConnectionsSection editor={editor} />}
          </>
        )}

        <NotesSection task={task} editor={editor} />
      </div>

      <DrawerFooter task={task} editor={editor} />

      <ConfirmModal
        open={editor.showPromoteConfirm}
        title="Promote to top level"
        body={
          <>
            <strong>{task.title}</strong> becomes its own top-level{" "}
            {editor.isLeaf ? "task" : "goal"}.
            {promotedCategoryName ? (
              <>
                {" "}
                It adopts the category <strong>
                  {promotedCategoryName}
                </strong>{" "}
                as its own.
              </>
            ) : null}{" "}
            Time constraints and location inherited from its old parents no
            longer apply.
          </>
        }
        confirmLabel="Promote"
        cancelLabel="Cancel"
        onCancel={() => editor.setShowPromoteConfirm(false)}
        onConfirm={editor.handlePromote}
      />

      <ConfirmModal
        open={editor.showDeleteConfirm}
        title="Delete subtask"
        body={
          <>
            Delete <strong>{task.title}</strong>? Any nested subtasks will also
            be removed.
          </>
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
        tone="danger"
        onCancel={() => editor.setShowDeleteConfirm(false)}
        onConfirm={editor.handleDelete}
      />
    </aside>
  );
}
