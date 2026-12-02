// The one place a server snapshot is written into the store. The initial
// bootstrap, a stale-sync adoption, a rollback to the last confirmed baseline
// and snapshot impersonation all land here, so they cannot drift apart on
// which slices a snapshot touches.

import type { AppDispatch } from "./store";
import { hydrateSource } from "./slices/calendarSourceSlice";
import { hydrateEngineOutput } from "./slices/engineOutputSlice";
import {
  setAllTravelTimes,
  setDefaultTransportMode,
  setLocations,
  setSchedulingSettings,
} from "./slices/schedulingSettingsSlice";
import type { SchedulingPreferences } from "../contracts";
import { normalizeWeekStartDay } from "../domain/weekdays";
import type { SyncSnapshot } from "../sync/syncLoop";

export function hydrateSyncSnapshot(
  dispatch: AppDispatch,
  snapshot: SyncSnapshot,
): void {
  dispatch(
    hydrateSource({
      planner: snapshot.planner,
      template: snapshot.template,
      categories: snapshot.categories,
      queues: snapshot.queues,
      dependencies: snapshot.dependencies,
    }),
  );
  dispatch(
    hydrateEngineOutput({
      calendar: snapshot.calendar,
      categoryEvents: snapshot.categoryEvents,
      travelEvents: snapshot.travelEvents,
      engineMessages: snapshot.engineMessages,
    }),
  );
  dispatch(setLocations(snapshot.locations));
  dispatch(setAllTravelTimes(snapshot.travelTimes));
}

// Preferences ride the bootstrap payload but sit outside the sync diff, so
// they are hydrated separately: a rollback restores the synced groups only.
export function hydrateSchedulingPreferences(
  dispatch: AppDispatch,
  preferences: SchedulingPreferences,
): void {
  dispatch(
    setSchedulingSettings({
      bufferTimeMinutes: preferences.bufferTimeMinutes,
      weekStartDay: normalizeWeekStartDay(preferences.weekStartDay),
    }),
  );
  dispatch(setDefaultTransportMode(preferences.defaultTransportMode));
}
