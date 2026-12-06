"use client";

import { RangeSlider, Switch } from "@/components/ui";
import {
  controlGroup,
  controlLabel,
  zoomTrack,
  sheetRow,
  sheetRowLabel,
  sheetZoomTrack,
} from "./MindmapViewToggles.css";

type MindmapViewTogglesProps = {
  // "header" lays the controls out inline for the desktop header; "sheet" as
  // full-width label + control rows for the mobile settings sheet.
  variant: "header" | "sheet";
  showLeaves: boolean;
  onShowLeavesChange: (value: boolean) => void;
  hideEmpty: boolean;
  onHideEmptyChange: (value: boolean) => void;
  showCompleted: boolean;
  onShowCompletedChange: (value: boolean) => void;
  zoom: number;
  onZoomChange: (value: number) => void;
};

export function MindmapViewToggles({
  variant,
  showLeaves,
  onShowLeavesChange,
  hideEmpty,
  onHideEmptyChange,
  showCompleted,
  onShowCompletedChange,
  zoom,
  onZoomChange,
}: MindmapViewTogglesProps) {
  const sheet = variant === "sheet";
  const rowClass = sheet ? sheetRow : controlGroup;
  const labelClass = sheet ? sheetRowLabel : controlLabel;
  return (
    <>
      <div className={rowClass}>
        <span className={labelClass}>Leaf tasks</span>
        <Switch
          checked={showLeaves}
          onCheckedChange={onShowLeavesChange}
          aria-label="Branch each goal out into its leaf tasks"
        />
      </div>
      <div className={rowClass}>
        <span className={labelClass}>Hide empty</span>
        <Switch
          checked={hideEmpty}
          onCheckedChange={onHideEmptyChange}
          aria-label="Hide roles and categories with no items"
        />
      </div>
      <div className={rowClass}>
        <span className={labelClass}>Show completed</span>
        <Switch
          checked={showCompleted}
          onCheckedChange={onShowCompletedChange}
          aria-label="Show completed items"
        />
      </div>
      <div className={rowClass}>
        <span className={labelClass}>Zoom</span>
        <RangeSlider
          className={sheet ? sheetZoomTrack : zoomTrack}
          min={0}
          max={100}
          step={1}
          value={zoom}
          onChange={onZoomChange}
          aria-label="Zoom mindmap"
        />
      </div>
    </>
  );
}
