"use client";

import { useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useFlashValue } from "@/hooks/useFlashAnimation";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useLocations } from "@/hooks/useCalendarData";
import * as locationActions from "@/lib/api/locations";
import { useCreateLocation } from "@/hooks/useCreateLocation";
import { useFetchMissingTravelTimes } from "@/hooks/useFetchMissingTravelTimes";
import { useTransportModeSetting } from "@/hooks/useTransportModeSetting";
import { hasEnoughLocationsForTravel } from "@/utils/locations/travelRefreshPolicy";
import { upsertById } from "@circadium/shared/domain/generalUtils";
import { describeApiError } from "@/lib/api/errorMessage";
import { hasCustomOverride } from "@circadium/shared/domain/travelTime";
import type { RootState } from "@circadium/shared/state/store";
import {
  upsertLocation,
  removeLocation,
  upsertTravelTime,
  removeTravelTimesByLocationId,
  type SerializedLocation,
} from "@circadium/shared/state/slices/schedulingSettingsSlice";
import type { EditLocationDraft } from "../_components/EditLocationModal";
import type { TravelTimeOverrides } from "../_components/EditTravelTimeModal";
import { SUCCESS_MESSAGE_MS } from "../_constants";

// All data access and mutation flows for the Locations page. Reads come from
// Redux only — no fetch on mount. Locations arrive with the calendar
// bootstrap (useFetchCalendarData); a page-level dispatch raced with
// useCalendarServerSync's diff hook and could cascade-delete locations on the
// server if the racing fetch ever returned an empty list.
//
// Mutations split two ways:
//   - Pure Redux dispatches (name edits, deletes, travel-time overrides): the
//     diff in useCalendarServerSync picks them up and syncs.
//   - Server-first actions (create/place-change need Google Places, fetch
//     missing needs the Routes API + budget reservation): these bypass the
//     diff path, so each is followed by markSynced to advance the sync refs.
export function useLocationsPageState() {
  const dispatch = useDispatch();
  const locations = useLocations();
  const { markSynced, updateAll } = useCalendarActions();

  const allTravelTimes = useSelector(
    (state: RootState) => state.schedulingSettings.allTravelTimes,
  );
  const isLoaded = useSelector(
    (state: RootState) => state.schedulingSettings.isLoaded,
  );

  const [error, setError] = useState<string | null>(null);
  const [success, flashSuccess] = useFlashValue<string | null>(
    SUCCESS_MESSAGE_MS,
    null,
  );

  const { transportMode, changeTransportMode, status: transportStatus } =
    useTransportModeSetting();
  const createLocation = useCreateLocation();
  const fetchMissing = useFetchMissingTravelTimes();
  const working = fetchMissing.isPending;

  const travelTimes = useMemo(
    () => allTravelTimes.filter((tt) => tt.transportMode === transportMode),
    [allTravelTimes, transportMode],
  );

  const combinedError =
    error ?? fetchMissing.status?.text ?? transportStatus?.text ?? null;

  // Rethrows so the calling modal can keep itself open on failure.
  const addLocation = async (
    name: string,
    placeId: string,
    sessionToken?: string,
  ) => {
    try {
      setError(null);
      await createLocation({ name, placeId, sessionToken });
      flashSuccess(`Added "${name}".`);
    } catch (err) {
      setError(describeApiError(err));
      throw err;
    }
  };

  // Edit splits two ways:
  //   - name-only changes flow through Redux. The diff in useCalendarServerSync
  //     picks them up and sends location.update.
  //   - placeId changes still hit the server directly so updateLocation can do
  //     the Google Places lookup and cascade-delete travel times.
  const saveLocationEdit = async (
    original: SerializedLocation,
    draft: EditLocationDraft,
  ) => {
    const trimmedName = draft.name.trim();

    if (!draft.placeId) {
      dispatch(
        upsertLocation({
          ...original,
          name: trimmedName,
        }),
      );
      flashSuccess("Location updated.");
      return;
    }

    const optimistic: SerializedLocation = {
      ...original,
      name: trimmedName,
    };
    dispatch(upsertLocation(optimistic));

    try {
      const updated = await locationActions.updateLocation(original.id, {
        name: trimmedName !== original.name ? trimmedName : undefined,
        placeId: draft.placeId,
        sessionToken: draft.sessionToken,
      });
      dispatch(upsertLocation(updated));
      // updateLocation cascades the affected travel times server-side; mirror
      // that in Redux so the matrix shows them as missing immediately, and
      // advance the sync refs so neither shows up as a phantom diff.
      dispatch(removeTravelTimesByLocationId(updated.id));
      markSynced("locations", upsertById(locations, updated));
      markSynced(
        "travelTimes",
        allTravelTimes.filter(
          (tt) =>
            tt.fromLocationId !== updated.id && tt.toLocationId !== updated.id,
        ),
      );
      flashSuccess("Location updated.");
    } catch (err) {
      dispatch(upsertLocation(original));
      setError(describeApiError(err));
    }
  };

  // Delete is pure Redux dispatch — the diff sends location.destroy and
  // Prisma cascades the related travel times server-side. The client-side
  // travel-time removal keeps the matrix in sync immediately.
  const deleteLocation = (locationId: string) => {
    const original = locations.find((l) => l.id === locationId);
    if (!original) return;
    dispatch(removeLocation(locationId));
    dispatch(removeTravelTimesByLocationId(locationId));
    // Mirror the server's SetNull cascade: planner/category/template rows that
    // pointed at the deleted location fall back to "Anywhere". Routing it
    // through updateAll both nulls the ids and regenerates, so no stale
    // locationId survives in Redux and the calendar drops travel to/from it.
    updateAll(
      (prev) =>
        prev.map((p) =>
          p.locationId === locationId ? { ...p, locationId: null } : p,
        ),
      undefined,
      (prev) =>
        prev.map((t) =>
          t.locationId === locationId ? { ...t, locationId: null } : t,
        ),
      (prev) =>
        prev.map((c) =>
          c.locationId === locationId ? { ...c, locationId: null } : c,
        ),
    );
    flashSuccess("Location deleted.");
  };

  const fetchMissingTravelTimes = async () => {
    if (!hasEnoughLocationsForTravel(locations.length)) {
      setError("Add at least 2 locations to fetch travel times.");
      return;
    }
    setError(null);
    const result = await fetchMissing.fetchMissing(transportMode);
    if (!result) return;
    const fetchedText =
      result.fetched > 0
        ? `Fetched ${result.fetched} travel time${result.fetched > 1 ? "s" : ""}.`
        : "All travel times are up to date.";
    flashSuccess(
      result.failed > 0
        ? `${fetchedText} ${result.failed} pair${result.failed > 1 ? "s" : ""} couldn't be routed.`
        : fetchedText,
    );
  };

  // Travel-time overrides flow through Redux. The diff picks up the changed
  // custom fields and sends travelTime.update.
  const saveTravelTimeOverrides = (
    travelTimeId: string,
    overrides: TravelTimeOverrides,
  ) => {
    const current = allTravelTimes.find((tt) => tt.id === travelTimeId);
    if (!current) return;
    dispatch(
      upsertTravelTime({
        ...current,
        ...overrides,
      }),
    );
  };

  const clearAllOverrides = () => {
    const customized = travelTimes.filter(hasCustomOverride);
    if (customized.length === 0) return;
    for (const tt of customized) {
      dispatch(
        upsertTravelTime({
          ...tt,
          customRushHourMinutes: null,
          customRegularMinutes: null,
          customNightMinutes: null,
        }),
      );
    }
    flashSuccess("All overrides cleared.");
  };

  return {
    locations,
    travelTimes,
    transportMode,
    isLoaded,
    working,
    success,
    combinedError,
    changeTransportMode,
    addLocation,
    saveLocationEdit,
    deleteLocation,
    fetchMissingTravelTimes,
    saveTravelTimeOverrides,
    clearAllOverrides,
  };
}
