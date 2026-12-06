import type { Planner, SimpleEvent } from "@/types/prisma";
import { eventsForItem } from "@/utils/calendarUtils";

function row(id: string, parentId: string | null, plannerType: string) {
  return { id, parentId, plannerType, sortOrder: 0 } as unknown as Planner;
}

function event(
  id: string,
  start: string,
  parentId?: string,
): SimpleEvent {
  return {
    id,
    title: id,
    start,
    end: start,
    extendedProps: parentId ? { parentId } : {},
  } as unknown as SimpleEvent;
}

const planner = [
  row("goal", null, "goal"),
  row("child", "goal", "goal"),
  row("leaf", "child", "task"),
  row("other", null, "task"),
];

const calendar = [
  event("other", "2026-01-01T09:00:00"),
  event("leaf", "2026-01-03T09:00:00"),
  event("goal", "2026-01-02T09:00:00"),
  event("leaf|chunk:1", "2026-01-04T09:00:00"),
  event("x", "2026-01-05T09:00:00", "child"),
];

describe("eventsForItem", () => {
  it("covers the whole subtree of a goal, sorted by start", () => {
    const ids = eventsForItem(calendar, planner, planner[0]).map((e) => e.id);
    expect(ids).toEqual(["goal", "leaf", "leaf|chunk:1", "x"]);
  });

  it("covers only the item's own events for a task", () => {
    const leaf = planner[2];
    const ids = eventsForItem(calendar, planner, leaf).map((e) => e.id);
    expect(ids).toEqual(["leaf", "leaf|chunk:1"]);
  });

  it("drops events that start before startsAtOrAfter", () => {
    const from = new Date("2026-01-03T09:00:00").getTime();
    const ids = eventsForItem(calendar, planner, planner[0], {
      startsAtOrAfter: from,
    }).map((e) => e.id);
    expect(ids).toEqual(["leaf", "leaf|chunk:1", "x"]);
  });
});
