import {
  getEffectiveTravelTime,
  type TravelPeriod,
} from "@circadium/shared/domain/travelTime";
import type { SerializedTravelTime } from "@circadium/shared/state/slices/schedulingSettingsSlice";

export interface TravelTimeOverrides {
  customRushHourMinutes: number | null;
  customRegularMinutes: number | null;
  customNightMinutes: number | null;
}

export type PeriodDrafts = Record<TravelPeriod, string>;

const GOOGLE_FIELD = {
  rush: "googleRushHourMinutes",
  regular: "googleRegularMinutes",
  night: "googleNightMinutes",
} as const;

const CUSTOM_FIELD = {
  rush: "customRushHourMinutes",
  regular: "customRegularMinutes",
  night: "customNightMinutes",
} as const;

export function googleMinutes(
  travelTime: SerializedTravelTime,
  period: TravelPeriod,
): number {
  return travelTime[GOOGLE_FIELD[period]];
}

export function hasCustomMinutes(
  travelTime: SerializedTravelTime,
  period: TravelPeriod,
): boolean {
  return travelTime[CUSTOM_FIELD[period]] !== null;
}

export function parseMinutes(input: string): number | null {
  const n = Number.parseInt(input, 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

// What the inputs show when the modal opens: the minutes the engine uses today.
export function draftsFromTravelTime(
  travelTime: SerializedTravelTime,
): PeriodDrafts {
  return {
    rush: String(getEffectiveTravelTime(travelTime, "rush")),
    regular: String(getEffectiveTravelTime(travelTime, "regular")),
    night: String(getEffectiveTravelTime(travelTime, "night")),
  };
}

// null = the draft equals Google's value (or is unreadable), so the override is
// dropped and Google's number applies again.
function overrideFor(draft: string, googleValue: number): number | null {
  const n = parseMinutes(draft);
  if (n === null || n === googleValue) return null;
  return n;
}

export function overridesFromDrafts(
  travelTime: SerializedTravelTime,
  drafts: PeriodDrafts,
  timeVarying: boolean,
): TravelTimeOverrides {
  if (timeVarying) {
    return {
      customRushHourMinutes: overrideFor(
        drafts.rush,
        googleMinutes(travelTime, "rush"),
      ),
      customRegularMinutes: overrideFor(
        drafts.regular,
        googleMinutes(travelTime, "regular"),
      ),
      customNightMinutes: overrideFor(
        drafts.night,
        googleMinutes(travelTime, "night"),
      ),
    };
  }
  // Single-value modes (bike, walk): the one input drives all three custom
  // fields so the data shape stays consistent across modes.
  const override = overrideFor(
    drafts.regular,
    googleMinutes(travelTime, "regular"),
  );
  return {
    customRushHourMinutes: override,
    customRegularMinutes: override,
    customNightMinutes: override,
  };
}
