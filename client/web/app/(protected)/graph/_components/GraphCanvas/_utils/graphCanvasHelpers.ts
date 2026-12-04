import type { CSSProperties } from "react";
import type {
  Category,
  Planner,
  PlannerDependency,
  Queue,
} from "@/types/prisma";
import type { CategoryLike } from "@/lib/theme";
import { vars } from "@/components/ui";
import { getEffectiveCategory } from "@circadium/shared/domain/goalPageHandlers";
import { wouldCreateCycleAddingDependency } from "@circadium/shared/domain/precedence/findCycle";
import { queueAccentColor } from "@circadium/shared/domain/queue-handlers/queueLookups";
import type { PrecedenceEdge } from "@circadium/shared/domain/precedence/types";
import { formatDurationCompact, formatShortDateTime } from "@/utils/timeFormatting";
import {
  clientToCanvasPoint,
  canvasPointToClient,
  type CanvasGesturePoint,
} from "@/hooks/useCanvasGestures";
import {
  ERROR_DASH,
  type EdgeGeometry,
  type GraphLayout,
  type GraphNode,
  type LaidLeaf,
  type LaidNode,
  type ReorderPreview,
} from "../../../_lib/graphModel";

// "drag": the grabbed node follows the pointer. "settle": dropped — the
// preview frozen at drop holds until the regen moves the node, then eases to
// real positions. The optimistic queue update rebuilds the layout with
// identical spans first, so releasing on mere layout identity would bounce.
export type ReorderState = {
  id: string;
  laneKey: string;
  dx: number;
  phase: "drag" | "settle";
  held?: { x: number; w: number } | null;
  frozen?: ReorderPreview | null;
};

export type LinkDirection = "forward" | "backward";

export type LinkDragState = {
  sourceId: string;
  direction: LinkDirection;
  // Where the drag line starts — the handle's pill edge (a leaf pill in leaf
  // view), not necessarily the root pill.
  originX: number;
  originY: number;
  pointerX: number;
  pointerY: number;
  targetId: string | null;
  valid: boolean;
  reason: string | null;
  cycle: PrecedenceEdge[] | null;
};

export type HoverTarget = { rootId: string; leafId: string | null };

export const toContentPoint = (
  contentEl: HTMLElement | null,
  e: { clientX: number; clientY: number },
) => {
  if (!contentEl) return { x: 0, y: 0 };
  return clientToCanvasPoint(
    contentEl.getBoundingClientRect(),
    e.clientX,
    e.clientY,
  );
};

// A gesture point (relative to the scroller) as a content point.
export const localToContentPoint = (
  scrollerEl: HTMLElement | null,
  contentEl: HTMLElement | null,
  pt: CanvasGesturePoint,
) => {
  if (!scrollerEl) return { x: 0, y: 0 };
  const { clientX, clientY } = canvasPointToClient(
    scrollerEl.getBoundingClientRect(),
    pt,
  );
  return toContentPoint(contentEl, { clientX, clientY });
};

// Right handle: source becomes the predecessor; left handle: the target does.
export const orderEndpoints = (
  sourceId: string,
  targetId: string,
  direction: LinkDirection,
): { predecessorId: string; successorId: string } =>
  direction === "forward"
    ? { predecessorId: sourceId, successorId: targetId }
    : { predecessorId: targetId, successorId: sourceId };

export const evaluateLinkTarget = (
  graph: {
    layout: GraphLayout;
    queues: Queue[];
    dependencies: PlannerDependency[];
    planner: Planner[];
  },
  sourceId: string,
  targetId: string,
  direction: LinkDirection,
): {
  valid: boolean;
  reason: string | null;
  cycle: PrecedenceEdge[] | null;
} => {
  const { layout, queues, dependencies, planner } = graph;
  const target = layout.nodeById.get(targetId)?.node;
  if (!target) return { valid: false, reason: null, cycle: null };
  if (target.completed) {
    return { valid: false, reason: "Already completed", cycle: null };
  }
  const linked = dependencies.some(
    (d) =>
      (d.predecessorId === sourceId && d.successorId === targetId) ||
      (d.predecessorId === targetId && d.successorId === sourceId),
  );
  if (linked) return { valid: false, reason: "Already linked", cycle: null };
  const { predecessorId, successorId } = orderEndpoints(
    sourceId,
    targetId,
    direction,
  );
  const cycle = wouldCreateCycleAddingDependency(
    queues,
    dependencies,
    predecessorId,
    successorId,
    planner,
  );
  if (cycle) return { valid: false, reason: "Would create a loop", cycle };
  return { valid: true, reason: null, cycle: null };
};

export const unscheduledLabel = (node: GraphNode): string =>
  node.unreadyGoal ? "not ready" : "not scheduled";

export const itemHref = (target: HoverTarget): string =>
  `/items/${target.leafId ?? target.rootId}`;

export const hoverMeta = (laid: LaidNode, leaf: LaidLeaf | null): string => {
  const row = leaf ? leaf.leaf.planner : laid.node.planner;
  const span = leaf ? leaf.leaf.span : laid.node.span;
  const parts = span
    ? [
        `${formatShortDateTime(span.start, { fallback: "" })} – ${formatShortDateTime(span.end, { fallback: "" })}`,
      ]
    : [unscheduledLabel(laid.node)];
  if (row.duration > 0) parts.push(formatDurationCompact(row.duration));
  return parts.join(" · ");
};

export const edgeStroke = (
  edge: EdgeGeometry,
  selectedEdgeId: string | null,
  hovered: HoverTarget | null,
): CSSProperties => {
  const active =
    edge.edge?.id === selectedEdgeId ||
    (hovered !== null &&
      (edge.fromId === hovered.rootId || edge.toId === hovered.rootId));
  if (edge.kind === "chain") {
    return {
      stroke: vars.status.error,
      strokeOpacity: active ? 0.85 : 0.65,
      strokeWidth: 1.5,
      strokeDasharray: ERROR_DASH,
      fill: "none",
    };
  }
  return {
    stroke: edge.broken
      ? vars.status.error
      : active
        ? vars.accent.primary
        : vars.muted,
    strokeOpacity: active ? 1 : 0.65,
    strokeWidth: active ? 2 : 1.5,
    strokeDasharray: edge.broken ? ERROR_DASH : undefined,
    fill: "none",
  };
};

export const arrowFill = (
  edge: EdgeGeometry,
  selectedEdgeId: string | null,
  hovered: HoverTarget | null,
): CSSProperties => {
  const style = edgeStroke(edge, selectedEdgeId, hovered);
  return { fill: style.stroke, fillOpacity: style.strokeOpacity };
};

// Follows the pointer inside nodes wider than the badge, clamped to the
// scroller's visible window (left edge wins).
export const badgeLeft = (
  rect: { x: number; w: number },
  hoverX: number,
  badgeWidth: number,
  scrollerEl: HTMLElement | null,
): number => {
  const half = badgeWidth / 2;
  const min = rect.x + half;
  const max = rect.x + rect.w - half;
  const target =
    min >= max ? rect.x + rect.w / 2 : Math.min(Math.max(hoverX, min), max);
  if (!scrollerEl) return target;
  const viewMin = scrollerEl.scrollLeft + half + 8;
  const viewMax = scrollerEl.scrollLeft + scrollerEl.clientWidth - half - 8;
  return Math.max(Math.min(target, viewMax), viewMin);
};

export const buildLaneColorByKey = (
  layout: GraphLayout,
  categoryById: Map<string, Category>,
): Map<string, string | null> => {
  const map = new Map<string, string | null>();
  for (const laidLane of layout.lanes) {
    const queue = laidLane.lane.queue;
    if (!queue) {
      map.set(laidLane.lane.key, null);
      continue;
    }
    map.set(laidLane.lane.key, queueAccentColor(queue, categoryById));
  }
  return map;
};

export const buildAccentById = (
  layout: GraphLayout,
  planner: Planner[],
  categoryById: Map<string, Category>,
  queueCategoryByRootId: Map<string, string>,
  resolveCategoryColor: (category: CategoryLike) => string,
): Map<string, string | null> => {
  const map = new Map<string, string | null>();
  for (const laid of layout.nodeById.values()) {
    const row = laid.node.planner;
    let color: string | null = row.color ?? null;
    if (!color) {
      const category = getEffectiveCategory(
        planner,
        row.id,
        categoryById,
        queueCategoryByRootId,
      );
      if (category) color = resolveCategoryColor(category);
    }
    map.set(row.id, color);
  }
  return map;
};
