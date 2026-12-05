import {
  planTrashPurge,
  shouldStartTrashPurge,
} from "@/hooks/useTrashPurgeOnLoad";
import { trashItem } from "@circadium/shared/domain/plannerLifecycle";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";

const TS = "2026-01-01T00:00:00.000Z";
const TRASHED = "2026-03-01T10:00:00.000Z";
// Thirty days after TRASHED, to the millisecond.
const PURGE_AT = new Date("2026-03-31T10:00:00.000Z");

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
    linkedItemId: null,
    recurrence: null,
    createdAt: TS,
    updatedAt: TS,
    ...fields,
  } as unknown as Planner;
}

const dep = (predecessorId: string, successorId: string): PlannerDependency => ({
  id: `${predecessorId}->${successorId}`,
  predecessorId,
  successorId,
  userId: "u",
  createdAt: TS,
  updatedAt: TS,
});

const source = (planner: Planner[], dependencies: PlannerDependency[] = []) => ({
  planner,
  queues: [] as Queue[],
  dependencies,
});

describe("shouldStartTrashPurge", () => {
  const ready = {
    disabled: false,
    isCalendarLoaded: true,
    userId: "u",
    alreadyStarted: false,
  };

  it("starts once the account's calendar has loaded", () => {
    expect(shouldStartTrashPurge(ready)).toBe(true);
  });

  it("never starts while inspecting a snapshot", () => {
    expect(shouldStartTrashPurge({ ...ready, disabled: true })).toBe(false);
  });

  it("waits for the calendar to load and for the user", () => {
    expect(shouldStartTrashPurge({ ...ready, isCalendarLoaded: false })).toBe(
      false,
    );
    expect(shouldStartTrashPurge({ ...ready, userId: undefined })).toBe(false);
  });

  it("starts only once per load", () => {
    expect(shouldStartTrashPurge({ ...ready, alreadyStarted: true })).toBe(
      false,
    );
  });
});

describe("planTrashPurge", () => {
  const chain = () =>
    trashItem([row("A"), row("B"), row("C")], "B", TRASHED);

  it("writes nothing when nothing has expired", () => {
    const just = new Date(PURGE_AT.getTime() - 1);
    expect(planTrashPurge(source(chain()), just)).toBeNull();
    expect(planTrashPurge(source([row("A")]), PURGE_AT)).toBeNull();
  });

  it("deletes an expired item for good and repoints the order through it", () => {
    const commit = planTrashPurge(
      source(chain(), [dep("A", "B"), dep("B", "C")]),
      PURGE_AT,
    );
    expect(commit).not.toBeNull();
    expect(commit!.planner.map((p) => p.id)).toEqual(["A", "C"]);
    expect(
      commit!.dependencies.map((d) => [d.predecessorId, d.successorId]),
    ).toEqual([["A", "C"]]);
  });

  it("writes nothing when an expired item holds a row that is not in Trash", () => {
    const planner = trashItem(
      [row("G", { plannerType: "goal" }), row("S", { parentId: "G" })],
      "G",
      TRASHED,
    ).map((p) => (p.id === "S" ? { ...p, lifecycleState: "ACTIVE" as const } : p));
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    expect(planTrashPurge(source(planner), PURGE_AT)).toBeNull();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
