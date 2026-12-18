"use client";

import { space, iconBtn } from "@/lib/theme";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  ChevronUp,
  ChevronDown,
  Check,
  Minus,
} from "lucide-react";
import {
  Button,
  Combobox,
  ConfirmModal,
  Input,
  Loader,
  PageHeader,
  ResponsiveSegmentedControl,
  Switch,
  vars,
} from "@/components/ui";
import { useCalendarActions } from "@/context/CalendarProvider";
import {
  usePlanner,
  useAllPlanner,
  useCategories,
  useQueues,
  useDependencies,
  useIsCalendarLoaded,
} from "@/hooks/useCalendarData";
import { usePersistedFlag } from "@/hooks/usePersistedFlag";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  buildCategoryTree,
  countRootItemsByCategory,
} from "@circadium/shared/domain/categoryTree";
import {
  getGoalDurationProgress,
  getRolledUpRemainingDuration,
  isLifecycleView,
  lifecycleViewRows,
} from "@circadium/shared/domain/plannerStatus";
import type { Category } from "@/types/prisma";
import {
  DEFAULT_SORT_DIR,
  SORT_OPTIONS,
  filterAndSortItems,
  type Readiness,
  type SortDir,
  type SortKey,
  type TypeFilter,
} from "./_lib/libraryFilters";
import { countSmartViews } from "./_lib/libraryCounts";
import { buildNestManifest, nestRootsUnder } from "./_lib/bulkNest";
import { buildLifecycleRows } from "./_lib/lifecycleRows";
import { useLibrarySelection } from "./_hooks/useLibrarySelection";
import { useLifecycleActions } from "./_hooks/useLifecycleActions";
import { SMART_VIEWS } from "./_lib/smartViews";
import { categoryTrail } from "./_lib/categoryTrail";
import { commonValue } from "./_lib/commonValue";
import { type Selection } from "./_components/CategoryTreeNode";
import { LibraryRail } from "./_components/LibraryRail";
import { SortHeader } from "./_components/SortHeader";
import { ItemRow } from "./_components/ItemRow";
import { NewItemModal } from "./_components/NewItemModal";
import { BulkActionBar } from "./_components/BulkActionBar";
import { LifecycleBulkBar } from "./_components/LifecycleBulkBar";
import { LifecycleList } from "./_components/LifecycleList";
import { PermanentDeleteModal } from "./_components/PermanentDeleteModal";
import { ScopeSheet } from "./_components/ScopeSheet";
import {
  assignCategoryToSubtrees,
  trashSubtrees,
  setColorOnSubtrees,
  setPriorityOnRoots,
} from "@circadium/shared/domain/plannerBulkActions";
import { demoteTargetGoals } from "@circadium/shared/domain/goal-handlers/demoteTargetGoals";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { toggleSetMember } from "@circadium/shared/domain/generalUtils";
import { GoalPickerList } from "@/components/goals/GoalPickerList";
import {
  page,
  spacer,
  actionCluster,
  mainGrid,
  mainCard,
  filterStrip,
  filterRow,
  searchWrap,
  searchInput,
  breadcrumb,
  breadcrumbSep,
  breadcrumbCurrent,
  scopeRow,
  scopePill,
  scopePillLabel,
  scopePillCount,
  scopePillChevron,
  sortCluster,
  tableWrap,
  tableHead,
  cellCheck,
  rowCheckbox,
  headerCell,
  showCompletedToggle,
  draftHint,
  draftNotice,
  draftNoticeLink,
  nestModalBody,
  emptyState,
  emptyStateTitle,
} from "./page.css";
import { pluralize } from "@/utils/pluralize";

const RAIL_COLLAPSE_KEY = "circadium.library.railCollapsed";

export default function LibraryPage() {
  const router = useRouter();
  const planner = usePlanner();
  // Bulk nesting rewrites the whole array and checks loops over it, and the
  // Paused, Parking Lot, Archive and Trash views list hidden rows, so those
  // work on every row.
  const allPlanner = useAllPlanner();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const isLoaded = useIsCalendarLoaded();
  const { updatePlannerArray } = useCalendarActions();
  const now = useMemo(() => new Date(), []);
  const isMobile = useIsMobile();
  const [newItemOpen, setNewItemOpen] = useState(false);
  const [scopeSheetOpen, setScopeSheetOpen] = useState(false);

  const [selection, setSelection] = useState<Selection>({ kind: "all" });
  const [nestNotice, setNestNotice] = useState<string | null>(null);
  const [nestPickerOpen, setNestPickerOpen] = useState(false);
  const [nestTargetId, setNestTargetId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [readiness, setReadiness] = useState<Readiness>("all");
  const [showCompleted, setShowCompleted] = useState(false);
  const [showDrafts, setShowDrafts] = useState(true);
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>("asc");

  // Suppresses the rail width transition on the first frame so restoring a
  // collapsed rail from localStorage doesn't animate 260 -> 44 on mount.
  const [railCollapsed, setRailCollapsed, railTransitionsReady] =
    usePersistedFlag(RAIL_COLLAPSE_KEY, { suppressFirstTransition: true });

  const selectSortKey = (key: SortKey) => {
    setSortKey(key);
    setSortDir(DEFAULT_SORT_DIR[key]);
  };

  const onSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      selectSortKey(key);
    }
  };

  const rootItems = useMemo(
    () => planner.filter((i) => !i.parentId),
    [planner],
  );

  const categoryTree = useMemo(
    () => buildCategoryTree(categories),
    [categories],
  );

  const categoryIndex = useMemo(() => {
    const map = new Map<string, Category>();
    for (const c of categories) map.set(c.id, c);
    return map;
  }, [categories]);

  const categoryCounts = useMemo(
    () => countRootItemsByCategory(categories, rootItems),
    [categories, rootItems],
  );

  const smartViewCounts = useMemo(
    () => countSmartViews(allPlanner, now),
    [allPlanner, now],
  );

  const filteredItems = useMemo(
    () =>
      filterAndSortItems(
        rootItems,
        {
          selection,
          search,
          typeFilter,
          readiness,
          showCompleted,
          showDrafts,
          sortKey,
          sortDir,
        },
        categories,
        categoryIndex,
        now,
      ),
    [
      rootItems,
      selection,
      categories,
      categoryIndex,
      search,
      typeFilter,
      readiness,
      showCompleted,
      showDrafts,
      sortKey,
      sortDir,
      now,
    ],
  );

  const lifecycleView =
    selection.kind === "view" && isLifecycleView(selection.view)
      ? selection.view
      : null;

  const lifecycleAll = useMemo(
    () => (lifecycleView ? lifecycleViewRows(allPlanner, lifecycleView) : []),
    [allPlanner, lifecycleView],
  );

  const lifecycleRows = useMemo(
    () =>
      lifecycleView
        ? buildLifecycleRows(allPlanner, lifecycleView, { search, typeFilter })
        : [],
    [allPlanner, lifecycleView, search, typeFilter],
  );

  const lifecycleItems = useMemo(
    () => lifecycleRows.map((row) => row.item),
    [lifecycleRows],
  );

  // A lifecycle view selects among its own rows, so switching views drops a
  // selection the new view does not list.
  const {
    selectedIds,
    setSelectedIds,
    selectedTargets,
    toggleSelect,
    toggleSelectAll,
    allVisibleSelected,
    someVisibleSelected,
  } = useLibrarySelection(
    lifecycleView ? lifecycleAll : rootItems,
    lifecycleView ? lifecycleItems : filteredItems,
  );

  const lifecycle = useLifecycleActions({
    allPlanner,
    queues,
    dependencies,
    setSelectedIds,
  });

  const visibleCount = lifecycleView
    ? lifecycleItems.length
    : filteredItems.length;

  const draftCount = useMemo(
    () => rootItems.filter((i) => !i.isTriaged).length,
    [rootItems],
  );

  const nestTargets = useMemo(
    () => demoteTargetGoals(rootItems, selectedIds),
    [rootItems, selectedIds],
  );

  const plannerById = useMemo(
    () => new Map(planner.map((p) => [p.id, p])),
    [planner],
  );

  const titleOf = (id: string) => plannerById.get(id)?.title;

  const selectedRoots = useMemo(
    () => planner.filter((p) => selectedIds.has(p.id)),
    [planner, selectedIds],
  );

  const sharedColor = useMemo(
    () => commonValue(selectedRoots, (p) => p.color ?? "") || "",
    [selectedRoots],
  );

  const sharedPriority = useMemo(
    () => commonValue(selectedRoots, (p) => p.priority),
    [selectedRoots],
  );

  useEffect(() => {
    if (!nestNotice) return;
    const id = window.setTimeout(() => setNestNotice(null), 8000);
    return () => window.clearTimeout(id);
  }, [nestNotice]);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => toggleSetMember(prev, id));
  };

  const handleAssignCategory = (categoryId: string | null) => {
    const categoryHasLocation = categoryId
      ? !!categoryIndex.get(categoryId)?.locationId
      : false;
    updatePlannerArray(
      (prev) =>
        assignCategoryToSubtrees(
          prev,
          selectedTargets,
          categoryId,
          categoryHasLocation,
        ),
      historyMessages.item.categoryMany(selectedTargets.length),
    );
  };

  const handleSetColor = (color: string) => {
    updatePlannerArray(
      (prev) => setColorOnSubtrees(prev, selectedTargets, color),
      historyMessages.item.colorMany(selectedTargets.length),
    );
  };

  const handleSetPriority = (priority: number) => {
    updatePlannerArray(
      (prev) => setPriorityOnRoots(prev, selectedTargets, priority),
      historyMessages.item.priorityMany(selectedTargets.length),
    );
  };

  const nestManifest = useMemo(
    () =>
      nestPickerOpen
        ? buildNestManifest(selectedTargets, allPlanner, queues, dependencies)
        : null,
    [nestPickerOpen, selectedTargets, allPlanner, queues, dependencies],
  );

  const closeNestPicker = () => {
    setNestPickerOpen(false);
    setNestTargetId(null);
  };

  const confirmBulkNest = () => {
    if (!nestTargetId) return;
    handleNestUnder(nestTargetId);
    closeNestPicker();
  };

  const handleNestUnder = (targetRootId: string) => {
    const { next, failures } = nestRootsUnder(
      allPlanner,
      selectedTargets,
      targetRootId,
      queues,
      dependencies,
      titleOf,
    );
    if (next !== allPlanner)
      updatePlannerArray(
        next,
        historyMessages.item.demote(
          selectedTargets.length === 1
            ? (titleOf(selectedTargets[0]) ?? "item")
            : `${selectedTargets.length} items`,
          titleOf(targetRootId) ?? "goal",
        ),
      );
    setSelectedIds(new Set());
    setNestNotice(failures.length > 0 ? failures.join(" ") : null);
  };

  // Trash is restorable and undoable, so it acts at once; only Delete
  // permanently asks first.
  const handleTrash = (ids: string[]) => {
    if (ids.length === 0) return;
    const trashedAt = new Date().toISOString();
    updatePlannerArray(
      (prev) => trashSubtrees(prev, ids, trashedAt),
      ids.length === 1
        ? historyMessages.item.delete(titleOf(ids[0]))
        : historyMessages.item.deleteMany(ids.length),
    );
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) next.delete(id);
      return next;
    });
  };

  const goalProgressByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of rootItems) {
      if (item.plannerType !== "goal") continue;
      const pct = getGoalDurationProgress(item, planner);
      if (pct != null) map.set(item.id, pct);
    }
    return map;
  }, [rootItems, planner]);

  const remainingDurationByItemId = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of rootItems) {
      const remaining = getRolledUpRemainingDuration(item, planner);
      if (remaining != null) map.set(item.id, remaining);
    }
    return map;
  }, [rootItems, planner]);

  const breadcrumbPath = useMemo((): Category[] => {
    if (selection.kind !== "category") return [];
    return categoryTrail(selection.id, categoryIndex);
  }, [selection, categoryIndex]);

  const selectionLabel = (() => {
    if (selection.kind === "all") return "All items";
    if (selection.kind === "view") {
      return SMART_VIEWS.find((v) => v.key === selection.view)?.label ?? "View";
    }
    return categoryIndex.get(selection.id)?.name ?? "Category";
  })();

  const breadcrumbCrumbs: string[] = (() => {
    if (selection.kind === "all") return ["All items"];
    if (selection.kind === "view") return [selectionLabel];
    return breadcrumbPath.map((c) => c.name);
  })();

  return (
    <div
      className={page}
      data-rail-collapsed={railCollapsed}
      data-no-transitions={railTransitionsReady ? undefined : "true"}
    >
      <PageHeader
        title="Library"
        summary={
          <>
            {planner.length} {pluralize(planner.length, "item")} ·{" "}
            {categories.length}{" "}
            {pluralize(categories.length, "category", "categories")}
          </>
        }
      >
        <span className={spacer} />
        <div className={actionCluster}>
          <Button
            variant="solid"
            size="sm"
            onClick={() => setNewItemOpen(true)}
          >
            <Plus size={13} strokeWidth={2.4} />
            New item
          </Button>
        </div>
      </PageHeader>

      <div className={mainGrid}>
        {!isMobile && (
          <LibraryRail
            collapsed={railCollapsed}
            onToggleCollapsed={() => setRailCollapsed((c) => !c)}
            selection={selection}
            onSelect={setSelection}
            rootItemCount={rootItems.length}
            smartViewCounts={smartViewCounts}
            categoryTree={categoryTree}
            categoryCounts={categoryCounts}
            expanded={expanded}
            toggleExpand={toggleExpand}
          />
        )}

        <section className={mainCard}>
          {isMobile ? (
            <div className={scopeRow}>
              <button
                type="button"
                className={scopePill}
                onClick={() => setScopeSheetOpen(true)}
                aria-haspopup="dialog"
              >
                <span className={scopePillLabel}>
                  {breadcrumbCrumbs.join(" › ")}
                </span>
                <span className={scopePillCount}>{visibleCount}</span>
                <span className={scopePillChevron} aria-hidden>
                  <ChevronDown size={14} strokeWidth={2.2} />
                </span>
              </button>
              <Button
                variant="solid"
                size="sm"
                onClick={() => setNewItemOpen(true)}
              >
                <Plus size={13} strokeWidth={2.4} />
                New item
              </Button>
            </div>
          ) : (
            <div className={breadcrumb}>
              <span>Library</span>
              {breadcrumbCrumbs.map((label, i) => {
                const isLast = i === breadcrumbCrumbs.length - 1;
                return (
                  <span
                    key={i}
                    style={{
                      display: "inline-flex",
                      gap: space["2"],
                      alignItems: "center",
                    }}
                  >
                    <span className={breadcrumbSep}>›</span>
                    <span className={isLast ? breadcrumbCurrent : undefined}>
                      {label}
                    </span>
                  </span>
                );
              })}
            </div>
          )}

          <div className={filterStrip}>
            <div className={filterRow}>
              <ResponsiveSegmentedControl<TypeFilter>
                value={typeFilter}
                onChange={setTypeFilter}
                ariaLabel="Filter by type"
                options={[
                  { key: "all", label: "All" },
                  { key: "task", label: "Task" },
                  { key: "plan", label: "Plan" },
                  { key: "goal", label: "Goal" },
                ]}
              />

              {!lifecycleView && (
                <>
                  <ResponsiveSegmentedControl<Readiness>
                    value={readiness}
                    onChange={setReadiness}
                    ariaLabel="Filter by readiness"
                    options={[
                      { key: "all", label: "All" },
                      { key: "ready", label: "Ready" },
                      { key: "not-ready", label: "Not ready" },
                    ]}
                  />

                  <span className={spacer} />

                  <label className={showCompletedToggle}>
                    <Switch
                      checked={showDrafts}
                      onCheckedChange={setShowDrafts}
                    />
                    <span>Show drafts</span>
                  </label>
                  {draftCount > 0 && (
                    <span className={draftHint}>
                      {draftCount === 1
                        ? "1 draft stays"
                        : `${draftCount} drafts stay`}{" "}
                      off the calendar until processed —{" "}
                      <button
                        type="button"
                        className={draftNoticeLink}
                        onClick={() => router.push("/capture")}
                      >
                        Open Capture
                      </button>
                    </span>
                  )}

                  <label className={showCompletedToggle}>
                    <Switch
                      checked={showCompleted}
                      onCheckedChange={setShowCompleted}
                    />
                    <span>Show completed</span>
                  </label>
                </>
              )}
            </div>

            <div className={filterRow}>
              <div className={searchWrap}>
                <Search
                  size={13}
                  strokeWidth={2}
                  style={{ color: vars.muted }}
                />
                <Input
                  variant="bare"
                  className={searchInput}
                  placeholder={`Search ${selectionLabel.toLowerCase()}…`}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              {isMobile && !lifecycleView && (
                <div className={sortCluster}>
                  <Combobox<SortKey | "newest">
                    value={sortKey ?? "newest"}
                    options={SORT_OPTIONS}
                    onChange={(v) => {
                      if (v === "newest") {
                        setSortKey(null);
                      } else {
                        selectSortKey(v);
                      }
                    }}
                    ariaLabel="Sort by"
                    small
                  />
                  {sortKey !== null && (
                    <button
                      type="button"
                      className={iconBtn({ size: "sm" })}
                      onClick={() =>
                        setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                      }
                      aria-label={
                        sortDir === "asc"
                          ? "Sorted ascending — switch to descending"
                          : "Sorted descending — switch to ascending"
                      }
                    >
                      {sortDir === "asc" ? (
                        <ChevronUp size={14} strokeWidth={2.2} />
                      ) : (
                        <ChevronDown size={14} strokeWidth={2.2} />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {nestNotice && (
            <div
              className={draftNotice}
              style={{ color: vars.status.warning }}
              role="alert"
            >
              <span>{nestNotice}</span>
            </div>
          )}

          {!isLoaded ? (
            <div
              className={emptyState}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                minHeight: "200px",
              }}
            >
              <Loader size="md" label="Loading items" />
            </div>
          ) : lifecycleView ? (
            <LifecycleList
              view={lifecycleView}
              rows={lifecycleRows}
              now={now}
              selectedIds={selectedIds}
              allSelected={allVisibleSelected}
              someSelected={someVisibleSelected}
              onToggleSelect={toggleSelect}
              onToggleSelectAll={toggleSelectAll}
              onOpen={(id) => router.push(`/items/${id}`)}
              onRestore={(id) => lifecycle.restore([id])}
              onDeletePermanently={(id) =>
                lifecycle.requestPermanentDelete([id])
              }
              onEmptyTrash={() =>
                lifecycle.requestPermanentDelete(
                  lifecycleRows.map((row) => row.item.id),
                )
              }
            />
          ) : filteredItems.length === 0 ? (
            <div className={emptyState}>
              <div className={emptyStateTitle}>Nothing here yet</div>
              <div>
                Try clearing filters, switching the view, or creating a new
                item.
              </div>
            </div>
          ) : (
            <div className={tableWrap}>
              {!isMobile && (
                <div className={tableHead}>
                  <span className={cellCheck}>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={
                        allVisibleSelected
                          ? true
                          : someVisibleSelected
                            ? "mixed"
                            : false
                      }
                      aria-label="Select all"
                      data-checked={
                        allVisibleSelected
                          ? "true"
                          : someVisibleSelected
                            ? "mixed"
                            : undefined
                      }
                      className={rowCheckbox}
                      onClick={toggleSelectAll}
                    >
                      {allVisibleSelected ? (
                        <Check size={11} strokeWidth={3} aria-hidden />
                      ) : someVisibleSelected ? (
                        <Minus size={11} strokeWidth={3} aria-hidden />
                      ) : null}
                    </button>
                  </span>
                  <SortHeader
                    k="title"
                    label="Title"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <SortHeader
                    k="type"
                    label="Type"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <SortHeader
                    k="duration"
                    label="Duration"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <SortHeader
                    k="priority"
                    label="Priority"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <SortHeader
                    k="deadline"
                    label="Deadline"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <SortHeader
                    k="category"
                    label="Category"
                    sortKey={sortKey}
                    sortDir={sortDir}
                    onSort={onSort}
                  />
                  <span className={headerCell}>Status</span>
                  <span />
                </div>
              )}
              {filteredItems.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  category={
                    item.categoryId
                      ? categoryIndex.get(item.categoryId)
                      : undefined
                  }
                  goalProgress={goalProgressByItemId.get(item.id)}
                  remainingDuration={remainingDurationByItemId.get(item.id)}
                  onClick={() => router.push(`/items/${item.id}`)}
                  now={now}
                  selected={selectedIds.has(item.id)}
                  onToggleSelect={() => toggleSelect(item.id)}
                  onDelete={() => handleTrash([item.id])}
                  mobile={isMobile}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {selectedIds.size > 0 && lifecycleView && (
        <LifecycleBulkBar
          count={selectedIds.size}
          onRestore={() => lifecycle.restore(selectedTargets)}
          onDeletePermanently={
            lifecycleView === "trash"
              ? () => lifecycle.requestPermanentDelete(selectedTargets)
              : undefined
          }
          onClear={() => setSelectedIds(new Set())}
        />
      )}

      <PermanentDeleteModal
        manifest={lifecycle.permanentManifest}
        onCancel={lifecycle.cancelPermanentDelete}
        onConfirm={lifecycle.confirmPermanentDelete}
      />

      {selectedIds.size > 0 && !lifecycleView && (
        <BulkActionBar
          count={selectedIds.size}
          categories={categories}
          currentColor={sharedColor}
          currentPriority={sharedPriority}
          onAssignCategory={handleAssignCategory}
          onSetColor={handleSetColor}
          onSetPriority={handleSetPriority}
          onOpenNest={() => setNestPickerOpen(true)}
          onDelete={() => handleTrash(selectedTargets)}
          onClear={() => setSelectedIds(new Set())}
        />
      )}

      <ConfirmModal
        open={nestPickerOpen}
        title="Nest under a goal"
        body={
          <div className={nestModalBody}>
            <div>
              {selectedIds.size === 1
                ? "The selected item and everything under it moves"
                : `The ${selectedIds.size} selected items and everything under them move`}{" "}
              inside the goal you pick, adopting its category and readiness.
            </div>
            <GoalPickerList
              goals={nestTargets}
              onSelect={setNestTargetId}
              onSubmit={confirmBulkNest}
            />
            {nestManifest &&
              (nestManifest.queueLeavers > 0 ||
                nestManifest.inboundLosers > 0) && (
                <div>
                  {nestManifest.queueLeavers > 0 && (
                    <div>
                      {nestManifest.queueLeavers === 1
                        ? "1 item leaves its queue"
                        : `${nestManifest.queueLeavers} items leave their queues`}{" "}
                      (
                      {nestManifest.queueTitles
                        .map((t) => `"${t}"`)
                        .join(", ")}
                      ).
                    </div>
                  )}
                  {nestManifest.inboundLosers > 0 && (
                    <div>
                      Links into{" "}
                      {nestManifest.inboundLosers === 1
                        ? "1 item"
                        : `${nestManifest.inboundLosers} items`}{" "}
                      from other goals are removed.
                    </div>
                  )}
                  <div>
                    Dropped connections cannot be restored by promoting them
                    back later.
                  </div>
                </div>
              )}
          </div>
        }
        confirmLabel="Nest"
        cancelLabel="Cancel"
        confirmDisabled={!nestTargetId}
        onCancel={closeNestPicker}
        onConfirm={confirmBulkNest}
      />

      {isMobile && (
        <ScopeSheet
          open={scopeSheetOpen}
          onOpenChange={setScopeSheetOpen}
          selection={selection}
          onSelect={setSelection}
          rootItemCount={rootItems.length}
          smartViewCounts={smartViewCounts}
          categoryTree={categoryTree}
          categoryCounts={categoryCounts}
          expanded={expanded}
          toggleExpand={toggleExpand}
        />
      )}

      <NewItemModal open={newItemOpen} onOpenChange={setNewItemOpen} />
    </div>
  );
}
