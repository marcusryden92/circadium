"use client";

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type {
  Category,
  Planner,
  PlannerDependency,
  Queue,
} from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import { CategoryDot, vars } from "@/components/ui";
import { useCategoryColorResolver } from "@/components/ui/_hooks/useResolvedCategoryColor";
import {
  useCanvasGestures,
  type CanvasGesturePoint,
} from "@/hooks/useCanvasGestures";
import {
  arrowPath,
  buildGraphEdges,
  buildGraphTicks,
  bandRootHeight,
  edgePath,
  findQueueLane,
  hitTestLayout,
  type EdgeGeometry,
  type GraphLayout,
  type GraphTickUnit,
  type GraphTickUnits,
  type LaidLane,
  type LaidNode,
} from "../../_lib/graphModel";
import {
  arrowFill,
  badgeLeft,
  buildAccentById,
  buildLaneColorByKey,
  edgeStroke,
  hoverMeta,
  itemHref,
  localToContentPoint,
  toContentPoint,
  type HoverTarget,
} from "./_utils/graphCanvasHelpers";
import { useTimelineZoomScroll } from "./_hooks/useTimelineZoomScroll";
import { useScrollWindow } from "./_hooks/useScrollWindow";
import { useLinkDrag } from "./_hooks/useLinkDrag";
import { useLaneReorder } from "./_hooks/useLaneReorder";
import { GraphPill, type GraphPillCanvas } from "./_components/GraphPill";
import {
  scroller,
  AXIS_HEIGHT,
  axis,
  axisTick,
  axisDockLabel,
  content,
  svgLayer,
  edgeHit,
  edgeGroup,
  lane as laneClass,
  laneHead,
  laneQueueCaption,
  laneTitle,
  laneCount,
  emptyLaneNote,
  band,
  bandBrace,
  dropSlot,
  nodeNameBadge,
  nodeNameBadgeTitle,
  nodeNameBadgeMeta,
  nodeBadgeOpen,
  linkReasonChip,
  edgeChip,
  edgeChipLabel,
  edgeChipRemove,
} from "./GraphCanvas.css";
import { pluralize } from "@/utils/pluralize";

type GraphCanvasProps = {
  layout: GraphLayout;
  weekStartDay: WeekDayIntegers;
  markers: GraphTickUnits;
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  categories: Category[];
  queueCategoryByRootId: Map<string, string>;
  onAddDependency: (predecessorId: string, successorId: string) => void;
  onRemoveDependency: (edgeId: string) => void;
  onReorderMember: (
    queueId: string,
    plannerId: string,
    toIndex: number,
  ) => void;
  onLinkRefused: (message: string) => void;
  hoverLabels: boolean;
  touch?: boolean;
  onZoomDelta: (delta: number) => void;
  onFitWeek: (viewportWidth: number) => void;
};

const TICK_LINE_OPACITY: Record<GraphTickUnit, number> = {
  month: 0.9,
  week: 0.6,
  day: 0.4,
  hour: 0.2,
};

export function GraphCanvas({
  layout,
  weekStartDay,
  markers,
  planner,
  queues,
  dependencies,
  categories,
  queueCategoryByRootId,
  onAddDependency,
  onRemoveDependency,
  onReorderMember,
  onLinkRefused,
  hoverLabels,
  touch = false,
  onZoomDelta,
  onFitWeek,
}: GraphCanvasProps) {
  const resolveCategoryColor = useCategoryColorResolver();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const nodeH = layout.nodeHeight;
  const rootH = bandRootHeight(nodeH);

  const [hovered, setHovered] = useState<HoverTarget | null>(null);
  const [hoverX, setHoverX] = useState(0);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);

  const { linkDrag, beginLink, handleLinkMove, handleLinkUp, cancelLink } =
    useLinkDrag({
      layout,
      planner,
      queues,
      dependencies,
      contentRef,
      onAddDependency,
      onLinkRefused,
    });

  const { zooming, handleTouchPinch, handleTouchPinchEnd } =
    useTimelineZoomScroll(
      scrollerRef,
      layout,
      layoutRef,
      onZoomDelta,
      onFitWeek,
    );

  const { viewportHeight, tickWindow } = useScrollWindow(scrollerRef);

  const ticks = useMemo(
    () =>
      buildGraphTicks(
        layout,
        weekStartDay,
        markers,
        tickWindow ?? { start: 0, end: 6000 },
      ),
    [layout, weekStartDay, markers, tickWindow],
  );

  const contentHeight = Math.max(layout.height, viewportHeight - AXIS_HEIGHT);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const laneColorByKey = useMemo(
    () => buildLaneColorByKey(layout, categoryById),
    [layout, categoryById],
  );

  const accentById = useMemo(
    () =>
      buildAccentById(
        layout,
        planner,
        categoryById,
        queueCategoryByRootId,
        resolveCategoryColor,
      ),
    [layout, planner, categoryById, queueCategoryByRootId, resolveCategoryColor],
  );

  const edges = useMemo<EdgeGeometry[]>(
    () => buildGraphEdges(layout, dependencies, planner),
    [layout, dependencies, planner, nodeH],
  );

  const selectedEdge = useMemo(
    () =>
      selectedEdgeId
        ? (edges.find((e) => e.edge?.id === selectedEdgeId) ?? null)
        : null,
    [edges, selectedEdgeId],
  );

  const {
    reorder,
    activePreview,
    didReorderDragRef,
    beginReorder,
    startTouchReorder,
    dragTouchReorder,
    endTouchReorder,
  } = useLaneReorder({
    layout,
    layoutRef,
    scrollerRef,
    contentRef,
    touch,
    linkDragActive: !!linkDrag,
    onReorderMember,
  });

  // A tap selects the node under it — revealing its link handles and the
  // inspect badge — or clears selection on empty space. Navigation is via the
  // badge's Open action, so a low-zoom tap never opens the item blind.
  const handleTouchTap = (pt: CanvasGesturePoint) => {
    const cp = localToContentPoint(scrollerRef.current, contentRef.current, pt);
    const hit = hitTestLayout(layout, cp.x, cp.y);
    if (!hit) {
      setHovered(null);
      setSelectedEdgeId(null);
      return;
    }
    setHovered({ rootId: hit.root.node.id, leafId: hit.leafId });
    setHoverX(cp.x);
  };

  // Long-press grabs a queue member for reordering; on a non-draggable node it
  // falls back to selecting (so the gesture never feels dead).
  const handleTouchLongPress = (pt: CanvasGesturePoint) => {
    const cp = localToContentPoint(scrollerRef.current, contentRef.current, pt);
    const hit = hitTestLayout(layout, cp.x, cp.y);
    if (!hit) return;
    const lane = findQueueLane(layoutRef.current, hit.root.node.id);
    if (lane && !hit.root.node.completed) {
      startTouchReorder(hit.root.node.id, lane.lane.key, cp.x);
    } else {
      setHovered({ rootId: hit.root.node.id, leafId: hit.leafId });
      setHoverX(cp.x);
    }
  };

  const handleTouchDragMove = (
    dx: number,
    dy: number,
    pt: CanvasGesturePoint,
  ) => {
    if (dragTouchReorder(pt)) return;
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollLeft -= dx;
    el.scrollTop -= dy;
  };

  useCanvasGestures(scrollerRef, {
    enabled: touch,
    onTap: handleTouchTap,
    onLongPress: handleTouchLongPress,
    onDragMove: handleTouchDragMove,
    onDragEnd: endTouchReorder,
    onPinch: handleTouchPinch,
    onPinchEnd: handleTouchPinchEnd,
  });

  const pillCanvas: GraphPillCanvas = {
    nodeHeight: nodeH,
    rootHeight: rootH,
    touch,
    hovered,
    linkDrag,
    didReorderDragRef,
    onBeginReorder: beginReorder,
    onHoverEnter: (target: HoverTarget, e: ReactMouseEvent) => {
      setHovered(target);
      setHoverX(toContentPoint(contentRef.current, e).x);
    },
    onHoverMove: (e: ReactMouseEvent) => {
      if (hoverLabels && !linkDrag && !reorder) {
        setHoverX(toContentPoint(contentRef.current, e).x);
      }
    },
    onHoverLeave: (target: HoverTarget) =>
      setHovered((prev) =>
        prev && prev.rootId === target.rootId && prev.leafId === target.leafId
          ? null
          : prev,
      ),
    onBeginLink: beginLink,
    onLinkMove: handleLinkMove,
    onLinkUp: handleLinkUp,
    onLinkCancel: cancelLink,
  };

  // Plain items render as one pill. Expanded items (leaf view) render as a
  // band: root pill on top (the drag handle), grouping brace, leaf pills
  // below carrying the link handles.
  const renderItem = (laidLane: LaidLane, laid: LaidNode) => {
    const graphLane = laidLane.lane;
    const nodeDraggable = !!graphLane.queue && !laid.node.completed;
    const accent = accentById.get(laid.node.id) ?? null;
    const dragState = reorder && reorder.id === laid.node.id ? reorder : null;
    const shift = dragState
      ? null
      : (activePreview?.shifts.get(laid.node.id) ?? null);
    const transform = dragState
      ? dragState.phase === "drag"
        ? `translate(${dragState.dx}px, 0px)`
        : activePreview?.anchorShift
          ? `translate(${activePreview.anchorShift.dx}px, ${activePreview.anchorShift.dy}px)`
          : undefined
      : shift
        ? `translate(${shift.dx}px, ${shift.dy}px)`
        : undefined;

    if (laid.leaves.length === 0) {
      return (
        <GraphPill
          key={laid.node.id}
          laidLane={laidLane}
          rootLaid={laid}
          leaf={null}
          rect={{ x: laid.x, y: laid.y, w: laid.w }}
          offset={{ x: 0, y: laidLane.y }}
          accent={accent}
          draggable={nodeDraggable}
          withHandles
          transform={transform}
          dragActive={dragState?.phase === "drag"}
          settling={dragState?.phase === "settle"}
          canvas={pillCanvas}
        />
      );
    }

    let leavesLeft = Number.POSITIVE_INFINITY;
    let leavesRight = Number.NEGATIVE_INFINITY;
    for (const leaf of laid.leaves) {
      if (leaf.x < leavesLeft) leavesLeft = leaf.x;
      if (leaf.x + leaf.w > leavesRight) leavesRight = leaf.x + leaf.w;
    }
    const left = Math.min(laid.x, leavesLeft);
    const right = Math.max(laid.x + laid.w, leavesRight);
    const offset = { x: left, y: laid.y };

    return (
      <div
        key={laid.node.id}
        className={band}
        style={{
          left,
          top: laid.y - laidLane.y,
          width: right - left,
          height: laid.leaves[0].y + nodeH - laid.y,
          transform,
        }}
        data-drag-active={dragState?.phase === "drag" || undefined}
        data-settling={dragState?.phase === "settle" || undefined}
      >
        <GraphPill
          key="root"
          laidLane={laidLane}
          rootLaid={laid}
          leaf={null}
          rect={{ x: laid.x, y: laid.y, w: laid.w }}
          offset={offset}
          accent={accent}
          draggable={nodeDraggable}
          withHandles={false}
          compact
          maxWidth={right - left}
          canvas={pillCanvas}
        />
        <div
          className={bandBrace}
          style={{
            left: leavesLeft - left,
            top: rootH + 3,
            width: Math.max(2, leavesRight - leavesLeft),
            height: 7,
          }}
          aria-hidden
        />
        {laid.leaves.map((leaf) => (
          <GraphPill
            key={leaf.leaf.id}
            laidLane={laidLane}
            rootLaid={laid}
            leaf={leaf}
            rect={{ x: leaf.x, y: leaf.y, w: leaf.w }}
            offset={offset}
            accent={leaf.leaf.planner.color ?? accent}
            draggable={false}
            withHandles={!laid.node.completed}
            canvas={pillCanvas}
          />
        ))}
      </div>
    );
  };

  const hoveredLaid =
    (hoverLabels || touch) && hovered && !linkDrag && !reorder
      ? (layout.nodeById.get(hovered.rootId) ?? null)
      : null;
  const hoveredLeaf =
    hoveredLaid && hovered?.leafId
      ? (hoveredLaid.leaves.find((l) => l.leaf.id === hovered.leafId) ?? null)
      : null;
  const hoveredRect = hoveredLaid
    ? hoveredLeaf
      ? { x: hoveredLeaf.x, y: hoveredLeaf.y, w: hoveredLeaf.w, h: nodeH }
      : {
          x: hoveredLaid.x,
          y: hoveredLaid.y,
          w: hoveredLaid.w,
          h: hoveredLaid.leaves.length > 0 ? rootH : nodeH,
        }
    : null;

  const badgeRef = useRef<HTMLSpanElement>(null);
  const [badgeWidth, setBadgeWidth] = useState(0);
  useLayoutEffect(() => {
    setBadgeWidth(badgeRef.current?.offsetWidth ?? 0);
  }, [hovered]);

  return (
    <div
      ref={scrollerRef}
      className={scroller}
      data-reordering={reorder?.phase === "drag" || undefined}
      data-touch={touch || undefined}
      onClick={() => setSelectedEdgeId(null)}
    >
      <div className={axis} style={{ width: layout.width }}>
        {ticks
          .filter((tick) => tick.label !== "")
          .map((tick) => (
            <span
              key={`${tick.unit}:${tick.x}`}
              className={axisTick}
              style={{ left: tick.x }}
              data-emphasized={tick.unit === "month" || undefined}
            >
              {tick.label}
            </span>
          ))}
        {layout.dockX !== null && (
          <span className={axisDockLabel} style={{ left: layout.dockX }}>
            Not scheduled
          </span>
        )}
      </div>

      <div
        ref={contentRef}
        className={content}
        style={{ width: layout.width, height: contentHeight }}
        data-zooming={zooming || undefined}
      >
        <svg
          className={svgLayer}
          style={{ zIndex: 0 }}
          width={layout.width}
          height={contentHeight}
          aria-hidden
        >
          {ticks.map((tick) => (
            <line
              key={`${tick.unit}:${tick.x}`}
              x1={tick.x}
              y1={0}
              x2={tick.x}
              y2={contentHeight}
              style={{
                stroke: vars.rule,
                strokeOpacity: TICK_LINE_OPACITY[tick.unit],
              }}
            />
          ))}
          {layout.scheduleEndX !== null && (
            <>
              <rect
                x={layout.scheduleEndX}
                y={0}
                width={Math.max(0, layout.width - layout.scheduleEndX)}
                height={contentHeight}
                style={{ fill: vars.ink, fillOpacity: 0.035 }}
              />
              <line
                x1={layout.scheduleEndX}
                y1={0}
                x2={layout.scheduleEndX}
                y2={contentHeight}
                style={{
                  stroke: vars.muted,
                  strokeWidth: 1.5,
                  strokeDasharray: "6 4",
                }}
              >
                <title>End of the scheduled forecast</title>
              </line>
            </>
          )}
          {layout.lanes
            .filter((laidLane) => !laidLane.lane.headerOnly)
            .map((laidLane) => (
              <line
                key={laidLane.lane.key}
                x1={0}
                y1={laidLane.y + laidLane.height}
                x2={layout.width}
                y2={laidLane.y + laidLane.height}
                style={{ stroke: vars.rule }}
              />
            ))}
          <line
            x1={layout.nowX}
            y1={0}
            x2={layout.nowX}
            y2={contentHeight}
            style={{ stroke: vars.accent.now, strokeWidth: 1.5 }}
          />
        </svg>

        {layout.lanes.map((laidLane) => {
          const laneColor = laneColorByKey.get(laidLane.lane.key);
          return (
            <div
              key={laidLane.lane.key}
              className={laneClass}
              style={{
                height: laidLane.height,
                width: layout.width,
                background: laneColor
                  ? `color-mix(in srgb, ${laneColor} 7%, transparent)`
                  : undefined,
              }}
            >
              <div
                className={laneHead}
                style={
                  laidLane.lane.depth > 0
                    ? { paddingLeft: laidLane.lane.depth * 24 }
                    : undefined
                }
              >
                {laidLane.lane.category && (
                  <CategoryDot
                    color={resolveCategoryColor(laidLane.lane.category)}
                    size={7}
                  />
                )}
                <span className={laneTitle}>
                  {laidLane.lane.queue && (
                    <span className={laneQueueCaption}>{"Queue: "}</span>
                  )}
                  {laidLane.lane.title}
                </span>
                {!laidLane.lane.headerOnly && (
                  <span className={laneCount}>
                    {laidLane.nodes.length}{" "}
                    {pluralize(laidLane.nodes.length, "item")}
                  </span>
                )}
                {laidLane.lane.queue && laidLane.nodes.length === 0 && (
                  <span className={emptyLaneNote}>
                    empty — add items on the Queues page
                  </span>
                )}
              </div>
              {activePreview &&
                activePreview.laneKey === laidLane.lane.key &&
                activePreview.slot && (
                  <div
                    className={dropSlot}
                    style={{
                      left: activePreview.slot.x,
                      top: activePreview.slot.y - laidLane.y,
                      width: activePreview.slot.w,
                      height: nodeH,
                    }}
                  />
                )}
              {laidLane.nodes.map((laid) => renderItem(laidLane, laid))}
            </div>
          );
        })}

        <svg
          className={svgLayer}
          style={{ zIndex: 1 }}
          width={layout.width}
          height={contentHeight}
        >
          {edges.map((edge) => (
            <g key={edge.key} className={edgeGroup}>
              <path
                d={edge.path}
                style={edgeStroke(edge, selectedEdgeId, hovered)}
              />
              <path
                d={arrowPath(edge.x2, edge.y2)}
                style={arrowFill(edge, selectedEdgeId, hovered)}
              />
              {edge.kind === "dependency" && edge.edge && (
                <path
                  d={edge.path}
                  className={edgeHit}
                  style={{
                    stroke: "transparent",
                    strokeWidth: touch ? 26 : 14,
                    fill: "none",
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEdgeId(edge.edge!.id);
                  }}
                >
                  <title>Prerequisite — click to inspect or remove</title>
                </path>
              )}
            </g>
          ))}
        </svg>

        {linkDrag && (
          <svg
            className={svgLayer}
            style={{ zIndex: 4 }}
            width={layout.width}
            height={contentHeight}
            aria-hidden
          >
            <path
              d={edgePath(
                linkDrag.originX,
                linkDrag.originY,
                linkDrag.pointerX,
                linkDrag.pointerY,
                linkDrag.direction === "forward" ? 1 : -1,
              )}
              style={{
                stroke:
                  linkDrag.targetId && !linkDrag.valid
                    ? vars.status.error
                    : vars.accent.primary,
                strokeWidth: 2,
                strokeDasharray: "5 4",
                fill: "none",
              }}
            />
          </svg>
        )}

        {linkDrag?.targetId && !linkDrag.valid && linkDrag.reason && (
          <span
            className={linkReasonChip}
            style={{
              left: linkDrag.pointerX + 12,
              top: linkDrag.pointerY + 14,
            }}
          >
            {linkDrag.reason}
          </span>
        )}

        {hoveredLaid && hoveredRect && (
          <span
            ref={badgeRef}
            className={nodeNameBadge}
            style={{
              left: badgeLeft(
                hoveredRect,
                hoverX,
                badgeWidth,
                scrollerRef.current,
              ),
              top: hoveredRect.y + hoveredRect.h + 6,
            }}
          >
            <span className={nodeNameBadgeTitle}>
              {(hoveredLeaf
                ? hoveredLeaf.leaf.planner.title
                : hoveredLaid.node.planner.title) || "Untitled"}
            </span>
            <span className={nodeNameBadgeMeta}>
              {hoverMeta(hoveredLaid, hoveredLeaf)}
            </span>
            {touch && hovered && (
              <Link
                href={itemHref(hovered)}
                className={nodeBadgeOpen}
                data-gesture-skip
              >
                Open →
              </Link>
            )}
          </span>
        )}

        {selectedEdge?.edge && (
          <div
            className={edgeChip}
            style={{
              left: (selectedEdge.x1 + selectedEdge.x2) / 2,
              top: (selectedEdge.y1 + selectedEdge.y2) / 2,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <span className={edgeChipLabel}>
              {layout.nodeById.get(selectedEdge.fromId)?.node.planner.title ||
                "Untitled"}{" "}
              → before →{" "}
              {layout.nodeById.get(selectedEdge.toId)?.node.planner.title ||
                "Untitled"}
            </span>
            <button
              type="button"
              className={edgeChipRemove}
              aria-label="Remove dependency"
              onClick={() => {
                onRemoveDependency(selectedEdge.edge!.id);
                setSelectedEdgeId(null);
              }}
            >
              <X size={13} strokeWidth={2.2} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
