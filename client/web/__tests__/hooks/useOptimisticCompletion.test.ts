import { act, renderHook } from "@testing-library/react";

import { useOptimisticCompletion } from "@/components/events/EventContent/_hooks/useOptimisticCompletion";

type Props = { id: string; completed: boolean; calendar: object };

function setup(initial: Props) {
  return renderHook(
    ({ id, completed, calendar }: Props) =>
      useOptimisticCompletion(id, completed, calendar),
    { initialProps: initial },
  );
}

describe("useOptimisticCompletion", () => {
  it("shows a click at once and holds it until the data confirms it", () => {
    const calendar = {};
    const hook = setup({ id: "task-1", completed: false, calendar });
    act(() => hook.result.current.setOptimisticCompleted(true));
    expect(hook.result.current.isCompleted).toBe(true);

    hook.rerender({ id: "task-1", completed: false, calendar: {} });
    expect(hook.result.current.isCompleted).toBe(true);

    hook.rerender({ id: "task-1", completed: true, calendar: {} });
    expect(hook.result.current.isCompleted).toBe(true);
  });

  // Completing the first chunk: the run that confirms it renumbers the next
  // chunk to the same id, so the same tile instance now draws that chunk.
  it("does not pass a completed chunk's state to the chunk that takes its id", () => {
    const before = {};
    const hook = setup({ id: "task-1|chunk:0", completed: false, calendar: before });
    act(() => hook.result.current.setOptimisticCompleted(true));
    expect(hook.result.current.isCompleted).toBe(true);

    hook.rerender({ id: "task-1|chunk:0", completed: false, calendar: {} });
    expect(hook.result.current.isCompleted).toBe(false);
  });

  it("holds a chunk's click while the confirming run is still out", () => {
    const calendar = {};
    const hook = setup({ id: "task-1|chunk:0", completed: false, calendar });
    act(() => hook.result.current.setOptimisticCompleted(true));
    hook.rerender({ id: "task-1|chunk:0", completed: false, calendar });
    expect(hook.result.current.isCompleted).toBe(true);
  });

  it("drops the override when the instance renders a different event", () => {
    const calendar = {};
    const hook = setup({ id: "task-1", completed: false, calendar });
    act(() => hook.result.current.setOptimisticCompleted(true));
    hook.rerender({ id: "task-2", completed: false, calendar });
    expect(hook.result.current.isCompleted).toBe(false);
  });
});
