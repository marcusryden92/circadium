import type {
  BootstrapPayload,
  ExternalCalendarSource,
  ExternalEvent,
} from "@circadium/shared/contracts";
import type { ApiRequest } from "@/api/client";

/** Everything the calendar needs to stand up, read in one snapshot. */
export function fetchCalendarBootstrap(
  apiRequest: ApiRequest,
  signal?: AbortSignal,
): Promise<BootstrapPayload> {
  return apiRequest<BootstrapPayload>("/calendar/bootstrap", { signal });
}

export type ExternalCalendars = {
  sources: ExternalCalendarSource[];
  events: ExternalEvent[];
};

/** Imported calendars are outside the bootstrap. Reads what the API holds. */
export function fetchExternalCalendars(
  apiRequest: ApiRequest,
  signal?: AbortSignal,
): Promise<ExternalCalendars> {
  return apiRequest<ExternalCalendars>("/external-calendars", { signal });
}
