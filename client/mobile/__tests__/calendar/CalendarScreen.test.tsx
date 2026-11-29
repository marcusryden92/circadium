import type { BootstrapPayload } from "@circadium/shared/contracts";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CalendarScreen } from "@/calendar/CalendarScreen";
import type { Services } from "@/session/services";
import { SessionProvider } from "@/session/SessionProvider";
import { bootstrap, plannerRow } from "../support/calendarFixtures";

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

let appState: ((next: AppStateStatus) => void)[];

// Thursday.
const NOW = new Date(2026, 10, 26, 10, 0);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  appState = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    appState.push(listener);
    return { remove: jest.fn() };
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function settle() {
  for (let turn = 0; turn < 5; turn++) {
    await act(() => jest.advanceTimersByTimeAsync(1));
  }
}

async function open(
  answer: () => Promise<Partial<BootstrapPayload>>,
  external: () => Promise<unknown> = () =>
    Promise.resolve({ sources: [], events: [] }),
) {
  const signOut = jest.fn(() => Promise.resolve());
  const apiRequest = jest.fn((path: string) =>
    path === "/calendar/bootstrap" ? answer() : external(),
  );
  const services = {
    apiRequest,
    session: {
      restore: () => Promise.resolve(),
      onForeground: jest.fn(),
      onBackground: jest.fn(),
      signOut,
    },
  } as unknown as Services;
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <SessionProvider services={services}>
        <CalendarScreen />
      </SessionProvider>
    </SafeAreaProvider>,
  );
  await settle();
  return { apiRequest, signOut };
}

const press = (name: string) =>
  fireEvent.press(screen.getByRole("button", { name }));
const title = () => screen.getByRole("header").props.children as string;
const foreground = () =>
  act(async () => {
    for (const next of ["background", "active"] as const) {
      appState.forEach((listener) => listener(next));
    }
    await jest.advanceTimersByTimeAsync(0);
  });

it("opens an empty account on three days from today", async () => {
  await open(() => Promise.resolve(bootstrap()));
  expect(title()).toBe("Nov 26 – Nov 28");
  screen.getByLabelText("Thursday, November 26, today");
  screen.getByText("05:00");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("draws the account's events", async () => {
  await open(() =>
    Promise.resolve(
      bootstrap({
        calendar: [
          plannerRow(
            "Report",
            new Date(2026, 10, 27, 9),
            new Date(2026, 10, 27, 10),
          ),
        ],
      }),
    ),
  );
  screen.getByLabelText("Report, 09:00 to 10:00");
});

it("switches to the week and back to the same days", async () => {
  await open(() => Promise.resolve(bootstrap()));
  await press("Week");
  expect(title()).toBe("Nov 23 – Nov 29");
  await press("3 days");
  expect(title()).toBe("Nov 26 – Nov 28");
});

it("follows the pages and returns to today", async () => {
  await open(() => Promise.resolve(bootstrap()));
  const pageWidth = 342;
  const pages = screen.getByTestId("pager");
  await fireEvent.scroll(pages, {
    nativeEvent: {
      contentOffset: { x: (520 + 2) * pageWidth, y: 0 },
      contentSize: { width: 1041 * pageWidth, height: 2150 },
      layoutMeasurement: { width: pageWidth, height: 2150 },
    },
  });
  expect(title()).not.toBe("Nov 26 – Nov 28");
  await press("Today");
  expect(title()).toBe("Nov 26 – Nov 28");
});

it("offers a retry and a sign-out when the calendar cannot be read", async () => {
  let fail = true;
  const { signOut } = await open(() =>
    fail ? Promise.reject(new Error("offline")) : Promise.resolve(bootstrap()),
  );
  expect(screen.getByRole("alert").props.children).toBe(
    "Could not load the calendar.",
  );
  await press("Sign out");
  expect(signOut).toHaveBeenCalled();
  fail = false;
  await press("Try again");
  await settle();
  expect(title()).toBe("Nov 26 – Nov 28");
});

it("says so when only the imported calendars are missing", async () => {
  await open(
    () => Promise.resolve(bootstrap()),
    () => Promise.reject(new Error("500")),
  );
  expect(screen.getByRole("alert").props.children).toBe(
    "Could not load external calendars.",
  );
  expect(title()).toBe("Nov 26 – Nov 28");
});

it("signs out from the calendar", async () => {
  const { signOut } = await open(() => Promise.resolve(bootstrap()));
  await press("Sign out");
  expect(signOut).toHaveBeenCalled();
});

it("crossing midnight moves today, not the page", async () => {
  await open(() => Promise.resolve(bootstrap()));
  await act(() => jest.advanceTimersByTimeAsync(14 * 3_600_000 + 2_000));
  expect(title()).toBe("Nov 26 – Nov 28");
  screen.getByLabelText("Friday, November 27, today");
  await press("Today");
  expect(title()).toBe("Nov 27 – Nov 29");
});

it("starts over on today when the phone's zone changed", async () => {
  let shift = 0;
  jest
    .spyOn(Date.prototype, "getTimezoneOffset")
    .mockImplementation(() => shift - 60);
  await open(() => Promise.resolve(bootstrap()));
  await press("Week");
  jest.setSystemTime(new Date(2026, 11, 3, 9));
  await foreground();
  expect(title()).toBe("Nov 23 – Nov 29");
  shift = 60;
  await foreground();
  expect(title()).toBe("Nov 30 – Dec 6");
});
