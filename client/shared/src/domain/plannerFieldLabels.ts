// Plain-language names for planner fields, shared by the undo toasts and the
// assistant's change summaries so one field never has two names.
export const PLANNER_FIELD_LABELS: Readonly<Record<string, string>> = {
  starts: "start time",
  deadline: "deadline",
  duration: "duration",
  priority: "priority",
  plannerType: "type",
  isReady: "ready",
  categoryId: "category",
  locationId: "location",
  recurrence: "repeat rule",
  recurrenceExceptions: "occurrence exceptions",
  allowedTimes: "allowed times",
  earliestStartDate: "earliest start",
  maxMinutesPerDay: "daily limit",
  splitting: "splitting",
  notes: "notes",
  completed: "completed",
  linkedItemId: "linked item",
  useParentLocation: "location inheritance",
  completedStartTime: "completion time",
  completedEndTime: "completion time",
};
