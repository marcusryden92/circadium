import { act, renderHook } from "@testing-library/react";

import { useFlashAction } from "@/app/(protected)/dashboard/_hooks/useFlashAction";

describe("useFlashAction", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("flashes a row, then clears it and runs the action", () => {
    const action = jest.fn();
    const { result } = renderHook(() => useFlashAction(500));

    act(() => result.current.run("a", "success", action));
    expect(result.current.toneFor("a")).toBe("success");
    expect(action).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(result.current.toneFor("a")).toBeNull();
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("ignores a second click on the row that is already flashing", () => {
    const action = jest.fn();
    const { result } = renderHook(() => useFlashAction(500));

    act(() => result.current.run("a", "success", action));
    act(() => result.current.run("a", "success", action));
    act(() => {
      jest.advanceTimersByTime(500);
    });
    expect(action).toHaveBeenCalledTimes(1);
  });

  it("keeps the second row flashing for its full duration", () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result } = renderHook(() => useFlashAction(500));

    act(() => result.current.run("a", "success", first));
    act(() => {
      jest.advanceTimersByTime(300);
    });
    act(() => result.current.run("b", "info", second));

    act(() => {
      jest.advanceTimersByTime(300);
    });
    expect(result.current.toneFor("b")).toBe("info");
    expect(first).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(200);
    });
    expect(result.current.toneFor("b")).toBeNull();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("drops the pending timer on unmount", () => {
    const action = jest.fn();
    const { result, unmount } = renderHook(() => useFlashAction(500));

    act(() => result.current.run("a", "success", action));
    unmount();
    act(() => {
      jest.advanceTimersByTime(1000);
    });
    expect(action).not.toHaveBeenCalled();
  });
});
