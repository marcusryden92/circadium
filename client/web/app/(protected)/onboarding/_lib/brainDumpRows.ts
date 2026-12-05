import type { Planner } from "@/types/prisma";
import { getTaskTreeIds } from "@circadium/shared/domain/goalPageHandlers";
import { defaultReadyForType } from "@circadium/shared/domain/plannerReadiness";
import {
  PRIORITY_DEFAULT,
  PRIORITY_MAX,
} from "@circadium/shared/domain/plannerPriority";
import {
  DEFAULT_ITEM_DURATION_MINUTES,
  newPlannerRow,
  type TriageType,
} from "@circadium/shared/domain/plannerFactory";

export type DumpItem = {
  // Minted at jot time and reused as the Planner row id — the idempotency key
  // for re-committing on a Back/forward loop.
  id: string;
  title: string;
  type: TriageType;
  // Marked as mattering most on the priorities step; commits as the top
  // priority so the engine places it first.
  starred: boolean;
};

// The maximum number of jots the priorities step lets the user star. More
// than a handful stops meaning "most".
export const MAX_STARRED = 3;

// A rough default duration by type. Goals hold subtasks and carry no duration
// of their own; tasks and plans get a placeholder the AI step refines.
export function durationForType(type: TriageType): number {
  return type === "goal" ? 0 : DEFAULT_ITEM_DURATION_MINUTES;
}

export function priorityForStar(starred: boolean): number {
  return starred ? PRIORITY_MAX : PRIORITY_DEFAULT;
}

// Flips one jot's star. A tap past the cap is a no-op rather than silently
// unstarring something else.
export function toggleStar(items: DumpItem[], id: string): DumpItem[] {
  const target = items.find((it) => it.id === id);
  if (!target) return items;
  const starredCount = items.filter((it) => it.starred).length;
  if (!target.starred && starredCount >= MAX_STARRED) return items;
  return items.map((it) =>
    it.id === id ? { ...it, starred: !it.starred } : it,
  );
}

// Builds a triaged Planner row from a brain-dump jot. Deadlines, start times,
// and real durations are deferred to the AI step; this only needs to produce a
// valid, schedulable row. isTriaged MUST be true so the assistant forest
// (triaged roots only) picks the item up. Readiness follows the create default
// (tasks/plans ready, goals not) so a jot is schedulable before AI refinement.
export function buildBrainDumpRow(
  item: DumpItem,
  userId: string,
  nowIso: string,
): Planner {
  return newPlannerRow({
    id: item.id,
    title: item.title.trim(),
    parentId: null,
    plannerType: item.type,
    isReady: defaultReadyForType(item.type),
    isTriaged: true,
    duration: durationForType(item.type),
    sortOrder: 0,
    priority: priorityForStar(item.starred),
    userId,
    color: null,
    useParentLocation: false,
    nowIso,
  });
}

// A snapshot of what this flow last committed for a dump id — the guard that
// keeps a re-commit from clobbering edits the AI step made to the same row.
export type CommittedDump = {
  title: string;
  type: TriageType;
  starred: boolean;
};

export type StoredCommittedDump = { id: string } & CommittedDump;

// What a commit records for each jot: the trimmed title, type, and star the
// row was written with.
export function snapshotDump(items: DumpItem[]): StoredCommittedDump[] {
  return items.map((it) => ({
    id: it.id,
    title: it.title.trim(),
    type: it.type,
    starred: it.starred,
  }));
}

export function toCommittedMap(
  stored: StoredCommittedDump[],
): Map<string, CommittedDump> {
  return new Map(
    stored.map(
      (d) => [d.id, { title: d.title, type: d.type, starred: d.starred }] as const,
    ),
  );
}

export function fromCommittedMap(
  committed: ReadonlyMap<string, CommittedDump>,
): StoredCommittedDump[] {
  return [...committed].map(([id, s]) => ({
    id,
    title: s.title,
    type: s.type,
    starred: s.starred,
  }));
}

// Reconciles the planner array to the current brain-dump jots. New jots are
// appended; jots dropped since the last commit take their subtrees with them
// (the AI step may have attached children on a Back/forward loop). An existing
// row is patched ONLY for a field the user actually changed in the dump since
// the last commit — measured against `committed`, not the live row — so a
// title, type, or priority the AI refined survives a return trip through these
// steps.
export function applyBrainDump(
  prev: Planner[],
  items: DumpItem[],
  committed: ReadonlyMap<string, CommittedDump>,
  userId: string,
  nowIso: string,
): Planner[] {
  const currentIds = new Set(items.map((it) => it.id));

  let next = prev;
  const removedIds = [...committed.keys()].filter((id) => !currentIds.has(id));
  if (removedIds.length > 0) {
    const toRemove = new Set(
      removedIds.flatMap((id) => getTaskTreeIds(prev, id)),
    );
    next = next.filter((p) => !toRemove.has(p.id));
  }

  const byId = new Map(next.map((p) => [p.id, p] as const));
  const appended: Planner[] = [];
  for (const item of items) {
    const existing = byId.get(item.id);
    if (!existing) {
      appended.push(buildBrainDumpRow(item, userId, nowIso));
      continue;
    }
    const snapshot = committed.get(item.id);
    const title = item.title.trim();
    const titleChanged = !snapshot || snapshot.title !== title;
    const typeChanged = !snapshot || snapshot.type !== item.type;
    const starChanged = !snapshot || snapshot.starred !== item.starred;
    // Unchanged since the last commit: leave the row alone so any AI edit
    // (retype to goal, refined duration, attached children) is preserved.
    if (!titleChanged && !typeChanged && !starChanged) continue;
    byId.set(item.id, {
      ...existing,
      title: titleChanged ? title : existing.title,
      plannerType: typeChanged ? item.type : existing.plannerType,
      duration: typeChanged ? durationForType(item.type) : existing.duration,
      priority: starChanged ? priorityForStar(item.starred) : existing.priority,
      updatedAt: nowIso,
    });
  }

  return [...next.map((p) => byId.get(p.id) ?? p), ...appended];
}
