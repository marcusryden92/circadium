"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  applyExternalRefresh,
  removeExternalSource,
} from "@circadium/shared/state/slices/externalCalendarSlice";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useExternalSources } from "@/hooks/useCalendarData";
import type { CalendarPickerEntry, ProviderConfig } from "../_utils/providers";

// null = status still loading.
type ConnectionStatus = {
  connected: boolean;
  email?: string | null;
} | null;

export type ProviderConnection = {
  status: ConnectionStatus;
  notice: string | null;
  setNotice: (notice: string | null) => void;
  confirmDisconnect: boolean;
  setConfirmDisconnect: (open: boolean) => void;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  pickerCalendars: CalendarPickerEntry[] | null;
  pickerError: string | null;
  addingCalendarId: string | null;
  connectedCalendarIds: Set<string>;
  sourceCount: number;
  openPicker: () => Promise<void>;
  addCalendar: (calendar: CalendarPickerEntry) => Promise<void>;
  disconnect: () => Promise<void>;
};

/**
 * One connected calendar account (Google or Microsoft): its status, the
 * notice under its row, the calendar picker, adding a calendar from it, and
 * disconnecting it. Everything provider-specific comes from `provider`.
 */
export function useProviderConnection<
  Entry,
  Disconnected extends { removedSourceIds: string[] },
>(provider: ProviderConfig<Entry, Disconnected>): ProviderConnection {
  const {
    kind,
    getStatus,
    listCalendars,
    toPickerEntry,
    addSource,
    disconnect: disconnectAccount,
    disconnectedNotice,
  } = provider;
  const dispatch = useDispatch<AppDispatch>();
  const externalSources = useExternalSources();
  const { updateAll } = useCalendarActions();

  const [status, setStatus] = useState<ConnectionStatus>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerCalendars, setPickerCalendars] = useState<
    CalendarPickerEntry[] | null
  >(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [addingCalendarId, setAddingCalendarId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    void getStatus().then(setStatus);
  }, [getStatus]);

  const sources = useMemo(
    () => externalSources.filter((s) => s.kind === kind),
    [externalSources, kind],
  );
  const sourceCount = sources.length;

  const connectedCalendarIds = useMemo(
    () => new Set(sources.map((s) => s.url)),
    [sources],
  );

  const openPicker = useCallback(async () => {
    setPickerOpen(true);
    setPickerError(null);
    setPickerCalendars(null);
    const result = await listCalendars();
    if (result.success) {
      setPickerCalendars(
        result.calendars.map((calendar) => toPickerEntry(calendar)),
      );
    } else {
      setPickerCalendars([]);
      setPickerError(result.error);
    }
  }, [listCalendars, toPickerEntry]);

  const addCalendar = useCallback(
    async (calendar: CalendarPickerEntry) => {
      setAddingCalendarId(calendar.id);
      setPickerError(null);
      try {
        const result = await addSource({
          calendarId: calendar.id,
          name: calendar.name,
          color: calendar.color,
        });
        if (result.success) {
          dispatch(
            applyExternalRefresh({
              source: result.source,
              events: result.events,
            }),
          );
          updateAll();
        } else {
          setPickerError(result.error);
        }
      } finally {
        setAddingCalendarId(null);
      }
    },
    [addSource, dispatch, updateAll],
  );

  const disconnect = useCallback(async () => {
    setConfirmDisconnect(false);
    const result = await disconnectAccount();
    if (!result.success) return;
    setStatus({ connected: false });
    setPickerOpen(false);
    setPickerCalendars(null);
    for (const id of result.removedSourceIds) {
      dispatch(removeExternalSource(id));
    }
    if (result.removedSourceIds.length > 0) updateAll();
    setNotice(disconnectedNotice(result));
  }, [disconnectAccount, disconnectedNotice, dispatch, updateAll]);

  return {
    status,
    notice,
    setNotice,
    confirmDisconnect,
    setConfirmDisconnect,
    pickerOpen,
    setPickerOpen,
    pickerCalendars,
    pickerError,
    addingCalendarId,
    connectedCalendarIds,
    sourceCount,
    openPicker,
    addCalendar,
    disconnect,
  };
}
