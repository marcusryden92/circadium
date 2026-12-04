import type { RecurringInstance } from "@circadium/shared/domain/recurringInstances";

export const STATUS_LABEL: Record<RecurringInstance["status"], string> = {
  completed: "Done",
  missed: "Missed",
  pending: "Open",
  upcoming: "Upcoming",
};

// A goal period reads "Done" once every leaf is logged, else its leaf progress.
export function periodPillText(instance: RecurringInstance): string {
  return instance.status === "completed"
    ? STATUS_LABEL.completed
    : `${instance.doneLeaves}/${instance.totalLeaves}`;
}
