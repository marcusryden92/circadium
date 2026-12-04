"use client";

import { useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Check, SquarePen } from "lucide-react";
import {
  Button,
  Caption,
  Input,
  Loader,
  usePreviousPathname,
} from "@/components/ui";
import { NAV_ITEMS, isPathWithin } from "@/components/ui/shell/nav";
import { space, vars, interactiveTransition } from "@/lib/theme";
import {
  useCalendarActions,
  useCalendarLookups,
} from "@/context/CalendarProvider";
import {
  usePlanner,
  useCategories,
  useDependencies,
  useIsCalendarLoaded,
} from "@/hooks/useCalendarData";
import { DraggableContextProvider } from "@/components/draggable/DraggableContext";
import { DependencyGatePopover } from "./DependencyGatePopover";
import { useItemHandlers } from "../../_hooks/useItemHandlers";
import { useItemRollups } from "../../_hooks/useItemRollups";
import { useReadinessGate } from "../../_hooks/useReadinessGate";
import type { PlannerType } from "@/types/prisma";

import { ItemProvider } from "../ItemContext";
import { ItemTabs } from "../ItemTabs";
import { ConfirmModal } from "@/components/ui";
import {
  page,
  scrollArea,
  innerWrap,
  backRow,
  backLink,
  titleBlock,
  title as titleStyle,
  titleEditInput,
  titleClickable,
  editableTitleWrap,
  titleHoverRow,
  renamePencil,
  headActions,
  readyCluster,
  readyHint,
  tabBodyWrap,
  deleteDock,
} from "./ItemDetailLayout.css";
import { DeleteRow } from "../DeleteRow";
import { pluralize } from "@/utils/pluralize";

export default function ItemDetailLayout({
  children,
}: {
  children: ReactNode;
}) {
  const router = useRouter();
  const params = useParams();
  const itemId = params.id as string;

  // Categories come from the provider (Redux) like every other surface — a
  // page-local fetch showed stale data after edits elsewhere and blocked
  // first paint on its own round-trip.
  const planner = usePlanner();
  const categories = useCategories();
  const dependencies = useDependencies();
  const isCalendarLoaded = useIsCalendarLoaded();
  const { updatePlannerArray, updateAll, updateDependencyArray } =
    useCalendarActions();
  const { queueCategoryByRootId } = useCalendarLookups();
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");

  // Back where you came from (calendar, dashboard, search target, ...) when
  // the previous route is a labeled nav surface; Library otherwise — matching
  // the canvas-route back button's tracked-route-over-router.back() rationale.
  const previousPathname = usePreviousPathname();
  const backTarget = useMemo(() => {
    if (previousPathname && !previousPathname.startsWith("/items")) {
      const nav = NAV_ITEMS.find(
        (n) => n.href !== null && isPathWithin(previousPathname, n.href),
      );
      if (nav) return { href: previousPathname, label: nav.label };
    }
    return { href: "/library", label: "Library" };
  }, [previousPathname]);

  const item = useMemo(
    () => planner.find((p) => p.id === itemId),
    [planner, itemId],
  );

  const {
    subtasks,
    totalDuration,
    completedDuration,
    pct,
    category,
    completedSubtasks,
    totalSubtasks,
    loggedHistoryCount,
  } = useItemRollups(item, planner, categories, queueCategoryByRootId);
  const categoryHasLocation = !!category?.locationId;

  const handlers = useItemHandlers(
    item,
    planner,
    updatePlannerArray,
    updateAll,
    categoryHasLocation,
    categories,
  );

  const {
    showDeleteConfirm,
    setShowDeleteConfirm,
    locationOverrideEnabled,
    handleSaveTitle,
    handleToggleReady,
    handleUpdateField,
    handleColorChange,
    handleDateChange,
    handleCategoryChange,
    handleLocationChange,
    handleToggleLocationOverride,
    showResetLocationsConfirm,
    setShowResetLocationsConfirm,
    confirmResetSubgoalLocations,
  } = handlers;

  const handleDelete = () => {
    if (!item) return;
    handlers.handleDelete();
    router.push("/library");
  };

  const {
    showReadyToggle,
    readyMessage,
    dependencyBlockerEntries,
    readyDependentEntries,
    onReadyClick,
    applyReadyShortcut,
    applyUnreadyShortcut,
    disconnectDependency,
  } = useReadinessGate({
    item,
    planner,
    dependencies,
    updatePlannerArray,
    updateDependencyArray,
    toggleReady: handleToggleReady,
  });

  if (!isCalendarLoaded) {
    return (
      <div className={page}>
        <div className={scrollArea}>
          <div
            className={innerWrap}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              minHeight: 240,
            }}
          >
            <Loader size="md" label="Loading item" />
          </div>
        </div>
      </div>
    );
  }

  if (!item) {
    return (
      <div className={page}>
        <div className={scrollArea}>
          <div className={innerWrap}>
            <button
              type="button"
              className={backLink}
              onClick={() => router.push(backTarget.href)}
            >
              <ArrowLeft size={12} strokeWidth={2.4} />
              {backTarget.label}
            </button>
            <p style={{ marginTop: space["3.5"] }}>
              <Caption>Item not found.</Caption>
            </p>
          </div>
        </div>
      </div>
    );
  }

  const beginEditTitle = () => {
    setDraftTitle(item.title);
    setEditingTitle(true);
  };

  const commitTitle = () => {
    const t = draftTitle.trim();
    if (t && t !== item.title) handleSaveTitle(t);
    setEditingTitle(false);
  };

  const onTitleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") commitTitle();
    if (e.key === "Escape") setEditingTitle(false);
  };

  const isGoal = item.plannerType === "goal";

  return (
    <DraggableContextProvider>
      <ItemProvider
        value={{
          item,
          category,
          categories,
          subtasks,
          totalDuration,
          completedDuration,
          totalSubtasks,
          completedSubtasks,
          pct,
          locationOverrideEnabled,
          categoryHasLocation,
          saveTitle: handleSaveTitle,
          updateField: handleUpdateField,
          changeColor: handleColorChange,
          setPlannerType: (t: PlannerType) =>
            handleUpdateField("plannerType", t),
          changeCategory: handleCategoryChange,
          changeLocation: handleLocationChange,
          toggleLocationOverride: handleToggleLocationOverride,
          changeDate: handleDateChange,
          toggleReady: handleToggleReady,
          requestDelete: () => setShowDeleteConfirm(true),
          requestResetSubgoalLocations: () =>
            setShowResetLocationsConfirm(true),
        }}
      >
        <div className={page}>
          <div className={scrollArea}>
            <div className={innerWrap}>
              <div className={backRow}>
                <button
                  type="button"
                  className={backLink}
                  onClick={() => router.push(backTarget.href)}
                >
                  <ArrowLeft size={12} strokeWidth={2.4} />
                  {backTarget.label}
                </button>
              </div>

              <div className={titleBlock}>
                <div className={editableTitleWrap}>
                  {editingTitle ? (
                    <Input
                      autoFocus
                      variant="titleInline"
                      className={titleEditInput}
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      onBlur={commitTitle}
                      onKeyDown={onTitleKey}
                    />
                  ) : (
                    <div className={titleHoverRow}>
                      <h1
                        className={`${titleStyle} ${titleClickable}`}
                        onClick={beginEditTitle}
                        title="Click to rename"
                      >
                        {item.title}
                      </h1>
                      <button
                        type="button"
                        className={renamePencil}
                        onClick={beginEditTitle}
                        aria-label="Rename"
                      >
                        <SquarePen size={16} strokeWidth={2} />
                      </button>
                    </div>
                  )}
                </div>

                <div className={headActions}>
                  {showReadyToggle && (
                    <div className={readyCluster}>
                      <Button
                        variant={item.isReady ? "solid" : "glass"}
                        size="sm"
                        onClick={onReadyClick}
                        style={{
                          minWidth: 124,
                          justifyContent: "center",
                          transition: interactiveTransition(
                            "background-color",
                            "border-color",
                            "color",
                          ),
                          ...(item.isReady
                            ? {
                                background: vars.status.success,
                                borderColor: vars.status.success,
                                color: vars.textOnAccent,
                              }
                            : {}),
                        }}
                      >
                        <Check size={12} strokeWidth={2.4} />
                        {item.isReady ? "Ready" : "Mark ready"}
                      </Button>
                      {!item.isReady && (
                        <DependencyGatePopover
                          mode="ready"
                          entries={dependencyBlockerEntries}
                          onApply={applyReadyShortcut}
                          onDisconnect={disconnectDependency}
                        />
                      )}
                      {item.isReady && (
                        <DependencyGatePopover
                          mode="unready"
                          entries={readyDependentEntries}
                          onApply={applyUnreadyShortcut}
                          onDisconnect={disconnectDependency}
                        />
                      )}
                      {readyMessage && (
                        <div className={readyHint}>{readyMessage}</div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <ItemTabs
                itemId={item.id}
                subtaskCount={totalSubtasks}
                subtasksEnabled={isGoal}
              />

              <div className={tabBodyWrap}>{children}</div>
              <div className={deleteDock}>
                <DeleteRow />
              </div>
            </div>
          </div>

          <ConfirmModal
            open={showDeleteConfirm}
            title="Delete item"
            body={
              <>
                Are you sure you want to delete <strong>{item.title}</strong>?
                {isGoal && totalSubtasks > 0 && (
                  <>
                    {" "}
                    This will also delete {totalSubtasks}{" "}
                    {pluralize(totalSubtasks, "subtask")}.
                  </>
                )}
                {loggedHistoryCount > 0 && (
                  <>
                    {" "}
                    Its {loggedHistoryCount} completed{" "}
                    {pluralize(loggedHistoryCount, "instance")} of history will
                    be erased too.
                  </>
                )}
              </>
            }
            confirmLabel="Delete"
            cancelLabel="Cancel"
            tone="danger"
            onCancel={() => setShowDeleteConfirm(false)}
            onConfirm={handleDelete}
          />

          <ConfirmModal
            open={showResetLocationsConfirm}
            title="Reset sub-goal locations"
            body="Reset all sub-goal locations to inherited? This will remove any custom location overrides on descendant items."
            confirmLabel="Reset all"
            cancelLabel="Cancel"
            onCancel={() => setShowResetLocationsConfirm(false)}
            onConfirm={confirmResetSubgoalLocations}
          />
        </div>
      </ItemProvider>
    </DraggableContextProvider>
  );
}
