import type {
  BootstrapPayload,
  CategoryEvent,
  EventTemplate,
  ExternalCalendarSource,
  ExternalEvent,
  SimpleEvent,
  SimpleEventExtendedProps,
  TravelEvent,
} from "@circadium/shared/contracts";
import type { ExternalCalendars } from "@/api/calendar";
import type { CalendarSource } from "@/calendar/useCalendarSource";

const STAMP = "2026-01-01T00:00:00.000Z";

export function plannerRow(
  id: string,
  start: Date,
  end: Date,
  over: Partial<SimpleEvent> = {},
  props: Partial<SimpleEventExtendedProps> = {},
): SimpleEvent {
  return {
    id,
    title: id,
    start: start.toISOString(),
    end: end.toISOString(),
    duration: null,
    userId: "user-1",
    rrule: null,
    backgroundColor: "#3B82F6",
    borderColor: "#3B82F6",
    createdAt: STAMP,
    updatedAt: STAMP,
    extendedProps: {
      id,
      plannerType: "task",
      eventType: "planner",
      completedStartTime: null,
      completedEndTime: null,
      parentId: null,
      eventId: id,
      ...props,
    },
    ...over,
  };
}

// The API sends the weekday by name; the type has the local integer.
type TemplateOver = Partial<Omit<EventTemplate, "startDay">> & {
  startDay?: string;
};

export function templateRow(over: TemplateOver = {}): EventTemplate {
  return {
    id: "sleep",
    title: "Sleep",
    startDay: "saturday",
    startTime: "23:00",
    duration: 8 * 60,
    color: "#1E3A8A",
    userId: "user-1",
    recurrenceExceptions: null,
    ...over,
  } as unknown as EventTemplate;
}

export function windowRow(start: Date, end: Date): CategoryEvent {
  return {
    id: "window-1",
    start: start.toISOString(),
    end: end.toISOString(),
    trespassingStart: false,
    trespassingEnd: true,
    categoryTimeWindowId: "ctw-1",
    categoryId: "work",
    userId: "user-1",
    createdAt: STAMP,
    updatedAt: STAMP,
  };
}

export function travelRow(
  start: Date,
  end: Date,
  over: Partial<TravelEvent> = {},
): TravelEvent {
  return {
    id: "travel-1",
    start: start.toISOString(),
    end: end.toISOString(),
    fromLocationId: "home",
    toLocationId: "office",
    travelMinutes: 60,
    requiredTravelMinutes: null,
    insufficientTravel: false,
    overconstrained: false,
    userId: "user-1",
    createdAt: STAMP,
    updatedAt: STAMP,
    ...over,
  };
}

export function externalData(start: Date, end: Date): ExternalCalendars {
  const source = {
    id: "source-1",
    name: "Team",
    color: "#F97316",
    enabled: true,
    mode: "BUSY",
    modeExceptions: null,
  } as ExternalCalendarSource;
  const event: ExternalEvent = {
    id: "external-1",
    sourceId: "source-1",
    userId: "user-1",
    uid: "uid-1",
    title: "Standup",
    start: start.toISOString(),
    end: end.toISOString(),
    allDay: false,
  };
  return { sources: [source], events: [event] };
}

export function bootstrap(
  over: Partial<BootstrapPayload> = {},
): BootstrapPayload {
  return {
    dataVersion: 1,
    planner: [],
    calendar: [],
    template: [],
    categories: [],
    categoryEvents: [],
    travelEvents: [],
    engineMessages: [],
    queues: [],
    dependencies: [],
    locations: [],
    travelTimes: [],
    schedulingPreferences: {
      bufferTimeMinutes: 0,
      defaultTransportMode: "DRIVING",
      weekStartDay: 1,
    },
    ...over,
  };
}

export function source(over: Partial<CalendarSource> = {}): CalendarSource {
  return {
    calendar: [],
    templates: [],
    categories: [],
    categoryEvents: [],
    travelEvents: [],
    locations: [],
    externalEvents: [],
    externalSources: [],
    weekStartDay: 1,
    ...over,
  };
}

/** One event of every stream on Monday 2026-06-08; the planner one overnight. */
export function allStreams(): BootstrapPayload & { external: ExternalCalendars } {
  const at = (hour: number, minute = 0) => new Date(2026, 5, 8, hour, minute);
  return {
    ...bootstrap({
      calendar: [plannerRow("Report", at(22), at(26))],
      template: [
        templateRow({
          id: "gym",
          title: "Gym",
          startDay: "monday",
          startTime: "18:00",
          duration: 60,
        }),
      ],
      categories: [
        { id: "work", name: "Work", color: "#22C55E", isStrict: false },
      ] as BootstrapPayload["categories"],
      categoryEvents: [windowRow(at(9), at(17))],
      travelEvents: [travelRow(at(8), at(9))],
      locations: [
        { id: "home", name: "Home", address: "", placeId: "" },
        { id: "office", name: "Office", address: "", placeId: "" },
      ],
    }),
    external: externalData(at(10), at(11)),
  };
}
