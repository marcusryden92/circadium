import type { LocationRow } from "../_components/LocationRows";
import { pluralize } from "@/utils/pluralize";

// A row the user started but that can't be created yet: an address typed or
// picked without both a name and a selected suggestion. Continuing would
// silently drop it, so these block with a message instead.
export function isIncomplete(row: LocationRow): boolean {
  if (row.createdId) return false;
  const hasInput = row.query.trim().length > 0 || row.selected !== null;
  const isCreatable = row.name.trim().length > 0 && row.selected !== null;
  return hasInput && !isCreatable;
}

// How to refer to an incomplete row in the error: its name if typed, else the
// address it does have, so a name-less row still points the user at the offender
// instead of the generic fallback.
export function incompleteLabel(row: LocationRow): string {
  const name = row.name.trim();
  if (name.length > 0) return name;
  const address = (row.selected?.description ?? row.query).trim();
  return address.length > 40 ? `${address.slice(0, 40)}…` : address;
}

// The blocking message for the rows that cannot be created yet, or null when
// every started row is complete.
export function incompleteRowsMessage(rows: LocationRow[]): string | null {
  const incomplete = rows.filter(isIncomplete);
  if (incomplete.length === 0) return null;
  const labels = incomplete.map(incompleteLabel).filter((l) => l.length > 0);
  if (labels.length === 0) {
    return "A location needs both a name and an address picked from the suggestions — finish or clear the row to continue.";
  }
  return `${labels.join(", ")} ${pluralize(labels.length, "needs", "need")} both a name and an address picked from the suggestions — finish or clear the row to continue.`;
}
