import type { TriageType } from "@circadium/shared/domain/plannerFactory";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import {
  snapshotDump,
  type DumpItem,
  type StoredCommittedDump,
} from "./brainDumpRows";
import {
  stepIndexFromV4,
  stepIndexFromV5,
  stepIndexFromV6,
} from "./onboardingSteps";
import type { WeekUIState } from "./weekTemplates";

// Progress is per-user: two accounts sharing a browser must not resume each
// other's step, jots, or owned-id sets (a shared blob would commit user A's
// persisted dump items as user B's rows).
const PROGRESS_KEY_BASE = "circadium.onboarding.progress";

export function progressKey(userId: string): string {
  return `${PROGRESS_KEY_BASE}.${userId}`;
}

export type StoredProgress = {
  version: 7;
  stepIndex: number;
  // Roles this flow created through the preset picker, the fallback when the
  // assistant is unavailable. Roles the assistant saves are never owned.
  roleCommittedIds: string[];
  weekTemplateIds: string[];
  // The sleep-and-work form snapshot. Persisted so a resumed session
  // re-commits what the user actually configured; null means the step was
  // never edited.
  week: WeekUIState | null;
  // Whether the last sleep-and-work commit applied work windows, so a later
  // commit with work disabled knows to clear them (and never strips a Work
  // category the flow didn't touch).
  weekWorkApplied: boolean;
  dumpItems: DumpItem[];
  dumpCommitted: StoredCommittedDump[];
  // The assistant step's DB conversation id, so a refresh mid-interview
  // resumes the same chat. Null until the step first reports one; cleared on
  // an explicit discard (Back or Skip with unsaved proposals).
  aiConversationId: string | null;
};

const TRIAGE_TYPES: ReadonlySet<string> = new Set<TriageType>([
  "task",
  "plan",
  "goal",
]);

function isTriageType(value: unknown): value is TriageType {
  return typeof value === "string" && TRIAGE_TYPES.has(value);
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((x): x is string => typeof x === "string")
    : [];
}

function toDumpEntry(entry: unknown): DumpItem | null {
  if (typeof entry !== "object" || entry === null) return null;
  const { id, title, type, starred } = entry as Record<string, unknown>;
  if (typeof id !== "string" || id.length === 0) return null;
  if (typeof title !== "string") return null;
  if (!isTriageType(type)) return null;
  return { id, title, type, starred: starred === true };
}

function toDumpItems(value: unknown): DumpItem[] {
  if (!Array.isArray(value)) return [];
  const items: DumpItem[] = [];
  for (const entry of value) {
    const item = toDumpEntry(entry);
    if (item) items.push(item);
  }
  return items;
}

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

function toDays(value: unknown): WeekDayIntegers[] | null {
  if (!Array.isArray(value)) return null;
  const days = value.filter(
    (d): d is WeekDayIntegers =>
      typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6,
  );
  return days.length === value.length ? days : null;
}

// Strict shape check for the persisted form; any malformed field rejects the
// whole snapshot (the caller falls back to defaults) rather than half-
// restoring a form that would then re-commit garbage. Fields the form no
// longer has (a v4 snapshot's exercise and routines) are dropped.
export function toWeekState(value: unknown): WeekUIState | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.sleepEnabled !== "boolean") return null;
  if (typeof v.workEnabled !== "boolean") return null;
  const { sleepStart, sleepEnd, workStart, workEnd } = v;
  if (
    !isTime(sleepStart) ||
    !isTime(sleepEnd) ||
    !isTime(workStart) ||
    !isTime(workEnd)
  ) {
    return null;
  }
  const workDays = toDays(v.workDays);
  if (!workDays) return null;
  if (v.workLocationId !== null && typeof v.workLocationId !== "string") {
    return null;
  }
  return {
    sleepEnabled: v.sleepEnabled,
    sleepStart,
    sleepEnd,
    workEnabled: v.workEnabled,
    workStart,
    workEnd,
    workDays,
    workLocationId: v.workLocationId,
  };
}

// Normalizes any persisted payload to the current schema.
//
// A versionless (v1) payload predates the brain-dump step: its step order was
// Welcome(0) Areas(1) Locations(2) Week(3) AI(4), so its AI step (index >= 4)
// is the v4 AI step at index 5, and the brain-dump / area-tracking fields
// default empty.
//
// A v2 payload predates role-commit reconciliation and per-dump snapshots: it
// carried `dumpCommittedIds: string[]` instead of `dumpCommitted`. We rebuild
// snapshots from its own `dumpItems` (last-committed assumed equal to the
// persisted jots — the safe default, which treats nothing as user-edited on the
// next commit) and default `roleCommittedIds` empty.
//
// A v3 payload predates the Week form snapshot: `week` defaults null (the step
// falls back to defaults) and `weekWorkApplied` false (a pre-migration work
// commit won't be auto-cleared on an off-toggle — the conservative choice).
//
// Every payload before v5 used the six-step order, so its step index is
// mapped onto the current flow (stepIndexFromV4); a v5 payload used the order
// that asked for the assistant before the rhythm step (stepIndexFromV5); a v6
// payload predates the calendars step (stepIndexFromV6). Each mapping lands
// on the current order directly, so they never need chaining. Jots
// and owned-id sets carry over, so a resumed session reconciles instead of
// stacking rows.
export function migrateProgress(raw: unknown): StoredProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const version = typeof obj.version === "number" ? obj.version : 1;
  const weekTemplateIds = toStringArray(obj.weekTemplateIds);
  let stepIndex = typeof obj.stepIndex === "number" ? obj.stepIndex : 0;

  if (version < 2) {
    return {
      version: 7,
      stepIndex: stepIndexFromV4(stepIndex >= 4 ? 5 : stepIndex),
      roleCommittedIds: [],
      weekTemplateIds,
      week: null,
      weekWorkApplied: false,
      dumpItems: [],
      dumpCommitted: [],
      aiConversationId: null,
    };
  }

  if (version < 5) stepIndex = stepIndexFromV4(stepIndex);
  else if (version === 5) stepIndex = stepIndexFromV5(stepIndex);
  else if (version === 6) stepIndex = stepIndexFromV6(stepIndex);

  const dumpItems = toDumpItems(obj.dumpItems);
  // `areaCommittedIds` is the pre-rename key from the first v3 blobs; read it as
  // a fallback so an in-flight session's owned roles survive the rename.
  const roleCommittedIds = toStringArray(
    obj.roleCommittedIds ?? obj.areaCommittedIds,
  );

  let dumpCommitted: StoredCommittedDump[];
  if (Array.isArray(obj.dumpCommitted)) {
    dumpCommitted = toDumpItems(obj.dumpCommitted);
  } else {
    // v2 → v3: rebuild snapshots from the committed ids using the persisted jots.
    const committedIds = new Set(toStringArray(obj.dumpCommittedIds));
    dumpCommitted = snapshotDump(
      dumpItems.filter((it) => committedIds.has(it.id)),
    );
  }

  return {
    version: 7,
    stepIndex,
    roleCommittedIds,
    weekTemplateIds,
    week: toWeekState(obj.week),
    weekWorkApplied: obj.weekWorkApplied === true,
    dumpItems,
    dumpCommitted,
    aiConversationId:
      typeof obj.aiConversationId === "string" && obj.aiConversationId
        ? obj.aiConversationId
        : null,
  };
}

// Reads the user's progress, adopting a legacy unscoped blob once: the shared
// key predates per-user scoping, and the first account to load after the
// upgrade claims it (single-user browsers, the overwhelmingly common case) so
// an in-flight session survives; the legacy key is then removed so a second
// account can't inherit it.
export function loadProgress(userId: string): StoredProgress | null {
  try {
    const scoped = localStorage.getItem(progressKey(userId));
    if (scoped) return migrateProgress(JSON.parse(scoped));
    const legacy = localStorage.getItem(PROGRESS_KEY_BASE);
    if (!legacy) return null;
    const migrated = migrateProgress(JSON.parse(legacy));
    localStorage.removeItem(PROGRESS_KEY_BASE);
    if (migrated) {
      localStorage.setItem(progressKey(userId), JSON.stringify(migrated));
    }
    return migrated;
  } catch {
    return null;
  }
}

export function saveProgress(userId: string, progress: StoredProgress): void {
  try {
    localStorage.setItem(progressKey(userId), JSON.stringify(progress));
  } catch {
    // Progress persistence is best-effort.
  }
}

export function clearProgress(userId: string): void {
  try {
    localStorage.removeItem(progressKey(userId));
    localStorage.removeItem(PROGRESS_KEY_BASE);
  } catch {
    // best-effort
  }
}
