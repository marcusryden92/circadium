"use client";

import { useDispatch } from "react-redux";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useLocations } from "@/hooks/useCalendarData";
import { createLocation } from "@/lib/api/locations";
import { upsertById } from "@circadium/shared/domain/generalUtils";
import {
  upsertLocation,
  type SerializedLocation,
} from "@circadium/shared/state/slices/schedulingSettingsSlice";
import type { AppDispatch } from "@circadium/shared/state/store";

type NewLocation = {
  name: string;
  placeId: string;
  sessionToken?: string;
};

/**
 * Creates a location server-first (its id and coordinates come from Google
 * Places), puts the returned row into the store and advances the sync baseline
 * so the diff does not send the server's own row back. Throws on failure.
 * `known` is the location list the baseline should grow from; a caller
 * creating several in a row passes the previous result's `locations`, because
 * the store has not re-rendered between them.
 */
export function useCreateLocation() {
  const dispatch = useDispatch<AppDispatch>();
  const currentLocations = useLocations();
  const { markSynced } = useCalendarActions();

  return async (
    input: NewLocation,
    known: SerializedLocation[] = currentLocations,
  ) => {
    const created = await createLocation(input);
    dispatch(upsertLocation(created));
    const locations = upsertById(known, created);
    markSynced("locations", locations);
    return { created, locations };
  };
}
