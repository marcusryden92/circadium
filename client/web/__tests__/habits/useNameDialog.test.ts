import { act, renderHook } from "@testing-library/react";
import { useNameDialog } from "@/app/(protected)/habits/_hooks/useNameDialog";

describe("useNameDialog", () => {
  it("only allows submitting a non-blank name", () => {
    const { result } = renderHook(() => useNameDialog());
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setName("   "));
    expect(result.current.canSubmit).toBe(false);

    act(() => result.current.setName(" Read "));
    expect(result.current.canSubmit).toBe(true);
  });

  it("runs the submit with the trimmed name and stays locked on success", async () => {
    const { result } = renderHook(() => useNameDialog());
    act(() => result.current.setName(" Read "));
    const run = jest.fn().mockResolvedValue(undefined);

    await act(() => result.current.submit(run));

    expect(run).toHaveBeenCalledWith("Read");
    expect(result.current.canSubmit).toBe(false);
  });

  it("unlocks again when the submit fails", async () => {
    const { result } = renderHook(() => useNameDialog());
    act(() => result.current.setName("Read"));

    await act(() =>
      result.current.submit(() => Promise.reject(new Error("nope"))),
    );

    expect(result.current.canSubmit).toBe(true);
  });

  it("does nothing for a blank name", async () => {
    const { result } = renderHook(() => useNameDialog());
    const run = jest.fn();

    await act(() => result.current.submit(run));

    expect(run).not.toHaveBeenCalled();
  });

  it("reset restores the name and clears saving", async () => {
    const { result } = renderHook(() => useNameDialog());
    act(() => result.current.setName("Read"));
    await act(() => result.current.submit(() => Promise.resolve()));

    act(() => result.current.reset("Write"));

    expect(result.current.name).toBe("Write");
    expect(result.current.canSubmit).toBe(true);
  });

  it("Enter submits only when allowed", () => {
    const { result } = renderHook(() => useNameDialog());
    const onSubmit = jest.fn();
    const preventDefault = jest.fn();
    const event = { key: "Enter", preventDefault } as never;

    result.current.onNameKeyDown(onSubmit)(event);
    expect(onSubmit).not.toHaveBeenCalled();

    act(() => result.current.setName("Read"));
    result.current.onNameKeyDown(onSubmit)(event);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });
});
