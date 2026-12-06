import {
  CALENDAR_IMPORT_ENTRIES,
  entriesForSurface,
  looksLikeCalendarLink,
  onboardingConnectPath,
  primaryAction,
  readProviderReturn,
  type CalendarImportEntry,
} from "@/app/(protected)/onboarding/_lib/calendarImportEntries";

describe("calendar import entries", () => {
  it("lists the web options in page order", () => {
    expect(entriesForSurface("web").map((e) => e.id)).toEqual([
      "google",
      "microsoft",
      "apple",
      "other",
    ]);
  });

  it("shows no entries meant only for another surface", () => {
    const phoneOnly: CalendarImportEntry = {
      id: "device",
      label: "This phone's calendars",
      surfaces: ["phone"],
      behavior: { kind: "link", instructions: null, hint: "" },
    };
    const list = [...CALENDAR_IMPORT_ENTRIES, phoneOnly];
    expect(entriesForSurface("web", list).map((e) => e.id)).not.toContain(
      "device",
    );
    expect(entriesForSurface("phone", list).map((e) => e.id)).toEqual([
      "device",
    ]);
  });

  it("gives Apple the instructions and Other none", () => {
    const byId = new Map(CALENDAR_IMPORT_ENTRIES.map((e) => [e.id, e]));
    expect(byId.get("apple")?.behavior).toMatchObject({
      kind: "link",
      instructions: "apple",
    });
    expect(byId.get("other")?.behavior).toMatchObject({
      kind: "link",
      instructions: null,
    });
  });
});

describe("primaryAction", () => {
  it("is Skip until something has been added", () => {
    expect(primaryAction(0)).toBe("skip");
    expect(primaryAction(1)).toBe("continue");
    expect(primaryAction(4)).toBe("continue");
  });
});

describe("looksLikeCalendarLink", () => {
  it("accepts https, http and webcal links", () => {
    expect(looksLikeCalendarLink("https://p01-caldav.icloud.com/x.ics")).toBe(
      true,
    );
    expect(looksLikeCalendarLink("  webcal://example.com/a.ics ")).toBe(true);
    expect(looksLikeCalendarLink("HTTP://example.com/a")).toBe(true);
  });

  it("rejects anything that cannot be a link", () => {
    expect(looksLikeCalendarLink("")).toBe(false);
    expect(looksLikeCalendarLink("my calendar")).toBe(false);
    expect(looksLikeCalendarLink("https://example.com/a b")).toBe(false);
    expect(looksLikeCalendarLink("ftp://example.com/a.ics")).toBe(false);
    expect(looksLikeCalendarLink(`https://x.com/${"a".repeat(2100)}`)).toBe(
      false,
    );
  });
});

describe("onboardingConnectPath", () => {
  it("adds the fixed onboarding keyword and nothing else", () => {
    expect(onboardingConnectPath("/integrations/google/connect")).toBe(
      "/integrations/google/connect?from=onboarding",
    );
  });
});

describe("readProviderReturn", () => {
  it("reads the provider's own flag", () => {
    const params = new URLSearchParams("?google=connected&microsoft=error");
    expect(readProviderReturn(params, "google")).toBe("connected");
    expect(readProviderReturn(params, "microsoft")).toBe("error");
  });

  it("treats a missing flag as no return and an unknown value as an error", () => {
    expect(readProviderReturn(new URLSearchParams(""), "google")).toBeNull();
    expect(
      readProviderReturn(new URLSearchParams("?google=nope"), "google"),
    ).toBe("error");
  });
});
