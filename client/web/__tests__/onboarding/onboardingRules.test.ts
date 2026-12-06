import {
  findByName,
  findChildCategoryIndex,
  findTopLevelCategoryIndex,
  normalizeName,
  sameName,
} from "@/app/(protected)/onboarding/_lib/nameMatching";
import {
  fromCommittedMap,
  MAX_STARRED,
  snapshotDump,
  toCommittedMap,
  toggleStar,
  type DumpItem,
} from "@/app/(protected)/onboarding/_lib/brainDumpRows";
import {
  DEFAULT_WEEK,
  weekFormFromState,
} from "@/app/(protected)/onboarding/_lib/weekTemplates";
import {
  migrateProgress,
  toWeekState,
} from "@/app/(protected)/onboarding/_lib/onboardingProgress";
import {
  nextStepIndex,
  prevStepIndex,
  STEP,
  stepIndexFromV4,
  stepIndexFromV5,
  stepIndexFromV6,
  TOTAL_STEPS,
} from "@/app/(protected)/onboarding/_lib/onboardingSteps";
import type { Category } from "@/types/prisma";

function category(id: string, name: string, parentId: string | null): Category {
  return { id, name, parentId } as Category;
}

describe("name matching", () => {
  it("normalizes by trimming and lower-casing", () => {
    expect(normalizeName("  Self ")).toBe("self");
    expect(sameName(" Self", "self  ")).toBe(true);
    expect(sameName("Self", "Selfie")).toBe(false);
  });

  it("finds an item by normalized name", () => {
    const items = [
      { name: "Home", id: 1 },
      { name: " Work ", id: 2 },
    ];
    expect(findByName(items, "work")?.id).toBe(2);
    expect(findByName(items, "gym")).toBeUndefined();
  });

  it("finds top-level and child categories by name", () => {
    const cats = [
      category("a", "Professional", null),
      category("b", " work", "a"),
      category("c", "Work", null),
    ];
    expect(findTopLevelCategoryIndex(cats, "professional")).toBe(0);
    expect(findTopLevelCategoryIndex(cats, "Work")).toBe(2);
    expect(findChildCategoryIndex(cats, "a", "Work")).toBe(1);
    expect(findChildCategoryIndex(cats, "c", "Work")).toBe(-1);
  });
});

describe("committed dump conversions", () => {
  const items: DumpItem[] = [
    { id: "1", title: "  call mum ", type: "task", starred: false },
    { id: "2", title: "move", type: "goal", starred: false },
  ];

  it("snapshots trimmed titles", () => {
    expect(snapshotDump(items)).toEqual([
      { id: "1", title: "call mum", type: "task", starred: false },
      { id: "2", title: "move", type: "goal", starred: false },
    ]);
  });

  it("round-trips through the map form", () => {
    const stored = snapshotDump(items);
    const map = toCommittedMap(stored);
    expect(map.get("1")).toEqual({ title: "call mum", type: "task", starred: false });
    expect(fromCommittedMap(map)).toEqual(stored);
  });

  it("rebuilds a v2 snapshot from the committed ids", () => {
    const migrated = migrateProgress({
      version: 2,
      stepIndex: 4,
      dumpItems: items,
      dumpCommittedIds: ["1"],
    });
    expect(migrated?.dumpCommitted).toEqual([
      { id: "1", title: "call mum", type: "task", starred: false },
    ]);
  });

  it("drops malformed committed entries", () => {
    const migrated = migrateProgress({
      version: 3,
      stepIndex: 4,
      dumpItems: [],
      dumpCommitted: [
        { id: "1", title: "ok", type: "task", starred: false },
        { id: "", title: "no id", type: "task", starred: false },
        { id: "2", title: "bad type", type: "habit" },
        null,
      ],
    });
    expect(migrated?.dumpCommitted).toEqual([
      { id: "1", title: "ok", type: "task", starred: false },
    ]);
  });
});

describe("toggleStar", () => {
  const jot = (id: string, starred = false): DumpItem => ({
    id,
    title: id,
    type: "task",
    starred,
  });

  it("stars and unstars one jot", () => {
    const items = [jot("a"), jot("b")];
    const starred = toggleStar(items, "a");
    expect(starred.map((it) => it.starred)).toEqual([true, false]);
    expect(toggleStar(starred, "a").map((it) => it.starred)).toEqual([
      false,
      false,
    ]);
  });

  it("refuses a fourth star but still lets one be removed", () => {
    const items = [jot("a", true), jot("b", true), jot("c", true), jot("d")];
    expect(MAX_STARRED).toBe(3);
    expect(toggleStar(items, "d")).toBe(items);
    expect(toggleStar(items, "b").filter((it) => it.starred)).toHaveLength(2);
  });

  it("ignores an unknown id", () => {
    const items = [jot("a")];
    expect(toggleStar(items, "zzz")).toBe(items);
  });
});

describe("weekFormFromState", () => {
  it("maps the default week: sleep only, at the home location", () => {
    expect(weekFormFromState(DEFAULT_WEEK, "home-1")).toEqual({
      sleep: { start: "22:00", end: "07:00", locationId: "home-1" },
      work: null,
    });
  });

  it("maps enabled work hours with their location", () => {
    const form = weekFormFromState(
      { ...DEFAULT_WEEK, workEnabled: true, workLocationId: "work-1" },
      null,
    );
    expect(form.sleep?.locationId).toBeNull();
    expect(form.work).toEqual({
      start: "09:00",
      end: "17:00",
      days: [1, 2, 3, 4, 5],
      locationId: "work-1",
    });
  });

  it("maps a disabled sleep section to null", () => {
    expect(
      weekFormFromState({ ...DEFAULT_WEEK, sleepEnabled: false }, "home-1"),
    ).toEqual({ sleep: null, work: null });
  });
});

describe("toWeekState", () => {
  it("keeps the sleep and work fields and drops a v4 snapshot's routines", () => {
    const v4Week = {
      ...DEFAULT_WEEK,
      workEnabled: true,
      exerciseEnabled: true,
      exerciseStart: "18:00",
      exerciseEnd: "19:00",
      exerciseDays: [1, 3, 5],
      morningEnabled: false,
      morningStart: "07:00",
      morningEnd: "07:30",
    };
    expect(toWeekState(v4Week)).toEqual({ ...DEFAULT_WEEK, workEnabled: true });
  });

  it("rejects a snapshot with a malformed sleep or work field", () => {
    expect(toWeekState({ ...DEFAULT_WEEK, sleepEnd: "7am" })).toBeNull();
    expect(toWeekState({ ...DEFAULT_WEEK, workDays: [1, 9] })).toBeNull();
    expect(toWeekState({ ...DEFAULT_WEEK, workLocationId: 3 })).toBeNull();
    expect(toWeekState(null)).toBeNull();
  });
});

describe("step order", () => {
  it("passes over the priorities step when there is nothing to star", () => {
    expect(nextStepIndex(STEP.capture, true)).toBe(STEP.priorities);
    expect(nextStepIndex(STEP.capture, false)).toBe(STEP.rhythm);
    expect(prevStepIndex(STEP.rhythm, true)).toBe(STEP.priorities);
    expect(prevStepIndex(STEP.rhythm, false)).toBe(STEP.capture);
  });

  it("walks the rest in order and stops at both ends", () => {
    expect(nextStepIndex(STEP.priorities, true)).toBe(STEP.rhythm);
    expect(nextStepIndex(STEP.rhythm, false)).toBe(STEP.calendars);
    expect(nextStepIndex(STEP.calendars, false)).toBe(STEP.assistant);
    expect(nextStepIndex(STEP.assistant, false)).toBe(STEP.reveal);
    expect(nextStepIndex(STEP.reveal, true)).toBe(STEP.reveal);
    expect(prevStepIndex(STEP.reveal, false)).toBe(STEP.assistant);
    expect(prevStepIndex(STEP.assistant, false)).toBe(STEP.calendars);
    expect(prevStepIndex(STEP.calendars, false)).toBe(STEP.rhythm);
    expect(prevStepIndex(STEP.capture, true)).toBe(STEP.capture);
    expect(TOTAL_STEPS).toBe(6);
  });

  it("resumes a six-step session on capture, or on the rhythm step from its AI step", () => {
    for (const v4Index of [0, 1, 2, 3, 4]) {
      expect(stepIndexFromV4(v4Index)).toBe(STEP.capture);
    }
    expect(stepIndexFromV4(5)).toBe(STEP.rhythm);
  });

  it("maps the five-step order onto the new one", () => {
    expect([0, 1, 2, 3, 4].map(stepIndexFromV5)).toEqual([
      STEP.capture,
      STEP.priorities,
      STEP.rhythm,
      STEP.rhythm,
      STEP.reveal,
    ]);
  });
});

describe("step order from version 6", () => {
  it("keeps the assistant and reveal steps where they were", () => {
    expect([0, 1, 2, 3, 4].map(stepIndexFromV6)).toEqual([
      STEP.capture,
      STEP.priorities,
      STEP.rhythm,
      STEP.assistant,
      STEP.reveal,
    ]);
  });
});
