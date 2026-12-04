import type { Category, Queue } from "../../../contracts";
import { compareBySortOrder } from "../../../domain/queue-handlers/sortOrderKeys";
import { queueAccentColor } from "../../../domain/queue-handlers/queueLookups";

const row = (id: string, sortOrder: number, createdAt: string) => ({
  id,
  sortOrder,
  createdAt,
});

describe("compareBySortOrder", () => {
  it("orders by sortOrder, then createdAt, then id", () => {
    const rows = [
      row("d", 2, "2026-01-01"),
      row("c", 1, "2026-01-02"),
      row("b", 1, "2026-01-01"),
      row("a", 1, "2026-01-01"),
    ];
    expect([...rows].sort(compareBySortOrder).map((r) => r.id)).toEqual([
      "a",
      "b",
      "c",
      "d",
    ]);
  });
});

describe("queueAccentColor", () => {
  const categories = new Map<string, Category>([
    ["c1", { id: "c1", color: "#111111" } as Category],
    ["c2", { id: "c2", color: null } as unknown as Category],
  ]);
  const queue = (color: string | null, categoryId: string | null) =>
    ({ color, categoryId }) as Queue;

  it("prefers the queue's own color", () => {
    expect(queueAccentColor(queue("#222222", "c1"), categories)).toBe(
      "#222222",
    );
  });

  it("falls back to the category color", () => {
    expect(queueAccentColor(queue(null, "c1"), categories)).toBe("#111111");
  });

  it("returns null when nothing supplies a color", () => {
    expect(queueAccentColor(queue(null, "c2"), categories)).toBeNull();
    expect(queueAccentColor(queue(null, null), categories)).toBeNull();
  });

  it("lets the caller supply the last fallback", () => {
    expect(
      queueAccentColor(queue(null, "c2"), categories, (c) =>
        c ? "category" : "none",
      ),
    ).toBe("category");
    expect(
      queueAccentColor(queue(null, null), categories, (c) =>
        c ? "category" : "none",
      ),
    ).toBe("none");
  });
});
