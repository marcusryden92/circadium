"use client";

import { PRIORITY_LEVELS } from "@circadium/shared/domain/plannerPriority";
import { priorityRow, priorityPill } from "./PriorityPicker.css";

// The 1-7 priority pills. A null value presses none, for a selection whose
// items disagree.
export function PriorityPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (priority: number) => void;
}) {
  return (
    <div className={priorityRow} role="group" aria-label="Priority">
      {PRIORITY_LEVELS.map((p) => (
        <button
          key={p}
          type="button"
          className={priorityPill}
          aria-pressed={value === p}
          aria-label={`Priority ${p}`}
          onClick={() => onChange(p)}
        >
          {p}
        </button>
      ))}
    </div>
  );
}
