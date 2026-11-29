import { act, renderHook, waitFor } from "@testing-library/react-native";
import { useEffect, type ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";
import {
  CalendarDataProvider,
  useCalendarLoad,
  useCalendarSource,
  type CalendarSource,
} from "@/calendar/useCalendarSource";
import type { Services } from "@/session/services";
import { SessionProvider } from "@/session/SessionProvider";
import {
  bootstrap,
  externalData,
  plannerRow,
} from "../support/calendarFixtures";
import { createHarness, deferred, json, offline } from "../support/harness";

const at = (hour: number) => new Date(2026, 5, 8, hour);
const payload = (title: string) =>
  bootstrap({ calendar: [plannerRow(title, at(9), at(10))] });
const BOOTSTRAP = "/calendar/bootstrap";
const EXTERNAL = "/external-calendars";

let signOut: (() => Promise<unknown>) | undefined;
let appState: ((next: AppStateStatus) => void)[];

beforeEach(() => {
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    appState.push(listener);
    return { remove: jest.fn() };
  });
});
afterEach(async () => {
  // The session holds a refresh timer while signed in.
  await signOut?.();
  signOut = undefined;
  jest.restoreAllMocks();
});

async function setup() {
  const harness = createHarness();
  harness.on(BOOTSTRAP, () => json(200, payload("first")));
  harness.on(EXTERNAL, () => json(200, externalData(at(10), at(11))));
  await harness.signIn();
  signOut = () => harness.session.signOut();
  // The provider restores on mount; the harness is already signed in.
  const session = { ...harness.session, restore: () => Promise.resolve() };
  const services = { ...harness, session } as unknown as Services;
  const held: { source: CalendarSource | null } = { source: null };
  function Reader() {
    const source = useCalendarSource();
    useEffect(() => {
      held.source = source;
    });
    return null;
  }
  function WhenReady() {
    return useCalendarLoad().ready ? <Reader /> : null;
  }
  const wrapper = ({ children }: { children: ReactNode }) => (
    <SessionProvider services={services}>
      <CalendarDataProvider>
        {children}
        <WhenReady />
      </CalendarDataProvider>
    </SessionProvider>
  );
  return { harness, held, wrapper };
}

async function render(wrapper: Awaited<ReturnType<typeof setup>>["wrapper"]) {
  return renderHook(useCalendarLoad, { wrapper });
}

it("reads the calendar and the imported calendars as the signed-in user", async () => {
  const { harness, held, wrapper } = await setup();
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(result.current).toMatchObject({ ready: true, failed: false });
  expect(held.source).toMatchObject({
    calendar: [{ title: "first" }],
    externalEvents: [{ title: "Standup" }],
    weekStartDay: 1,
  });
  expect(harness.callsTo(EXTERNAL)[0].headers.Authorization).toMatch(/^Bearer /);
});

it("normalizes a week start no weekday has", async () => {
  const { harness, held, wrapper } = await setup();
  const broken = bootstrap();
  broken.schedulingPreferences.weekStartDay = 9;
  harness.on(BOOTSTRAP, () => json(200, broken));
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(held.source?.weekStartDay).toBe(1);
});

it("shows the calendar without imported calendars when those fail", async () => {
  const { harness, held, wrapper } = await setup();
  harness.on(EXTERNAL, () => json(500));
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.externalFailed).toBe(true));
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.failed).toBe(false);
  expect(held.source?.externalEvents).toBeUndefined();
});

it("keeps the last imported calendars when a reload of them fails", async () => {
  const { harness, held, wrapper } = await setup();
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.loading).toBe(false));
  harness.on(EXTERNAL, () => json(500));
  harness.on(BOOTSTRAP, () => json(200, payload("second")));
  await act(() => result.current.refetch());
  await waitFor(() => expect(result.current.externalFailed).toBe(true));
  expect(held.source).toMatchObject({
    calendar: [{ title: "second" }],
    externalEvents: [{ title: "Standup" }],
  });
});

it("has nothing to draw when the first read fails, until a retry", async () => {
  const { harness, wrapper } = await setup();
  harness.on(BOOTSTRAP, offline);
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(result.current.ready).toBe(false);
  harness.on(BOOTSTRAP, () => json(200, payload("retried")));
  await act(() => result.current.refetch());
  await waitFor(() => expect(result.current.ready).toBe(true));
  expect(result.current.failed).toBe(false);
});

it("replaces the data at an unchanged version and keeps it while loading", async () => {
  const { harness, held, wrapper } = await setup();
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.loading).toBe(false));
  const answer = deferred<Response>();
  harness.on(BOOTSTRAP, () => answer.promise);
  await act(() => result.current.refetch());
  expect(result.current.loading).toBe(true);
  expect(held.source).toMatchObject({ calendar: [{ title: "first" }] });
  await act(() => answer.resolve(json(200, payload("second"))));
  await waitFor(() =>
    expect(held.source).toMatchObject({
      calendar: [{ title: "second" }],
    }),
  );
});

it("keeps the last calendar when a reload fails", async () => {
  const { harness, held, wrapper } = await setup();
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.loading).toBe(false));
  harness.on(BOOTSTRAP, offline);
  await act(() => result.current.refetch());
  await waitFor(() => expect(result.current.failed).toBe(true));
  expect(held.source).toMatchObject({ calendar: [{ title: "first" }] });
});

it("reads again on return from the background, not after a call banner", async () => {
  const { harness, wrapper } = await setup();
  const { result } = await render(wrapper);
  await waitFor(() => expect(result.current.loading).toBe(false));
  const change = (next: AppStateStatus) =>
    act(() => appState.forEach((listener) => listener(next)));
  await change("inactive");
  await change("active");
  expect(harness.callsTo(BOOTSTRAP)).toHaveLength(1);
  await change("background");
  await change("active");
  expect(harness.callsTo(BOOTSTRAP)).toHaveLength(2);
  await waitFor(() => expect(result.current.loading).toBe(false));
});

it("drops an answer that arrives after the account changed", async () => {
  const { harness, wrapper } = await setup();
  const late = deferred<Response>();
  harness.on(BOOTSTRAP, () => late.promise);
  const { result } = await render(wrapper);
  await waitFor(() => expect(harness.callsTo(BOOTSTRAP)).toHaveLength(1));
  await act(() => harness.session.signOut());
  await act(() => late.resolve(json(200, payload("old account"))));
  expect(result.current).toMatchObject({ ready: false, failed: false });
});

it("aborts both requests when the screens go away", async () => {
  const { harness, wrapper } = await setup();
  harness.on(BOOTSTRAP, () => new Promise(() => undefined));
  harness.on(EXTERNAL, () => new Promise(() => undefined));
  const { unmount } = await render(wrapper);
  await waitFor(() => expect(harness.callsTo(EXTERNAL)).toHaveLength(1));
  await unmount();
  for (const path of [BOOTSTRAP, EXTERNAL]) {
    const { signal } = harness.callsTo(path)[0].init as { signal: AbortSignal };
    expect(signal.aborted).toBe(true);
  }
});
