import { describeEventTile } from "@/components/events/EventContent/_utils/describeEventTile";
import type { OccurrenceCompletion, Planner } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import {
  occurrenceKey,
  serializeRecurrenceExceptions,
} from "@circadium/shared/domain/planRecurrence";

const RULE = JSON.stringify({ freq: "daily", interval: 1 });
const KEY = "2026-01-08T09:00";

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "task",
    recurrence: null,
    recurrenceExceptions: null,
    starts: null,
    ...overrides,
  } as Planner;
}

function tileEvent(id: string, extendedProps: Record<string, unknown>) {
  return { id, title: id, extendedProps } as unknown as TileEvent;
}

function logged(plannerId: string, key: string): OccurrenceCompletion {
  return {
    id: `${plannerId}-${key}`,
    plannerId,
    userId: "u",
    occurrenceKey: key,
    start: "",
    end: "",
    createdAt: "",
  };
}

describe("describeEventTile", () => {
  it("completes a plain task on its row", () => {
    const tile = describeEventTile(
      tileEvent("t", {
        plannerType: "task",
        completedStartTime: "2026-01-08T09:00:00Z",
        completedEndTime: "2026-01-08T10:00:00Z",
      }),
      [row({ id: "t" })],
      [],
    );
    expect(tile).toMatchObject({
      recurring: null,
      isFlexibleOccurrence: false,
      isTaskOrGoal: true,
      logTarget: null,
      completedInData: true,
      timesEditable: true,
    });
  });

  it("checks a recurring plan occurrence off in the log under its key", () => {
    const plan = row({ id: "p", plannerType: "plan", recurrence: RULE });
    const tile = describeEventTile(
      tileEvent(`p|${KEY}`, { plannerType: "plan" }),
      [plan],
      [logged("p", KEY)],
    );
    expect(tile.recurring).toEqual({
      plan,
      occurrenceKey: KEY,
      isMoved: false,
    });
    expect(tile).toMatchObject({
      isPlanTile: true,
      isCheckablePlan: true,
      isFlexibleOccurrence: false,
      logTarget: { plannerId: "p", occurrenceKey: KEY },
      completedInData: true,
    });
  });

  it("marks an occurrence already moved on its own", () => {
    const plan = row({
      id: "p",
      plannerType: "plan",
      recurrence: RULE,
      recurrenceExceptions: serializeRecurrenceExceptions([
        { key: KEY, type: "moved", newStart: "2026-01-08T11:00:00Z" },
      ]),
    });
    const tile = describeEventTile(
      tileEvent(`p|${KEY}`, { plannerType: "plan" }),
      [plan],
      [],
    );
    expect(tile.recurring?.isMoved).toBe(true);
  });

  it("keys a one-off plan by its anchor and offers no check-off", () => {
    const starts = "2026-01-08T09:00:00.000Z";
    const tile = describeEventTile(
      tileEvent("p", { plannerType: "plan" }),
      [row({ id: "p", plannerType: "plan", starts })],
      [],
    );
    expect(tile).toMatchObject({
      recurring: null,
      isCheckablePlan: false,
      logTarget: {
        plannerId: "p",
        occurrenceKey: occurrenceKey(new Date(starts)),
      },
      completedInData: false,
    });
  });

  it("logs a flexible task occurrence under its period key", () => {
    const tile = describeEventTile(
      tileEvent(`habit|${KEY}`, { plannerType: "task" }),
      [row({ id: "habit", recurrence: RULE })],
      [logged("habit", KEY)],
    );
    expect(tile).toMatchObject({
      isFlexibleOccurrence: true,
      isPlanTile: false,
      logTarget: { plannerId: "habit", occurrenceKey: KEY },
      // A flexible occurrence's completion arrives through the engine's
      // completed tile, not by reading the log here.
      completedInData: false,
    });
    expect(tile.recurring?.occurrenceKey).toBe(KEY);
  });

  it("keeps a split task's chunk out of the recurrence paths and time edits", () => {
    const tile = describeEventTile(
      tileEvent("t|chunk:0", { plannerType: "task" }),
      [row({ id: "t" })],
      [],
    );
    expect(tile).toMatchObject({
      recurring: null,
      isFlexibleOccurrence: false,
      logTarget: null,
      timesEditable: false,
    });
  });

  it("treats a template preview item as neither a plan tile nor editable", () => {
    const tile = describeEventTile(
      tileEvent("p", { plannerType: "plan", isTemplateItem: true }),
      [row({ id: "p", plannerType: "plan", recurrence: RULE })],
      [],
    );
    expect(tile).toMatchObject({
      isPlanTile: false,
      isCheckablePlan: false,
      logTarget: null,
      timesEditable: false,
    });
  });
});
