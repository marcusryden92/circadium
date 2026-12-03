import { handleTemplateEventCopy } from "@/utils/template-handlers/templateEventHandlers";
import {
  occurrenceEventId,
  occurrenceKey,
  serializeRecurrenceExceptions,
} from "@circadium/shared/domain/planRecurrence";
import type { EventTemplate } from "@/types/prisma";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";

// Europe/Stockholm (pinned in jest.config) falls back 2026-10-25 03:00 -> 02:00.
const START = new Date(2026, 9, 24, 23);
const KEY = occurrenceKey(START);

function copiedDuration(end: Date, recurrenceExceptions: string | null) {
  const source = {
    id: "sleep",
    duration: 480,
    recurrenceExceptions,
  } as EventTemplate;
  const tile: TileEvent = {
    id: occurrenceEventId("sleep", KEY),
    title: "Sleep",
    start: START,
    end,
    backgroundColor: "#3b82f6",
    borderColor: "transparent",
    extendedProps: {},
  };
  let rows: EventTemplate[] = [source];
  handleTemplateEventCopy(
    (next) => {
      rows = typeof next === "function" ? next(rows) : next;
    },
    tile,
    "u1",
  );
  return rows[1].duration;
}

describe("duplicating a template from a DST-night tile", () => {
  it("keeps the clock length of a regular occurrence", () => {
    expect(copiedDuration(new Date(2026, 9, 25, 7), null)).toBe(480);
  });

  it("keeps the elapsed length of a moved occurrence", () => {
    const moved = serializeRecurrenceExceptions([
      { key: KEY, type: "moved", newStart: START.toISOString() },
    ]);
    expect(copiedDuration(new Date(2026, 9, 25, 6), moved)).toBe(480);
  });
});
