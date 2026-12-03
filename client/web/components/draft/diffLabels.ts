import type { DiffStatus } from "@circadium/shared/draft/diffDraftTree";

// The review pane's badge wording, shared by every tab so a change reads the
// same in Goals, Week, Categories, Queues and Habits.
export function statusLabel(status: DiffStatus): string {
  if (status === "added") return "new";
  if (status === "modified") return "edit";
  return "gone";
}

// changedFields carries the draft contract's raw field names; the pane shows
// plain words instead. A field with no label falls back to its raw name.
export function formatChangedFields(
  fields: readonly string[],
  labels: Readonly<Record<string, string>>,
): string {
  return fields.map((f) => labels[f] ?? f).join(", ");
}
