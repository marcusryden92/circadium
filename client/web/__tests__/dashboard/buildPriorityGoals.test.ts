import { buildPriorityGoals } from "@/app/(protected)/dashboard/_data/buildPriorityGoals";
import type { Planner, SimpleEvent } from "@/types/prisma";

const NOW = new Date(2026, 0, 10, 12, 0, 0);

function goal(id: string): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "goal",
    isReady: true,
    isTriaged: true,
    duration: 60,
    deadline: null,
    starts: null,
    recurrence: null,
    recurrenceExceptions: null,
    splitting: null,
    completedSegments: null,
    maxMinutesPerDay: null,
    earliestStartDate: null,
    allowedTimes: null,
    linkedItemId: null,
    notes: null,
    sortOrder: 0,
    completedStartTime: null,
    completedEndTime: null,
    priority: 5,
    userId: "test-user",
    color: null,
    locationId: null,
    useParentLocation: false,
    categoryId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function event(id: string, start: string): SimpleEvent {
  return {
    id,
    title: "Block",
    start,
    end: start,
    extendedProps: { eventType: "planner" },
  } as unknown as SimpleEvent;
}

function build(calendar: SimpleEvent[]) {
  return buildPriorityGoals({
    now: NOW,
    planners: [goal("g1")],
    categories: [],
    calendar,
    plannerScores: {},
  });
}

describe("buildPriorityGoals next label", () => {
  it("formats the next scheduled block for a valid start", () => {
    const start = new Date(2026, 0, 12, 15, 30).toISOString();
    const [row] = build([event("g1", start)]);
    expect(row.next).toBe("Block · Mon 3:30 PM");
  });

  it("leaves the label out for an invalid start instead of throwing", () => {
    const [row] = build([event("g1", "not a date")]);
    expect(row.next).toBeUndefined();
  });

  it("leaves the label out when nothing is scheduled", () => {
    const [row] = build([]);
    expect(row.next).toBeUndefined();
  });
});
