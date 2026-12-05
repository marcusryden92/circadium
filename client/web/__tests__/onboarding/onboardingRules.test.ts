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
  incompleteLabel,
  incompleteRowsMessage,
  isIncomplete,
} from "@/app/(protected)/onboarding/_lib/locationRowRules";
import {
  patchRowByKey,
  rowFromLocation,
  type LocationRow,
} from "@/app/(protected)/onboarding/_components/LocationRows";
import { migrateProgress } from "@/app/(protected)/onboarding/_lib/onboardingProgress";
import type { Category } from "@/types/prisma";

// LocationRows renders through the design system and the Places hooks; only
// its pure row helpers are exercised here.
jest.mock("../../components/ui", () => ({ Input: () => null }));
jest.mock("../../hooks/usePlaceSearch", () => ({ usePlaceSearch: jest.fn() }));
jest.mock("../../components/locations/PredictionsList", () => ({
  usePredictionsList: jest.fn(),
}));

function category(id: string, name: string, parentId: string | null): Category {
  return { id, name, parentId } as Category;
}

function row(overrides: Partial<LocationRow> = {}): LocationRow {
  return {
    key: "k",
    name: "",
    query: "",
    selected: null,
    createdId: null,
    ...overrides,
  };
}

const prediction = {
  placeId: "p1",
  description: "1 Main St",
  mainText: "1 Main St",
  secondaryText: "",
};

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
      exercise: null,
      morning: null,
      evening: null,
    });
  });

  it("maps every enabled section", () => {
    const form = weekFormFromState(
      {
        ...DEFAULT_WEEK,
        workEnabled: true,
        workLocationId: "work-1",
        exerciseEnabled: true,
        morningEnabled: true,
        eveningEnabled: true,
      },
      null,
    );
    expect(form.sleep?.locationId).toBeNull();
    expect(form.work).toEqual({
      start: "09:00",
      end: "17:00",
      days: [1, 2, 3, 4, 5],
      locationId: "work-1",
    });
    expect(form.exercise).toEqual({
      start: "18:00",
      end: "19:00",
      days: [1, 3, 5],
    });
    expect(form.morning).toEqual({
      start: "07:00",
      end: "07:30",
      locationId: null,
    });
    expect(form.evening).toEqual({
      start: "21:30",
      end: "22:00",
      locationId: null,
    });
  });
});

describe("location rows", () => {
  it("builds a created row without a session token", () => {
    const built = rowFromLocation({ id: "l1", name: "Gym", address: "2 Elm" });
    expect(built).toMatchObject({
      name: "Gym",
      query: "2 Elm",
      selected: null,
      createdId: "l1",
    });
    expect(built.sessionToken).toBeUndefined();
  });

  it("patches only the row with the key", () => {
    const rows = [row({ key: "a" }), row({ key: "b" })];
    const next = patchRowByKey(rows, "b", { createdId: "x" });
    expect(next[0]).toBe(rows[0]);
    expect(next[1].createdId).toBe("x");
    expect(patchRowByKey(rows, "missing", { name: "n" })).toEqual(rows);
  });

  it("flags a started row that cannot be created", () => {
    expect(isIncomplete(row())).toBe(false);
    expect(isIncomplete(row({ query: "somewhere" }))).toBe(true);
    expect(isIncomplete(row({ name: "Home", selected: prediction }))).toBe(
      false,
    );
    expect(isIncomplete(row({ selected: prediction }))).toBe(true);
    expect(isIncomplete(row({ query: "x", createdId: "l1" }))).toBe(false);
  });

  it("labels an incomplete row by name, else by a shortened address", () => {
    expect(incompleteLabel(row({ name: " Home " }))).toBe("Home");
    expect(incompleteLabel(row({ query: "short" }))).toBe("short");
    expect(incompleteLabel(row({ query: "a".repeat(50) }))).toBe(
      `${"a".repeat(40)}…`,
    );
  });

  it("builds the blocking message", () => {
    expect(incompleteRowsMessage([row()])).toBeNull();
    expect(incompleteRowsMessage([row({ name: "Home", query: "x" })])).toMatch(
      /^Home needs both/,
    );
    expect(
      incompleteRowsMessage([
        row({ name: "A", query: "x" }),
        row({ name: "B", query: "y" }),
      ]),
    ).toMatch(/^A, B need both/);
  });
});
