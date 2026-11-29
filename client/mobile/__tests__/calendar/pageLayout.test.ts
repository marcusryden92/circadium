import { HOUR_HEIGHT } from "@/calendar/gridMetrics";
import { layoutPage, overlapsRange } from "@/calendar/pageLayout";
import { pageRange } from "@/calendar/paging";
import {
  allStreams,
  plannerRow,
  source,
  templateRow,
} from "../support/calendarFixtures";

const at = (d: number, h = 0, m = 0) => new Date(2026, 5, d, h, m);
const threeDays = { start: at(8), end: at(11) };

function tiles(days: ReturnType<typeof layoutPage>) {
  return days.map((day) =>
    day.tiles.map(({ event, box }) => ({
      title: event.title,
      top: box.top / HOUR_HEIGHT,
      bottom: (box.top + box.height) / HOUR_HEIGHT,
    })),
  );
}

it("draws nothing for an empty account", () => {
  const days = layoutPage(source(), threeDays, HOUR_HEIGHT);
  expect(days.map(({ day }) => day)).toEqual([at(8), at(9), at(10)]);
  expect(days.every((d) => !d.tiles.length && !d.windows.length)).toBe(true);
});

it("draws nothing before imported calendars have loaded", () => {
  const days = layoutPage(
    source({ externalEvents: undefined, externalSources: undefined }),
    threeDays,
    HOUR_HEIGHT,
  );
  expect(days).toHaveLength(3);
});

it("lays out every stream, category windows apart", () => {
  const { external, template, ...rest } = allStreams();
  const days = layoutPage(
    source({
      ...rest,
      templates: template,
      externalEvents: external.events,
      externalSources: external.sources,
    }),
    threeDays,
    HOUR_HEIGHT,
  );
  expect(days[0].tiles.map((t) => t.event.kind).sort()).toEqual([
    "external",
    "planner",
    "template",
    "travel",
  ]);
  expect(days[0].windows).toHaveLength(1);
  expect(days[0].windows[0].segment.top).toBeCloseTo(9 * HOUR_HEIGHT);
  // The overnight event's second half.
  expect(days[1].tiles.map((t) => t.event.title)).toEqual(["Report"]);
  const keys = days.flatMap((d) => [...d.tiles, ...d.windows].map((t) => t.key));
  expect(new Set(keys).size).toBe(keys.length);
});

it("keeps overnight events at both edges of the range and drops the rest", () => {
  const days = layoutPage(
    source({
      calendar: [
        plannerRow("into", at(7, 22), at(8, 6)),
        plannerRow("out", at(10, 22), at(11, 6)),
        plannerRow("touches start", at(7, 20), at(8)),
        plannerRow("touches end", at(11), at(11, 2)),
        plannerRow("far", at(20, 9), at(20, 10)),
      ],
    }),
    threeDays,
    HOUR_HEIGHT,
  );
  expect(tiles(days)).toEqual([
    [{ title: "into", top: 0, bottom: expect.closeTo(6) }],
    [],
    [{ title: "out", top: expect.closeTo(22), bottom: expect.closeTo(24) }],
  ]);
});

it("an unreadable date overlaps nothing", () => {
  const event = { start: new Date("nonsense"), end: at(9) };
  expect(overlapsRange(event, threeDays)).toBe(false);
});

describe("DST weeks in Stockholm", () => {
  const week = (day: Date) => pageRange("week", day, 1, 0);

  it.each([
    ["fall back", new Date(2026, 9, 25)],
    ["spring forward", new Date(2027, 2, 28)],
  ])("regular sleep ends at 07:00 on %s Sunday", (_, sunday) => {
    const days = layoutPage(
      source({ templates: [templateRow()] }),
      week(sunday),
      HOUR_HEIGHT,
    );
    expect(days).toHaveLength(7);
    expect(days[6].day).toEqual(sunday);
    expect(tiles(days)[5]).toEqual([
      { title: "Sleep", top: expect.closeTo(23), bottom: expect.closeTo(24) },
    ]);
    expect(tiles(days)[6]).toEqual([
      { title: "Sleep", top: 0, bottom: expect.closeTo(7) },
    ]);
  });

  it.each([
    ["fall back", new Date(2026, 9, 25), 6],
    ["spring forward", new Date(2027, 2, 28), 8],
  ])("a moved one lasts its elapsed time on %s", (_, sunday, endHour) => {
    const saturday = new Date(
      sunday.getFullYear(),
      sunday.getMonth(),
      sunday.getDate() - 1,
    );
    const key = `${saturday.getFullYear()}-${String(saturday.getMonth() + 1).padStart(2, "0")}-${saturday.getDate()}T23:00`;
    const moved = new Date(saturday);
    moved.setHours(23);
    const template = templateRow({
      recurrenceExceptions: JSON.stringify([
        { type: "moved", key, newStart: moved.toISOString() },
      ]),
    });
    const days = layoutPage(
      source({ templates: [template] }),
      week(sunday),
      HOUR_HEIGHT,
    );
    expect(tiles(days)[6]).toEqual([
      { title: "Sleep", top: 0, bottom: expect.closeTo(endHour) },
    ]);
  });

  it("an event on the Sunday sits on its clock line", () => {
    const sunday = new Date(2026, 9, 25);
    const days = layoutPage(
      source({
        calendar: [
          plannerRow(
            "lunch",
            new Date(2026, 9, 25, 12),
            new Date(2026, 9, 25, 13),
          ),
        ],
      }),
      week(sunday),
      HOUR_HEIGHT,
    );
    expect(tiles(days)[6][0]).toMatchObject({
      top: expect.closeTo(12),
      bottom: expect.closeTo(13),
    });
  });
});
