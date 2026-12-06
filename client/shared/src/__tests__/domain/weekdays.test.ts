import {
  compareWindowsInWeekOrder,
  WEEKDAY_LONG_LABELS,
  WEEKDAY_SHORT_LABELS,
  WEEKDAY_TWO_LETTER_LABELS,
} from "../../domain/weekdays";

describe("weekday labels", () => {
  it("indexes the two-letter labels from Sunday", () => {
    expect(WEEKDAY_TWO_LETTER_LABELS).toEqual([
      "Su",
      "Mo",
      "Tu",
      "We",
      "Th",
      "Fr",
      "Sa",
    ]);
  });

  it("keeps every label set aligned with the long names", () => {
    WEEKDAY_LONG_LABELS.forEach((name, i) => {
      expect(WEEKDAY_SHORT_LABELS[i]).toBe(name.slice(0, 3));
      expect(WEEKDAY_TWO_LETTER_LABELS[i]).toBe(name.slice(0, 2));
    });
  });
});

describe("compareWindowsInWeekOrder", () => {
  it("sorts by the user's week, Sunday last for a Monday start", () => {
    const rows = [0, 1, 6, 3].map((day) => ({ day }));
    expect(rows.sort(compareWindowsInWeekOrder(1)).map((r) => r.day)).toEqual([
      1, 3, 6, 0,
    ]);
    expect(rows.sort(compareWindowsInWeekOrder(0)).map((r) => r.day)).toEqual([
      0, 1, 3, 6,
    ]);
  });
});
