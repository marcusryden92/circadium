import {
  formatDateRange,
  formatPickerDateTime,
  formatShortDate,
  formatShortDateTime,
  padTwo,
} from "@/utils/timeFormatting";

// Local-time constructors keep the expected strings independent of the
// machine's time zone.
const jan5 = new Date(2026, 0, 5, 14, 30);
const prevYear = new Date(2025, 11, 31, 9, 5);
const now = new Date(2026, 5, 15, 12, 0);
const bad = "not a date";

describe("formatShortDate", () => {
  it("formats without a year by default", () => {
    expect(formatShortDate(jan5, { fallback: null })).toBe("Jan 5");
    expect(formatShortDate(jan5.toISOString(), { fallback: null })).toBe(
      "Jan 5",
    );
  });

  it("always appends the year when asked", () => {
    expect(formatShortDate(jan5, { withYear: "always", fallback: null })).toBe(
      "Jan 5, 2026",
    );
  });

  it("appends the year only outside the current year", () => {
    const opts = { withYear: "notCurrent", now, fallback: null } as const;
    expect(formatShortDate(jan5, opts)).toBe("Jan 5");
    expect(formatShortDate(prevYear, opts)).toBe("Dec 31, 2025");
  });

  it("returns the caller's fallback for an invalid date", () => {
    expect(formatShortDate(bad, { fallback: null })).toBeNull();
    expect(formatShortDate(bad, { fallback: "" })).toBe("");
    expect(formatShortDate(bad, { fallback: "—" })).toBe("—");
    expect(formatShortDate(bad, { fallback: bad })).toBe(bad);
    expect(formatShortDate(bad, { fallback: undefined })).toBeUndefined();
  });
});

describe("formatShortDateTime", () => {
  it("uses 24-hour time", () => {
    expect(formatShortDateTime(jan5, { fallback: null })).toBe(
      "Jan 5, 14:30",
    );
    expect(formatShortDateTime(prevYear.getTime(), { fallback: null })).toBe(
      "Dec 31, 09:05",
    );
  });

  it("returns the fallback for an invalid date", () => {
    expect(formatShortDateTime(bad, { fallback: "" })).toBe("");
    expect(formatShortDateTime(bad, { fallback: bad })).toBe(bad);
  });
});

describe("formatPickerDateTime", () => {
  it("joins the date and time with a middle dot", () => {
    expect(formatPickerDateTime(jan5, { fallback: null })).toBe(
      "Mon 5 Jan 2026 \u00b7 14:30",
    );
  });

  it("drops the time for date-only values", () => {
    expect(formatPickerDateTime(jan5, { dateOnly: true, fallback: null })).toBe(
      "Mon 5 Jan 2026",
    );
  });

  it("returns the fallback for an invalid date", () => {
    expect(formatPickerDateTime(bad, { fallback: "No date set" })).toBe(
      "No date set",
    );
  });
});

describe("formatDateRange", () => {
  it("joins two short dates with an en dash", () => {
    expect(
      formatDateRange(jan5, new Date(2026, 0, 11), { fallback: null }),
    ).toBe("Jan 5 \u2013 Jan 11");
  });

  it("returns the fallback when either end is invalid", () => {
    expect(formatDateRange(bad, jan5, { fallback: "" })).toBe("");
    expect(formatDateRange(jan5, bad, { fallback: "" })).toBe("");
  });
});

describe("padTwo", () => {
  it("left-pads single digits with a zero", () => {
    expect(padTwo(0)).toBe("00");
    expect(padTwo(7)).toBe("07");
  });

  it("leaves two-digit and longer numbers as they are", () => {
    expect(padTwo(10)).toBe("10");
    expect(padTwo(123)).toBe("123");
  });
});
