import {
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
