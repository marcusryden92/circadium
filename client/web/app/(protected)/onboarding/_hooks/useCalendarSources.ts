"use client";

import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  applyExternalRefresh,
  removeExternalSource,
} from "@circadium/shared/state/slices/externalCalendarSlice";
import {
  addExternalCalendarSource,
  deleteExternalCalendarSource,
} from "@/lib/api/externalCalendars";
import { describeApiError } from "@/lib/api/errorMessage";
import { ensureFreshSession } from "@/lib/session/refresh";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useExternalEvents } from "@/hooks/useCalendarData";
import type { ExternalCalendarSource } from "@/types/prisma";

export type AddLinkResult =
  | { ok: true; name: string; eventCount: number }
  | { ok: false; error: string };

// Adding or removing an imported calendar from the onboarding page. Every
// change lands in the externalCalendar slice and regenerates the calendar at
// once, so the assistant and the reveal that follow already work around it.
export function useCalendarSources() {
  const dispatch = useDispatch<AppDispatch>();
  const externalEvents = useExternalEvents();
  const { updateAll } = useCalendarActions();
  const [adding, setAdding] = useState(false);

  const addLink = useCallback(
    async (url: string): Promise<AddLinkResult> => {
      setAdding(true);
      try {
        await ensureFreshSession();
        const result = await addExternalCalendarSource({ url: url.trim() });
        if (!result.success) return { ok: false, error: result.error };
        dispatch(
          applyExternalRefresh({
            source: result.source,
            events: result.events,
          }),
        );
        updateAll();
        return {
          ok: true,
          name: result.source.name,
          eventCount: result.events.length,
        };
      } catch (err) {
        return { ok: false, error: describeApiError(err) };
      } finally {
        setAdding(false);
      }
    },
    [dispatch, updateAll],
  );

  const remove = useCallback(
    async (source: ExternalCalendarSource) => {
      const events = externalEvents.filter((e) => e.sourceId === source.id);
      // Optimistic, like Settings: a failed delete puts the source back.
      dispatch(removeExternalSource(source.id));
      updateAll();
      const result = await deleteExternalCalendarSource(source.id);
      if (!result.success) {
        dispatch(applyExternalRefresh({ source, events }));
        updateAll();
      }
    },
    [dispatch, externalEvents, updateAll],
  );

  return { adding, addLink, remove };
}
