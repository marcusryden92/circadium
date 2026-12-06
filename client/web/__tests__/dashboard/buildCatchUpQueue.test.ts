import {
  buildCatchUpQueue,
  catchUpPosition,
} from "@/app/(protected)/dashboard/_data/buildCatchUpQueue";
import { uncompletedAgeLabel } from "@/app/(protected)/dashboard/_data/uncompletedLabels";
import type { UncompletedItem } from "@/app/(protected)/dashboard/_data/types";

function item(id: string): UncompletedItem {
  return {
    id,
    plannerId: id,
    eventId: id,
    title: id,
    scheduledStart: new Date(2026, 0, 1, 9),
    scheduledEnd: new Date(2026, 0, 1, 10),
    daysAgo: 9,
    kind: "task",
  };
}

describe("buildCatchUpQueue", () => {
  it("fixes the row order at open", () => {
    expect(buildCatchUpQueue([item("a"), item("b"), item("c")])).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});

describe("catchUpPosition", () => {
  const queue = ["a", "b", "c", "d"];

  it("starts on the first card", () => {
    const live = queue.map(item);
    expect(catchUpPosition(queue, live)).toMatchObject({
      index: 1,
      total: 4,
      current: { id: "a" },
    });
  });

  it("moves on as rows leave the live list and keeps the total", () => {
    const live = ["c", "d"].map(item);
    expect(catchUpPosition(queue, live)).toMatchObject({
      index: 3,
      total: 4,
      current: { id: "c" },
    });
  });

  it("skips a row answered elsewhere in the middle", () => {
    const live = ["a", "c", "d"].map(item);
    const afterA = catchUpPosition(queue, live.slice(1));
    expect(afterA.current?.id).toBe("c");
    expect(afterA.index).toBe(3);
  });

  it("ignores rows that appeared after the queue was fixed", () => {
    const live = ["z", "d"].map(item);
    expect(catchUpPosition(queue, live).current?.id).toBe("d");
  });

  it("has no card once every row is answered", () => {
    expect(catchUpPosition(queue, [])).toEqual({
      current: null,
      index: 4,
      total: 4,
    });
    expect(catchUpPosition([], [])).toEqual({
      current: null,
      index: 0,
      total: 0,
    });
  });
});

describe("uncompletedAgeLabel", () => {
  it("is neutral", () => {
    expect(uncompletedAgeLabel(0)).toBe("today");
    expect(uncompletedAgeLabel(3)).toBe("3d ago");
    expect(uncompletedAgeLabel(1)).toBe("1d ago");
  });
});
