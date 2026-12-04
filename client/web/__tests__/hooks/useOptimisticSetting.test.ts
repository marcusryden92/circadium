import { act, renderHook } from "@testing-library/react";

import { useOptimisticSetting } from "@/hooks/useOptimisticSetting";

jest.mock("../../lib/session/refresh", () => ({
  ensureFreshSession: jest.fn().mockResolvedValue(true),
}));

describe("useOptimisticSetting", () => {
  it("applies the new value, saves it and reports success", async () => {
    const apply = jest.fn();
    const save = jest.fn().mockResolvedValue(undefined);
    const { result } = renderHook(() =>
      useOptimisticSetting({ value: 1, apply, save, successMessage: "Saved." }),
    );

    await act(async () => {
      await result.current.change(2);
    });

    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledWith(2);
    expect(save).toHaveBeenCalledWith(2);
    expect(result.current.status).toEqual({ tone: "success", text: "Saved." });
  });

  it("restores the previous value and keeps the error when the save fails", async () => {
    const apply = jest.fn();
    const save = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    const { result } = renderHook(() =>
      useOptimisticSetting({ value: 1, apply, save }),
    );

    await act(async () => {
      await result.current.change(2);
    });

    expect(apply).toHaveBeenNthCalledWith(1, 2);
    expect(apply).toHaveBeenNthCalledWith(2, 1);
    expect(result.current.status).toEqual({
      tone: "error",
      text: "Something went wrong. Try again.",
    });
  });

  it("does nothing when the value is unchanged", async () => {
    const apply = jest.fn();
    const save = jest.fn();
    const { result } = renderHook(() =>
      useOptimisticSetting({ value: 1, apply, save }),
    );

    await act(async () => {
      await result.current.change(1);
    });

    expect(apply).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});
