import { vars } from "@/lib/theme";
import { EventType } from "@/types/prisma";
import { plannerIdFromEventId } from "@circadium/shared/domain/planRecurrence";

export type EngineTone = "fail" | "warn" | "info" | "done";

// Severity rank: higher = more urgent. Used to fold a list of engine messages
// into the single "worst" tone for header pills.
const TONE_SEVERITY: Record<EngineTone, number> = {
  fail: 3,
  warn: 2,
  info: 1,
  done: 0,
};

// Returns the most severe unresolved tone in a list of messages, or null
// when nothing is failing or warning.
export function worstUnresolved(
  messages: ReadonlyArray<{ tone: EngineTone }>,
): EngineTone | null {
  let worst: EngineTone | null = null;
  for (const m of messages) {
    if (m.tone === "fail" || m.tone === "warn") {
      if (!worst || TONE_SEVERITY[m.tone] > TONE_SEVERITY[worst]) {
        worst = m.tone;
      }
    }
  }
  return worst;
}

export function toneColor(tone: EngineTone) {
  switch (tone) {
    case "fail":
      return vars.status.error;
    case "warn":
      return vars.status.warning;
    case "done":
      return vars.status.success;
    case "info":
    default:
      return vars.status.info;
  }
}

// Header counts for an engine console. The placed count is derived from live
// calendar state, not the SCHEDULED_OK payload, so the header stays accurate
// after user edits (dismissed card, pending regen). Both sources agree at emit
// time; only diverge in the seam between an edit and the next regen. With
// `subtreeIds`, only events whose planner row is in that set are counted.
export function engineSummaryCounts(
  messages: ReadonlyArray<{ tone: EngineTone }>,
  calendarEvents: ReadonlyArray<{
    id: string;
    extendedProps?: { eventType?: string } | null;
  }>,
  subtreeIds?: ReadonlySet<string>,
) {
  return {
    failCount: messages.filter((m) => m.tone === "fail").length,
    warnCount: messages.filter((m) => m.tone === "warn").length,
    placedCount: calendarEvents.filter(
      (e) =>
        e.extendedProps?.eventType === EventType.planner &&
        (!subtreeIds || subtreeIds.has(plannerIdFromEventId(e.id))),
    ).length,
  };
}
