import { masksToIntervals } from "../../engine/utils/intervalUtils";
import { getPerTemplateMasks } from "../../engine/helpers/TemplateExpander/getPerTemplateMasks";
import { expandTemplateOccurrences } from "../../calendar-core/expandTemplateOccurrences";
import {
  occurrenceKey,
  serializeRecurrenceExceptions,
} from "../../domain/planRecurrence";
import type { EventTemplate, WeekDayIntegers } from "../../contracts";

// The jest config pins TZ to Europe/Stockholm: clocks fall back 2026-10-25
// 03:00 -> 02:00 and spring forward 2027-03-28 02:00 -> 03:00. The engine is
// the authority on how long a template lasts across those nights; a tile drawn
// to a different end would cover time the engine schedules into, or leave a
// hole it refuses to use.

const SATURDAY = 6 as WeekDayIntegers;

function saturdayTemplate(
  overrides: Partial<EventTemplate> = {},
): EventTemplate {
  return {
    id: "sleep",
    title: "Sleep",
    startDay: SATURDAY,
    startTime: "23:00",
    duration: 8 * 60,
    userId: "u1",
    color: "#3b82f6",
    locationId: null,
    recurrenceExceptions: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

type Span = { start: Date; end: Date };

const iso = ({ start, end }: Span) => [start.toISOString(), end.toISOString()];

const SURFACES: [string, (t: EventTemplate, from: Date, to: Date) => Span[]][] =
  [
    [
      "engine",
      (template, from, to) =>
        masksToIntervals(getPerTemplateMasks([template]), from, to),
    ],
    [
      "display",
      (template, rangeStart, rangeEnd) =>
        expandTemplateOccurrences({ template, rangeStart, rangeEnd }),
    ],
  ];

const NIGHTS = [
  {
    name: "fall back",
    from: new Date(2026, 9, 24),
    to: new Date(2026, 9, 26),
    wallEnd: new Date(2026, 9, 25, 7),
    elapsedHours: 9,
    expected: ["2026-10-24T21:00:00.000Z", "2026-10-25T06:00:00.000Z"],
    movedExpected: ["2026-10-24T22:00:00.000Z", "2026-10-25T06:00:00.000Z"],
  },
  {
    name: "spring forward",
    from: new Date(2027, 2, 27),
    to: new Date(2027, 2, 29),
    wallEnd: new Date(2027, 2, 28, 7),
    elapsedHours: 7,
    expected: ["2027-03-27T22:00:00.000Z", "2027-03-28T05:00:00.000Z"],
    movedExpected: ["2027-03-27T23:00:00.000Z", "2027-03-28T07:00:00.000Z"],
  },
];

describe.each(SURFACES)("%s: template duration across a DST night", (_, expand) => {
  it.each(NIGHTS)(
    "$name: a regular occurrence ends at start + duration on the clock",
    ({ from, to, wallEnd, elapsedHours, expected }) => {
      const spans = expand(saturdayTemplate(), from, to);
      expect(spans.map(iso)).toEqual([expected]);
      expect(spans[0].end).toEqual(wallEnd);
      expect(spans[0].end.getTime() - spans[0].start.getTime()).toBe(
        elapsedHours * 3_600_000,
      );
    },
  );

  it.each(NIGHTS)(
    "$name: a moved occurrence lasts its duration in elapsed minutes",
    ({ from, to, movedExpected }) => {
      const key = occurrenceKey(new Date(from.getFullYear(), from.getMonth(), from.getDate(), 23));
      const spans = expand(
        saturdayTemplate({
          recurrenceExceptions: serializeRecurrenceExceptions([
            { key, type: "moved", newStart: movedExpected[0] },
          ]),
        }),
        from,
        to,
      );
      expect(spans.map(iso)).toEqual([movedExpected]);
    },
  );

  // 02:30 does not exist on 2027-03-28. The end comes from the nominal start,
  // and the shifted start must not leak into the following week.
  it("resolves a start inside the spring gap on that day only", () => {
    const spans = expand(
      saturdayTemplate({
        startDay: 0 as WeekDayIntegers,
        startTime: "02:30",
        duration: 120,
      }),
      new Date(2027, 2, 28),
      new Date(2027, 3, 5),
    );
    expect(spans.map(iso)).toEqual([
      ["2027-03-28T01:30:00.000Z", "2027-03-28T02:30:00.000Z"],
      ["2027-04-04T00:30:00.000Z", "2027-04-04T02:30:00.000Z"],
    ]);
  });
});
