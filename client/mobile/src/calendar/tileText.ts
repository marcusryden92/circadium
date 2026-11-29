import {
  getEventTier,
  type EventTier,
} from "@circadium/shared/calendar-core/eventTier";
import type { CalendarEvent } from "@circadium/shared/calendar-core/model";
import { EventType } from "@circadium/shared/contracts/enums";
import { format } from "date-fns";

// The time is on its own row, so it needs a second line and its padding.
const TIME_MIN_HEIGHT = 48;
const TIME_MIN_WIDTH = 70;

export type TileText = {
  tier: EventTier;
  /** null when the tile is too small for it. */
  title: string | null;
  time: string | null;
};

function clock(date: Date): string {
  return format(date, "HH:mm");
}

export function tileTitle(event: CalendarEvent): string {
  if (event.kind === EventType.travel) {
    return event.fromLocationId && event.toLocationId ? event.title : "Travel";
  }
  return event.title;
}

export function tileText(
  event: CalendarEvent,
  size: { width: number; height: number },
): TileText {
  const tier = getEventTier(size.height);
  const showTime =
    tier === "regular" &&
    size.height >= TIME_MIN_HEIGHT &&
    size.width >= TIME_MIN_WIDTH;
  return {
    tier,
    title: tier === "tiny" ? null : tileTitle(event),
    time: showTime ? `${clock(event.start)} – ${clock(event.end)}` : null,
  };
}

/** Spoken for every tile, the ones too small for text included. */
export function tileLabel(event: CalendarEvent): string {
  return `${tileTitle(event)}, ${clock(event.start)} to ${clock(event.end)}`;
}
