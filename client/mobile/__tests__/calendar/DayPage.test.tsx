import { light } from "@circadium/shared/theme/tokens";
import { act, render, screen, within } from "@testing-library/react-native";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import { DayPage } from "@/calendar/DayPage";
import { gridMetrics, HOUR_HEIGHT } from "@/calendar/gridMetrics";
import { pageRange } from "@/calendar/paging";
import type { CalendarSource } from "@/calendar/useCalendarSource";
import { allStreams, source, templateRow } from "../support/calendarFixtures";

const monday = new Date(2026, 5, 8);

function page(
  calendar: CalendarSource,
  view: "threeDay" | "week",
  anchor: Date,
  today = monday,
) {
  return (
    <DayPage
      metrics={gridMetrics({
        width: 390,
        columns: view === "week" ? 7 : 3,
        pixelRatio: 3,
      })}
      range={pageRange(view, anchor, 1, 0)}
      source={calendar}
      today={today}
      tokens={light}
    />
  );
}

function fiveStreams() {
  const { external, template, ...rest } = allStreams();
  return source({
    ...rest,
    templates: template,
    externalEvents: external.events,
    externalSources: external.sources,
  });
}

const styleOf = (element: { props: { style?: unknown } }): ViewStyle =>
  StyleSheet.flatten(element.props.style as StyleProp<ViewStyle>) ?? {};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 5, 9, 13, 30) });
});
afterEach(() => jest.useRealTimers());

it("draws one tile per stream, two for the overnight one", async () => {
  await render(page(fiveStreams(), "threeDay", monday));
  const labels = screen
    .getAllByLabelText(/ to /)
    .map((tile) => tile.props.accessibilityLabel as string);
  expect(labels.sort()).toEqual([
    "Gym, 18:00 to 19:00",
    "Home → Office, 08:00 to 09:00",
    "Report, 22:00 to 02:00",
    "Report, 22:00 to 02:00",
    "Standup, 10:00 to 11:00",
    "Work Time Slot, 09:00 to 17:00",
  ]);
});

it("draws category windows behind the tiles, at full column width", async () => {
  await render(page(fiveStreams(), "threeDay", monday));
  const labels = screen
    .getAllByLabelText(/ to /)
    .map((tile) => tile.props.accessibilityLabel as string);
  expect(labels[0]).toBe("Work Time Slot, 09:00 to 17:00");
  const window = styleOf(screen.getByLabelText(/Work Time Slot/));
  expect(window).toMatchObject({ left: 0, right: 0 });
  expect(window.top).toBeCloseTo(9 * HOUR_HEIGHT);
  expect(window.zIndex).toBeUndefined();
});

it("shows title and time where they fit", async () => {
  await render(page(fiveStreams(), "threeDay", monday));
  const tile = screen.getByLabelText("Gym, 18:00 to 19:00");
  within(tile).getByText("Gym");
  within(tile).getByText("18:00 – 19:00");
});

it("leaves the time out of a week's narrow columns", async () => {
  await render(page(fiveStreams(), "week", monday));
  expect(screen.getByText("Gym")).toBeTruthy();
  expect(screen.queryByText("18:00 – 19:00")).toBeNull();
});

it("draws an empty page", async () => {
  await render(page(source(), "threeDay", monday));
  expect(screen.queryAllByLabelText(/ to /)).toEqual([]);
});

it("puts sleep on its clock lines in the week of the DST change", async () => {
  const sunday = new Date(2026, 9, 25);
  await render(
    page(source({ templates: [templateRow()] }), "week", sunday, sunday),
  );
  const [evening, morning] = screen
    .getAllByLabelText("Sleep, 23:00 to 07:00")
    .map(styleOf);
  expect(evening.top).toBeCloseTo(23 * HOUR_HEIGHT);
  expect(morning.top).toBe(0);
  expect(morning.height).toBeCloseTo(7 * HOUR_HEIGHT - 1);
});

it("moves the now line by itself, in today's column only", async () => {
  await render(page(source(), "threeDay", monday));
  const line = () => styleOf(screen.getByTestId("now-line"));
  expect(line().top).toBeCloseTo(13.5 * HOUR_HEIGHT);
  expect(line().left).toBeCloseTo(114 + 1);
  await act(() => jest.advanceTimersByTime(60_000));
  expect(line().top).toBeCloseTo((13.5 + 1 / 60) * HOUR_HEIGHT);
});

it("has no now line away from today", async () => {
  await render(page(source(), "threeDay", new Date(2026, 5, 20)));
  expect(screen.queryByTestId("now-line")).toBeNull();
});
