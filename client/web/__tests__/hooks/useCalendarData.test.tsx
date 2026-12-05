import React from "react";
import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { makeStore } from "@circadium/shared/state/store";
import {
  hydrateSource,
  upsertCategory,
} from "@circadium/shared/state/slices/calendarSourceSlice";
import type { Category, Planner } from "@/types/prisma";
import { useAllPlanner, usePlanner } from "@/hooks/useCalendarData";

function row(id: string, overrides: Partial<Planner> = {}): Planner {
  return {
    id,
    title: id,
    parentId: null,
    plannerType: "task",
    isTriaged: true,
    sortOrder: 0,
    ...overrides,
  } as Planner;
}

function setup(planner: Planner[]) {
  const store = makeStore();
  store.dispatch(
    hydrateSource({
      planner,
      template: [],
      categories: [],
      queues: [],
      dependencies: [],
    }),
  );
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );
  const hook = renderHook(
    () => ({ active: usePlanner(), all: useAllPlanner() }),
    { wrapper },
  );
  return { store, hook };
}

describe("usePlanner and useAllPlanner", () => {
  it("shows active rows only, while the full read keeps every row", () => {
    const { hook } = setup([
      row("a"),
      row("paused", { lifecycleState: "PAUSED" }),
      row("trashed", { lifecycleState: "TRASHED" }),
      row("b", { lifecycleState: "ACTIVE" }),
    ]);
    expect(hook.result.current.active.map((p) => p.id)).toEqual(["a", "b"]);
    expect(hook.result.current.all.map((p) => p.id)).toEqual([
      "a",
      "paused",
      "trashed",
      "b",
    ]);
  });

  it("hands back the same active array until the store's planner changes", () => {
    const { store, hook } = setup([
      row("a"),
      row("paused", { lifecycleState: "PAUSED" }),
    ]);
    const first = hook.result.current.active;
    hook.rerender();
    expect(hook.result.current.active).toBe(first);
    act(() => {
      store.dispatch(upsertCategory({ id: "c", timeSlots: [] } as unknown as Category));
    });
    expect(hook.result.current.active).toBe(first);
  });

  it("is the store array itself when every row is active", () => {
    const { hook } = setup([row("a"), row("b")]);
    expect(hook.result.current.active).toBe(hook.result.current.all);
  });
});
