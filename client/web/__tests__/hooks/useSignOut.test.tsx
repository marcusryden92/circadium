import { act, renderHook } from "@testing-library/react";
import { useDispatch } from "react-redux";

import { useSignOut } from "@/hooks/useSignOut";
import { ApiError } from "@/lib/api/client";
import { signOut } from "@/lib/session/signOut";
import { pushToast } from "@circadium/shared/state/slices/toastSlice";

jest.mock("react-redux", () => ({ useDispatch: jest.fn() }));
jest.mock("../../lib/session/signOut", () => ({ signOut: jest.fn() }));
jest.mock("../../lib/session/SessionProvider", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "user-1" } } }),
}));

const signOutMock = signOut as jest.MockedFunction<typeof signOut>;
const dispatch = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  (useDispatch as unknown as jest.Mock).mockReturnValue(dispatch);
});

describe("useSignOut", () => {
  it("signs out and names the account whose device data to clear", async () => {
    signOutMock.mockResolvedValue(undefined);
    const { result } = renderHook(() => useSignOut());

    await act(async () => {
      result.current();
      await Promise.resolve();
    });

    expect(signOutMock).toHaveBeenCalledTimes(1);
    expect(signOutMock).toHaveBeenCalledWith({ userId: "user-1" });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("says the user is still signed in when the server cannot be reached", async () => {
    signOutMock.mockRejectedValue(new ApiError({ status: 0, message: "offline" }));
    const { result } = renderHook(() => useSignOut());

    await act(async () => {
      result.current();
      await Promise.resolve();
    });

    expect(dispatch).toHaveBeenCalledWith({
      type: pushToast.type,
      payload: {
        id: expect.any(String),
        text: "You are still signed in. Could not reach the server. Check your connection and try again.",
      },
    });
  });

  it("ignores a second click while the first sign-out is out, and allows a retry after a failure", async () => {
    let fail: (error: unknown) => void = () => {};
    signOutMock.mockReturnValueOnce(new Promise((_, reject) => (fail = reject)));
    const { result } = renderHook(() => useSignOut());

    act(() => {
      result.current();
      result.current();
    });
    expect(signOutMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      fail(new ApiError({ status: 503, message: "down" }));
      await Promise.resolve();
    });
    signOutMock.mockResolvedValue(undefined);
    await act(async () => {
      result.current();
      await Promise.resolve();
    });

    expect(signOutMock).toHaveBeenCalledTimes(2);
  });
});
