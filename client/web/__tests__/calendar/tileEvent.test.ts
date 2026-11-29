jest.mock("../../lib/theme", () => ({
  vars: {
    accent: { primary: "A" },
    muted: "M",
    inkSoft: "I",
    status: { error: "E", warning: "W" },
  },
}));

import { tileEventFromCalendarEvent } from "@/utils/calendar-rendering/tileEvent";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import { EventType } from "@/types/prisma";

// The tile and popover components read loosely typed fields off the bag, so the
// type checker cannot see a missing key: the exact output is pinned per kind.

const day = (h: number, m = 0) => new Date(2026, 5, 8, h, m);

const FIXTURES: CalendarEvent[] = [
  {
    kind: EventType.planner,
    id: "task-1",
    title: "Write report",
    start: day(9),
    end: day(10, 30),
    editable: true,
    color: "#3366ff",
    borderColor: "#112244",
    props: {
      id: "task-1",
      plannerType: "task",
      eventType: EventType.planner,
      completedStartTime: null,
      completedEndTime: null,
      parentId: "goal-1",
      eventId: "task-1",
      locationId: "loc-1",
    },
  },
  {
    kind: EventType.planner,
    id: "plan-1|2026-06-08T12:00",
    title: "Lunch",
    start: day(12),
    end: day(13),
    editable: true,
    color: "#aa0000",
    borderColor: "#aa0000",
    props: null,
  },
  {
    kind: EventType.template,
    id: "tmpl-1|2026-06-07T23:00",
    title: "Sleep",
    start: new Date(2026, 5, 7, 23, 0),
    end: day(7),
    editable: true,
    templateId: "tmpl-1",
    occurrenceKey: "2026-06-07T23:00",
    moved: false,
    color: "#6655aa",
  },
  {
    kind: EventType.category,
    id: "win-1|2026-06-08",
    title: "Work Time Slot",
    start: day(8),
    end: day(16),
    editable: false,
    categoryId: "category-1",
    categoryName: "Work",
    categoryColor: null,
    isStrict: true,
    trespassingStart: true,
    trespassingEnd: false,
  },
  {
    kind: EventType.travel,
    id: "home-office-2026",
    title: "Travel",
    start: day(8, 30),
    end: day(9),
    editable: false,
    fromLocationId: "home",
    toLocationId: "office",
    fromLocationName: "Home",
    toLocationName: "Office",
    travelMinutes: 30,
    requiredTravelMinutes: 40,
    insufficientTravel: true,
    overconstrained: false,
  },
  {
    kind: EventType.travel,
    id: "office-gym-2026",
    title: "Travel",
    start: day(17),
    end: day(17, 20),
    editable: false,
    fromLocationId: "office",
    toLocationId: null,
    fromLocationName: "Office",
    toLocationName: "Anywhere",
    travelMinutes: 20,
    requiredTravelMinutes: null,
    insufficientTravel: false,
    overconstrained: true,
  },
  {
    kind: EventType.external,
    id: "src-1|uid-1|2026-06-08T14:00:00.000Z",
    title: "Dentist",
    start: day(14),
    end: day(15),
    editable: false,
    sourceId: "src-1",
    uid: "uid-1",
    busy: true,
    allDay: false,
    sourceName: "Personal",
    accent: null,
  },
];

const NON_PLANNER = {
  plannerType: null,
  completedStartTime: null,
  completedEndTime: null,
  parentId: null,
};

const EXPECTED = [
  {
    backgroundColor: "#3366ff",
    borderColor: "#112244",
    extendedProps: {
      id: "task-1",
      plannerType: "task",
      eventType: EventType.planner,
      completedStartTime: null,
      completedEndTime: null,
      parentId: "goal-1",
      eventId: "task-1",
      locationId: "loc-1",
      backgroundColor: "#3366ff",
    },
  },
  {
    backgroundColor: "#aa0000",
    borderColor: "#aa0000",
    extendedProps: { backgroundColor: "#aa0000" },
  },
  {
    backgroundColor: "#6655aa",
    borderColor: "transparent",
    extendedProps: {
      ...NON_PLANNER,
      eventType: EventType.template,
      isTemplateItem: true,
      eventId: "tmpl-1",
    },
  },
  {
    backgroundColor: "A",
    borderColor: "A",
    extendedProps: {
      ...NON_PLANNER,
      eventType: EventType.category,
      eventId: "",
      categoryId: "category-1",
      categoryName: "Work",
      categoryColor: null,
      isStrict: true,
      wrapperId: "win-1|2026-06-08",
      trespassingStart: true,
      trespassingEnd: false,
    },
  },
  {
    backgroundColor: "E",
    borderColor: "E",
    extendedProps: {
      ...NON_PLANNER,
      eventType: EventType.travel,
      eventId: "home-office-2026",
      fromLocationId: "home",
      toLocationId: "office",
      fromLocationName: "Home",
      toLocationName: "Office",
      travelMinutes: 30,
      insufficientTravel: true,
      overconstrained: false,
      requiredTravelMinutes: 40,
    },
  },
  {
    backgroundColor: "W",
    borderColor: "W",
    extendedProps: {
      ...NON_PLANNER,
      eventType: EventType.travel,
      eventId: "office-gym-2026",
      fromLocationId: "office",
      toLocationId: null,
      fromLocationName: "Office",
      toLocationName: "Anywhere",
      travelMinutes: 20,
      insufficientTravel: false,
      overconstrained: true,
      requiredTravelMinutes: null,
    },
  },
  {
    backgroundColor: "",
    borderColor: "",
    extendedProps: {
      ...NON_PLANNER,
      eventType: EventType.external,
      eventId: "src-1|uid-1|2026-06-08T14:00:00.000Z",
      externalSourceId: "src-1",
      externalUid: "uid-1",
      externalBusy: true,
      externalAllDay: false,
      externalSourceName: "Personal",
      externalAccent: "M",
    },
  },
];

describe("tileEventFromCalendarEvent", () => {
  it.each(FIXTURES.map((event, i) => [event.kind, event.id, i] as const))(
    "%s %s",
    (_kind, _id, i) => {
      const { id, title, start, end } = FIXTURES[i];
      expect(tileEventFromCalendarEvent(FIXTURES[i])).toStrictEqual({
        id,
        title,
        start,
        end,
        ...EXPECTED[i],
      });
    },
  );

  it("a travel block with no problem takes the neutral colors", () => {
    const travel = FIXTURES[5];
    if (travel.kind !== EventType.travel) throw new Error("fixture order");
    const tile = tileEventFromCalendarEvent({
      ...travel,
      overconstrained: false,
    });
    expect(tile.backgroundColor).toBe("M");
    expect(tile.borderColor).toBe("I");
  });

  it("a category color and an external accent win over the fallbacks", () => {
    const category = FIXTURES[3];
    const external = FIXTURES[6];
    if (category.kind !== EventType.category) throw new Error("fixture order");
    if (external.kind !== EventType.external) throw new Error("fixture order");
    expect(
      tileEventFromCalendarEvent({ ...category, categoryColor: "#123456" })
        .backgroundColor,
    ).toBe("#123456");
    expect(
      tileEventFromCalendarEvent({ ...external, accent: "#654321" })
        .extendedProps.externalAccent,
    ).toBe("#654321");
  });
});
