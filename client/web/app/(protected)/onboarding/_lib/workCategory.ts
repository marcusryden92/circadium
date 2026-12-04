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

// Work hours are modelled as time windows on a "Work" category nested under the
// "Professional" role — not as blocking templates. That way the engine
// schedules work tasks into those hours instead of treating work as a fixed
// event. "Professional" matches the Covey role preset so the Week step reuses
// that role instead of minting a stray one.
const WORK_NAME = "Work";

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

// Ensures a Professional role and a Work sub-category exist, rebuilding the
// Work category's windows from the form. Find-by-name/parent keeps it
// idempotent across Back/forward re-commits — the windows are replaced
// wholesale, never stacked. Returns prev unchanged when there are no work hours
// to apply.
export function applyWorkCategory(
  prev: Category[],
  work: WorkInput | null,
  userId: string,
  nowIso: string,
): Category[] {
  if (!work || work.days.length === 0) return prev;

  const next = [...prev];

  let roleIdx = findTopLevelCategoryIndex(next, PROFESSIONAL_PRESET.name);
  if (roleIdx === -1) {
    next.push(makeRoleCategory(PROFESSIONAL_PRESET, userId, nowIso, next.length));
    roleIdx = next.length - 1;
  }
  const roleId = next[roleIdx].id;

  const workIdx = findChildCategoryIndex(next, roleId, WORK_NAME);
  if (workIdx === -1) {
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
  } else {
    const workId = next[workIdx].id;
    next[workIdx] = {
      ...next[workIdx],
      useTimeWindows: true,
      locationId: work.locationId ?? null,
      timeSlots: buildWorkWindows(work, workId, userId),
      updatedAt: nowIso,
    };
  }

  return next;
}

// The inverse of applyWorkCategory for the off-toggle: when the user disables
// work hours after a commit, the windows this flow put on the Work category are
// cleared instead of lingering. Only called when the flow actually applied work
// windows (the weekWorkApplied progress flag), so a pre-existing Work category
// the flow never touched is never stripped.
export function clearWorkCategoryWindows(
  prev: Category[],
  nowIso: string,
): Category[] {
  const roleIdx = findTopLevelCategoryIndex(prev, PROFESSIONAL_PRESET.name);
  if (roleIdx === -1) return prev;
  const workIdx = findChildCategoryIndex(prev, prev[roleIdx].id, WORK_NAME);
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
