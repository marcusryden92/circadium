import { ChevronLeft } from "lucide-react";
import { space } from "@/lib/theme";
import { Caption, vars } from "@/components/ui";
import type { CategoryNode } from "@circadium/shared/domain/categoryTree";
import type { SmartView } from "@circadium/shared/domain/plannerStatus";
import { CategoryTreeNode, type Selection } from "../CategoryTreeNode";
import { SmartViewList } from "../SmartViewList";
import {
  rail,
  railHeader,
  railToggle,
  railToggleIcon,
  railSection,
  railSectionHead,
} from "../../page.css";

export function LibraryRail({
  collapsed,
  onToggleCollapsed,
  selection,
  onSelect,
  rootItemCount,
  smartViewCounts,
  categoryTree,
  categoryCounts,
  expanded,
  toggleExpand,
}: {
  collapsed: boolean;
  onToggleCollapsed: () => void;
  selection: Selection;
  onSelect: (s: Selection) => void;
  rootItemCount: number;
  smartViewCounts: Record<SmartView, number>;
  categoryTree: CategoryNode[];
  categoryCounts: Map<string, number>;
  expanded: Set<string>;
  toggleExpand: (id: string) => void;
}) {
  return (
    <aside className={rail}>
      <div className={railHeader}>
        <button
          type="button"
          className={railToggle}
          onClick={onToggleCollapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          <span className={railToggleIcon} aria-hidden>
            <ChevronLeft size={16} strokeWidth={2} />
          </span>
        </button>
      </div>
      <div className={railSection}>
        <div className={railSectionHead}>Smart views</div>
        <SmartViewList
          variant="rail"
          selection={selection}
          onSelect={onSelect}
          rootItemCount={rootItemCount}
          smartViewCounts={smartViewCounts}
        />
      </div>

      <div className={railSection}>
        <div className={railSectionHead}>Categories</div>
        {categoryTree.length === 0 ? (
          <div
            style={{
              padding: space["2"],
              fontSize: 12.5,
              color: vars.muted,
            }}
          >
            <Caption>No categories yet</Caption>
          </div>
        ) : (
          categoryTree.map((node) => (
            <CategoryTreeNode
              key={node.id}
              variant="rail"
              node={node}
              depth={0}
              expanded={expanded}
              toggleExpand={toggleExpand}
              selection={selection}
              onSelect={onSelect}
              counts={categoryCounts}
            />
          ))
        )}
      </div>
    </aside>
  );
}
