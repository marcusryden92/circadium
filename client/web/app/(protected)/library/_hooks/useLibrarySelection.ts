import { useCallback, useEffect, useMemo, useState } from "react";
import { toggleSetMember } from "@circadium/shared/domain/generalUtils";
import type { Planner } from "@/types/prisma";

export function useLibrarySelection(
  rootItems: Planner[],
  visibleItems: Planner[],
) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Selected rows that get deleted elsewhere (another tab, the AI assistant)
  // must not linger as ghost targets for bulk actions.
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const rootIdSet = new Set(rootItems.map((p) => p.id));
      const next = new Set([...prev].filter((id) => rootIdSet.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [rootItems]);

  useEffect(() => {
    if (selectedIds.size === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      setSelectedIds(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedIds.size]);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => toggleSetMember(prev, id));
  }, []);

  const allVisibleSelected =
    visibleItems.length > 0 && visibleItems.every((i) => selectedIds.has(i.id));
  const someVisibleSelected = visibleItems.some((i) => selectedIds.has(i.id));

  const toggleSelectAll = () => {
    setSelectedIds(
      allVisibleSelected ? new Set() : new Set(visibleItems.map((i) => i.id)),
    );
  };

  const selectedTargets = useMemo(() => [...selectedIds], [selectedIds]);

  return {
    selectedIds,
    setSelectedIds,
    selectedTargets,
    toggleSelect,
    toggleSelectAll,
    allVisibleSelected,
    someVisibleSelected,
  };
}
