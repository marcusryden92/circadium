import type { GoogleCalendarListEntry } from "@/lib/api/externalCalendars";
import {
  ExternalCalendarKind,
  type ExternalCalendarSource,
  type ExternalEvent,
} from "@/types/prisma";
import { pluralize } from "@/utils/pluralize";
import { formatShortDateTime } from "@/utils/timeFormatting";

// What one provider's OAuth callback flag reads as: the callback lands back
// on settings with ?<param>=connected|error.
export type OAuthNoticeCopy = {
  param: string;
  connected: string;
  failed: string;
};

export function readOAuthNotice(
  params: URLSearchParams,
  copy: OAuthNoticeCopy,
): string | null {
  const flag = params.get(copy.param);
  if (!flag) return null;
  return flag === "connected" ? copy.connected : copy.failed;
}

export function sourceSubtitle(source: ExternalCalendarSource): string {
  return source.kind === ExternalCalendarKind.GOOGLE
    ? `Google · ${source.url}`
    : source.kind === ExternalCalendarKind.MICROSOFT
      ? "Microsoft account calendar"
      : source.url;
}

export function sourceMetaLine(
  source: ExternalCalendarSource,
  eventCount: number,
): string {
  const refreshed = source.lastFetchedAt
    ? ` · refreshed ${formatShortDateTime(source.lastFetchedAt, {
        fallback: "",
      })}`
    : "";
  const overlay =
    source.mode === "VISUAL"
      ? " · overlay only — the scheduler may place work over these events"
      : "";
  return `${eventCount} ${pluralize(eventCount, "event")}${refreshed}${overlay}`;
}

export function googleCalendarRoleLabel(
  calendar: Pick<GoogleCalendarListEntry, "primary" | "accessRole">,
): string {
  return calendar.primary
    ? "primary"
    : calendar.accessRole === "freeBusyReader"
      ? "free/busy only"
      : calendar.accessRole;
}

export function countBySourceId(
  events: readonly Pick<ExternalEvent, "sourceId">[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const event of events) {
    counts.set(event.sourceId, (counts.get(event.sourceId) ?? 0) + 1);
  }
  return counts;
}
