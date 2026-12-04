import { orderedWeekDays } from "@circadium/shared/domain/weekdays";
import { WEEKDAY_NAMES } from "@circadium/shared/engine/constants";
import { formatDurationWithZero, formatShortDate } from "@/utils/timeFormatting";
import { groupBy } from "@circadium/shared/domain/groupBy";
import { groupByParent } from "@circadium/shared/domain/groupByParent";

// Lenient readers over the circadium.data-export.v1 blob: every field is
// optional so a snapshot from an older export version still renders what it
// has instead of crashing the inspector.

export interface SnapshotPlanner {
  id: string;
  title?: string;
  parentId?: string | null;
  plannerType?: string;
  duration?: number;
  deadline?: string | null;
  starts?: string | null;
  recurrence?: string | null;
  splitting?: string | null;
  isReady?: boolean | null;
  isTriaged?: boolean;
  sortOrder?: number;
  priority?: number;
  categoryId?: string | null;
  locationId?: string | null;
  linkedItemId?: string | null;
  notes?: string | null;
}

interface SnapshotTemplate {
  id: string;
  title?: string;
  startDay?: string;
  startTime?: string;
  duration?: number;
  locationId?: string | null;
}

interface SnapshotWindow {
  id: string;
  day?: number;
  startTime?: string;
  endTime?: string;
}

interface SnapshotCategory {
  id: string;
  name?: string;
  parentId?: string | null;
  locationId?: string | null;
  useTimeWindows?: boolean;
  isStrict?: boolean;
  confineToOwnWindows?: boolean;
  timeSlots?: SnapshotWindow[];
}

interface SnapshotQueue {
  id: string;
  title?: string;
  categoryId?: string | null;
  members?: { plannerId?: string; sortOrder?: number }[];
}

interface SnapshotDependency {
  predecessorId?: string;
  successorId?: string;
}

interface SnapshotHabitBucket {
  id: string;
  name?: string;
}

interface SnapshotHabit {
  id: string;
  name?: string;
  bucketId?: string | null;
}

interface SnapshotHabitItem {
  habitId?: string;
  plannerId?: string;
}

interface SnapshotLocation {
  id: string;
  name?: string;
}

export interface Snapshot {
  meta?: { exportedAt?: string; format?: string };
  profile?: { name?: string | null; email?: string | null } | null;
  planners?: SnapshotPlanner[];
  weeklyTemplates?: SnapshotTemplate[];
  categories?: SnapshotCategory[];
  locations?: SnapshotLocation[];
  queues?: SnapshotQueue[];
  dependencies?: SnapshotDependency[];
  habitBuckets?: SnapshotHabitBucket[];
  habits?: SnapshotHabit[];
  habitItems?: SnapshotHabitItem[];
  calendarEvents?: unknown[];
  externalCalendarSources?: unknown[];
  occurrenceCompletions?: unknown[];
  schedulingPreferences?: { weekStartDay?: number } | null;
}

export const TEMPLATE_DAY_ORDER = orderedWeekDays(1).map(
  (day) => WEEKDAY_NAMES[day],
);

export const formatMinutes = (minutes: number | undefined): string | null =>
  typeof minutes === "number" && minutes > 0
    ? formatDurationWithZero(minutes)
    : null;

export const formatDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null;
  return formatShortDate(iso, { withYear: "always", fallback: null });
};

export function buildSnapshotIndex(snapshot: Snapshot) {
  const planners = snapshot.planners ?? [];
  const categories = snapshot.categories ?? [];
  const locations = snapshot.locations ?? [];
  const templates = snapshot.weeklyTemplates ?? [];

  return {
    planners,
    categories,
    locations,
    plannerById: new Map(planners.map((p) => [p.id, p])),
    categoryNameById: new Map(
      categories.map((c) => [c.id, c.name ?? "Unnamed"]),
    ),
    locationNameById: new Map(
      locations.map((l) => [l.id, l.name ?? "Unnamed"]),
    ),
    childrenByParent: groupByParent(
      planners,
      (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0),
    ),
    roots: planners
      .filter((p) => !p.parentId && p.isTriaged !== false)
      .sort((a, b) => (a.title ?? "").localeCompare(b.title ?? "")),
    untriaged: planners.filter((p) => !p.parentId && p.isTriaged === false),
    categoryChildren: groupByParent(categories),
    templatesByDay: groupBy(
      templates,
      (template) => template.startDay ?? "unknown",
      (a, b) => (a.startTime ?? "").localeCompare(b.startTime ?? ""),
    ),
    habitsByBucket: groupBy(
      snapshot.habits ?? [],
      (habit) => habit.bucketId ?? null,
    ),
    habitItemsByHabit: groupHabitItems(snapshot.habitItems ?? []),
  };
}

function groupHabitItems(items: SnapshotHabitItem[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const item of items) {
    if (!item.habitId || !item.plannerId) continue;
    const list = map.get(item.habitId) ?? [];
    list.push(item.plannerId);
    map.set(item.habitId, list);
  }
  return map;
}
