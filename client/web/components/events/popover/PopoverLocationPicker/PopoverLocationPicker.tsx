"use client";

import { MapPin } from "lucide-react";
import { useMemo } from "react";
import { Combobox, Switch } from "@/components/ui";
import { useLocations } from "@/hooks/useCalendarData";
import { locationComboboxOptions } from "./locationComboboxOptions";
import {
  root,
  overrideRow,
  overrideLabel,
  comboWrap,
  valueWrap,
  valueIcon,
  valueText,
} from "./PopoverLocationPicker.css";

interface Props {
  value: string | null;
  onChange: (locationId: string | null) => void;
  /** True when the user has chosen to override the inherited location. */
  isOverridden?: boolean;
  /** Toggle handler; when omitted, override controls are hidden entirely. */
  onToggleOverride?: () => void;
  inheritedLocationName?: string;
  inheritedFromLabel?: string;
}

// Fixed dropdown width so swapping between short and long location names
// doesn't shift the surrounding popover layout.
const DROPDOWN_WIDTH = 200;

export function PopoverLocationPicker({
  value,
  onChange,
  isOverridden,
  onToggleOverride,
  inheritedLocationName,
  inheritedFromLabel,
}: Props) {
  const locations = useLocations();

  const hasOverrideControls = !!onToggleOverride;
  const isInheriting = hasOverrideControls && !isOverridden;

  const options = useMemo(() => locationComboboxOptions(locations), [locations]);

  const currentLocation = locations.find((l) => l.id === value);
  const displayName = isInheriting
    ? (inheritedLocationName ?? "Anywhere")
    : (currentLocation?.name ?? "Anywhere");

  return (
    <div className={root}>
      {hasOverrideControls && (
        <div className={overrideRow}>
          <Switch
            checked={!!isOverridden}
            onCheckedChange={() => onToggleOverride?.()}
            aria-label="Override inherited location"
          />
          <span
            className={overrideLabel[isOverridden ? "custom" : "inherited"]}
          >
            {isOverridden
              ? "Custom location"
              : `Inherited${inheritedFromLabel ? ` from ${inheritedFromLabel}` : ""}`}
          </span>
        </div>
      )}
      <div
        className={comboWrap[isInheriting ? "inheriting" : "enabled"]}
        aria-disabled={isInheriting || undefined}
      >
        <Combobox<string | null>
          value={isInheriting ? null : value}
          options={options}
          onChange={(v) => onChange(v)}
          width={DROPDOWN_WIDTH}
          renderValue={() => (
            <span className={valueWrap} title={displayName}>
              <MapPin size={12} strokeWidth={2} className={valueIcon} />
              <span className={valueText}>{displayName}</span>
            </span>
          )}
          ariaLabel="Location"
        />
      </div>
    </div>
  );
}

