"use client";

import { RangeSlider, Switch } from "@/components/ui";

export type GraphViewToggleKey =
  | "leafView"
  | "hoverLabels"
  | "showCompleted"
  | "showLooseTasks";

export type GraphViewToggles = Record<
  GraphViewToggleKey,
  { checked: boolean; onChange: (checked: boolean) => void }
>;

const VIEW_TOGGLES: {
  key: GraphViewToggleKey;
  label: string;
  ariaLabel: string;
}[] = [
  {
    key: "leafView",
    label: "Leaf tasks",
    ariaLabel: "Break items into their leaf tasks",
  },
  {
    key: "hoverLabels",
    label: "Hover labels",
    ariaLabel: "Show item names on hover",
  },
  {
    key: "showCompleted",
    label: "Show completed",
    ariaLabel: "Show completed items",
  },
  {
    key: "showLooseTasks",
    label: "Standalone tasks",
    ariaLabel: "Show tasks with no queue or dependency",
  },
];

// The header and the mobile settings sheet lay these rows out differently,
// so the row, label and zoom-track classes come from the host.
export function GraphViewControls({
  toggles,
  zoom,
  onZoomChange,
  classNames,
}: {
  toggles: GraphViewToggles;
  zoom: number;
  onZoomChange: (zoom: number) => void;
  classNames: { row: string; label: string; zoomTrack: string };
}) {
  return (
    <>
      {VIEW_TOGGLES.map((toggle) => (
        <div key={toggle.key} className={classNames.row}>
          <span className={classNames.label}>{toggle.label}</span>
          <Switch
            checked={toggles[toggle.key].checked}
            onCheckedChange={toggles[toggle.key].onChange}
            aria-label={toggle.ariaLabel}
          />
        </div>
      ))}
      <div className={classNames.row}>
        <span className={classNames.label}>Zoom</span>
        <RangeSlider
          className={classNames.zoomTrack}
          min={0}
          max={100}
          step={1}
          value={zoom}
          onChange={onZoomChange}
          aria-label="Zoom timeline"
        />
      </div>
    </>
  );
}
