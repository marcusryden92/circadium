import { rowInsertIndex } from "@/components/draggable/_hooks/useRowDragReorder";

const ids = ["a", "b", "c", "d"];

describe("rowInsertIndex", () => {
  it("drops before a target below the source, counted without the source", () => {
    expect(rowInsertIndex(ids, "a", "c", "before")).toBe(1);
  });

  it("drops after a target below the source", () => {
    expect(rowInsertIndex(ids, "a", "c", "after")).toBe(2);
  });

  it("drops before and after a target above the source", () => {
    expect(rowInsertIndex(ids, "d", "b", "before")).toBe(1);
    expect(rowInsertIndex(ids, "d", "b", "after")).toBe(2);
  });

  it("returns null for the source itself or ids that are not in the order", () => {
    expect(rowInsertIndex(ids, "b", "b", "before")).toBeNull();
    expect(rowInsertIndex(ids, "x", "b", "before")).toBeNull();
    expect(rowInsertIndex(ids, "a", "x", "after")).toBeNull();
  });
});
