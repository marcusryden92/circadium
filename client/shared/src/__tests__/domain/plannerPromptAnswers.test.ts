import type { Planner } from "../../contracts";
import {
  optOutOfParkPrompt,
  remindDateFrom,
  resetPostponeCount,
  setPausedRemindAt,
} from "../../domain/plannerPromptAnswers";

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "task",
    ...overrides,
  } as Planner;
}

describe("resetPostponeCount", () => {
  it("zeroes the count on the root", () => {
    const rows = [row({ id: "A", postponeCount: 4 }), row({ id: "B" })];
    const next = resetPostponeCount(rows, "A");
    expect(next[0].postponeCount).toBe(0);
    expect(next[1]).toBe(rows[1]);
  });

  it("returns the same array when there is nothing to reset", () => {
    const rows = [row({ id: "A", postponeCount: 0 }), row({ id: "B" })];
    expect(resetPostponeCount(rows, "A")).toBe(rows);
    expect(resetPostponeCount(rows, "missing")).toBe(rows);
  });

  it("ignores a step id", () => {
    const rows = [
      row({ id: "G", plannerType: "goal" }),
      row({ id: "S", parentId: "G", postponeCount: 2 }),
    ];
    expect(resetPostponeCount(rows, "S")).toBe(rows);
  });
});

describe("optOutOfParkPrompt", () => {
  it("sets the opt-out once", () => {
    const rows = [row({ id: "A" })];
    const next = optOutOfParkPrompt(rows, "A");
    expect(next[0].parkPromptOptOut).toBe(true);
    expect(optOutOfParkPrompt(next, "A")).toBe(next);
  });
});

describe("setPausedRemindAt", () => {
  it("moves the reminder of a paused root", () => {
    const rows = [
      row({
        id: "A",
        lifecycleState: "PAUSED",
        pausedRemindAt: "2026-12-01T00:00:00.000Z",
      }),
    ];
    const next = setPausedRemindAt(rows, "A", "2026-12-20T00:00:00.000Z");
    expect(next[0].pausedRemindAt).toBe("2026-12-20T00:00:00.000Z");
  });

  it("leaves an active root alone", () => {
    const rows = [row({ id: "A" })];
    expect(setPausedRemindAt(rows, "A", "2026-12-20T00:00:00.000Z")).toBe(rows);
  });
});

describe("remindDateFrom", () => {
  const now = new Date(2026, 11, 5, 15, 30);

  it("is local midnight seven days on for a week", () => {
    expect(remindDateFrom(now, "week")).toBe(
      new Date(2026, 11, 12).toISOString(),
    );
  });

  it("is the same day next month for a month", () => {
    expect(remindDateFrom(now, "month")).toBe(
      new Date(2027, 0, 5).toISOString(),
    );
  });

  it("clamps to the end of a shorter month", () => {
    expect(remindDateFrom(new Date(2027, 0, 31, 9), "month")).toBe(
      new Date(2027, 1, 28).toISOString(),
    );
  });
});
