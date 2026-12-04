"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import type { Planner } from "@/types/prisma";
import { DateTimePicker } from "@/components/ui";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useWeekStartDay } from "@/hooks/useCalendarData";
import { formatDatetimeLocal, parseDatetimeLocal } from "@circadium/shared/domain/datetime/index";
import {
  manualCompletionWindow,
  type RecurringInstance,
} from "@circadium/shared/domain/recurringInstances";
import { CompletionCheckbox } from "../CompletionCheckbox";
import { useOccurrenceCompletion } from "@/hooks/useOccurrenceCompletion";
import { useRecurringInstances } from "./useRecurringInstances";
import { STATUS_LABEL, periodPillText } from "./recurringCompletion";
import { formatPeriodLabel } from "./periodLabel";
import { RecurringCompletionModal } from "./RecurringCompletionModal";
import {
  list,
  instanceRow,
  instanceRowButton,
  periodLabel,
  statusPill,
  rowChevron,
  empty,
} from "./RecurringCompletion.css";

// Item-detail instances surface for a flexibly recurring task or goal. Tasks
// toggle each period inline and edit the completed time; goals show per-period
// progress and open the completion modal (per-leaf editing) — matching the
// "structure vs completion" split.
export function RecurringInstances({ item }: { item: Planner }) {
  const weekStartDay = useWeekStartDay();
  const { updateAll } = useCalendarActions();
  const setCompleted = useOccurrenceCompletion(updateAll);
  const [modalPeriod, setModalPeriod] = useState<string | null>(null);
  const isGoal = item.plannerType === "goal";

  const { instances } = useRecurringInstances(item);

  const toggleTask = (inst: RecurringInstance) => {
    setCompleted(
      item.id,
      inst.key,
      inst.status === "completed"
        ? null
        : manualCompletionWindow(inst, item.duration, new Date()),
    );
  };

  // Re-log the completed period at a user-picked end time (start back-dated by
  // the item's duration); clearing the picker un-completes it.
  const editTaskTime = (inst: RecurringInstance, value: string) => {
    const endIso = parseDatetimeLocal(value);
    if (!endIso) {
      setCompleted(item.id, inst.key, null);
      return;
    }
    setCompleted(
      item.id,
      inst.key,
      manualCompletionWindow(inst, item.duration, new Date(), new Date(endIso)),
    );
  };

  if (instances.length === 0) {
    return <div className={empty}>No instances yet.</div>;
  }

  return (
    <>
      <div className={list}>
        {instances.map((inst) =>
          isGoal ? (
            <button
              key={inst.key}
              type="button"
              className={instanceRowButton}
              onClick={() => setModalPeriod(inst.key)}
            >
              <span className={periodLabel}>{formatPeriodLabel(inst)}</span>
              <span className={statusPill} data-status={inst.status}>
                {periodPillText(inst)}
              </span>
              <ChevronRight className={rowChevron} size={16} strokeWidth={2} />
            </button>
          ) : (
            <div key={inst.key} className={instanceRow}>
              <span className={periodLabel}>{formatPeriodLabel(inst)}</span>
              {inst.status === "completed" ? (
                <DateTimePicker
                  variant="bare"
                  size="sm"
                  value={formatDatetimeLocal(inst.completedAt)}
                  onChange={(value) => editTaskTime(inst, value)}
                  weekStartsOn={weekStartDay}
                  clearable
                  ariaLabel="Completed at"
                />
              ) : (
                <span className={statusPill} data-status={inst.status}>
                  {STATUS_LABEL[inst.status]}
                </span>
              )}
              <CompletionCheckbox
                completed={inst.status === "completed"}
                onToggle={() => toggleTask(inst)}
              />
            </div>
          ),
        )}
      </div>

      {isGoal && (
        <RecurringCompletionModal
          open={modalPeriod !== null}
          goal={item}
          initialPeriodKey={modalPeriod}
          onClose={() => setModalPeriod(null)}
        />
      )}
    </>
  );
}
