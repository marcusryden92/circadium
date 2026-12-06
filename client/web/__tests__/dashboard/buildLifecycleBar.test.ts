import {
  buildLifecycleBar,
  catchUpDurationText,
} from "@/app/(protected)/dashboard/_data/buildLifecycleBar";
import type { Planner } from "@/types/prisma";

const NOW = new Date(2026, 11, 5, 12, 0, 0);

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "task",
    ...overrides,
  } as Planner;
}

const local = (month: number, day: number) =>
  new Date(2026, month, day).toISOString();

const bar = (planners: Planner[], olderCount = 0) =>
  buildLifecycleBar({ now: NOW, planners, olderCount });

describe("buildLifecycleBar", () => {
  it("is absent when there is nothing to say", () => {
    expect(bar([row({ id: "A" })], 4)).toBeNull();
  });

  describe("catch-up", () => {
    it("appears at the threshold", () => {
      expect(bar([], 5)).toMatchObject({ kind: "catchUp", count: 5 });
      expect(bar([], 4)).toBeNull();
    });

    it("words the count and the time to clear", () => {
      expect(bar([], 12)?.text).toBe("12 older items, about a minute to clear");
    });

    it("comes before a park prompt and a paused reminder", () => {
      const planners = [
        row({ id: "P", postponeCount: 3 }),
        row({
          id: "Z",
          lifecycleState: "PAUSED",
          pausedRemindAt: local(11, 1),
        }),
      ];
      expect(bar(planners, 9)?.kind).toBe("catchUp");
    });
  });

  describe("park prompt", () => {
    it("asks about an item postponed three times", () => {
      const model = bar([row({ id: "A", title: "Taxes", postponeCount: 3 })]);
      expect(model).toEqual({
        kind: "park",
        plannerId: "A",
        title: "Taxes",
        text: "You have postponed “Taxes” three times. Park it?",
      });
    });

    it("stays quiet below the threshold, after opting out, and for a hidden item", () => {
      expect(bar([row({ id: "A", postponeCount: 2 })])).toBeNull();
      expect(
        bar([row({ id: "A", postponeCount: 5, parkPromptOptOut: true })]),
      ).toBeNull();
      expect(
        bar([row({ id: "A", postponeCount: 5, lifecycleState: "PARKED" })]),
      ).toBeNull();
    });

    it("never asks about a step", () => {
      expect(
        bar([
          row({ id: "G", plannerType: "goal" }),
          row({ id: "S", parentId: "G", postponeCount: 9 }),
        ]),
      ).toBeNull();
    });

    it("takes the most postponed item first", () => {
      const model = bar([
        row({ id: "A", postponeCount: 3 }),
        row({ id: "B", postponeCount: 6 }),
      ]);
      expect(model).toMatchObject({ kind: "park", plannerId: "B" });
    });

    it("comes before a paused reminder", () => {
      const model = bar([
        row({
          id: "Z",
          lifecycleState: "PAUSED",
          pausedRemindAt: local(11, 1),
        }),
        row({ id: "A", postponeCount: 3 }),
      ]);
      expect(model?.kind).toBe("park");
    });
  });

  describe("paused reminder", () => {
    const paused = (id: string, remindAt: string | null) =>
      row({ id, lifecycleState: "PAUSED", pausedRemindAt: remindAt });

    it("appears when the reminder day is today", () => {
      expect(bar([paused("Z", local(11, 5))])).toEqual({
        kind: "pausedReminder",
        plannerId: "Z",
        title: "Z",
        text: "You paused “Z” until today.",
      });
    });

    it("appears for a reminder that already passed, naming the day it was set for", () => {
      expect(bar([paused("Z", local(10, 20))])).toMatchObject({
        kind: "pausedReminder",
        text: "You paused “Z” until Nov 20.",
      });
      expect(bar([paused("Z", new Date(2025, 11, 30).toISOString())])?.text).toBe(
        "You paused “Z” until Dec 30, 2025.",
      );
    });

    it("stays quiet for a future date, no date, or an active item", () => {
      expect(bar([paused("Z", local(11, 6))])).toBeNull();
      expect(bar([paused("Z", null)])).toBeNull();
      expect(bar([row({ id: "A", pausedRemindAt: local(11, 1) })])).toBeNull();
    });

    it("takes the earliest reminder first", () => {
      const model = bar([paused("B", local(11, 4)), paused("A", local(11, 2))]);
      expect(model).toMatchObject({ plannerId: "A" });
    });
  });
});

describe("catchUpDurationText", () => {
  it("says about a minute for small piles and rounds up from there", () => {
    expect(catchUpDurationText(5)).toBe("about a minute");
    expect(catchUpDurationText(12)).toBe("about a minute");
    expect(catchUpDurationText(30)).toBe("about 3 minutes");
  });
});
