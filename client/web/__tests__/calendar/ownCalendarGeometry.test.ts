import {
  HOUR_HEIGHT_DESKTOP,
  HOUR_HEIGHT_MOBILE,
  hourHeightFor,
  selectViewType,
} from "@/app/(protected)/calendar/_components/own/ownCalendarGeometry";
import {
  commitIntent,
  createSpan,
  dragIntent,
  moveSpan,
  resizeSpan,
} from "@/components/calendar/timeGrid/timeGridGeometry";
import {
  resolveDragTarget,
  TILE_ID_ATTR,
  RESIZE_ATTR,
} from "@/components/calendar/timeGrid/useDragInteraction";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import { EventType } from "@/types/prisma";

// Monday June 8 2026 .. Sunday June 14 2026, local time.
const at = (day: number, h = 0, m = 0) => new Date(2026, 5, day, h, m);

function planner(
  id: string,
  start: Date,
  end: Date,
  editable = true,
): CalendarEvent {
  return {
    kind: EventType.planner,
    id,
    title: id,
    start,
    end,
    editable,
    color: "#000",
    borderColor: "#000",
    props: null,
  };
}

describe("view type", () => {
  it("mobile gets the 3-day window, desktop the week", () => {
    expect(selectViewType(true)).toBe("threeDay");
    expect(selectViewType(false)).toBe("week");
  });

  it("hour height differs between desktop and mobile", () => {
    expect(hourHeightFor(false)).toBe(HOUR_HEIGHT_DESKTOP);
    expect(hourHeightFor(true)).toBe(HOUR_HEIGHT_MOBILE);
  });
});

describe("drag spans", () => {
  const event = { start: at(8, 9, 3), end: at(8, 10, 3) };
  const hit = (day: number, minute: number) => ({ day: at(day), minute });

  it("move shifts both ends by the hit delta, days included", () => {
    expect(moveSpan(event, hit(8, 540), hit(10, 600))).toEqual({
      start: at(10, 10, 3),
      end: at(10, 11, 3),
    });
  });

  it("resize moves one edge and never collapses below one snap step", () => {
    expect(resizeSpan(event, hit(8, 600), hit(8, 630), "end")).toEqual({
      start: event.start,
      end: at(8, 10, 33),
    });
    expect(resizeSpan(event, hit(8, 600), hit(8, 400), "end")).toEqual({
      start: event.start,
      end: at(8, 9, 8),
    });
    expect(resizeSpan(event, hit(8, 540), hit(8, 510), "start")).toEqual({
      start: at(8, 8, 33),
      end: event.end,
    });
    expect(resizeSpan(event, hit(8, 540), hit(8, 700), "start")).toEqual({
      start: at(8, 9, 58),
      end: event.end,
    });
  });

  it("create spans the two hits in either direction; a press creates nothing", () => {
    expect(createSpan(hit(9, 600), hit(9, 540))).toEqual({
      start: at(9, 9),
      end: at(9, 10),
    });
    expect(createSpan(hit(9, 600), hit(9, 600))).toBeNull();
  });

  it("a drag that changes nothing has no intent", () => {
    const e = planner("p", at(8, 9), at(8, 10));
    expect(
      dragIntent({
        kind: "move",
        event: e,
        startHit: hit(8, 545),
        currentHit: hit(8, 545),
      }),
    ).toBeNull();
  });

  it("a committed drag reads as its intent", () => {
    const e = planner("p", at(8, 9), at(8, 10));
    expect(
      commitIntent({
        phase: "committed",
        kind: "resize-end",
        event: e,
        startHit: hit(8, 600),
        endHit: hit(8, 630),
      }),
    ).toEqual({
      type: "resize",
      event: e,
      span: { start: at(8, 9), end: at(8, 10, 30) },
    });
    expect(
      commitIntent({
        phase: "committed",
        kind: "create",
        event: null,
        startHit: hit(11, 60),
        endHit: hit(11, 120),
      }),
    ).toEqual({ type: "create", span: { start: at(11, 1), end: at(11, 2) } });
  });
});

describe("drag target resolution", () => {
  const editable = planner("p1", at(8, 9), at(8, 10));
  const locked = planner("t1", at(8, 11), at(8, 12), false);
  const events = new Map([
    ["p1", editable],
    ["t1", locked],
  ]);
  const lookup = (id: string) => events.get(id);

  function tileWith(id: string, handle?: "start" | "end") {
    const tile = document.createElement("div");
    tile.setAttribute(TILE_ID_ATTR, id);
    const inner = document.createElement("span");
    tile.appendChild(inner);
    if (handle) {
      const h = document.createElement("div");
      h.setAttribute(RESIZE_ATTR, handle);
      tile.appendChild(h);
      return h;
    }
    return inner;
  }

  it("empty grid creates", () => {
    expect(resolveDragTarget(document.createElement("div"), lookup)).toEqual({
      event: null,
      kind: "create",
    });
  });

  it("a tile body moves, its handles resize", () => {
    expect(resolveDragTarget(tileWith("p1"), lookup)).toEqual({
      event: editable,
      kind: "move",
    });
    expect(resolveDragTarget(tileWith("p1", "start"), lookup)?.kind).toBe(
      "resize-start",
    );
    expect(resolveDragTarget(tileWith("p1", "end"), lookup)?.kind).toBe(
      "resize-end",
    );
  });

  it("a non-editable tile is not draggable", () => {
    expect(resolveDragTarget(tileWith("t1"), lookup)).toBeNull();
  });
});
