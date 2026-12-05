import type { ReactNode } from "react";
import { Check, ChevronRight, RotateCcw, Trash2 } from "lucide-react";
import clsx from "clsx";
import { TypeBadge } from "@/components/ui";
import { pillBtn } from "@/lib/theme";
import { plannerTypeBadgeTone } from "@/utils/badgeTone";
import { formatShortDate } from "@/utils/timeFormatting";
import type { LifecycleView } from "@circadium/shared/domain/plannerStatus";
import type { LifecycleRow as LifecycleRowData } from "../../_lib/lifecycleRows";
import { cellCheck, rowCheckbox } from "../../page.css";
import {
  row as rowStyle,
  rowSelected,
  main,
  title as titleStyle,
  meta,
  metaItem,
  metaDone,
  blockedNote,
  actions,
  actionLabel,
} from "./LifecycleRow.css";

const quoted = (title: string) => `“${title || "Untitled"}”`;

// One entry of the Paused, Parking Lot, Archive or Trash view: the item with
// what its state means for it, and Restore (plus Delete permanently in Trash).
export function LifecycleRow({
  row,
  view,
  now,
  selected,
  onToggleSelect,
  onOpen,
  onRestore,
  onDeletePermanently,
}: {
  row: LifecycleRowData;
  view: LifecycleView;
  now: Date;
  selected: boolean;
  onToggleSelect: () => void;
  onOpen: () => void;
  onRestore: () => void;
  onDeletePermanently?: () => void;
}) {
  const { item, parentItem, blockedBy } = row;
  const date = (value: string | Date) =>
    formatShortDate(value, { withYear: "notCurrent", now, fallback: null });

  let stateNote: ReactNode = null;
  if (view === "paused") {
    const remind = row.remindAt ? date(row.remindAt) : null;
    stateNote = remind ? `Reminder ${remind}` : "No reminder";
  } else if (view === "archive") {
    stateNote =
      row.archivedReason === "COMPLETED" ? (
        <span className={metaDone}>Done</span>
      ) : (
        "Let go"
      );
  } else if (view === "trash") {
    const purge = row.purgeAt ? date(row.purgeAt) : null;
    stateNote = purge ? `Deleted for good on ${purge}` : "Kept until restored";
  }

  const restoreHint = blockedBy
    ? `${quoted(blockedBy.title)} is in Trash too. Restore it first.`
    : undefined;

  return (
    <div
      className={clsx(rowStyle, selected && rowSelected)}
      onClick={onOpen}
      role="button"
    >
      <div className={cellCheck} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          role="checkbox"
          aria-checked={selected}
          aria-label={`Select ${item.title}`}
          data-checked={selected ? "true" : undefined}
          className={rowCheckbox}
          onClick={onToggleSelect}
        >
          {selected && <Check size={11} strokeWidth={3} aria-hidden />}
        </button>
      </div>

      <div className={main}>
        <span className={titleStyle}>{item.title || "Untitled"}</span>
        <span className={meta}>
          <TypeBadge tone={plannerTypeBadgeTone(item.plannerType)}>
            {item.plannerType}
          </TypeBadge>
          {parentItem && (
            <span className={metaItem}>Step of {quoted(parentItem.title)}</span>
          )}
          {stateNote && <span className={metaItem}>{stateNote}</span>}
          {restoreHint && (
            <span className={clsx(metaItem, blockedNote)}>{restoreHint}</span>
          )}
        </span>
      </div>

      <div className={actions} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={pillBtn({ variant: "ghost", size: "sm" })}
          onClick={onRestore}
          disabled={blockedBy !== null}
          title={restoreHint}
          aria-label={`Restore ${item.title}`}
        >
          <RotateCcw size={13} strokeWidth={2} aria-hidden />
          <span className={actionLabel}>Restore</span>
        </button>
        {onDeletePermanently && (
          <button
            type="button"
            className={pillBtn({ variant: "danger", size: "sm" })}
            onClick={onDeletePermanently}
            aria-label={`Delete ${item.title} permanently`}
          >
            <Trash2 size={13} strokeWidth={2} aria-hidden />
            <span className={actionLabel}>Delete permanently</span>
          </button>
        )}
        <ChevronRight size={14} strokeWidth={2} aria-hidden />
      </div>
    </div>
  );
}
