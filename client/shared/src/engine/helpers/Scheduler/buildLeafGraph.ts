import { Planner } from "../../../contracts";
import type { PrecedenceEdge } from "../../../domain/precedence/types";
import {
  getScheduledLeafSequence,
  getRootParentId,
  collectLinkedTargetIds,
} from "../../../domain/goalPageHandlers";
import { plannerIsCompleted as taskIsCompleted } from "../../../domain/plannerCompletion";
import { boundaryGapMinutes } from "../../../domain/childGap";
import { computeEffectiveScores } from "../PrioritySorter";

// The leaf-level precedence graph the flat scheduler walks. Everything the
// scheduler needs to place leaves in the right order is derived here from the
// candidate roots' detour-spliced leaf sequences plus the queue/dependency
// edges. The single load-bearing idea: consecutive-pair edges over each
// candidate's SPLICED sequence encode goal-internal chaining, detour splices,
// AND multi-reference reconciliation uniformly — a target referenced from two
// hosts lives once in the pool with chain predecessors from both.

export interface LeafNode {
  leaf: Planner;
  /** Global clustering order (assigned on first encounter, dedup). */
  scheduleIndex: number;
}

export interface LeafGraph {
  nodes: LeafNode[];
  /** leafId -> chain predecessor leaf ids (goal-internal + detour splice). */
  chainPreds: Map<string, string[]>;
  /**
   * leafId -> chain predecessor id -> minutes the leaf must start after that
   * predecessor's end: the gap between steps of the goal whose children the
   * link crosses between. Positive gaps only.
   */
  chainGaps: Map<string, Map<string, number>>;
  /**
   * leafId -> settled leaf id -> gap, for leaves that precede it in a sequence
   * but left the pool (completed, or a past placement kept as is). They are
   * not chain predecessors, but the break after them still holds.
   */
  settledGaps: Map<string, Map<string, number>>;
  /**
   * leafId -> tracked roots for which this leaf is the first scheduled leaf.
   * The root-level cross gate (queue/dependency) is applied to these leaves.
   */
  crossGateRoots: Map<string, string[]>;
  /** leafId -> tracked roots whose completion this leaf contributes to. */
  completionRoots: Map<string, string[]>;
  /** trackedRootId -> number of leaves contributing to its completion. */
  rootLeafCount: Map<string, number>;
  /** leafId -> inheritance-adjusted score (primary ordering key, desc). */
  leafEffScore: Map<string, number>;
}

const pushUnique = (map: Map<string, string[]>, key: string, value: string) => {
  const list = map.get(key);
  if (!list) map.set(key, [value]);
  else if (!list.includes(value)) list.push(value);
};

const setMaxGap = (
  map: Map<string, Map<string, number>>,
  leafId: string,
  otherId: string,
  gapMinutes: number,
) => {
  let inner = map.get(leafId);
  if (!inner) {
    inner = new Map();
    map.set(leafId, inner);
  }
  inner.set(otherId, Math.max(inner.get(otherId) ?? 0, gapMinutes));
};

// One walk of a tracked root: every leaf in order (pool or not), each leaf's
// walk path for gap lookup, and the pool leaves the scheduler places.
interface WalkedSequence {
  all: Planner[];
  paths: Map<string, string[]>;
  pool: Planner[];
}

export function buildLeafGraph(
  candidates: Planner[],
  allPlanners: Planner[],
  memoizedEventIds: Set<string>,
  precedenceEdges: PrecedenceEdge[],
  urgencyScores: Map<string, number>,
): LeafGraph {
  const plannersById = new Map(allPlanners.map((p) => [p.id, p]));
  const inPool = (leaf: Planner): boolean =>
    !taskIsCompleted(leaf) && !memoizedEventIds.has(leaf.id);
  const walkSequence = (
    rootId: string,
    interiorEntry = false,
  ): WalkedSequence => {
    const paths = new Map<string, string[]>();
    const all = getScheduledLeafSequence(
      allPlanners,
      rootId,
      undefined,
      interiorEntry,
      paths,
    );
    return { all, paths, pool: all.filter(inPool) };
  };

  const nodeById = new Map<string, LeafNode>();
  const nodes: LeafNode[] = [];
  const chainPreds = new Map<string, string[]>();
  const chainGaps = new Map<string, Map<string, number>>();
  const settledGaps = new Map<string, Map<string, number>>();
  const crossGateRoots = new Map<string, string[]>();
  const completionRoots = new Map<string, string[]>();
  const rootFirstOwnLeaf = new Map<string, string>();
  const rootLastOwnLeaf = new Map<string, string>();
  let scheduleCounter = 0;

  // Register a tracked root's own chain + completion + gate boundaries. Used
  // for both candidate roots and detour-target roots. Chain edges dedup, so a
  // target's internal chain (also produced when a host splices it) is harmless
  // to re-add. Gaps are read on the full walk, so a link that skips completed
  // leaves still takes the gap of the boundary it actually crosses.
  const registerRoot = (rootId: string, walked: WalkedSequence) => {
    const { all, paths, pool } = walked;
    if (pool.length === 0) return;
    const gapBetween = (fromId: string, toId: string): number =>
      boundaryGapMinutes(
        paths.get(fromId) ?? [],
        paths.get(toId) ?? [],
        plannersById,
      );
    let prevId: string | null = null;
    let settledSincePrev: string[] = [];
    for (const leaf of all) {
      if (!inPool(leaf)) {
        settledSincePrev.push(leaf.id);
        continue;
      }
      if (!nodeById.has(leaf.id)) {
        const node: LeafNode = { leaf, scheduleIndex: scheduleCounter++ };
        nodeById.set(leaf.id, node);
        nodes.push(node);
      }
      if (prevId) {
        pushUnique(chainPreds, leaf.id, prevId);
        const gap = gapBetween(prevId, leaf.id);
        if (gap > 0) setMaxGap(chainGaps, leaf.id, prevId, gap);
      }
      for (const settledId of settledSincePrev) {
        const gap = gapBetween(settledId, leaf.id);
        if (gap > 0) setMaxGap(settledGaps, leaf.id, settledId, gap);
      }
      settledSincePrev = [];
      pushUnique(completionRoots, leaf.id, rootId);
      prevId = leaf.id;
    }
    pushUnique(crossGateRoots, pool[0].id, rootId);
    rootFirstOwnLeaf.set(rootId, pool[0].id);
    rootLastOwnLeaf.set(rootId, pool[pool.length - 1].id);
  };

  // Candidate roots: walk each spliced sequence. This is what pulls detour
  // targets' leaves into the pool and builds the splice/multi-ref chain edges.
  for (const candidate of candidates) {
    registerRoot(candidate.id, walkSequence(candidate.id));
  }

  // Detour targets get their OWN outcome tracked too (they may be dependency /
  // queue endpoints). Their leaves are already in the pool via the host splice;
  // registering adds target-level completion + the target's own cross gate.
  for (const targetId of collectLinkedTargetIds(allPlanners)) {
    const walked = walkSequence(targetId);
    if (walked.pool.length === 0 || !nodeById.has(walked.pool[0].id)) continue;
    registerRoot(targetId, walked);
  }

  // Node-level dependency endpoints become gate anchors: the anchor's first
  // own leaf carries the cross gate, its leaves feed its outcome, and the
  // score lift rides its boundary leaves. Interior anchors enumerate with
  // interior semantics so their leaf set matches what the engine actually
  // places for that subtree. Registration is skipped when the anchor's
  // leaves are not in the pool (its containing root is not an active
  // candidate) — the gate seeds those from completion/memoized history
  // instead. Anchor registration deliberately shares completion tracking
  // with roots but must never activate day caps — goalCapFor filters nested
  // rows, keeping stale caps on nested goal rows inert.
  const anchorIds = new Set<string>();
  for (const edge of precedenceEdges) {
    anchorIds.add(edge.fromId);
    anchorIds.add(edge.toId);
  }
  for (const anchorId of anchorIds) {
    if (rootFirstOwnLeaf.has(anchorId)) continue;
    const anchor = plannersById.get(anchorId);
    if (!anchor) continue;
    const walked = walkSequence(anchorId, anchor.parentId != null);
    if (walked.pool.length === 0 || !nodeById.has(walked.pool[0].id)) continue;
    registerRoot(anchorId, walked);
  }

  const rootLeafCount = new Map<string, number>();
  for (const roots of completionRoots.values()) {
    for (const rootId of roots) {
      rootLeafCount.set(rootId, (rootLeafCount.get(rootId) ?? 0) + 1);
    }
  }

  // Leaf-level priority inheritance. A leaf inherits the max score of every
  // downstream leaf that needs it, over chain edges (so a detour host's
  // before-leaves inherit the spliced target's score, its after-leaves don't)
  // plus lifted cross edges (a dependency predecessor's chain inherits its
  // successor). Backward pass, memoized, cycle-guarded.
  const successors = new Map<string, string[]>();
  for (const [leafId, preds] of chainPreds) {
    for (const predId of preds) pushUnique(successors, predId, leafId);
  }
  for (const edge of precedenceEdges) {
    const fromLast = rootLastOwnLeaf.get(edge.fromId);
    const toFirst = rootFirstOwnLeaf.get(edge.toId);
    if (fromLast && toFirst) pushUnique(successors, fromLast, toFirst);
  }

  const rawLeafScores = new Map<string, number>();
  for (const node of nodes) {
    const rootId = getRootParentId(allPlanners, node.leaf.id) ?? node.leaf.id;
    rawLeafScores.set(node.leaf.id, urgencyScores.get(rootId) ?? 0);
  }
  const leafEdges: Array<{ fromId: string; toId: string }> = [];
  for (const [predId, succs] of successors) {
    for (const succId of succs) leafEdges.push({ fromId: predId, toId: succId });
  }
  const leafEffScore = computeEffectiveScores(rawLeafScores, leafEdges);

  return {
    nodes,
    chainPreds,
    chainGaps,
    settledGaps,
    crossGateRoots,
    completionRoots,
    rootLeafCount,
    leafEffScore,
  };
}
