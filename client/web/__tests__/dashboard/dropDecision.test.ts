import { decideDrop } from "@/app/(protected)/dashboard/_data/dropDecision";
import type { Planner } from "@/types/prisma";

const RULE = JSON.stringify({ freq: "daily", interval: 1 });

function row(overrides: Partial<Planner> & { id: string }): Planner {
  return {
    title: overrides.id,
    parentId: null,
    plannerType: "task",
    ...overrides,
  } as Planner;
}

describe("decideDrop", () => {
  it("skips only the period of a repeating task occurrence", () => {
    const rows = [row({ id: "habit", recurrence: RULE })];
    expect(
      decideDrop(
        { plannerId: "habit", eventId: "habit|2026-01-08T09:00" },
        rows,
      ),
    ).toEqual({
      kind: "skipOccurrence",
      rootId: "habit",
      occurrenceKey: "2026-01-08T09:00",
    });
  });

  it("puts the skip on the repeating root for a goal leaf occurrence", () => {
    const rows = [
      row({ id: "G", plannerType: "goal", recurrence: RULE }),
      row({ id: "mid", parentId: "G", plannerType: "goal" }),
      row({ id: "leaf", parentId: "mid" }),
    ];
    expect(
      decideDrop({ plannerId: "leaf", eventId: "leaf|2026-01-08T09:00" }, rows),
    ).toEqual({
      kind: "skipOccurrence",
      rootId: "G",
      occurrenceKey: "2026-01-08T09:00",
    });
  });

  it("trashes an ordinary task", () => {
    const rows = [row({ id: "t" })];
    expect(decideDrop({ plannerId: "t", eventId: "t" }, rows)).toEqual({
      kind: "trash",
      itemId: "t",
    });
  });

  it("trashes the whole task for a split chunk", () => {
    const rows = [row({ id: "split" })];
    expect(
      decideDrop({ plannerId: "split", eventId: "split|chunk:2" }, rows),
    ).toEqual({ kind: "trash", itemId: "split" });
  });

  it("trashes when an occurrence id has no repeating row behind it", () => {
    const rows = [row({ id: "stale" })];
    expect(
      decideDrop(
        { plannerId: "stale", eventId: "stale|2026-01-08T09:00" },
        rows,
      ),
    ).toEqual({ kind: "trash", itemId: "stale" });
  });
});
