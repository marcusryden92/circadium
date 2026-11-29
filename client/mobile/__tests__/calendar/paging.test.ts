import { gridMetrics, GUTTER_WIDTH } from "@/calendar/gridMetrics";
import {
  goToDay,
  openPosition,
  pageIndexAt,
  pageOffset,
  PAGES_EACH_SIDE,
  pageRange,
  positionRange,
  rangeTitle,
  switchView,
} from "@/calendar/paging";

const day = (y: number, m: number, d: number) => new Date(y, m - 1, d);

describe("page ranges", () => {
  it.each([
    ["fall back", day(2026, 10, 23)],
    ["spring forward", day(2027, 3, 26)],
  ])("3-day pages step three calendar days across %s", (_, anchor) => {
    const { start, end } = pageRange("threeDay", anchor, 1, 1);
    expect(start).toEqual(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 3));
    expect(end).toEqual(new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + 6));
  });

  it("every page starts at local midnight where the previous one ended", () => {
    for (const view of ["threeDay", "week"] as const) {
      for (let index = -150; index < 150; index++) {
        const page = pageRange(view, day(2026, 10, 22), 1, index);
        const next = pageRange(view, day(2026, 10, 22), 1, index + 1);
        expect(next.start).toEqual(page.end);
        expect(page.start.getHours()).toBe(0);
      }
    }
  });

  it.each([0, 1, 2, 3, 4, 5, 6])("a week page starts on weekday %i", (start) => {
    for (const index of [-30, -1, 0, 1, 30]) {
      const range = pageRange("week", day(2026, 10, 25), start, index);
      expect(range.start.getDay()).toBe(start);
    }
    const { start: first, end } = pageRange("week", day(2026, 10, 25), start, 0);
    expect(first <= day(2026, 10, 25) && day(2026, 10, 25) < end).toBe(true);
  });

  it("steps seven days whatever the hour of the anchor", () => {
    const late = new Date(2027, 2, 24, 23, 30);
    expect(pageRange("week", late, 1, 1)).toEqual({
      start: day(2027, 3, 29),
      end: day(2027, 4, 5),
    });
  });
});

describe("position", () => {
  const opened = openPosition(new Date(2026, 10, 26, 15, 20));

  it("opens on three days from today", () => {
    expect(positionRange(opened, 1)).toEqual({
      start: day(2026, 11, 26),
      end: day(2026, 11, 29),
    });
  });

  it("the week and back keeps the first visible day", () => {
    const paged = { ...opened, index: 4 };
    const week = switchView(paged, "week", 1);
    expect(positionRange(week, 1)).toEqual({
      start: day(2026, 12, 7),
      end: day(2026, 12, 14),
    });
    const back = switchView(week, "threeDay", 1);
    expect(positionRange(back, 1).start).toEqual(day(2026, 12, 8));
  });

  it("a week that was paged to opens its own first day", () => {
    const week = { ...switchView(opened, "week", 1), index: 1 };
    expect(positionRange(switchView(week, "threeDay", 1), 1).start).toEqual(
      day(2026, 11, 30),
    );
  });

  it("the same view changes nothing", () => {
    expect(switchView(opened, "threeDay", 1)).toBe(opened);
  });

  it("today returns to its page and lays the pages out anew", () => {
    const back = goToDay({ ...opened, index: -20 }, day(2026, 11, 27));
    expect(positionRange(back, 1).start).toEqual(day(2026, 11, 27));
    expect(back.revision).toBe(opened.revision + 1);
  });

  it("titles the first and last visible day", () => {
    expect(rangeTitle(positionRange(opened, 1))).toBe("Nov 26 – Nov 28");
  });
});

describe("offsets", () => {
  it("round to the nearest page", () => {
    expect(pageIndexAt(pageOffset(3, 342), 342)).toBe(3);
    expect(pageIndexAt(pageOffset(3, 342) + 170, 342)).toBe(3);
    expect(pageIndexAt(pageOffset(3, 342) + 172, 342)).toBe(4);
  });

  it("stay inside the list when it is pulled past its ends", () => {
    expect(pageIndexAt(-50, 342)).toBe(-PAGES_EACH_SIDE);
    expect(pageIndexAt(pageOffset(PAGES_EACH_SIDE + 2, 342), 342)).toBe(
      PAGES_EACH_SIDE,
    );
  });
});

describe("metrics", () => {
  it.each([
    [390, 3, 3],
    [390, 7, 3],
    [844 - 94, 7, 3],
    [411.4, 7, 2.625],
  ])("width %d in %d columns at %d is whole pixels", (width, columns, ratio) => {
    const metrics = gridMetrics({ width, columns, pixelRatio: ratio });
    const pixels = metrics.columnWidth * ratio;
    expect(pixels).toBeCloseTo(Math.round(pixels));
    expect(metrics.pageWidth).toBeLessThanOrEqual(width - GUTTER_WIDTH + 1e-9);
    expect(width - GUTTER_WIDTH - metrics.pageWidth).toBeLessThan(columns / ratio + 1e-9);
  });
});
