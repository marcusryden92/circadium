jest.mock("../../lib/theme", () => ({
  vars: {
    status: { error: "E", warning: "W", success: "S", info: "I" },
  },
}));

import { engineSummaryCounts, toneColor } from "@/utils/engineTones";

const planned = (id: string) => ({
  id,
  extendedProps: { eventType: "planner" },
});
const other = (id: string) => ({
  id,
  extendedProps: { eventType: "category" },
});

describe("engineSummaryCounts", () => {
  const messages = [
    { tone: "fail" as const },
    { tone: "fail" as const },
    { tone: "warn" as const },
    { tone: "info" as const },
    { tone: "done" as const },
  ];

  it("counts fail and warn tones", () => {
    const counts = engineSummaryCounts(messages, []);
    expect(counts.failCount).toBe(2);
    expect(counts.warnCount).toBe(1);
  });

  it("counts every placed planner event without a subtree", () => {
    const events = [planned("a"), planned("b"), other("c"), { id: "d" }];
    expect(engineSummaryCounts([], events).placedCount).toBe(2);
  });

  it("counts only placed events in the item subtree", () => {
    const events = [planned("a"), planned("b"), planned("c"), other("a")];
    const counts = engineSummaryCounts([], events, new Set(["a", "c"]));
    expect(counts.placedCount).toBe(2);
  });

  it("resolves chunk and occurrence event ids to their planner row", () => {
    const events = [
      planned("a|2026-01-01"),
      planned("b|chunk:1"),
    ];
    const counts = engineSummaryCounts([], events, new Set(["a"]));
    expect(counts.placedCount).toBe(1);
  });

  it("counts nothing for an empty subtree", () => {
    expect(
      engineSummaryCounts([], [planned("a")], new Set()).placedCount,
    ).toBe(0);
  });
});

describe("toneColor", () => {
  it("maps each tone to a status color", () => {
    expect(toneColor("fail")).toBe("E");
    expect(toneColor("warn")).toBe("W");
    expect(toneColor("done")).toBe("S");
    expect(toneColor("info")).toBe("I");
  });
});
