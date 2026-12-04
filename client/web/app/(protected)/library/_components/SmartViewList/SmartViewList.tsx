import { Layers } from "lucide-react";
import { listRow } from "@/lib/theme";
import type { SmartView } from "@circadium/shared/domain/plannerStatus";
import { SMART_VIEWS } from "../../_lib/smartViews";
import type { CategoryTreeVariant, Selection } from "../CategoryTreeNode";
import {
  railRow,
  railRowActive,
  railRowIcon,
  railRowLabel,
  railRowCount,
  railRowCountAlert,
} from "../../page.css";
import {
  row as sheetRow,
  rowActive as sheetRowActive,
  rowIcon as sheetRowIcon,
  rowLabel as sheetRowLabel,
  rowCount as sheetRowCount,
  rowCountAlert as sheetRowCountAlert,
} from "../ScopeSheet/ScopeSheet.css";

const VARIANTS = {
  rail: {
    iconSize: 13,
    icon: railRowIcon,
    label: railRowLabel,
    count: railRowCount,
    countAlert: railRowCountAlert,
    rowClass: (active: boolean) =>
      `${listRow()} ${railRow} ${active ? railRowActive : ""}`,
  },
  sheet: {
    iconSize: 15,
    icon: sheetRowIcon,
    label: sheetRowLabel,
    count: sheetRowCount,
    countAlert: sheetRowCountAlert,
    rowClass: (active: boolean) =>
      `${sheetRow} ${active ? sheetRowActive : ""}`,
  },
} as const;

export function SmartViewList({
  variant,
  selection,
  onSelect,
  rootItemCount,
  smartViewCounts,
}: {
  variant: CategoryTreeVariant;
  selection: Selection;
  onSelect: (s: Selection) => void;
  rootItemCount: number;
  smartViewCounts: Record<SmartView, number>;
}) {
  const v = VARIANTS[variant];
  return (
    <>
      <button
        type="button"
        className={v.rowClass(selection.kind === "all")}
        onClick={() => onSelect({ kind: "all" })}
      >
        <span className={v.icon}>
          <Layers size={v.iconSize} strokeWidth={2} />
        </span>
        <span className={v.label}>Browse all</span>
        <span className={v.count}>{rootItemCount}</span>
      </button>
      {SMART_VIEWS.map((view) => {
        const Icon = view.icon;
        const count = smartViewCounts[view.key];
        const active = selection.kind === "view" && selection.view === view.key;
        return (
          <button
            key={view.key}
            type="button"
            className={v.rowClass(active)}
            onClick={() => onSelect({ kind: "view", view: view.key })}
          >
            <span className={v.icon}>
              <Icon size={v.iconSize} strokeWidth={2} />
            </span>
            <span className={v.label}>{view.label}</span>
            <span
              className={`${v.count} ${
                view.alert && count > 0 ? v.countAlert : ""
              }`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </>
  );
}
