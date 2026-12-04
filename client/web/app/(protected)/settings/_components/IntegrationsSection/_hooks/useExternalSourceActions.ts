"use client";

import { useCallback, useState } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  applyExternalRefresh,
  upsertExternalSource,
  removeExternalSource,
} from "@circadium/shared/state/slices/externalCalendarSlice";
import {
  addExternalCalendarSource,
  refreshExternalCalendarSource,
  updateExternalCalendarSource,
  deleteExternalCalendarSource,
} from "@/lib/api/externalCalendars";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useExternalEvents } from "@/hooks/useCalendarData";
import { useServerAction } from "@/hooks/useServerAction";
import type { ExternalCalendarSource } from "@/types/prisma";

export type ExternalSourcePatch = Parameters<
  typeof updateExternalCalendarSource
>[1];

/**
 * The imported-source actions of the integrations section: the add-by-URL
 * form, refresh, the per-source patches, and removal behind its confirm.
 */
export function useExternalSourceActions() {
  const dispatch = useDispatch<AppDispatch>();
  const externalEvents = useExternalEvents();
  const { updateAll } = useCalendarActions();

  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [confirmRemove, setConfirmRemove] =
    useState<ExternalCalendarSource | null>(null);
  const [busySourceId, setBusySourceId] = useState<string | null>(null);

  const addAction = useServerAction(addExternalCalendarSource);

  const handleAdd = useCallback(async () => {
    if (!url.trim()) return;
    addAction.clear();
    const result = await addAction.run({
      url,
      name: name.trim() || undefined,
    });
    if (!result) return;
    if (!result.success) {
      addAction.setError(result.error);
      return;
    }
    dispatch(
      applyExternalRefresh({ source: result.source, events: result.events }),
    );
    updateAll();
    setUrl("");
    setName("");
    addAction.setSuccess(
      `Connected "${result.source.name}" — ${result.events.length} events imported.`,
    );
  }, [url, name, addAction, dispatch, updateAll]);

  const handleRefresh = useCallback(
    async (source: ExternalCalendarSource) => {
      setBusySourceId(source.id);
      try {
        const result = await refreshExternalCalendarSource(source.id);
        if (result.success) {
          dispatch(
            applyExternalRefresh({
              source: result.source,
              events: result.events,
            }),
          );
          updateAll();
        } else if (result.source) {
          dispatch(upsertExternalSource(result.source));
        }
      } finally {
        setBusySourceId(null);
      }
    },
    [dispatch, updateAll],
  );

  const handlePatch = useCallback(
    async (
      source: ExternalCalendarSource,
      patch: ExternalSourcePatch,
      regen: boolean,
    ) => {
      // Optimistic: the row and the regen reflect the change immediately;
      // the server result settles it, a failure rolls both back.
      dispatch(upsertExternalSource({ ...source, ...patch }));
      if (regen) updateAll();
      const result = await updateExternalCalendarSource(source.id, patch);
      if (result.success) {
        dispatch(upsertExternalSource(result.source));
      } else {
        dispatch(upsertExternalSource(source));
        if (regen) updateAll();
      }
    },
    [dispatch, updateAll],
  );

  const handleRemove = useCallback(async () => {
    if (!confirmRemove) return;
    const source = confirmRemove;
    const events = externalEvents.filter((e) => e.sourceId === source.id);
    setConfirmRemove(null);
    // Optimistic: the source and its events leave the calendar immediately;
    // a failed delete restores them wholesale.
    dispatch(removeExternalSource(source.id));
    updateAll();
    const result = await deleteExternalCalendarSource(source.id);
    if (!result.success) {
      dispatch(applyExternalRefresh({ source, events }));
      updateAll();
    }
  }, [confirmRemove, externalEvents, dispatch, updateAll]);

  return {
    url,
    setUrl,
    name,
    setName,
    addAction,
    confirmRemove,
    setConfirmRemove,
    busySourceId,
    handleAdd,
    handleRefresh,
    handlePatch,
    handleRemove,
  };
}
