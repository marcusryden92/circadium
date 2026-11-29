import type {
  CategoryCalendarEvent,
  ExternalCalendarEvent,
  PlannerCalendarEvent,
  TemplateCalendarEvent,
  TravelCalendarEvent,
} from "@circadium/shared/calendar-core/model";
import type { SimpleEventExtendedProps } from "@circadium/shared/contracts";
import { dark, light } from "@circadium/shared/theme/tokens";
import {
  COMPLETED_COLOR,
  isCompleted,
  nativeTileStyle,
} from "@/calendar/nativeTileStyle";
import { tileLabel, tileText, tileTitle } from "@/calendar/tileText";
import {
  mixColor,
  parseColor,
  perceivedBrightness,
  shiftLightness,
  usableColor,
} from "@/theme/color";
import { plannerRow } from "../support/calendarFixtures";

const start = new Date(2026, 5, 8, 9);
const end = new Date(2026, 5, 8, 10, 30);
const common = { id: "x", title: "Title", start, end, editable: true };

function planner(
  over: Partial<PlannerCalendarEvent> = {},
  props: Partial<SimpleEventExtendedProps> = {},
): PlannerCalendarEvent {
  return {
    ...common,
    kind: "planner",
    color: "#3B82F6",
    borderColor: "#3B82F6",
    props: plannerRow("x", start, end, {}, props).extendedProps,
    ...over,
  };
}

function template(color = "#1E3A8A"): TemplateCalendarEvent {
  return {
    ...common,
    kind: "template",
    templateId: "t",
    occurrenceKey: "k",
    moved: false,
    color,
  };
}

function travel(over: Partial<TravelCalendarEvent> = {}): TravelCalendarEvent {
  return {
    ...common,
    kind: "travel",
    title: "Home → Office",
    fromLocationId: "a",
    toLocationId: "b",
    fromLocationName: "Home",
    toLocationName: "Office",
    travelMinutes: 10,
    requiredTravelMinutes: null,
    insufficientTravel: false,
    overconstrained: false,
    ...over,
  };
}

function external(
  over: Partial<ExternalCalendarEvent> = {},
): ExternalCalendarEvent {
  return {
    ...common,
    kind: "external",
    sourceId: "s",
    uid: "u",
    busy: true,
    allDay: false,
    sourceName: "Team",
    accent: "#ff0000",
    ...over,
  };
}

function categoryWindow(
  over: Partial<CategoryCalendarEvent> = {},
): CategoryCalendarEvent {
  return {
    ...common,
    kind: "category",
    categoryId: "c",
    categoryName: "Work",
    categoryColor: "#22c55e",
    isStrict: false,
    trespassingStart: false,
    trespassingEnd: false,
    ...over,
  };
}

describe("color", () => {
  it("mixes like color-mix in srgb", () => {
    expect(mixColor("#ff0000", 50, "#0000ff")).toBe("#800080");
    expect(mixColor("#3B82F6", 94)).toBe("rgba(59, 130, 246, 0.94)");
    expect(mixColor("rgba(230,232,236,0.42)", 50)).toBe(
      "rgba(230, 232, 236, 0.21)",
    );
    // Premultiplied: a fully transparent side lends no color.
    expect(mixColor("#ffffff", 28, "#12141a")).toBe("#54565a");
  });

  it("reads every color the themes hold", () => {
    const flat = (tokens: object): unknown[] =>
      Object.values(tokens).flatMap((value) =>
        typeof value === "object" ? flat(value as object) : [value],
      );
    for (const color of [...flat(light), ...flat(dark)]) {
      expect(parseColor(color)).not.toBeNull();
    }
  });

  it.each([null, undefined, "", "oklch(0.5 0 0)", "#12", "var(--x)", 7])(
    "%p falls back",
    (color) => {
      expect(usableColor(color, "#123456")).toBe("#123456");
    },
  );

  it("keeps a plan without a color black, as the engine writes it", () => {
    expect(mixColor("black", 94)).toBe("rgba(0, 0, 0, 0.94)");
  });

  it("shifts lightness and keeps the hue", () => {
    expect(shiftLightness("#1E3A8A", 0.3)).toMatch(/^#[0-9a-f]{6}$/);
    expect(perceivedBrightness(shiftLightness("#1E3A8A", 0.3))).toBeGreaterThan(
      perceivedBrightness("#1E3A8A"),
    );
    expect(shiftLightness("#808080", 1)).toBe("#ffffff");
    expect(shiftLightness("hsl(120, 100%, 25%)", 0.25)).toBe("#00ff00");
  });
});

describe("planner tiles", () => {
  it("are filled with their own color", () => {
    expect(nativeTileStyle(planner(), light)).toMatchObject({
      fill: "rgba(59, 130, 246, 0.94)",
      text: light.textOnAccent,
      border: null,
      edges: [],
    });
  });

  it("fall back when the color does not parse", () => {
    const { fill } = nativeTileStyle(planner({ color: "garbage" }), light);
    expect(fill).toBe(mixColor(light.accent.primary, 94));
  });

  it("are tinted once completed", () => {
    const done = planner({}, {
      completedStartTime: "2026-06-08T07:00:00Z",
      completedEndTime: "2026-06-08T08:00:00Z",
    });
    expect(nativeTileStyle(done, light).fill).toBe(mixColor(COMPLETED_COLOR, 94));
    expect(nativeTileStyle(done, light, "#000000").fill).toBe(
      "rgba(0, 0, 0, 0.94)",
    );
  });

  it("half a completion, a plan, and a row without props are not completed", () => {
    expect(isCompleted(planner({}, { completedEndTime: "x" }))).toBe(false);
    expect(
      isCompleted(
        planner({}, {
          plannerType: "plan",
          completedStartTime: "x",
          completedEndTime: "x",
        }),
      ),
    ).toBe(false);
    expect(isCompleted(planner({ props: null }))).toBe(false);
  });

  it("mark the edges that trespass", () => {
    const look = nativeTileStyle(
      planner({}, { trespassingStart: true, trespassingEnd: true }),
      dark,
    );
    expect(look.edges.map((e) => [e.side, e.color])).toEqual([
      ["top", dark.status.error],
      ["bottom", dark.status.error],
    ]);
  });
});

describe("the other kinds", () => {
  it("templates have a dashed border lighter on dark fills, darker on light", () => {
    const onDark = nativeTileStyle(template("#1E3A8A"), light).border!;
    expect(onDark).toMatchObject({ width: 2, style: "dashed" });
    expect(perceivedBrightness(onDark.color)).toBeGreaterThan(
      perceivedBrightness("#1E3A8A"),
    );
    const onLight = nativeTileStyle(template("#FDE68A"), light).border!;
    expect(perceivedBrightness(onLight.color)).toBeLessThan(
      perceivedBrightness("#FDE68A"),
    );
  });

  it("category windows are a faint tint with trespass edges", () => {
    const look = nativeTileStyle(categoryWindow({ trespassingEnd: true }), light);
    expect(look.fill).toBe("rgba(34, 197, 94, 0.12)");
    expect(look.edges.map((e) => e.side)).toEqual(["bottom"]);
    expect(
      nativeTileStyle(categoryWindow({ categoryColor: null }), light).fill,
    ).toBe(mixColor(light.accent.primary, 12));
  });

  it("travel is plain, a warning or an error, and the error wins", () => {
    expect(nativeTileStyle(travel(), light)).toMatchObject({
      fill: light.tileFill,
      text: light.ink,
      italic: true,
    });
    expect(
      nativeTileStyle(travel({ overconstrained: true }), light).border?.color,
    ).toBe(light.status.warning);
    expect(
      nativeTileStyle(
        travel({ overconstrained: true, insufficientTravel: true }),
        light,
      ),
    ).toMatchObject({
      fill: mixColor(light.status.error, 78),
      text: light.textOnAccent,
      italic: false,
    });
  });

  it("external tiles are a pastel, stronger when busy, with a left edge", () => {
    const busy = nativeTileStyle(external(), light);
    expect(busy.fill).toBe(mixColor("#ff0000", 28, light.paper));
    expect(busy.edges).toEqual([{ side: "left", width: 3, color: "#ff0000" }]);
    expect(nativeTileStyle(external({ busy: false }), light)).toMatchObject({
      fill: mixColor("#ff0000", 14, light.paper),
      italic: true,
      opacity: 0.75,
    });
    expect(
      nativeTileStyle(external({ accent: null }), dark).edges[0].color,
    ).toBe(dark.muted);
  });
});

describe("tile text", () => {
  const text = (height: number, width = 100) =>
    tileText(planner(), { height, width });

  it("drops the title, then the time, as the tile shrinks", () => {
    expect(text(12)).toMatchObject({ tier: "tiny", title: null, time: null });
    expect(text(20)).toMatchObject({ tier: "compact", title: "Title" });
    expect(text(47).time).toBeNull();
    expect(text(48).time).toBe("09:00 – 10:30");
    expect(text(48, 69).time).toBeNull();
  });

  it("names travel only between two known places", () => {
    expect(tileTitle(travel())).toBe("Home → Office");
    expect(tileTitle(travel({ fromLocationId: null }))).toBe("Travel");
  });

  it("is spoken with both times", () => {
    expect(tileLabel(planner())).toBe("Title, 09:00 to 10:30");
  });
});
