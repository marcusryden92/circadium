"use client";

import type {
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from "react";
import Link from "next/link";
import type {
  LaidLane,
  LaidLeaf,
  LaidNode,
} from "../../../../_lib/graphModel";
import {
  itemHref,
  unscheduledLabel,
  type HoverTarget,
  type LinkDirection,
  type LinkDragState,
} from "../../_utils/graphCanvasHelpers";
import {
  node as nodeClass,
  nodeLink,
  nodeTitle,
  nodeInitial,
  nodeHint,
  linkHandleOut,
  linkHandleIn,
} from "../../GraphCanvas.css";

// Under TITLE_MIN_WIDTH the first letter stands in for the title.
const TITLE_MIN_WIDTH = 40;
const TITLE_TIGHT_PAD_WIDTH = 72;
const INITIAL_MIN_NODE_HEIGHT = 22;

// Canvas-wide state and handlers every pill reads.
export type GraphPillCanvas = {
  nodeHeight: number;
  rootHeight: number;
  touch: boolean;
  hovered: HoverTarget | null;
  linkDrag: LinkDragState | null;
  didReorderDragRef: RefObject<boolean>;
  onBeginReorder: (
    e: ReactPointerEvent<HTMLDivElement>,
    draggedId: string,
    laneKey: string,
  ) => void;
  onHoverEnter: (target: HoverTarget, e: ReactMouseEvent) => void;
  onHoverMove: (e: ReactMouseEvent) => void;
  onHoverLeave: (target: HoverTarget) => void;
  onBeginLink: (
    e: ReactPointerEvent<HTMLButtonElement>,
    sourceId: string,
    direction: LinkDirection,
    origin: { x: number; y: number },
  ) => void;
  onLinkMove: (e: ReactPointerEvent) => void;
  onLinkUp: () => void;
  onLinkCancel: () => void;
};

type GraphPillProps = {
  laidLane: LaidLane;
  rootLaid: LaidNode;
  leaf: LaidLeaf | null;
  rect: { x: number; y: number; w: number };
  offset: { x: number; y: number };
  accent: string | null;
  draggable: boolean;
  withHandles: boolean;
  // Band root card: title-fit width, shorter than a leaf pill.
  compact?: boolean;
  maxWidth?: number;
  transform?: string;
  dragActive?: boolean;
  settling?: boolean;
  canvas: GraphPillCanvas;
};

export function GraphPill({
  laidLane,
  rootLaid,
  leaf,
  rect,
  offset,
  accent,
  draggable,
  withHandles,
  compact,
  maxWidth,
  transform,
  dragActive,
  settling,
  canvas,
}: GraphPillProps) {
  const { nodeHeight: nodeH, rootHeight: rootH, touch, hovered, linkDrag } =
    canvas;
  const rootId = rootLaid.node.id;
  const row = leaf ? leaf.leaf.planner : rootLaid.node.planner;
  const completed = leaf ? leaf.leaf.completed : rootLaid.node.completed;
  const docked = !leaf && rootLaid.docked;
  const title = row.title || "Untitled";
  const leafId = leaf?.leaf.id ?? null;
  // Touch: a tap-selected pill reveals its (enlarged) link handles.
  const selected =
    touch && hovered?.rootId === rootId && hovered?.leafId === leafId;
  const pillH = compact ? rootH : nodeH;
  const showInlineTitle = compact || rect.w >= TITLE_MIN_WIDTH;
  const showInitial = !showInlineTitle && nodeH >= INITIAL_MIN_NODE_HEIGHT;
  const fontSize = compact
    ? pillH >= 17
      ? 10.5
      : 9.5
    : nodeH >= 22
      ? 12
      : 10;

  return (
    <div
      className={nodeClass}
      style={{
        left: rect.x - offset.x,
        top: rect.y - offset.y,
        width: compact ? "max-content" : rect.w,
        maxWidth: compact ? maxWidth : undefined,
        height: pillH,
        borderLeft: accent ? `3px solid ${accent}` : undefined,
        transform,
      }}
      data-completed={completed || undefined}
      data-docked={docked || undefined}
      data-draggable={draggable || undefined}
      data-drag-active={dragActive || undefined}
      data-settling={settling || undefined}
      data-selected={selected || undefined}
      data-link-target={
        linkDrag?.targetId === rootId
          ? linkDrag.valid
            ? "valid"
            : "invalid"
          : undefined
      }
      onPointerDown={
        draggable
          ? (e) => canvas.onBeginReorder(e, rootId, laidLane.lane.key)
          : undefined
      }
      onClickCapture={(e) => {
        // On touch a pill tap selects (via the gesture recognizer); the Link
        // must not also navigate. On desktop, only a completed reorder drag
        // suppresses the click.
        if (touch || canvas.didReorderDragRef.current) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
      onMouseEnter={(e) => canvas.onHoverEnter({ rootId, leafId }, e)}
      onMouseMove={canvas.onHoverMove}
      onMouseLeave={() => canvas.onHoverLeave({ rootId, leafId })}
    >
      <Link
        href={itemHref({ rootId, leafId })}
        className={nodeLink}
        draggable={false}
        aria-label={title}
        style={
          showInitial
            ? { padding: 0, justifyContent: "center", fontSize }
            : compact
              ? { padding: "0 8px", fontSize }
              : rect.w < TITLE_TIGHT_PAD_WIDTH
                ? { padding: "0 5px", fontSize }
                : { fontSize }
        }
      >
        {showInlineTitle && <span className={nodeTitle}>{title}</span>}
        {showInitial && (
          <span className={nodeInitial}>
            {(row.title || "?").trim().charAt(0).toUpperCase()}
          </span>
        )}
        {showInlineTitle && docked && (
          <span className={nodeHint}>{unscheduledLabel(rootLaid.node)}</span>
        )}
      </Link>
      {withHandles && !completed && (
        <>
          <button
            type="button"
            className={linkHandleIn}
            data-gesture-skip
            aria-label={`Schedule "${title}" after another item — drag to it`}
            onPointerDown={(e) =>
              canvas.onBeginLink(e, rootId, "backward", {
                x: rect.x,
                y: rect.y + nodeH / 2,
              })
            }
            onPointerMove={canvas.onLinkMove}
            onPointerUp={canvas.onLinkUp}
            onPointerCancel={canvas.onLinkCancel}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          />
          <button
            type="button"
            className={linkHandleOut}
            data-gesture-skip
            aria-label={`Schedule another item after "${title}" — drag to it`}
            onPointerDown={(e) =>
              canvas.onBeginLink(e, rootId, "forward", {
                x: rect.x + rect.w,
                y: rect.y + nodeH / 2,
              })
            }
            onPointerMove={canvas.onLinkMove}
            onPointerUp={canvas.onLinkUp}
            onPointerCancel={canvas.onLinkCancel}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
          />
        </>
      )}
    </div>
  );
}
