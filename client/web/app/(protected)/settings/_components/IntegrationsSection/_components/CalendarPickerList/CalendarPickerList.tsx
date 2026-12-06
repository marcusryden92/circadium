"use client";

import { Button } from "@/components/ui";
import { grayscale } from "@/lib/theme/scales";
import type { ProviderConnection } from "../../_hooks/useProviderConnection";
import {
  sourceError,
  emptyNote,
  calendarPickerList,
  calendarPickerRow,
  calendarDot,
  calendarPickerName,
  calendarPickerRole,
} from "../../IntegrationsSection.css";

type CalendarPickerListProps = {
  connection: ProviderConnection;
};

export function CalendarPickerList({ connection }: CalendarPickerListProps) {
  const {
    pickerError,
    pickerCalendars,
    connectedCalendarIds,
    addingCalendarId,
    addCalendar,
  } = connection;
  return (
    <div className={calendarPickerList}>
      {pickerError && <span className={sourceError}>{pickerError}</span>}
      {pickerCalendars === null ? (
        <span className={emptyNote}>Loading calendars…</span>
      ) : (
        pickerCalendars.map((calendar) => {
          const already = connectedCalendarIds.has(calendar.id);
          const adding = addingCalendarId === calendar.id;
          return (
            <div key={calendar.id} className={calendarPickerRow}>
              <span
                aria-hidden
                className={calendarDot}
                style={{
                  background: calendar.color ?? grayscale[65],
                }}
              />
              <span className={calendarPickerName}>{calendar.name}</span>
              <span className={calendarPickerRole}>{calendar.roleLabel}</span>
              <Button
                variant="glass"
                size="sm"
                disabled={already || adding}
                onClick={() => void addCalendar(calendar)}
              >
                {already ? "Added" : adding ? "Adding…" : "Add"}
              </Button>
            </div>
          );
        })
      )}
    </div>
  );
}
