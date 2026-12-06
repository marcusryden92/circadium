import { Check, Minus, Trash2 } from "lucide-react";
import type { LifecycleView } from "@circadium/shared/domain/plannerStatus";
import { TRASH_RETENTION_DAYS } from "@circadium/shared/domain/plannerLifecycleConstants";
import type { LifecycleRow as LifecycleRowData } from "../../_lib/lifecycleRows";
import { LifecycleRow } from "../LifecycleRow";
import { head, dangerAction } from "../LifecycleRow/LifecycleRow.css";
import {
  cellCheck,
  rowCheckbox,
  tableWrap,
  emptyState,
  emptyStateTitle,
} from "../../page.css";

const VIEW_NOTE: Record<LifecycleView, string> = {
  paused: "Paused items stay off the calendar and out of sight until you restore them.",
  "parking-lot": "Maybes, kept off the calendar until you restore them.",
  archive: "Goals that were finished or let go.",
  trash: `Items in Trash are deleted for good ${TRASH_RETENTION_DAYS} days after they were deleted.`,
};

const EMPTY_TITLE: Record<LifecycleView, string> = {
  paused: "Nothing paused",
  "parking-lot": "The Parking Lot is empty",
  archive: "Nothing archived",
  trash: "Trash is empty",
};

export function LifecycleList({
  view,
  rows,
  now,
  selectedIds,
  allSelected,
  someSelected,
  onToggleSelect,
  onToggleSelectAll,
  onOpen,
  onRestore,
  onDeletePermanently,
  onEmptyTrash,
}: {
  view: LifecycleView;
  rows: LifecycleRowData[];
  now: Date;
  selectedIds: Set<string>;
  allSelected: boolean;
  someSelected: boolean;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onOpen: (id: string) => void;
  onRestore: (id: string) => void;
  onDeletePermanently: (id: string) => void;
  onEmptyTrash: () => void;
}) {
  if (rows.length === 0) {
    return (
      <div className={emptyState}>
        <div className={emptyStateTitle}>{EMPTY_TITLE[view]}</div>
        <div>{VIEW_NOTE[view]}</div>
      </div>
    );
  }

  const checkedState = allSelected ? "true" : someSelected ? "mixed" : undefined;

  return (
    <div className={tableWrap}>
      <div className={head}>
        <span className={cellCheck}>
          <button
            type="button"
            role="checkbox"
            aria-checked={allSelected ? true : someSelected ? "mixed" : false}
            aria-label="Select all"
            data-checked={checkedState}
            className={rowCheckbox}
            onClick={onToggleSelectAll}
          >
            {allSelected ? (
              <Check size={11} strokeWidth={3} aria-hidden />
            ) : someSelected ? (
              <Minus size={11} strokeWidth={3} aria-hidden />
            ) : null}
          </button>
        </span>
        <span>{VIEW_NOTE[view]}</span>
        {view === "trash" && (
          <button type="button" className={dangerAction} onClick={onEmptyTrash}>
            <Trash2 size={13} strokeWidth={2} aria-hidden />
            Empty trash
          </button>
        )}
      </div>
      {rows.map((row) => (
        <LifecycleRow
          key={row.item.id}
          row={row}
          view={view}
          now={now}
          selected={selectedIds.has(row.item.id)}
          onToggleSelect={() => onToggleSelect(row.item.id)}
          onOpen={() => onOpen(row.item.id)}
          onRestore={() => onRestore(row.item.id)}
          onDeletePermanently={
            view === "trash"
              ? () => onDeletePermanently(row.item.id)
              : undefined
          }
        />
      ))}
    </div>
  );
}
