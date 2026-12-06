import { act, renderHook } from "@testing-library/react";

import { useServerAction } from "@/hooks/useServerAction";
import { ApiError } from "@/lib/api/client";

jest.mock("../../lib/session/refresh", () => ({
  ensureFreshSession: jest.fn().mockResolvedValue(true),
}));

describe("useServerAction", () => {
  it("resolves with the action's result and leaves the status alone", async () => {
    const { result } = renderHook(() =>
      useServerAction((n: number) => Promise.resolve(n * 2)),
    );

    let value: number | undefined;
    await act(async () => {
      value = await result.current.run(21);
    });

    expect(value).toBe(42);
    expect(result.current.status).toBeNull();
  });

  it.each([
    [new ApiError({ status: 403, message: "Incorrect password." }), "Incorrect password."],
    [
      new ApiError({ status: 503, message: "upstream timed out" }),
      "Something went wrong on our side. Try again in a moment.",
    ],
    [new TypeError("Failed to fetch"), "Something went wrong. Try again."],
  ])("words a throw through describeApiError: %p", async (error, text) => {
    const { result } = renderHook(() => useServerAction(() => Promise.reject(error)));

    let value: unknown = "unset";
    await act(async () => {
      value = await result.current.run();
    });

    expect(value).toBeUndefined();
    expect(result.current.status).toEqual({ tone: "error", text });
  });

  it("runReporting shows the sentence the action resolves with", async () => {
    const { result } = renderHook(() => useServerAction(() => Promise.resolve("Saved.")));

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.runReporting();
    });

    expect(ok).toBe(true);
    expect(result.current.status).toEqual({ tone: "success", text: "Saved." });
  });

  it("runReporting reports a throw as a failure", async () => {
    const { result } = renderHook(() =>
      useServerAction(
        (): Promise<string> =>
          Promise.reject(new ApiError({ status: 409, message: "That email is taken." })),
      ),
    );

    let ok: boolean | undefined;
    await act(async () => {
      ok = await result.current.runReporting();
    });

    expect(ok).toBe(false);
    expect(result.current.status).toEqual({ tone: "error", text: "That email is taken." });
  });
});
