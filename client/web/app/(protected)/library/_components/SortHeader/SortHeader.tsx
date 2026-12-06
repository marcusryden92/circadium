import { ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import type { SortDir, SortKey } from "../../_lib/libraryFilters";
import {
  headerCell,
  headerCellSortable,
  headerCellActive,
  headerCellIcon,
  headerCellIconIdle,
} from "../../page.css";

export function SortHeader({
  k,
  label,
  sortKey,
  sortDir,
  onSort,
}: {
  k: SortKey;
  label: string;
  sortKey: SortKey | null;
  sortDir: SortDir;
  onSort: (k: SortKey) => void;
}) {
  const active = sortKey === k;
  const className = `${headerCell} ${headerCellSortable} ${active ? headerCellActive : ""}`;
  return (
    <button type="button" className={className} onClick={() => onSort(k)}>
      <span>{label}</span>
      <span
        className={`${headerCellIcon} ${active ? "" : headerCellIconIdle}`}
        aria-hidden
      >
        {!active ? (
          <ChevronsUpDown size={11} strokeWidth={2.5} />
        ) : sortDir === "asc" ? (
          <ChevronUp size={11} strokeWidth={2.5} />
        ) : (
          <ChevronDown size={11} strokeWidth={2.5} />
        )}
      </span>
    </button>
  );
}
