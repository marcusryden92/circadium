import { addMinutes } from "date-fns";
import {
  atWallMinute,
  shiftWall,
  type HitResult,
} from "@circadium/shared/calendar-core/layout";
import {
  computeMoveDelta,
  type CommittedState,
  type DraggingState,
} from "@circadium/shared/calendar-core/interaction";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import type { TimeSpan } from "@circadium/shared/calendar-core/grid";

export {
  EVENT_MIN_HEIGHT,
  compareSegments,
  hourLabels,
  sliceEdges,
  spanSegments,
  tileBox,
  type PreviewSegment,
  type TileBox,
  type TimeSpan,
} from "@circadium/shared/calendar-core/grid";

// Drag geometry for the own time grids (the main calendar and the WeekStructure
// reference week): spans from hits, drag intents. Each grid passes its own
// snap; the default is the main calendar's.
export const DEFAULT_SNAP_MINUTES = 5;

// A move shifts start and end by the hit delta, days included, so an event
// dragged to another column keeps its time-of-day offset from the pointer.
// The delta is calendar days plus wall-clock minutes, so a drag across a DST
// change keeps the clock time.
export function moveSpan(
  event: TimeSpan,
  startHit: HitResult,
  endHit: HitResult,
): TimeSpan {
  const { dayOffset, minuteOffset } = computeMoveDelta(startHit, endHit);
  return {
    start: shiftWall(event.start, dayOffset, minuteOffset),
    end: shiftWall(event.end, dayOffset, minuteOffset),
  };
}

// A resize moves one edge by the hit delta (days included), never shrinking
// the event below one snap step.
export function resizeSpan(
  event: TimeSpan,
  startHit: HitResult,
  endHit: HitResult,
  edge: "start" | "end",
  snap = DEFAULT_SNAP_MINUTES,
): TimeSpan {
  const { dayOffset, minuteOffset } = computeMoveDelta(startHit, endHit);
  if (edge === "end") {
    const end = shiftWall(event.end, dayOffset, minuteOffset);
    const floor = addMinutes(event.start, snap);
    return { start: event.start, end: end < floor ? floor : end };
  }
  const start = shiftWall(event.start, dayOffset, minuteOffset);
  const ceiling = addMinutes(event.end, -snap);
  return { start: start > ceiling ? ceiling : start, end: event.end };
}

// A create gesture's range, or null for a zero-length press. The two hits
// join into one continuous range, across columns too, so a drag from one
// evening into the next morning selects the overnight span.
export function createSpan(
  startHit: HitResult,
  endHit: HitResult,
): TimeSpan | null {
  const a = atWallMinute(startHit.day, startHit.minute);
  const b = atWallMinute(endHit.day, endHit.minute);
  if (a.getTime() === b.getTime()) return null;
  return a < b ? { start: a, end: b } : { start: b, end: a };
}

export type DragIntent =
  | { type: "create"; span: TimeSpan }
  | { type: "move"; event: CalendarEvent; span: TimeSpan }
  | { type: "resize"; event: CalendarEvent; span: TimeSpan };

export type DragIntentInput = Pick<DraggingState, "kind" | "event" | "startHit"> & {
  currentHit: HitResult;
};

// What a drag in progress, or a finished one, amounts to. Null when it
// changes nothing (a press without movement), so a tap never writes.
export function dragIntent(
  state: DragIntentInput,
  snap = DEFAULT_SNAP_MINUTES,
): DragIntent | null {
  const { kind, event, startHit, currentHit } = state;
  if (kind === "create") {
    const span = createSpan(startHit, currentHit);
    return span ? { type: "create", span } : null;
  }
  if (!event) return null;
  const span =
    kind === "move"
      ? moveSpan(event, startHit, currentHit)
      : resizeSpan(
          event,
          startHit,
          currentHit,
          kind === "resize-start" ? "start" : "end",
          snap,
        );
  if (
    span.start.getTime() === event.start.getTime() &&
    span.end.getTime() === event.end.getTime()
  ) {
    return null;
  }
  return { type: kind === "move" ? "move" : "resize", event, span };
}

export function commitIntent(
  state: CommittedState,
  snap = DEFAULT_SNAP_MINUTES,
): DragIntent | null {
  return dragIntent({ ...state, currentHit: state.endHit }, snap);
}
