import { buildLifecycleRows } from "@/app/(protected)/library/_lib/lifecycleRows";
import {
  archiveItem,
  parkItem,
  pauseItem,
  trashItem,
} from "@circadium/shared/domain/plannerLifecycle";
import type { Planner } from "@/types/prisma";

const T1 = "2026-03-01T10:00:00.000Z";
const T2 = "2026-03-02T10:00:00.000Z";

function row(id: string, fields: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isReady: true,
    isTriaged: true,
    duration: 30,
    sortOrder: 0,
    priority: 3,
    userId: "u",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...fields,
  } as unknown as Planner;
}

const ALL = { search: "", typeFilter: "all" as const };
const ids = (rows: { item: Planner }[]) => rows.map((r) => r.item.id);

describe("buildLifecycleRows", () => {
  const tree = () => [
    row("goal", { plannerType: "goal", title: "Write a book" }),
    row("s1", { parentId: "goal", title: "Outline" }),
    row("s2", { parentId: "goal", title: "Draft" }),
    row("task", { title: "Call the bank" }),
  ];

  it("lists trashed items and single steps, newest deletion first, with their purge date", () => {
    const planner = trashItem(trashItem(tree(), "s1", T1), "task", T2);
    const rows = buildLifecycleRows(planner, "trash", ALL);
    expect(ids(rows)).toEqual(["task", "s1"]);
    expect(rows[1].parentItem?.id).toBe("goal");
    expect(rows[0].parentItem).toBeNull();
    expect(rows[1].purgeAt?.toISOString()).toBe("2026-03-31T10:00:00.000Z");
    expect(rows[1].blockedBy).toBeNull();
  });

  it("names the Trash entry to restore first for a step whose item is in Trash too", () => {
    const planner = trashItem(trashItem(tree(), "s1", T1), "goal", T2);
    const rows = buildLifecycleRows(planner, "trash", ALL);
    expect(ids(rows)).toEqual(["goal", "s1"]);
    expect(rows[0].blockedBy).toBeNull();
    expect(rows[1].blockedBy?.id).toBe("goal");
  });

  it("orders Paused by the nearest reminder, items without one last", () => {
    const repeats = JSON.stringify({ freq: "daily", interval: 1 });
    let planner = [
      row("a", { recurrence: repeats }),
      row("b", { recurrence: repeats }),
      row("c", { recurrence: repeats }),
    ];
    planner = pauseItem(planner, "a", null);
    planner = pauseItem(planner, "b", "2026-04-10T00:00:00.000Z");
    planner = pauseItem(planner, "c", "2026-04-01T00:00:00.000Z");
    const rows = buildLifecycleRows(planner, "paused", ALL);
    expect(ids(rows)).toEqual(["c", "b", "a"]);
    expect(rows[0].remindAt).toBe("2026-04-01T00:00:00.000Z");
  });

  it("marks archived items as done or let go", () => {
    let planner = [row("done", { plannerType: "goal" }), row("gone")];
    planner = archiveItem(planner, "done", "COMPLETED");
    planner = archiveItem(planner, "gone", "LET_GO");
    const rows = buildLifecycleRows(planner, "archive", ALL);
    const reasons = Object.fromEntries(
      rows.map((r) => [r.item.id, r.archivedReason]),
    );
    expect(reasons).toEqual({ done: "COMPLETED", gone: "LET_GO" });
  });

  it("narrows by title search and type", () => {
    const planner = parkItem(parkItem(tree(), "goal"), "task");
    expect(
      ids(buildLifecycleRows(planner, "parking-lot", { ...ALL, search: "bank" })),
    ).toEqual(["task"]);
    expect(
      ids(
        buildLifecycleRows(planner, "parking-lot", { ...ALL, typeFilter: "goal" }),
      ),
    ).toEqual(["goal"]);
  });
});
