import { isTrashEntry } from "@circadium/shared/domain/plannerStatus";
import type {
  PermanentDeleteResult,
  RefusedRepoint,
  RepointRefusal,
} from "@circadium/shared/domain/precedence/permanentDelete";
import type { Planner, Queue } from "@/types/prisma";
import { joinWithAnd } from "@/utils/joinList";

// What Delete permanently is about to do, in words, built from the repoint
// result before the user confirms. Every line names items by title.
export type PermanentDeleteManifest = {
  // The Trash entries the user picked.
  items: string[];
  // Other Trash entries inside the picked items, which go with them.
  alsoDeleted: string[];
  // Order that is kept: "A" before "C", through "B".
  repointed: string[];
  // Dependencies through a deleted item that get no replacement, and why.
  refused: string[];
  // Dependencies between a surviving item and a deleted one that simply end.
  removed: string[];
  queuePlaces: string[];
  clearedLinks: string[];
};

const REFUSAL_REASON: Record<RepointRefusal, string> = {
  "same-item": "both are in the same item, whose step order already sets it",
  exists: "another dependency already sets it",
  "invalid-endpoint": "one of them can no longer have dependencies",
  cycle: "it would close a loop",
};

export function buildPermanentDeleteManifest(
  planner: Planner[],
  queues: Queue[],
  targetIds: string[],
  result: PermanentDeleteResult,
): PermanentDeleteManifest {
  const byId = new Map(planner.map((row) => [row.id, row]));
  const deleted = new Set(result.deletedIds);

  const quoted = (id: string) => `“${byId.get(id)?.title || "Untitled"}”`;
  const rootTitleOf = (id: string): string | null => {
    const seen = new Set<string>();
    let current = byId.get(id);
    while (current?.parentId != null && !seen.has(current.id)) {
      seen.add(current.id);
      current = byId.get(current.parentId);
    }
    return current && current.id !== id ? quoted(current.id) : null;
  };
  // A step reads as "Step" (in "Goal") so a common step title stays clear.
  const named = (id: string) => {
    const root = rootTitleOf(id);
    return root ? `${quoted(id)} (in ${root})` : quoted(id);
  };
  const pair = (before: string, after: string, through: string[]) =>
    `${named(before)} before ${named(after)}, through ${joinWithAnd(
      through.map(quoted),
    )}`;

  const targets = new Set(targetIds);
  const items = targetIds.filter((id) => deleted.has(id)).map(quoted);
  const alsoDeleted = planner
    .filter(
      (row) =>
        deleted.has(row.id) && !targets.has(row.id) && isTrashEntry(row, byId),
    )
    .map((row) => quoted(row.id));

  const repointed = result.repointed.map((r) =>
    pair(r.predecessorId, r.successorId, r.through),
  );
  const refused = result.refused.map(
    (r: RefusedRepoint) =>
      `${pair(r.predecessorId, r.successorId, r.through)}: ${REFUSAL_REASON[r.reason]}`,
  );

  // A removed dependency whose order a repoint or a refusal already
  // describes is not listed twice.
  const described = new Set<string>();
  for (const path of [...result.repointed, ...result.refused]) {
    const first = path.through[0];
    const last = path.through[path.through.length - 1];
    for (const d of result.removedDependencies) {
      if (d.predecessorId === path.predecessorId && d.successorId === first) {
        described.add(d.id);
      }
      if (d.predecessorId === last && d.successorId === path.successorId) {
        described.add(d.id);
      }
    }
  }
  const removed = result.removedDependencies
    .filter(
      (d) =>
        !described.has(d.id) &&
        !(deleted.has(d.predecessorId) && deleted.has(d.successorId)),
    )
    .map((d) => `${named(d.predecessorId)} before ${named(d.successorId)}`);

  const queueTitle = new Map(queues.map((q) => [q.id, q.title || "Untitled"]));
  const queuePlaces = result.removedQueueMembers.map(
    (m) =>
      `${quoted(m.plannerId)} leaves the “${queueTitle.get(m.queueId) ?? "Untitled"}” queue`,
  );

  const clearedLinks = result.clearedDetourPlaceholderIds.map((id) => {
    const target = byId.get(id)?.linkedItemId;
    return `${named(id)} no longer leads into ${target ? quoted(target) : "the deleted item"}`;
  });

  return {
    items,
    alsoDeleted,
    repointed,
    refused,
    removed,
    queuePlaces,
    clearedLinks,
  };
}
