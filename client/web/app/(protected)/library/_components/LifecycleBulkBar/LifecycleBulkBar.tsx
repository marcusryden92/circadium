"use client";

import { RotateCcw, Trash2, X } from "lucide-react";
import { useShellOverlay } from "@/components/ui/shell/_context/ShellOverlayContext";
import { pillBtn } from "@/lib/theme";
import {
  bar,
  countLabel,
  barDivider,
  barBtn,
  btnLabel,
  escHint,
} from "../BulkActionBar/BulkActionBar.css";

// The bulk bar of the Paused, Parking Lot, Archive and Trash views: Restore
// everywhere, Delete permanently in Trash only.
export function LifecycleBulkBar({
  count,
  onRestore,
  onDeletePermanently,
  onClear,
}: {
  count: number;
  onRestore: () => void;
  onDeletePermanently?: () => void;
  onClear: () => void;
}) {
  const barBtnClass = `${pillBtn({ variant: "glass", size: "sm" })} ${barBtn}`;

  // Same as the main bulk bar: the mobile floating menu steps aside while
  // the bar is up.
  useShellOverlay(true);

  return (
    <div className={bar} role="toolbar" aria-label="Bulk actions">
      <span className={countLabel}>{count} selected</span>
      <span className={barDivider} aria-hidden />

      <button
        type="button"
        className={barBtnClass}
        onClick={onRestore}
        aria-label="Restore selected"
      >
        <RotateCcw size={13} strokeWidth={2} aria-hidden />
        <span className={btnLabel}>Restore</span>
      </button>

      {onDeletePermanently && (
        <button
          type="button"
          className={pillBtn({ variant: "danger", size: "sm" })}
          onClick={onDeletePermanently}
          aria-label="Delete selected permanently"
        >
          <Trash2 size={13} strokeWidth={2} aria-hidden />
          <span className={btnLabel}>Delete permanently</span>
        </button>
      )}

      <span className={barDivider} aria-hidden />
      <span className={escHint}>esc to clear</span>
      <button
        type="button"
        className={barBtnClass}
        aria-label="Clear selection"
        onClick={onClear}
      >
        <X size={13} strokeWidth={2} aria-hidden />
      </button>
    </div>
  );
}
