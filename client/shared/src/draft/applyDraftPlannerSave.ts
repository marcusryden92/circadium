import type { Planner, PlannerDependency, Queue } from "../contracts";
import { activePlanner } from "../domain/plannerLifecycle";
import {
  applyDraftForestToPlanner,
  clampReadinessAgainstDependencies,
} from "./applyDraftForestToPlanner";
import { applyDraftDetours } from "./applyDraftDetours";
import { applyDraftPrecedence } from "./applyDraftPrecedence";
import type { DraftPrecedenceState } from "./draftPrecedence";
import {
  replayDraftRelocations,
  revertFailedRelocations,
  type DraftRelocation,
} from "./draftRelocations";
import { mergeDraftSaveIntoStore } from "./draftSaveLifecycle";
import {
  hiddenPlannerIds,
  restoreHiddenQueueSlots,
  withoutDraftPrecedenceRefs,
} from "./hiddenScope";
import type { DraftForest } from "./plannerForestToJson";

export interface DraftPlannerSaveArgs {
  // Every row in the store, active or not.
  all: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  // The forest the assistant was shown (active items only) and its edit.
  canonicalForest: DraftForest;
  workingForest: DraftForest;
  relocations: DraftRelocation[];
  forestDirty: boolean;
  // Null when the assistant left queues and dependencies alone.
  precedence: {
    canonical: DraftPrecedenceState;
    working: DraftPrecedenceState;
  } | null;
  userId: string;
  validCategoryIds: ReadonlySet<string>;
  validLocationIds?: ReadonlySet<string>;
  categoryColorById?: ReadonlyMap<string, string | null>;
  now: string;
}

export interface DraftPlannerSave {
  // Undefined for a domain the save leaves as it is.
  planner?: Planner[];
  queues?: Queue[];
  dependencies?: PlannerDependency[];
  // Draft id -> permanent id, at every level.
  nodeIdMap: Map<string, string>;
  // The items hidden from the assistant and the ones this save sent to
  // Trash. Their queue slots, dependencies, detour links and habit links are
  // kept: a canonical state the save compares against must leave them out.
  keptIds: ReadonlySet<string>;
}

// The planner and precedence half of the assistant's save, in order:
// relocations replay on the active rows, the forest apply and the detour
// pass run on them, the result is merged into the whole store (deletes go to
// Trash, hidden rows carried through), then the precedence apply and the
// readiness clamp run on the merged array.
export function applyDraftPlannerSave({
  all,
  queues,
  dependencies,
  canonicalForest,
  workingForest,
  relocations,
  forestDirty,
  precedence,
  userId,
  validCategoryIds,
  validLocationIds,
  categoryColorById,
  now,
}: DraftPlannerSaveArgs): DraftPlannerSave {
  const nodeIdMap = new Map<string, string>();
  const hidden = hiddenPlannerIds(all);
  let planner: Planner[] | undefined;
  let keptIds: ReadonlySet<string> = hidden;

  if (forestDirty) {
    const active = activePlanner(all);
    // A replay refusal (a concurrent edit mid-conversation) reverts that
    // item's working tree to canonical.
    const replay = replayDraftRelocations({
      planner: active,
      relocations,
      queues,
      dependencies,
      now,
    });
    const before = replay.planner;
    const forest =
      replay.failures.length > 0
        ? revertFailedRelocations(workingForest, replay.failures, before)
        : workingForest;
    const after = applyDraftDetours({
      planner: applyDraftForestToPlanner({
        planner: before,
        workingForest: forest,
        userId,
        validCategoryIds,
        validLocationIds,
        categoryColorById,
        dependencies,
        nodeIdMap,
      }),
      canonical: canonicalForest,
      working: forest,
      nodeIdMap,
      queues,
      dependencies,
      now,
    });
    if (after !== active) {
      const merged = mergeDraftSaveIntoStore({
        all,
        before,
        after,
        nodeIdMap,
        now,
      });
      planner = merged.planner;
      if (merged.trashedIds.size > 0) {
        keptIds = new Set([...hidden, ...merged.trashedIds]);
      }
    }
  }

  if (!precedence) return { planner, nodeIdMap, keptIds };

  const base = planner ?? all;
  const applied = applyDraftPrecedence({
    currentQueues: queues,
    currentDependencies: dependencies,
    canonical: withoutDraftPrecedenceRefs(precedence.canonical, keptIds),
    working: precedence.working,
    nodeIdMap,
    // Every row, so its loop defense sees order running through hidden
    // items; the assistant cannot reference a hidden item to add one.
    nextPlanner: base,
    validCategoryIds,
    userId,
    now,
  });
  // Assistant-created dependencies exist only now (with permanent ids), so
  // the forest apply's readiness clamp could not see them.
  const clamped = clampReadinessAgainstDependencies(
    base,
    applied.dependencies,
    now,
  );
  return {
    planner: clamped !== base ? clamped : planner,
    queues: restoreHiddenQueueSlots(
      queues,
      applied.queues,
      applied.dependencies,
      base,
      keptIds,
      now,
    ),
    dependencies: applied.dependencies,
    nodeIdMap,
    keptIds,
  };
}
