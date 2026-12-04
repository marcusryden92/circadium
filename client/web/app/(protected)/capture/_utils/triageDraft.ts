import {
  formatDatetimeLocal,
  parseDatetimeLocal,
} from "@circadium/shared/domain/datetime/index";
import { DEFAULT_ITEM_DURATION_MINUTES } from "@circadium/shared/domain/plannerFactory";
import type { Planner } from "@/types/prisma";
import type { TriageType } from "../_constants";

// Local edits to one jot before they are committed, bundled so the five fields
// move together. deadline is the date picker's "YYYY-MM-DD", starts the
// datetime picker's "YYYY-MM-DDTHH:mm", both in local time.
export type TriageDraft = {
  type: TriageType;
  duration: number;
  deadline: string;
  starts: string;
  categoryId: string;
};

export const DEFAULT_TRIAGE_DRAFT: TriageDraft = {
  type: "task",
  duration: DEFAULT_ITEM_DURATION_MINUTES,
  deadline: "",
  starts: "",
  categoryId: "",
};

export function seedTriageDraft(item: Planner): TriageDraft {
  return {
    type:
      item.plannerType === "plan"
        ? "plan"
        : item.plannerType === "goal"
          ? "goal"
          : "task",
    duration:
      item.duration > 0 ? item.duration : DEFAULT_ITEM_DURATION_MINUTES,
    deadline: formatDatetimeLocal(item.deadline).slice(0, 10),
    starts: formatDatetimeLocal(item.starts),
    categoryId: item.categoryId ?? "",
  };
}

// Stamps the draft's triage fields onto a row. isReady is passed in because the
// nest path lets the demote override it with the goal's readiness; typeOverride
// lets that path force "goal" regardless of the picked type. A date-only
// deadline is stored as local midnight, like every other picker.
export function applyTriageDraft(
  p: Planner,
  draft: TriageDraft,
  isReady: boolean,
  typeOverride?: TriageType,
): Planner {
  const type = typeOverride ?? draft.type;
  const isGoal = type === "goal";
  return {
    ...p,
    plannerType: type,
    duration: isGoal ? 0 : Math.max(1, draft.duration),
    deadline: draft.deadline
      ? parseDatetimeLocal(`${draft.deadline}T00:00`) || null
      : null,
    starts:
      type === "plan" && draft.starts
        ? parseDatetimeLocal(draft.starts) || null
        : null,
    categoryId: draft.categoryId || null,
    isReady,
    isTriaged: true,
    updatedAt: new Date().toISOString(),
  };
}
