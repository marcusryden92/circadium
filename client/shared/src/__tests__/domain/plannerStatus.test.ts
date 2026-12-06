import {
  isInSmartView,
  isLifecycleView,
  isTrashEntry,
  isUnprocessed,
  lifecycleViewRows,
  percentOf,
  subtreeHasCompletedWork,
} from "../../domain/plannerStatus";
import { newPlannerRow } from "../../domain/plannerFactory";
import {
  archiveItem,
  parkItem,
  pauseItem,
  trashItem,
} from "../../domain/plannerLifecycle";
import type { Planner } from "../../contracts";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    ...newPlannerRow({
      id,
      title: id,
      parentId: null,
      plannerType: "goal",
      isReady: true,
      isTriaged: true,
      duration: 30,
      sortOrder: 0,
      priority: 3,
      userId: "user-1",
      color: "#336699",
      useParentLocation: false,
      nowIso: "2026-07-05T08:00:00.000Z",
    }),
    ...overrides,
  };
}

const DONE = "2026-07-06T09:00:00.000Z";

describe("subtreeHasCompletedWork", () => {
  it("is true when the root itself is completed", () => {
    const root = row("r", { completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root], "r")).toBe(true);
  });

  it("is true when a descendant is completed", () => {
    const root = row("r");
    const child = row("c", { parentId: "r" });
    const grandchild = row("gc", { parentId: "c", completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root, child, grandchild], "r")).toBe(true);
  });

  it("ignores completed rows outside the subtree", () => {
    const root = row("r");
    const other = row("o", { completedEndTime: DONE });
    expect(subtreeHasCompletedWork([root, other], "r")).toBe(false);
  });
});

describe("percentOf", () => {
  it("rounds to a whole percent", () => {
    expect(percentOf(1, 3)).toBe(33);
    expect(percentOf(2, 3)).toBe(67);
  });

  it("is 0 when the total is 0", () => {
    expect(percentOf(5, 0)).toBe(0);
  });
});


// A finished step under `parentId`, which makes its goal pausable.
function doneStep(parentId: string, id = "done-step"): Planner {
  return row(id, {
    parentId,
    plannerType: "task",
    isReady: null,
    completedStartTime: "2026-07-09T09:00:00.000Z",
    completedEndTime: "2026-07-09T10:00:00.000Z",
  });
}
const NOW = new Date(2026, 6, 10, 12, 0, 0);
const TRASHED_AT = "2026-07-08T10:00:00.000Z";
const LATER = "2026-07-09T10:00:00.000Z";

describe("isUnprocessed", () => {
  it("lists an active untriaged root", () => {
    expect(isUnprocessed(row("jot", { isTriaged: false }))).toBe(true);
  });

  it("leaves out an untriaged root that is in Trash or the Parking Lot", () => {
    const jot = row("jot", { isTriaged: false });
    expect(isUnprocessed(trashItem([jot], "jot", TRASHED_AT)[0])).toBe(false);
    expect(isUnprocessed(parkItem([jot], "jot")[0])).toBe(false);
  });
});

describe("isInSmartView", () => {
  it("keeps the date and type views to active items", () => {
    const goal = row("g", { categoryId: null, plannerType: "goal" });
    const paused = pauseItem([goal, doneStep("g")], "g")[0];
    expect(isInSmartView(goal, "all-goals", NOW)).toBe(true);
    expect(isInSmartView(goal, "inbox", NOW)).toBe(true);
    expect(isInSmartView(paused, "all-goals", NOW)).toBe(false);
    expect(isInSmartView(paused, "inbox", NOW)).toBe(false);
  });

  it("puts a root in the lifecycle view of its state only", () => {
    const goal = row("g");
    expect(
      isInSmartView(pauseItem([goal, doneStep("g")], "g")[0], "paused", NOW),
    ).toBe(true);
    expect(isInSmartView(parkItem([goal], "g")[0], "parking-lot", NOW)).toBe(
      true,
    );
    const archived = archiveItem([goal], "g", "LET_GO")[0];
    expect(isInSmartView(archived, "archive", NOW)).toBe(true);
    expect(isInSmartView(archived, "paused", NOW)).toBe(false);
    expect(isInSmartView(goal, "archive", NOW)).toBe(false);
  });

  it("names the lifecycle views", () => {
    expect(isLifecycleView("trash")).toBe(true);
    expect(isLifecycleView("parking-lot")).toBe(true);
    expect(isLifecycleView("all-goals")).toBe(false);
  });
});

describe("lifecycleViewRows", () => {
  const tree = () => [
    row("g"),
    row("s1", { parentId: "g", plannerType: "task" }),
    row("s2", { parentId: "g", plannerType: "task" }),
    row("t", { plannerType: "task" }),
  ];

  it("lists a trashed item once, its steps riding with it", () => {
    const planner = trashItem(tree(), "g", TRASHED_AT);
    expect(lifecycleViewRows(planner, "trash").map((p) => p.id)).toEqual(["g"]);
  });

  it("lists a single trashed step of a live item as its own entry", () => {
    const planner = trashItem(tree(), "s1", TRASHED_AT);
    expect(lifecycleViewRows(planner, "trash").map((p) => p.id)).toEqual([
      "s1",
    ]);
  });

  it("keeps a step trashed before its item as a separate entry", () => {
    const stepFirst = trashItem(tree(), "s1", TRASHED_AT);
    const planner = trashItem(stepFirst, "g", LATER);
    expect(lifecycleViewRows(planner, "trash").map((p) => p.id)).toEqual([
      "g",
      "s1",
    ]);
    const byId = new Map(planner.map((p) => [p.id, p]));
    expect(isTrashEntry(byId.get("s2")!, byId)).toBe(false);
  });

  it("lists whole items in the other views, never their steps", () => {
    const planner = pauseItem(
      parkItem(tree(), "t").map((p) => (p.id === "s1" ? doneStep("g", "s1") : p)),
      "g",
    );
    expect(lifecycleViewRows(planner, "paused").map((p) => p.id)).toEqual([
      "g",
    ]);
    expect(lifecycleViewRows(planner, "parking-lot").map((p) => p.id)).toEqual(
      ["t"],
    );
    expect(lifecycleViewRows(planner, "archive")).toEqual([]);
  });
});
