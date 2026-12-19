import {
  applyCompletedLeafRetime,
  routeTemplateEdit,
} from "@/app/(protected)/calendar/_components/editRouting";
import type { EditDecision } from "@circadium/shared/calendar-core/edit";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import { EventType, PlannerType, type Planner } from "@/types/prisma";

const start = new Date(2026, 5, 8, 9);
const end = new Date(2026, 5, 8, 10);

const occurrence = {
  entityId: "t1",
  entityTitle: "Gym",
  occurrenceKey: "2026-06-08T09:00",
  entityType: "template" as const,
};

describe("routeTemplateEdit", () => {
  const edit = { mode: "move" as const, newStart: start, revert: () => {} };

  it("drops a rejected edit as handled", () => {
    const update = jest.fn();
    const openScope = jest.fn();
    const decision: EditDecision = { action: "reject" };
    expect(routeTemplateEdit(decision, edit, update, openScope)).toBe(true);
    expect(update).not.toHaveBeenCalled();
    expect(openScope).not.toHaveBeenCalled();
  });

  it("applies a customized occurrence at once", () => {
    const update = jest.fn();
    const openScope = jest.fn();
    const decision: EditDecision = {
      action: "apply",
      scope: "single",
      ...occurrence,
    };
    expect(routeTemplateEdit(decision, edit, update, openScope)).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
    expect(openScope).not.toHaveBeenCalled();
  });

  it("raises the scope prompt for an uncustomized occurrence", () => {
    const update = jest.fn();
    const openScope = jest.fn();
    const revert = () => {};
    const decision: EditDecision = {
      action: "askScope",
      editKind: "resize",
      ...occurrence,
    };
    const handled = routeTemplateEdit(
      decision,
      { mode: "resize", newStart: start, newDurationMinutes: 60, revert },
      update,
      openScope,
    );
    expect(handled).toBe(true);
    expect(update).not.toHaveBeenCalled();
    expect(openScope).toHaveBeenCalledWith({
      mode: "resize",
      templateId: "t1",
      templateTitle: "Gym",
      occurrenceKey: occurrence.occurrenceKey,
      newStart: start,
      newDurationMinutes: 60,
      revert,
    });
  });

  it("raises a delete prompt without a revert", () => {
    const openScope = jest.fn();
    const decision: EditDecision = {
      action: "askScope",
      editKind: "delete",
      ...occurrence,
    };
    routeTemplateEdit(decision, { mode: "delete" }, jest.fn(), openScope);
    expect(openScope).toHaveBeenCalledWith({
      mode: "delete",
      templateId: "t1",
      templateTitle: "Gym",
      occurrenceKey: occurrence.occurrenceKey,
    });
  });

  it("leaves a direct apply to the caller", () => {
    const decision: EditDecision = { action: "apply", scope: "direct" };
    expect(routeTemplateEdit(decision, edit, jest.fn(), jest.fn())).toBe(false);
  });
});

describe("applyCompletedLeafRetime", () => {
  const row = {
    id: "p1",
    title: "Write",
    plannerType: PlannerType.task,
    parentId: null,
  } as unknown as Planner;
  const event = (completedEndTime: string | null): CalendarEvent =>
    ({
      kind: EventType.planner,
      id: "p1",
      title: "Write",
      start,
      end,
      editable: true,
      color: "#000",
      borderColor: "#000",
      props: { completedEndTime },
    }) as unknown as CalendarEvent;

  it("re-times a completed leaf and reports it handled", () => {
    const update = jest.fn();
    const handled = applyCompletedLeafRetime(
      event(end.toISOString()),
      { start, end },
      [row],
      update,
    );
    expect(handled).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it("leaves an uncompleted event to the caller", () => {
    const update = jest.fn();
    expect(
      applyCompletedLeafRetime(event(null), { start, end }, [row], update),
    ).toBe(false);
    expect(update).not.toHaveBeenCalled();
  });

  it("re-times only the dragged segment of a split task", () => {
    const first = { start: "2026-06-08T05:00:00.000Z", end: "2026-06-08T06:00:00.000Z" };
    const second = { start: "2026-06-09T05:00:00.000Z", end: "2026-06-09T06:00:00.000Z" };
    const split = {
      ...row,
      duration: 180,
      completedSegments: JSON.stringify([first, second]),
    } as Planner;
    const segmentTile: CalendarEvent = {
      ...event(first.end),
      id: `p1|done:${first.start}`,
    };
    const update = jest.fn();

    expect(
      applyCompletedLeafRetime(segmentTile, { start, end }, [split], update),
    ).toBe(true);
    const [reducer, , options] = update.mock.calls[0];
    const [next] = reducer([split]) as Planner[];
    expect(JSON.parse(next.completedSegments ?? "[]")).toEqual([
      { start: start.toISOString(), end: end.toISOString() },
      second,
    ]);
    expect(next.duration).toBe(180);
    expect(options).toEqual({ engineMode: "inline" });
  });
});
