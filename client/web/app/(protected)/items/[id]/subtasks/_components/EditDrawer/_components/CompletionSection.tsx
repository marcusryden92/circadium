import { Check } from "lucide-react";
import { DateTimePicker, DurationField, ProgressBar } from "@/components/ui";
import { vars } from "@/lib/theme";
import { formatDurationWithZero } from "@/utils/timeFormatting";
import type { Planner } from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import { formatDatetimeLocal } from "@circadium/shared/domain/datetime/index";
import type { TaskSplittingSettings } from "@circadium/shared/domain/taskSplitting";
import type { SubtaskEditor } from "../_hooks/useSubtaskEditor";
import {
  fieldLabel,
  dateInputFaded,
  completeSection,
  completeHeader,
  completeCheckbox,
  splitCompletedRow,
  splitCompletedNote,
} from "../EditDrawer.css";

const LOCKED_TITLE = "Mark the goal ready before completing subtasks";

interface CompletionSectionProps {
  task: Planner;
  editor: SubtaskEditor;
  splitSettings: TaskSplittingSettings | null;
  splitCompleted: number;
  isCompleted: boolean;
  weekStartDay: WeekDayIntegers;
}

export function CompletionSection({
  task,
  editor,
  splitSettings,
  splitCompleted,
  isCompleted,
  weekStartDay,
}: CompletionSectionProps) {
  const { completionLocked } = editor;

  if (splitSettings) {
    return (
      <div className={completeSection}>
        <span className={fieldLabel}>Completed</span>
        <div className={splitCompletedRow}>
          {completionLocked ? (
            <span className={splitCompletedNote} title={LOCKED_TITLE}>
              {formatDurationWithZero(splitCompleted)}
            </span>
          ) : (
            <DurationField
              minutes={splitCompleted}
              onCommit={editor.commitSplitCompleted}
              ariaLabel="Completed time"
            />
          )}
          <span className={splitCompletedNote}>
            of {formatDurationWithZero(task.duration ?? 0)} done
          </span>
        </div>
        <ProgressBar
          value={splitCompleted}
          max={Math.max(task.duration ?? 0, 1)}
          color={vars.status.success}
          size="sm"
        />
      </div>
    );
  }

  return (
    <div className={completeSection}>
      <div className={completeHeader}>
        <button
          type="button"
          className={completeCheckbox}
          data-completed={isCompleted ? "true" : "false"}
          data-locked={completionLocked ? "true" : "false"}
          data-shake={editor.shakeLocked ? "true" : "false"}
          onClick={editor.toggleCompletion}
          aria-pressed={isCompleted}
          aria-label={isCompleted ? "Mark incomplete" : "Mark complete"}
          title={completionLocked ? LOCKED_TITLE : undefined}
        >
          {isCompleted && <Check size={12} strokeWidth={3} />}
        </button>
        <span className={fieldLabel}>Completed at</span>
      </div>
      <div
        className={isCompleted && !completionLocked ? "" : dateInputFaded}
        title={completionLocked ? LOCKED_TITLE : undefined}
      >
        <DateTimePicker
          value={formatDatetimeLocal(plannerCompletedEnd(task))}
          onChange={editor.onCompletedAtChange}
          weekStartsOn={weekStartDay}
          clearable={isCompleted && !completionLocked}
          ariaLabel="Completed at"
        />
      </div>
    </div>
  );
}
