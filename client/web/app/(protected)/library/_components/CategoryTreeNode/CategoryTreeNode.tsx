import { ChevronRight, ChevronDown } from "lucide-react";
import { listRow } from "@/lib/theme";
import type { CategoryNode } from "@circadium/shared/domain/categoryTree";
import type { SmartView } from "@circadium/shared/domain/plannerStatus";
import {
  railRow,
  railRowActive,
  railRowLabel,
  railRowCount,
  treeChevron,
  treeChevronSpacer,
  treeColorDot,
  treeNoColor,
} from "../../page.css";
import {
  row as sheetRow,
  rowActive as sheetRowActive,
  rowLabel as sheetRowLabel,
  rowCount as sheetRowCount,
  chevronBtn as sheetChevron,
  chevronSpacer as sheetChevronSpacer,
  colorDot as sheetColorDot,
  noColorDot as sheetNoColorDot,
} from "../ScopeSheet/ScopeSheet.css";

export type Selection =
  | { kind: "all" }
  | { kind: "view"; view: SmartView }
  | { kind: "category"; id: string };

export type CategoryTreeVariant = "rail" | "sheet";

const VARIANTS = {
  rail: {
    basePaddingPx: 8,
    depthStepPx: 14,
    chevronSize: 11,
    chevronStroke: 2.4,
    chevron: treeChevron,
    chevronSpacer: treeChevronSpacer,
    colorDot: treeColorDot,
    noColorDot: treeNoColor,
    label: railRowLabel,
    count: railRowCount,
    rowClass: (active: boolean) =>
      `${listRow()} ${railRow} ${active ? railRowActive : ""}`,
  },
  sheet: {
    basePaddingPx: 16,
    depthStepPx: 16,
    chevronSize: 15,
    chevronStroke: 2.2,
    chevron: sheetChevron,
    chevronSpacer: sheetChevronSpacer,
    colorDot: sheetColorDot,
    noColorDot: sheetNoColorDot,
    label: sheetRowLabel,
    count: sheetRowCount,
    rowClass: (active: boolean) =>
      `${sheetRow} ${active ? sheetRowActive : ""}`,
  },
} as const;

export function CategoryTreeNode({
  variant,
  node,
  depth,
  expanded,
  toggleExpand,
  selection,
  onSelect,
  counts,
}: {
  variant: CategoryTreeVariant;
  node: CategoryNode;
  depth: number;
  expanded: Set<string>;
  toggleExpand: (id: string) => void;
  selection: Selection;
  onSelect: (s: Selection) => void;
  counts: Map<string, number>;
}) {
  const v = VARIANTS[variant];
  const isOpen = expanded.has(node.id);
  const hasChildren = node.children.length > 0;
  const active = selection.kind === "category" && selection.id === node.id;
  const count = counts.get(node.id) ?? 0;

  return (
    <>
      <button
        type="button"
        className={v.rowClass(active)}
        onClick={() => onSelect({ kind: "category", id: node.id })}
        style={{ paddingLeft: v.basePaddingPx + depth * v.depthStepPx }}
      >
        {hasChildren ? (
          <span
            className={v.chevron}
            onClick={(e) => {
              e.stopPropagation();
              toggleExpand(node.id);
            }}
          >
            {isOpen ? (
              <ChevronDown size={v.chevronSize} strokeWidth={v.chevronStroke} />
            ) : (
              <ChevronRight size={v.chevronSize} strokeWidth={v.chevronStroke} />
            )}
          </span>
        ) : (
          <span className={v.chevronSpacer} />
        )}
        {node.color ? (
          <span className={v.colorDot} style={{ background: node.color }} />
        ) : (
          <span className={v.noColorDot} />
        )}
        <span className={v.label}>{node.name}</span>
        <span className={v.count}>{count}</span>
      </button>
      {hasChildren &&
        isOpen &&
        node.children.map((child) => (
          <CategoryTreeNode
            key={child.id}
            variant={variant}
            node={child}
            depth={depth + 1}
            expanded={expanded}
            toggleExpand={toggleExpand}
            selection={selection}
            onSelect={onSelect}
            counts={counts}
          />
        ))}
    </>
  );
}
