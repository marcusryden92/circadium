import {
  countBySourceId,
  googleCalendarRoleLabel,
  readOAuthNotice,
  sourceMetaLine,
  sourceSubtitle,
  type OAuthNoticeCopy,
} from "@/app/(protected)/settings/_components/IntegrationsSection/_utils/integrationsDisplay";
import {
  ExternalCalendarKind,
  ExternalCalendarMode,
  type ExternalCalendarSource,
} from "@/types/prisma";

// jest.config pins TZ to Europe/Stockholm for the whole suite, which is UTC+1
// in January; the refreshed-at expectations are written against that offset.

const source = (
  over: Partial<ExternalCalendarSource> = {},
): ExternalCalendarSource => ({
  id: "s1",
  userId: "u1",
  kind: ExternalCalendarKind.ICS,
  url: "https://example.com/feed.ics",
  name: "Feed",
  color: null,
  enabled: true,
  mode: ExternalCalendarMode.BUSY,
  modeExceptions: null,
  locationId: null,
  locationExceptions: null,
  lastError: null,
  lastFetchedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const copy: OAuthNoticeCopy = {
  param: "google",
  connected: "Connected.",
  failed: "Failed.",
};

describe("readOAuthNotice", () => {
  it("reads a connected flag as the connected notice", () => {
    const params = new URLSearchParams("?google=connected");
    expect(readOAuthNotice(params, copy)).toBe("Connected.");
  });

  it("reads any other flag value as the failed notice", () => {
    expect(readOAuthNotice(new URLSearchParams("?google=error"), copy)).toBe(
      "Failed.",
    );
    expect(readOAuthNotice(new URLSearchParams("?google=nope"), copy)).toBe(
      "Failed.",
    );
  });

  it("returns null when the flag is absent or empty", () => {
    expect(
      readOAuthNotice(new URLSearchParams("?microsoft=connected"), copy),
    ).toBeNull();
    expect(readOAuthNotice(new URLSearchParams("?google="), copy)).toBeNull();
    expect(readOAuthNotice(new URLSearchParams(""), copy)).toBeNull();
  });
});

describe("sourceSubtitle", () => {
  it("prefixes a Google source's calendar id", () => {
    expect(
      sourceSubtitle(
        source({ kind: ExternalCalendarKind.GOOGLE, url: "team@example.com" }),
      ),
    ).toBe("Google · team@example.com");
  });

  it("names a Microsoft source without its calendar id", () => {
    expect(
      sourceSubtitle(source({ kind: ExternalCalendarKind.MICROSOFT, url: "x" })),
    ).toBe("Microsoft account calendar");
  });

  it("shows an ICS source's feed URL", () => {
    expect(sourceSubtitle(source())).toBe("https://example.com/feed.ics");
  });
});

describe("sourceMetaLine", () => {
  it("shows only the count for a never-fetched blocking source", () => {
    expect(sourceMetaLine(source(), 3)).toBe("3 events");
  });

  it("uses the singular for a single event", () => {
    expect(sourceMetaLine(source(), 1)).toBe("1 event");
  });

  it("adds the refresh time in local time", () => {
    expect(
      sourceMetaLine(source({ lastFetchedAt: "2026-01-15T10:30:00.000Z" }), 0),
    ).toBe("0 events · refreshed Jan 15, 11:30");
  });

  it("leaves the time blank for an unreadable timestamp", () => {
    expect(sourceMetaLine(source({ lastFetchedAt: "not a date" }), 2)).toBe(
      "2 events · refreshed ",
    );
  });

  it("warns that an overlay-only source does not block", () => {
    expect(
      sourceMetaLine(
        source({
          mode: ExternalCalendarMode.VISUAL,
          lastFetchedAt: "2026-01-15T10:30:00.000Z",
        }),
        4,
      ),
    ).toBe(
      "4 events · refreshed Jan 15, 11:30 · overlay only — the scheduler may place work over these events",
    );
  });
});

describe("googleCalendarRoleLabel", () => {
  it("labels the primary calendar primary whatever its access role", () => {
    expect(googleCalendarRoleLabel({ primary: true, accessRole: "owner" })).toBe(
      "primary",
    );
  });

  it("spells out free/busy access", () => {
    expect(
      googleCalendarRoleLabel({ primary: false, accessRole: "freeBusyReader" }),
    ).toBe("free/busy only");
  });

  it("shows any other access role as given", () => {
    expect(googleCalendarRoleLabel({ primary: false, accessRole: "reader" })).toBe(
      "reader",
    );
  });
});

describe("countBySourceId", () => {
  it("counts events per source", () => {
    const counts = countBySourceId([
      { sourceId: "a" },
      { sourceId: "b" },
      { sourceId: "a" },
    ]);
    expect(counts.get("a")).toBe(2);
    expect(counts.get("b")).toBe(1);
    expect(counts.get("c")).toBeUndefined();
  });

  it("is empty for no events", () => {
    expect(countBySourceId([]).size).toBe(0);
  });
});
