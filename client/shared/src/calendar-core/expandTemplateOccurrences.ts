import { addDays, addMinutes } from "date-fns";
import type { EventTemplate } from "../contracts";
import {
  occurrenceKey,
  parseRecurrenceExceptions,
  type PlanOccurrenceException,
} from "../domain/planRecurrence";
import { atWallMinute, shiftWall } from "./layout/wallClock";
import { startDayAsInt } from "./weekStructure";

// A template recurs weekly on its fixed startDay/startTime for `duration`
// minutes. Every renderer expands templates through this one function, so the
// tiles any surface draws are the same occurrences. Occurrences are keyed by
// the local wall-clock of their rule position — the same key the planner's
// recurrence model uses — so moved and deleted exceptions line up with the
// engine's view of the week.
//
// The engine (masksToIntervals) is the authority on spans, and it measures the
// two kinds differently across a DST change. A regular occurrence ends at
// start + duration on the clock, so sleep 23:00 + 8h ends at 07:00 on both
// transition nights. A moved one is pinned to an instant and lasts its duration
// in elapsed minutes. Tiles must match both, or they cover time the engine
// schedules into.
export interface TemplateOccurrence {
  key: string;
  templateId: string;
  title: string;
  start: Date;
  end: Date;
  moved: boolean;
}

// Safety net only — the loop is bounded by rangeEnd. Ten years of weekly
// positions comfortably exceeds any range a renderer asks for.
const MAX_TEMPLATE_OCCURRENCES = 520;

// Half-open overlap with [rangeStart, rangeEnd). A zero-length span counts
// when it starts inside the range, so a degenerate occurrence is not lost.
function overlapsRange(
  start: Date,
  end: Date,
  rangeStart: Date,
  rangeEnd: Date,
): boolean {
  const startMs = start.getTime();
  if (!(startMs < rangeEnd.getTime())) return false;
  return end.getTime() > rangeStart.getTime() || startMs >= rangeStart.getTime();
}

// Returns every occurrence whose span overlaps [rangeStart, rangeEnd), sorted
// by start. An overnight occurrence that began before rangeStart is included,
// and a moved occurrence is included wherever its new span lands, regardless of
// where its rule position falls.
export function expandTemplateOccurrences(args: {
  template: EventTemplate;
  rangeStart: Date;
  rangeEnd: Date;
}): TemplateOccurrence[] {
  const { template, rangeStart, rangeEnd } = args;

  const [hours, minutes] = template.startTime.split(":").map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return [];

  const startDay = startDayAsInt(template);

  const exceptions: PlanOccurrenceException[] = parseRecurrenceExceptions(
    template.recurrenceExceptions,
  );
  // Any exception takes its key out of the series: deleted ones vanish, moved
  // ones are emitted from the exception list below.
  const exceptionKeys = new Set(exceptions.map((e) => e.key));

  const occurrences: TemplateOccurrence[] = [];

  // Anchor far enough back that an occurrence still running at rangeStart is
  // reached: the template's weekday on or before rangeStart - duration.
  const startMinute = hours * 60 + minutes;
  const lookback = shiftWall(rangeStart, 0, -template.duration);
  const backShift = (lookback.getDay() - startDay + 7) % 7;
  const anchorDay = addDays(atWallMinute(lookback, 0), -backShift);

  for (let n = 0; n < MAX_TEMPLATE_OCCURRENCES; n++) {
    // Both edges are built from the calendar day rather than stepped from the
    // previous occurrence, so a start inside the spring-forward gap shifts on
    // that day alone and its end still follows the nominal start.
    const ruleDay = addDays(anchorDay, n * 7);
    const ruleStart = atWallMinute(ruleDay, startMinute);
    if (ruleStart.getTime() >= rangeEnd.getTime()) break;
    const ruleEnd = atWallMinute(ruleDay, startMinute + template.duration);
    if (!overlapsRange(ruleStart, ruleEnd, rangeStart, rangeEnd)) continue;

    const key = occurrenceKey(ruleStart);
    if (exceptionKeys.has(key)) continue;

    occurrences.push({
      key,
      templateId: template.id,
      title: template.title,
      start: ruleStart,
      end: ruleEnd,
      moved: false,
    });
  }

  for (const exception of exceptions) {
    if (exception.type !== "moved") continue;
    const start = new Date(exception.newStart);
    const end = addMinutes(
      start,
      exception.durationMinutes ?? template.duration,
    );
    if (!overlapsRange(start, end, rangeStart, rangeEnd)) continue;
    occurrences.push({
      key: exception.key,
      templateId: template.id,
      title: template.title,
      start,
      end,
      moved: true,
    });
  }

  occurrences.sort((a, b) => a.start.getTime() - b.start.getTime());
  return occurrences;
}
