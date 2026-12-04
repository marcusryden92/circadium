import { BottomSheet } from "@/components/ui";
import type { CategoryNode } from "@circadium/shared/domain/categoryTree";
import type { SmartView } from "@circadium/shared/domain/plannerStatus";
import { CategoryTreeNode, type Selection } from "../CategoryTreeNode";
import { SmartViewList } from "../SmartViewList";
import {
  section,
  sectionHead,
  emptyNote,
} from "./ScopeSheet.css";

export function ScopeSheet({
  open,
  onOpenChange,
  selection,
  onSelect,
  rootItemCount,
  smartViewCounts,
  categoryTree,
  categoryCounts,
  expanded,
  toggleExpand,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selection: Selection;
  onSelect: (s: Selection) => void;
  rootItemCount: number;
  smartViewCounts: Record<SmartView, number>;
  categoryTree: CategoryNode[];
  categoryCounts: Map<string, number>;
  expanded: Set<string>;
  toggleExpand: (id: string) => void;
}) {
  const pick = (s: Selection) => {
    onSelect(s);
    onOpenChange(false);
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Browse library"
      hideTitle
      flush
    >
      <div className={section}>
        <div className={sectionHead}>Smart views</div>
        <SmartViewList
          variant="sheet"
          selection={selection}
          onSelect={pick}
          rootItemCount={rootItemCount}
          smartViewCounts={smartViewCounts}
        />
      </div>

      <div className={section}>
        <div className={sectionHead}>Categories</div>
        {categoryTree.length === 0 ? (
          <div className={emptyNote}>No categories yet</div>
        ) : (
          categoryTree.map((node) => (
            <CategoryTreeNode
              key={node.id}
              variant="sheet"
              node={node}
              depth={0}
              expanded={expanded}
              toggleExpand={toggleExpand}
              selection={selection}
              onSelect={pick}
              counts={categoryCounts}
            />
          ))
        )}
      </div>
    </BottomSheet>
  );
}
