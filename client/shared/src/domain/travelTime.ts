import type { TransportMode, TravelTime } from "../contracts";

// The minute columns of a travel-time row. Structural so both the stored
// TravelTime row and the store's serialized row satisfy it.
type TravelMinutes = Pick<
  TravelTime,
  | "googleRushHourMinutes"
  | "googleRegularMinutes"
  | "googleNightMinutes"
  | "customRushHourMinutes"
  | "customRegularMinutes"
  | "customNightMinutes"
>;

export type TravelPeriod = "rush" | "regular" | "night";

// The user's own minutes win over Google's for that period.
export function getEffectiveTravelTime(
  travelTime: TravelMinutes,
  period: TravelPeriod,
): number {
  switch (period) {
    case "rush":
      return (
        travelTime.customRushHourMinutes ?? travelTime.googleRushHourMinutes
      );
    case "regular":
      return travelTime.customRegularMinutes ?? travelTime.googleRegularMinutes;
    case "night":
      return travelTime.customNightMinutes ?? travelTime.googleNightMinutes;
  }
}

export function hasCustomOverride(travelTime: TravelMinutes): boolean {
  return (
    travelTime.customRushHourMinutes !== null ||
    travelTime.customRegularMinutes !== null ||
    travelTime.customNightMinutes !== null
  );
}

// The key of one directed pair in the engine's travel-time matrix.
export function travelPairKey(
  fromLocationId: string,
  toLocationId: string,
): string {
  return `${fromLocationId}->${toLocationId}`;
}

// Whether a stored pair can feed the engine: an unroutable pair has no
// minutes worth using unless the user supplied their own.
export function hasUsableMinutes(
  travelTime: TravelMinutes & { unroutable: boolean },
): boolean {
  return !travelTime.unroutable || hasCustomOverride(travelTime);
}

const TIME_VARYING_MODES = new Set<TransportMode>([
  "DRIVING",
  "TRANSIT",
]);

export function isTimeVarying(mode: TransportMode): boolean {
  return TIME_VARYING_MODES.has(mode);
}
