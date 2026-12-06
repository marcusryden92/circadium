import { useState, type PointerEvent, type RefObject } from "react";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";
import { describeCycleRefusal } from "@circadium/shared/domain/precedence/describeCycle";
import { hitTestLayout, type GraphLayout } from "../../../_lib/graphModel";
import {
  evaluateLinkTarget,
  orderEndpoints,
  toContentPoint,
  type LinkDirection,
  type LinkDragState,
} from "../_utils/graphCanvasHelpers";

// Dragging a pill's edge handle onto another node adds a dependency; the
// target is validated live while the line follows the pointer.
export function useLinkDrag({
  layout,
  planner,
  queues,
  dependencies,
  contentRef,
  onAddDependency,
  onLinkRefused,
}: {
  layout: GraphLayout;
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  contentRef: RefObject<HTMLDivElement | null>;
  onAddDependency: (predecessorId: string, successorId: string) => void;
  onLinkRefused: (message: string) => void;
}) {
  const [linkDrag, setLinkDrag] = useState<LinkDragState | null>(null);

  const handleLinkMove = (e: PointerEvent) => {
    if (!linkDrag) return;
    const point = toContentPoint(contentRef.current, e);
    const hit = hitTestLayout(layout, point.x, point.y)?.root ?? null;
    const targetId =
      hit && hit.node.id !== linkDrag.sourceId ? hit.node.id : null;
    if (targetId === linkDrag.targetId) {
      setLinkDrag({ ...linkDrag, pointerX: point.x, pointerY: point.y });
      return;
    }
    if (!targetId) {
      setLinkDrag({
        ...linkDrag,
        pointerX: point.x,
        pointerY: point.y,
        targetId: null,
        valid: false,
        reason: null,
        cycle: null,
      });
      return;
    }
    const verdict = evaluateLinkTarget(
      { layout, queues, dependencies, planner },
      linkDrag.sourceId,
      targetId,
      linkDrag.direction,
    );
    setLinkDrag({
      ...linkDrag,
      pointerX: point.x,
      pointerY: point.y,
      targetId,
      ...verdict,
    });
  };

  const handleLinkUp = () => {
    if (linkDrag?.targetId) {
      if (linkDrag.valid) {
        const { predecessorId, successorId } = orderEndpoints(
          linkDrag.sourceId,
          linkDrag.targetId,
          linkDrag.direction,
        );
        onAddDependency(predecessorId, successorId);
      } else if (linkDrag.cycle) {
        onLinkRefused(
          describeCycleRefusal("link", linkDrag.cycle, planner, queues),
        );
      }
    }
    setLinkDrag(null);
  };

  const beginLink = (
    e: PointerEvent<HTMLButtonElement>,
    sourceId: string,
    direction: LinkDirection,
    origin: { x: number; y: number },
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = toContentPoint(contentRef.current, e);
    setLinkDrag({
      sourceId,
      direction,
      originX: origin.x,
      originY: origin.y,
      pointerX: point.x,
      pointerY: point.y,
      targetId: null,
      valid: false,
      reason: null,
      cycle: null,
    });
  };

  const cancelLink = () => setLinkDrag(null);

  return { linkDrag, beginLink, handleLinkMove, handleLinkUp, cancelLink };
}
