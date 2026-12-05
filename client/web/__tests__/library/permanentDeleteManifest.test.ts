import { buildPermanentDeleteManifest } from "@/app/(protected)/library/_lib/permanentDeleteManifest";
import { deletePermanently } from "@circadium/shared/domain/plannerBulkActions";
import { trashItem } from "@circadium/shared/domain/plannerLifecycle";
import type { Planner, PlannerDependency, Queue } from "@/types/prisma";

const TS = "2026-01-01T00:00:00.000Z";
const T1 = "2026-03-01T10:00:00.000Z";
const T2 = "2026-03-02T10:00:00.000Z";
const NOW = "2026-03-05T10:00:00.000Z";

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

const queue = (title: string, members: string[]): Queue => ({
  id: `q-${title}`,
  title,
  sortOrder: 0,
  color: null,
  categoryId: null,
  userId: "u",
  createdAt: TS,
  updatedAt: TS,
  members: members.map((plannerId, i) => ({
    id: `m-${plannerId}`,
    sortOrder: (i + 1) * 1024,
    queueId: `q-${title}`,
    plannerId,
    userId: "u",
    createdAt: TS,
    updatedAt: TS,
  })),
});

function manifestFor(
  planner: Planner[],
  queues: Queue[],
  dependencies: PlannerDependency[],
  ids: string[],
) {
  const result = deletePermanently(planner, queues, dependencies, ids, NOW);
  return buildPermanentDeleteManifest(planner, queues, ids, result);
}

describe("buildPermanentDeleteManifest", () => {
  const base = () => [
    row("A"),
    row("B"),
    row("C"),
    row("G", { plannerType: "goal" }),
    row("P", { parentId: "G", linkedItemId: "B" }),
  ];

  it("lists the kept order, the queue place and the cleared detour link by title", () => {
    const planner = trashItem(base(), "B", T1);
    const m = manifestFor(
      planner,
      [queue("Mornings", ["A", "B", "C"])],
      [dep("A", "B"), dep("B", "C")],
      ["B"],
    );
    expect(m.items).toEqual(["“B”"]);
    expect(m.repointed).toEqual([
      "“A” before “C”, through “B”",
    ]);
    expect(m.refused).toEqual([]);
    expect(m.removed).toEqual([]);
    expect(m.queuePlaces).toEqual([
      "“B” leaves the “Mornings” queue",
    ]);
    expect(m.clearedLinks).toEqual([
      "“P” (in “G”) no longer leads into “B”",
    ]);
  });

  it("explains a dependency that cannot be carried over", () => {
    const planner = trashItem(base(), "B", T1);
    const m = manifestFor(
      planner,
      [],
      [dep("A", "B"), dep("B", "C"), dep("C", "A")],
      ["B"],
    );
    expect(m.repointed).toEqual([]);
    expect(m.refused).toEqual([
      "“A” before “C”, through “B”: it would close a loop",
    ]);
    expect(m.removed).toEqual([]);
  });

  it("lists a dependency that simply ends at the deleted item", () => {
    const planner = trashItem(base(), "B", T1);
    const m = manifestFor(planner, [], [dep("A", "B")], ["B"]);
    expect(m.repointed).toEqual([]);
    expect(m.removed).toEqual(["“A” before “B”"]);
  });

  it("names Trash entries inside the deleted item that go with it", () => {
    const tree = [
      row("H", { plannerType: "goal" }),
      row("H1", { parentId: "H" }),
      row("H2", { parentId: "H" }),
    ];
    const planner = trashItem(trashItem(tree, "H1", T1), "H", T2);
    const m = manifestFor(planner, [], [], ["H"]);
    expect(m.items).toEqual(["“H”"]);
    expect(m.alsoDeleted).toEqual(["“H1”"]);
  });

  it("is empty when nothing picked is in Trash", () => {
    const m = manifestFor(base(), [], [dep("A", "B")], ["B"]);
    expect(m.items).toEqual([]);
    expect(m.removed).toEqual([]);
  });
});
