import { act, renderHook, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { useCalendarBootstrap } from "@/calendar/useCalendarBootstrap";
import type { Services } from "@/session/services";
import { SessionProvider } from "@/session/SessionProvider";

function setup(apiRequest: jest.Mock) {
  const services = {
    apiRequest,
    session: { restore: () => Promise.resolve() },
  } as unknown as Services;
  return renderHook(() => useCalendarBootstrap(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <SessionProvider services={services}>{children}</SessionProvider>
    ),
  });
}

it("reads the bootstrap as the signed-in user", async () => {
  const apiRequest = jest.fn().mockResolvedValue({ dataVersion: 3 });
  const { result } = await setup(apiRequest);
  await waitFor(() => expect(result.current.data).toEqual({ dataVersion: 3 }));
  expect(result.current).toMatchObject({ loading: false, failed: false });
  expect(apiRequest.mock.calls[0][0]).toBe("/calendar/bootstrap");
});

it("keeps the last answer when a reload fails", async () => {
  const apiRequest = jest
    .fn()
    .mockResolvedValueOnce({ dataVersion: 3 })
    .mockRejectedValueOnce(new Error("offline"));
  const { result } = await setup(apiRequest);
  await waitFor(() => expect(result.current.data).not.toBeNull());
  await act(() => result.current.refetch());
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.data).toEqual({ dataVersion: 3 });
});

it("aborts the request when the screens go away", async () => {
  const apiRequest = jest.fn().mockReturnValue(new Promise(() => undefined));
  const { unmount } = await setup(apiRequest);
  const { signal } = apiRequest.mock.calls[0][1] as { signal: AbortSignal };
  await unmount();
  expect(signal.aborted).toBe(true);
});
