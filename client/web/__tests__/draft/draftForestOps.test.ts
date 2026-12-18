import type { DraftNode } from "@circadium/shared/draft/plannerTreeToJson";
import type { DraftForest } from "@circadium/shared/draft/plannerForestToJson";
import {
  addDraftItems,
  deleteDraftItems,
  moveDraftItem,
  searchDraftItems,
  updateDraftItems,
} from "@circadium/shared/draft/draftForestOps";

const VALID_CATEGORY_IDS: ReadonlySet<string> = new Set(["cat-1", "cat-2"]);

function node(overrides: Partial<DraftNode> & { id: string }): DraftNode {
  return {
    title: overrides.id,
    plannerType: "task",
    duration: 30,
    deadline: null,
    priority: 0,
    isReady: null,
    categoryId: null,
    children: [],
    ...overrides,
  };
}

// goal-a: a1, basics(b1, b2) — goal-b: x1
function makeForest(): DraftForest {
  return {
    goals: [
      node({
        id: "goal-a",
        title: "Learn Spanish",
        plannerType: "goal",
        categoryId: "cat-1",
        deadline: "2026-12-01",
        children: [
          node({ id: "a1", title: "Install Anki" }),
          node({
            id: "basics",
            title: "Basics",
            plannerType: "goal",
            children: [
              node({ id: "b1", title: "Learn 100 words" }),
              node({ id: "b2", title: "First lesson" }),
            ],
          }),
        ],
      }),
      node({
        id: "goal-b",
        title: "Run a marathon",
        plannerType: "goal",
        children: [node({ id: "x1", title: "Buy shoes" })],
      }),
    ],
  };
}

describe("searchDraftItems", () => {
  it("finds nested items with path and root, ranking better matches first", () => {
    const hits = searchDraftItems(makeForest(), "lesson");
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({
      id: "b2",
      rootId: "goal-a",
      rootTitle: "Learn Spanish",
      path: "Learn Spanish > Basics > First lesson",
    });

    const ranked = searchDraftItems(makeForest(), "learn");
    expect(ranked[0].id).toBe("goal-a"); // startsWith beats includes
    expect(ranked.map((h) => h.id)).toContain("b1");
  });

  it("skips unsaved (id-less) items and blank queries", () => {
    const forest = makeForest();
    forest.goals[0].children.push(node({ id: "", title: "learn everything" }));
    expect(
      searchDraftItems(forest, "learn everything").map((h) => h.id),
    ).toEqual([]);
    expect(searchDraftItems(forest, "  ")).toEqual([]);
  });
});

describe("updateDraftItems", () => {
  it("updates fields, floors numerics, and reports the touched root", () => {
    const result = updateDraftItems(
      makeForest(),
      [{ id: "b1", title: "  Learn 200 words  ", duration: 45.9, priority: 2.7 }],
      VALID_CATEGORY_IDS,
    );
    expect(result.failures).toEqual([]);
    expect(result.updatedRootIds).toEqual(["goal-a"]);
    const b1 = result.forest.goals[0].children[1].children[0];
    expect(b1).toMatchObject({
      title: "Learn 200 words",
      duration: 45,
      priority: 2,
    });
  });

  it("converts a leaf task to a goal, and a childless node to a plan with starts", () => {
    const result = updateDraftItems(
      makeForest(),
      [
        { id: "a1", plannerType: "goal" },
        { id: "b1", plannerType: "plan", starts: "2026-01-05T10:00:00.000Z" },
      ],
      VALID_CATEGORY_IDS,
    );
    expect(result.forest.goals[0].children[0].plannerType).toBe("goal");
    expect(result.failures).toEqual([]);
    const b1 = result.forest.goals[0].children[1].children[0];
    expect(b1.plannerType).toBe("plan");
    expect(b1.starts).toBe("2026-01-05T10:00:00.000Z");
  });

  it("rejects a task or plan retype on a node with subtasks and starts on non-plans", () => {
    // goal-a's child "basics" holds b1/b2, so it has to stay a goal.
    for (const plannerType of ["plan", "task"] as const) {
      const parent = updateDraftItems(
        makeForest(),
        [{ id: "basics", plannerType }],
        VALID_CATEGORY_IDS,
      );
      expect(parent.failures.map((f) => f.reason)).toEqual([
        `an item with subtasks is always a goal — it cannot become a ${plannerType}`,
      ]);
      expect(parent.forest.goals[0].children[1].plannerType).toBe("goal");
    }

    const startsOnTask = updateDraftItems(
      makeForest(),
      [{ id: "b1", starts: "2026-01-05T10:00:00.000Z" }],
      VALID_CATEGORY_IDS,
    );
    expect(startsOnTask.failures).toHaveLength(1);
    expect(startsOnTask.failures[0].reason).toContain("plans only");
  });

  it("retyping a plan back to a task clears its working start", () => {
    const toPlan = updateDraftItems(
      makeForest(),
      [{ id: "b1", plannerType: "plan", starts: "2026-01-05T10:00:00.000Z" }],
      VALID_CATEGORY_IDS,
    );
    const back = updateDraftItems(
      toPlan.forest,
      [{ id: "b1", plannerType: "task" }],
      VALID_CATEGORY_IDS,
    );
    expect(back.failures).toEqual([]);
    const b1 = back.forest.goals[0].children[1].children[0];
    expect(b1.plannerType).toBe("task");
    expect(b1.starts ?? null).toBeNull();
  });

  it("rejects categoryId on non-roots and unknown categories, allows clearing on roots", () => {
    const result = updateDraftItems(
      makeForest(),
      [
        { id: "b1", categoryId: "cat-2" },
        { id: "goal-a", categoryId: "bogus" },
        { id: "goal-a", categoryId: null },
      ],
      VALID_CATEGORY_IDS,
    );
    expect(result.failures.map((f) => f.reason)).toEqual([
      "categoryId can only be set on top-level goals",
      "unknown categoryId",
    ]);
    expect(result.forest.goals[0].categoryId).toBeNull();
  });

  it("gates readying a root goal on subtasks + deadline", () => {
    const gated = updateDraftItems(
      makeForest(),
      [{ id: "goal-b", isReady: true }], // has subtask but no deadline
      VALID_CATEGORY_IDS,
    );
    expect(gated.failures).toHaveLength(1);

    const ok = updateDraftItems(
      makeForest(),
      [{ id: "goal-b", deadline: "2026-09-01", isReady: true }],
      VALID_CATEGORY_IDS,
    );
    expect(ok.failures).toEqual([]);
    expect(ok.forest.goals[1].isReady).toBe(true);
  });

  it("readies a standalone task freely — no subtasks or deadline needed", () => {
    const forest = makeForest();
    forest.goals.push(node({ id: "loose", title: "Call dentist" }));
    const result = updateDraftItems(
      forest,
      [{ id: "loose", isReady: true }],
      VALID_CATEGORY_IDS,
    );
    expect(result.failures).toEqual([]);
    expect(result.forest.goals.find((g) => g.id === "loose")!.isReady).toBe(
      true,
    );
  });

  it("reports unknown ids without touching anything", () => {
    const result = updateDraftItems(
      makeForest(),
      [{ id: "nope", title: "x" }],
      VALID_CATEGORY_IDS,
    );
    expect(result.failures[0]).toMatchObject({ id: "nope" });
    expect(result.updatedRootIds).toEqual([]);
  });
});

describe("moveDraftItem", () => {
  it("reparents within the same goal at the requested position", () => {
    const result = moveDraftItem(makeForest(), {
      itemId: "a1",
      newParentId: "basics",
      afterSiblingId: "b1",
    });
    expect(result.failures).toEqual([]);
    expect(result.updatedRootIds).toEqual(["goal-a"]);
    const basics = result.forest.goals[0].children[0];
    expect(basics.id).toBe("basics");
    expect(basics.children.map((c) => c.id)).toEqual(["b1", "a1", "b2"]);
  });

  it("supports atStart and default-append", () => {
    const atStart = moveDraftItem(makeForest(), {
      itemId: "b2",
      newParentId: "goal-a",
      atStart: true,
    });
    expect(atStart.forest.goals[0].children.map((c) => c.id)).toEqual([
      "b2",
      "a1",
      "basics",
    ]);

    const append = moveDraftItem(makeForest(), {
      itemId: "b1",
      newParentId: "goal-a",
    });
    expect(append.forest.goals[0].children.map((c) => c.id)).toEqual([
      "a1",
      "basics",
      "b1",
    ]);
  });

  it("rejects cross-goal moves, cycles, and moving roots", () => {
    expect(
      moveDraftItem(makeForest(), { itemId: "a1", newParentId: "goal-b" })
        .failures[0].reason,
    ).toMatch(/cross-goal/);
    expect(
      moveDraftItem(makeForest(), { itemId: "basics", newParentId: "b1" })
        .failures[0].reason,
    ).toMatch(/own subtree/);
    expect(
      moveDraftItem(makeForest(), { itemId: "goal-a", newParentId: "goal-b" })
        .failures[0].reason,
    ).toMatch(/top-level/);
  });
});

describe("deleteDraftItems", () => {
  it("splices nested items and turns root deletions into deletedGoalIds", () => {
    const result = deleteDraftItems(makeForest(), ["b1", "goal-b"]);
    expect(result.failures).toEqual([]);
    expect(result.deletedGoalIds).toEqual(["goal-b"]);
    expect(result.updatedRootIds).toEqual(["goal-a"]);
    expect(result.forest.goals).toHaveLength(1);
    const basics = result.forest.goals[0].children[1];
    expect(basics.children.map((c) => c.id)).toEqual(["b2"]);
  });

  it("tolerates ids already removed by an earlier deletion in the same call", () => {
    const result = deleteDraftItems(makeForest(), ["basics", "b1"]);
    expect(result.forest.goals[0].children.map((c) => c.id)).toEqual(["a1"]);
    expect(result.failures[0]).toMatchObject({ id: "b1" });
  });
});

describe("addDraftItems", () => {
  it("inserts normalized subtrees with fresh draft ids at the requested position", () => {
    const result = addDraftItems(makeForest(), {
      parentId: "goal-a",
      items: [
        {
          id: "should-be-discarded",
          title: "Listening practice",
          plannerType: "task",
          duration: 30,
          children: [{ title: "Find a podcast", plannerType: "task", duration: 10 }],
        },
      ],
      afterSiblingId: "a1",
    });
    expect(result.failures).toEqual([]);
    const children = result.forest.goals[0].children;
    expect(children.map((c) => c.title)).toEqual([
      "Install Anki",
      "Listening practice",
      "Basics",
    ]);
    // Supplied ids are discarded (no smuggled moves) and every added node
    // gets its own fresh draft id so the model can address it immediately.
    const added = children[1];
    expect(added.id).not.toBe("");
    expect(added.id).not.toBe("should-be-discarded");
    expect(added.children[0].title).toBe("Find a podcast");
    expect(added.children[0].id).not.toBe("");
    expect(added.children[0].id).not.toBe(added.id);
  });

  it("promotes a leaf task to a goal when it gains a child", () => {
    const result = addDraftItems(makeForest(), {
      parentId: "a1",
      items: [{ title: "sub", plannerType: "task", duration: 10 }],
    });
    expect(result.failures).toEqual([]);
    const a1 = result.forest.goals[0].children.find((c) => c.id === "a1")!;
    expect(a1.plannerType).toBe("goal");
  });

  it("rejects unknown parents and empty item lists", () => {
    expect(
      addDraftItems(makeForest(), { parentId: "nope", items: [{}] })
        .failures[0].reason,
    ).toBe("parent not found");
    expect(
      addDraftItems(makeForest(), { parentId: "goal-a", items: [] })
        .failures[0].reason,
    ).toBe("no valid items to add");
  });
});

describe("splitting via item ops", () => {
  it("sets, normalizes, and clears splitting on a leaf", () => {
    const enabled = updateDraftItems(
      makeForest(),
      [
        {
          id: "b1",
          splitting: { minMinutes: 30.9, maxMinutes: 120, maxMinutesPerDay: 10 },
        },
      ],
      VALID_CATEGORY_IDS,
    );
    expect(enabled.failures).toEqual([]);
    const b1 =
      enabled.forest.goals[0].children[1].children.find((c) => c.id === "b1")!;
    // Floored min, day cap raised to min.
    expect(b1.splitting).toEqual({
      minMinutes: 30,
      maxMinutes: 120,
      maxMinutesPerDay: 30,
      minSpacingMinutes: null,
    });

    const cleared = updateDraftItems(
      enabled.forest,
      [{ id: "b1", splitting: null }],
      VALID_CATEGORY_IDS,
    );
    expect(cleared.failures).toEqual([]);
    const clearedB1 =
      cleared.forest.goals[0].children[1].children.find((c) => c.id === "b1")!;
    expect(clearedB1.splitting).toBeNull();
  });

  it("rejects splitting on parents and invalid bounds", () => {
    const onParent = updateDraftItems(
      makeForest(),
      [{ id: "basics", splitting: { minMinutes: 30, maxMinutes: 60 } }],
      VALID_CATEGORY_IDS,
    );
    expect(onParent.failures[0].reason).toContain("leaf items only");

    const badBounds = updateDraftItems(
      makeForest(),
      [{ id: "b1", splitting: { minMinutes: 60, maxMinutes: 30 } }],
      VALID_CATEGORY_IDS,
    );
    expect(badBounds.failures[0].reason).toContain("minMinutes");
  });

  it("sets, floors, and clears the daily limit on a root goal", () => {
    const enabled = updateDraftItems(
      makeForest(),
      [{ id: "goal-a", maxMinutesPerDay: 90.9 }],
      VALID_CATEGORY_IDS,
    );
    expect(enabled.failures).toEqual([]);
    expect(enabled.forest.goals[0].maxMinutesPerDay).toBe(90);

    const cleared = updateDraftItems(
      enabled.forest,
      [{ id: "goal-a", maxMinutesPerDay: null }],
      VALID_CATEGORY_IDS,
    );
    expect(cleared.failures).toEqual([]);
    expect(cleared.forest.goals[0].maxMinutesPerDay).toBeNull();
  });

  it("rejects the daily limit on children, top-level tasks, and non-positive values", () => {
    const forest = makeForest();
    forest.goals.push(node({ id: "loose", title: "Call dentist" }));

    const onChild = updateDraftItems(
      forest,
      [{ id: "basics", maxMinutesPerDay: 60 }],
      VALID_CATEGORY_IDS,
    );
    expect(onChild.failures[0].reason).toContain("top-level goals only");

    const onTask = updateDraftItems(
      forest,
      [{ id: "loose", maxMinutesPerDay: 60 }],
      VALID_CATEGORY_IDS,
    );
    expect(onTask.failures[0].reason).toContain("top-level goals only");

    const nonPositive = updateDraftItems(
      forest,
      [{ id: "goal-a", maxMinutesPerDay: 0 }],
      VALID_CATEGORY_IDS,
    );
    expect(nonPositive.failures[0].reason).toContain("positive number");
  });

  it("sets, floors, and clears the gap between steps on parents at any depth", () => {
    const enabled = updateDraftItems(
      makeForest(),
      [
        { id: "goal-a", childGapMinutes: 15.7 },
        { id: "basics", childGapMinutes: 10 },
      ],
      VALID_CATEGORY_IDS,
    );
    expect(enabled.failures).toEqual([]);
    const goalA = enabled.forest.goals[0];
    expect(goalA.childGapMinutes).toBe(15);
    expect(
      goalA.children.find((c) => c.id === "basics")!.childGapMinutes,
    ).toBe(10);

    const cleared = updateDraftItems(
      enabled.forest,
      [{ id: "goal-a", childGapMinutes: null }],
      VALID_CATEGORY_IDS,
    );
    expect(cleared.failures).toEqual([]);
    expect(cleared.forest.goals[0].childGapMinutes).toBeNull();
  });

  it("rejects the gap between steps on items without subtasks and non-positive values", () => {
    const onLeaf = updateDraftItems(
      makeForest(),
      [{ id: "a1", childGapMinutes: 15 }],
      VALID_CATEGORY_IDS,
    );
    expect(onLeaf.failures[0].reason).toContain("subtasks only");

    const nonPositive = updateDraftItems(
      makeForest(),
      [{ id: "goal-a", childGapMinutes: 0 }],
      VALID_CATEGORY_IDS,
    );
    expect(nonPositive.failures[0].reason).toContain("positive number");
  });

  it("carries the gap between steps through add_items nodes that have children", () => {
    const result = addDraftItems(makeForest(), {
      parentId: "goal-a",
      items: [
        {
          title: "Grammar",
          plannerType: "goal",
          duration: 0,
          childGapMinutes: 20,
          children: [
            {
              title: "Verbs",
              plannerType: "task",
              duration: 30,
              childGapMinutes: 5,
              children: [],
            },
            { title: "Nouns", plannerType: "task", duration: 30, children: [] },
          ],
        },
      ],
    });
    expect(result.failures).toEqual([]);
    const added = result.forest.goals[0].children.find(
      (c) => c.title === "Grammar",
    )!;
    expect(added.childGapMinutes).toBe(20);
    expect(added.children[0].childGapMinutes).toBeNull();
  });

  it("carries splitting through add_items nodes", () => {
    const result = addDraftItems(makeForest(), {
      parentId: "goal-a",
      items: [
        {
          title: "Read the textbook",
          plannerType: "task",
          duration: 720,
          splitting: { minMinutes: 45, maxMinutes: 120, maxMinutesPerDay: null },
        },
      ],
    });
    expect(result.failures).toEqual([]);
    const added = result.forest.goals[0].children.find(
      (c) => c.title === "Read the textbook",
    )!;
    expect(added.splitting).toEqual({
      minMinutes: 45,
      maxMinutes: 120,
      maxMinutesPerDay: null,
      minSpacingMinutes: null,
    });
  });
});
