import type { BootstrapPayload } from "@circadium/shared/contracts";
import type { ApiRequest } from "@/api/client";

/** Everything the calendar needs to stand up, read in one snapshot. */
export function fetchCalendarBootstrap(
  apiRequest: ApiRequest,
  signal?: AbortSignal,
): Promise<BootstrapPayload> {
  return apiRequest<BootstrapPayload>("/calendar/bootstrap", { signal });
}
