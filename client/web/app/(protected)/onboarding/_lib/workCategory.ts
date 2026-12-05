import { v4 as uuidv4 } from "uuid";
import type { Category, CategoryTimeWindow } from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import { END_OF_DAY } from "@circadium/shared/calendar-core/timeWindow";
import { hhmmToMinutes } from "@circadium/shared/engine/utils/dateTimeService";
import { makeCategoryRow } from "@circadium/shared/domain/categoryTree";
import {
  findChildCategoryIndex,
  findTopLevelCategoryIndex,
} from "./nameMatching";
import { makeRoleCategory, PROFESSIONAL_PRESET } from "./starterCategories";
import type { WorkInput } from "./weekTemplates";

// Work hours are modelled as time windows on a "Work" category nested under a
// work role, not as blocking templates. That way the engine schedules work
// tasks into those hours instead of treating work as a fixed event.
const WORK_NAME = "Work";

// Role names that already mean "my job", in preference order. Roles come from
// the assistant in its own words, so work hours attach to whichever of these
// exists rather than minting a Professional role beside, say, a "Career" one.
// "Professional" leads because it is the preset the flow creates when none
// exists.
const WORK_ROLE_NAMES = [PROFESSIONAL_PRESET.name, "Career", "Job"];

type WorkWindowSpan = {
  day: WeekDayIntegers;
  startTime: string;
  endTime: string;
};

// One window per picked day, split at midnight for the rare overnight shift so
// every row stays within a single day (WeekStructureModal can't render an
// overnight window; the "23:59" end mirrors the assistant's sentinel). The
// post-midnight piece belongs to the FOLLOWING day.
export function workWindowSpans(
  work: Pick<WorkInput, "start" | "end" | "days">,
): WorkWindowSpan[] {
  const startMin = hhmmToMinutes(work.start);
  const endMin = hhmmToMinutes(work.end);
  const spans: WorkWindowSpan[] = [];
  for (const day of work.days) {
    if (endMin > startMin) {
      spans.push({ day, startTime: work.start, endTime: work.end });
      continue;
    }
    spans.push({ day, startTime: work.start, endTime: END_OF_DAY });
    if (endMin > 0) {
      spans.push({
        day: ((day + 1) % 7) as WeekDayIntegers,
        startTime: "00:00",
        endTime: work.end,
      });
    }
  }
  return spans;
}

function buildWorkWindows(
  work: WorkInput,
  categoryId: string,
  userId: string,
): CategoryTimeWindow[] {
  return workWindowSpans(work).map((span) => ({
    id: uuidv4(),
    day: span.day,
    startTime: span.startTime,
    endTime: span.endTime,
    recurrenceExceptions: null,
    categoryId,
    userId,
  }));
}

function findWorkRoleIndex(categories: readonly Category[]): number {
  for (const name of WORK_ROLE_NAMES) {
    const idx = findTopLevelCategoryIndex(categories, name);
    if (idx !== -1) return idx;
  }
  return -1;
}

// The category that carries work hours, or -1: a "Work" sub-category under a
// work role, else a top-level "Work" role, which is itself the work category
// (nesting a "Work" under "Work" would only add a level).
export function findWorkCategoryIndex(categories: readonly Category[]): number {
  for (const name of WORK_ROLE_NAMES) {
    const roleIdx = findTopLevelCategoryIndex(categories, name);
    if (roleIdx === -1) continue;
    const childIdx = findChildCategoryIndex(
      categories,
      categories[roleIdx].id,
      WORK_NAME,
    );
    if (childIdx !== -1) return childIdx;
  }
  return findTopLevelCategoryIndex(categories, WORK_NAME);
}

// Rebuilds the work category's windows from the form, creating the category
// (and a Professional role, when no work role exists) only when nothing
// matches by name. Find-by-name keeps it idempotent across Back/forward
// re-commits: the windows are replaced wholesale, never stacked. A null form
// location leaves an existing category's location alone; the flow does not ask
// for one, so null means "not known", not "Anywhere". Returns prev unchanged
// when there are no work hours to apply.
export function applyWorkCategory(
  prev: Category[],
  work: WorkInput | null,
  userId: string,
  nowIso: string,
): Category[] {
  if (!work || work.days.length === 0) return prev;

  const next = [...prev];

  const workIdx = findWorkCategoryIndex(next);
  if (workIdx !== -1) {
    const existing = next[workIdx];
    next[workIdx] = {
      ...existing,
      useTimeWindows: true,
      locationId: work.locationId ?? existing.locationId,
      timeSlots: buildWorkWindows(work, existing.id, userId),
      updatedAt: nowIso,
    };
    return next;
  }

  let roleIdx = findWorkRoleIndex(next);
  if (roleIdx === -1) {
    next.push(makeRoleCategory(PROFESSIONAL_PRESET, userId, nowIso, next.length));
    roleIdx = next.length - 1;
  }
  const roleId = next[roleIdx].id;

  const workId = uuidv4();
  next.push(
    makeCategoryRow({
      id: workId,
      name: WORK_NAME,
      color: null,
      sortOrder: next.filter((c) => c.parentId === roleId).length,
      useTimeWindows: true,
      isStrict: false,
      confineToOwnWindows: false,
      locationId: work.locationId ?? null,
      parentId: roleId,
      userId,
      timeSlots: buildWorkWindows(work, workId, userId),
      nowIso,
    }),
  );

  return next;
}

// The inverse of applyWorkCategory for the off-toggle: when the user disables
// work hours after a commit, the windows this flow put on the work category
// are cleared instead of lingering. Only called when the flow actually applied
// work windows (the weekWorkApplied progress flag), so a pre-existing Work
// category the flow never touched is never stripped.
export function clearWorkCategoryWindows(
  prev: Category[],
  nowIso: string,
): Category[] {
  const workIdx = findWorkCategoryIndex(prev);
  if (workIdx === -1) return prev;
  const work = prev[workIdx];
  if (work.timeSlots.length === 0 && !work.useTimeWindows) return prev;
  const next = [...prev];
  next[workIdx] = {
    ...work,
    useTimeWindows: false,
    timeSlots: [],
    updatedAt: nowIso,
  };
  return next;
}
