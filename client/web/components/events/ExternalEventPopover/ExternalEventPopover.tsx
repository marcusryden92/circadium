"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import { CalendarClock, RefreshCw, Settings } from "lucide-react";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  applyExternalRefresh,
  upsertExternalSource,
} from "@circadium/shared/state/slices/externalCalendarSlice";
import {
  refreshExternalCalendarSource,
  toggleExternalEventBusyException,
  updateExternalCalendarSource,
  setExternalEventLocation,
} from "@/lib/api/externalCalendars";
import { toggleModeException } from "@circadium/shared/domain/external-calendar/modeExceptions";
import {
  setLocationException,
  clearLocationException,
  hasLocationException,
  resolveExternalEventLocation,
} from "@circadium/shared/domain/external-calendar/locationExceptions";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useExternalSources, useLocations } from "@/hooks/useCalendarData";
import type { RuntimeEventExtendedProps } from "@/types/ui";
import { Button, TypeBadge } from "@/components/ui";
import { NEUTRAL_FALLBACK_COLOR } from "@/lib/theme/categoryColor";
import { CalendarPopover } from "../CalendarPopover";
import { PopoverColorPicker } from "../popover/PopoverColorPicker";
import { PopoverLocationPicker } from "../popover/PopoverLocationPicker";
import {
  POPOVER_WIDTH,
  popoverBody,
  fullBleedLandscape,
  PopoverHeader,
  PopoverTitleRow,
  PopoverWhen,
  PopoverNote,
  PopoverToggleField,
  PopoverFooter,
} from "../popover";

interface ExternalEventPopoverProps {
  event: TileEvent;
  eventRect: DOMRect;
  startTime: Date;
  endTime: Date;
  onClose: () => void;
}

const POPOVER_HEIGHT = 360;

const ExternalEventPopover: React.FC<ExternalEventPopoverProps> = ({
  event,
  eventRect,
  startTime,
  endTime,
  onClose,
}) => {
  const router = useRouter();
  const dispatch = useDispatch<AppDispatch>();
  const externalSources = useExternalSources();
  const locations = useLocations();
  const { updateAll } = useCalendarActions();
  const [refreshing, setRefreshing] = useState(false);

  const ext = event.extendedProps as RuntimeEventExtendedProps;
  const sourceId = ext.externalSourceId;
  const uid = ext.externalUid;
  const busy = !!ext.externalBusy;
  const allDay = !!ext.externalAllDay;
  const source = externalSources.find((s) => s.id === sourceId);
  const sourceName =
    source?.name ?? ext.externalSourceName ?? "Imported calendar";

  const overridden = !!source && !!uid && hasLocationException(source.locationExceptions, uid);
  const locationValue =
    source && uid ? resolveExternalEventLocation(source, uid) : null;
  const inheritedLocationName =
    locations.find((l) => l.id === (source?.locationId ?? null))?.name ??
    "Anywhere";

  // Optimistic like the busy toggle: the source's exception map updates in
  // Redux (tile + engine regen follow), the server write settles after.
  const persistLocationExceptions = (
    nextRaw: string | null,
    action: () => ReturnType<typeof setExternalEventLocation>,
  ) => {
    if (!source) return;
    const prev = source;
    dispatch(upsertExternalSource({ ...source, locationExceptions: nextRaw }));
    updateAll();
    void action().then((result) => {
      if (result.success) {
        dispatch(upsertExternalSource(result.source));
      } else {
        dispatch(upsertExternalSource(prev));
        updateAll();
      }
    });
  };

  const onToggleLocationOverride = () => {
    if (!source || !uid) return;
    if (overridden) {
      persistLocationExceptions(
        clearLocationException(source.locationExceptions, uid),
        () => setExternalEventLocation(source.id, uid, { inherit: true }),
      );
    } else {
      const seed = source.locationId ?? null;
      persistLocationExceptions(
        setLocationException(source.locationExceptions, uid, seed),
        () =>
          setExternalEventLocation(source.id, uid, { locationId: seed }),
      );
    }
  };

  const onChangeLocation = (locationId: string | null) => {
    if (!source || !uid) return;
    persistLocationExceptions(
      setLocationException(source.locationExceptions, uid, locationId),
      () => setExternalEventLocation(source.id, uid, { locationId }),
    );
  };

  // Optimistic like the settings row: the source recolors in Redux
  // immediately (color is render-only, no regen), the server write settles
  // in the background and rolls back on failure.
  const onChangeColor = (color: string) => {
    if (!source) return;
    dispatch(upsertExternalSource({ ...source, color }));
    void updateExternalCalendarSource(source.id, { color }).then((result) => {
      dispatch(upsertExternalSource(result.success ? result.source : source));
    });
  };

  // Optimistic: the exception flips in Redux immediately (tile + engine regen
  // follow from state), the server write settles in the background and rolls
  // back on failure.
  const onToggleBusy = () => {
    if (!source || !uid) return;
    dispatch(
      upsertExternalSource({
        ...source,
        modeExceptions: toggleModeException(source.modeExceptions, uid),
      }),
    );
    updateAll();
    void toggleExternalEventBusyException(source.id, uid).then((result) => {
      if (result.success) {
        dispatch(upsertExternalSource(result.source));
      } else {
        dispatch(upsertExternalSource(source));
        updateAll();
      }
    });
  };

  const onRefreshSource = async () => {
    if (!source || refreshing) return;
    setRefreshing(true);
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
      setRefreshing(false);
    }
  };

  return (
    <CalendarPopover
      anchorRect={eventRect}
      width={POPOVER_WIDTH}
      height={POPOVER_HEIGHT}
      title={event.title || "Imported event"}
      onClose={onClose}
    >
      {({ startDrag, isDragging }) => (
        <>
          <PopoverHeader
            onStartDrag={startDrag}
            isDragging={isDragging}
            onClose={onClose}
            badges={
              <TypeBadge size="sm" tone="type">
                imported
              </TypeBadge>
            }
          />

          <PopoverTitleRow
            titleAttr={event.title}
            staticContent={event.title || "Imported event"}
            trailing={
              source ? (
                <PopoverColorPicker
                  currentColor={source.color ?? NEUTRAL_FALLBACK_COLOR}
                  onChange={onChangeColor}
                />
              ) : undefined
            }
          />

          <div className={popoverBody}>
            <PopoverWhen start={startTime} end={endTime} />

            <PopoverNote
              className={fullBleedLandscape}
              icon={<CalendarClock size={13} strokeWidth={2} aria-hidden />}
            >
              From {sourceName}. Edits happen in the source calendar.
            </PopoverNote>

            {allDay ? (
              <PopoverNote className={fullBleedLandscape}>
                All-day events never block scheduling.
              </PopoverNote>
            ) : (
              <PopoverToggleField
                className={fullBleedLandscape}
                title="Blocks scheduling"
                hint={
                  busy
                    ? "The engine keeps this time free."
                    : "Shown on the calendar only — the engine may schedule over it."
                }
                checked={busy}
                onCheckedChange={onToggleBusy}
                ariaLabel="Blocks scheduling"
              />
            )}

            {!allDay && busy && source && uid && (
              <PopoverLocationPicker
                value={locationValue}
                onChange={onChangeLocation}
                isOverridden={overridden}
                onToggleOverride={onToggleLocationOverride}
                inheritedLocationName={inheritedLocationName}
                inheritedFromLabel={sourceName}
              />
            )}

            <PopoverFooter
              utility={
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    onClose();
                    router.push("/settings");
                  }}
                >
                  <Settings size={13} strokeWidth={2} />
                  Calendar settings
                </Button>
              }
              primary={
                source ? (
                  <Button
                    variant="glass"
                    size="sm"
                    disabled={refreshing}
                    onClick={() => void onRefreshSource()}
                  >
                    <RefreshCw size={13} strokeWidth={2} />
                    {refreshing ? "Refreshing…" : "Refresh calendar"}
                  </Button>
                ) : undefined
              }
            />
          </div>
        </>
      )}
    </CalendarPopover>
  );
};

export default ExternalEventPopover;
