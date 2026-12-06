import type { TravelPeriod } from "@circadium/shared/domain/travelTime";

export const SUCCESS_MESSAGE_MS = 3000;

export { MAX_LOCATIONS } from "@/utils/locations/travelRefreshPolicy";

// The order the day runs in, which is the order every surface lists periods.
// `shortLabel` is the cramped form the matrix cells use.
export const TRAVEL_PERIODS: readonly {
  key: TravelPeriod;
  label: string;
  shortLabel: string;
}[] = [
  { key: "rush", label: "Rush", shortLabel: "rush" },
  { key: "regular", label: "Regular", shortLabel: "reg" },
  { key: "night", label: "Night", shortLabel: "night" },
];
