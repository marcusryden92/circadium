"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sliders } from "lucide-react";
import {
  BottomSheet,
  Button,
  Kbd,
  Loader,
  Switch,
  usePreviousPathname,
} from "@/components/ui";
import {
  useCalendarUserId,
  useCalendarActions,
  useCalendarLookups,
} from "@/context/CalendarProvider";
import {
  useIsCalendarLoaded,
  usePlanner,
  useAllPlanner,
  useCategories,
  useQueues,
  useDependencies,
  useCalendarEvents,
  useWeekStartDay,
} from "@/hooks/useCalendarData";
import { usePlatform } from "@/hooks/usePlatform";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useViewStatePersistence } from "@/hooks/useViewStatePersistence";
import { reorderQueueMember } from "@circadium/shared/domain/queue-handlers/mutateQueueMembers";
import { wouldCreateCycleAddingDependency } from "@circadium/shared/domain/precedence/findCycle";
import {
  appendDependencyEdge,
  dependencyEdgeLabel,
  removeDependencyEdge,
} from "@circadium/shared/domain/precedence/dependencyEdges";
import { describeCycleRefusal } from "@circadium/shared/domain/precedence/describeCycle";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import {
  buildRootSpans,
  buildRootOrderingSpans,
  buildLeafSpans,
  buildGraphLanes,
  layoutGraph,
  type GraphTickUnits,
} from "./_lib/graphModel";
import {
  DEFAULT_MARKERS,
  DEFAULT_ZOOM,
  clampZoom,
  fitWeekZoom,
  parseGraphViewState,
  zoomToPxPerDay,
} from "./_lib/graphViewState";
import { GraphCanvas } from "./_components/GraphCanvas";
import { MarkerMenu, MARKER_UNIT_ROWS } from "./_components/MarkerMenu";
import {
  GraphViewControls,
  type GraphViewToggles,
} from "./_components/GraphViewControls";
import { GraphLegend, GraphTouchHint } from "./_components/GraphLegend";
import {
  page,
  subHeader,
  titleGroup,
  pageTitle,
  titleSummary,
  headerControls,
  controlGroup,
  controlLabel,
  backButton,
  settingsButton,
  zoomTrack,
  legendRow,
  legendKeys,
  errorBanner,
  canvasCard,
  emptyMain,
  sheetSection,
  sheetRow,
  sheetRowLabel,
  sheetZoomTrack,
  sheetHint,
  sheetColumns,
  sheetColumn,
} from "./page.css";
import { pluralize } from "@/utils/pluralize";

export default function GraphPage() {
  const userId = useCalendarUserId();
  const isLoaded = useIsCalendarLoaded();
  const planner = usePlanner();
  // The graph draws the active items; a commit is checked against every row
  // so a loop through a hidden item is still refused, and a lane reorder
  // keeps a hidden member's place.
  const allPlanner = useAllPlanner();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const calendar = useCalendarEvents();
  const weekStartDay = useWeekStartDay();
  const { updateQueueArray, updateDependencyArray } = useCalendarActions();
  const { queueCategoryByRootId } = useCalendarLookups();

  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showLooseTasks, setShowLooseTasks] = useState(false);
  const [leafView, setLeafView] = useState(false);
  const [hoverLabels, setHoverLabels] = useState(true);
  const [markers, setMarkers] = useState<GraphTickUnits>(DEFAULT_MARKERS);
  const [cycleError, setCycleError] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const { modKey } = usePlatform();
  const coarsePointer = useCoarsePointer();
  const isMobile = useIsMobile();
  const router = useRouter();
  const previousPathname = usePreviousPathname();
  const pxPerDay = zoomToPxPerDay(zoom);

  const goBack = () => router.push(previousPathname ?? "/dashboard");

  const handleZoomDelta = useCallback((delta: number) => {
    setZoom((prev) => clampZoom(prev + delta));
  }, []);

  // On first mount the canvas reports its width so the initial view fits one
  // week (now → now + 1 week); GraphCanvas keeps "now" pinned to the left edge.
  const didFitRef = useRef(false);
  const handleFitWeek = useCallback((viewportWidth: number) => {
    if (didFitRef.current || viewportWidth <= 0) return;
    didFitRef.current = true;
    setZoom(fitWeekZoom(viewportWidth));
  }, []);

  const viewSnapshot = useMemo(
    () =>
      JSON.stringify({
        zoom,
        showCompleted,
        showLooseTasks,
        leafView,
        hoverLabels,
        markers,
      }),
    [zoom, showCompleted, showLooseTasks, leafView, hoverLabels, markers],
  );
  useViewStatePersistence("graph", viewSnapshot, (raw) => {
    const saved = parseGraphViewState(raw);
    if (saved.zoom !== undefined) {
      setZoom(saved.zoom);
      // A restored zoom beats the fit-to-week default, whichever lands last.
      didFitRef.current = true;
    }
    if (saved.showCompleted !== undefined)
      setShowCompleted(saved.showCompleted);
    if (saved.showLooseTasks !== undefined)
      setShowLooseTasks(saved.showLooseTasks);
    if (saved.leafView !== undefined) setLeafView(saved.leafView);
    if (saved.hoverLabels !== undefined) setHoverLabels(saved.hoverLabels);
    const savedMarkers = saved.markers;
    if (savedMarkers) setMarkers((prev) => ({ ...prev, ...savedMarkers }));
  });

  const viewToggles: GraphViewToggles = {
    leafView: { checked: leafView, onChange: setLeafView },
    hoverLabels: { checked: hoverLabels, onChange: setHoverLabels },
    showCompleted: { checked: showCompleted, onChange: setShowCompleted },
    showLooseTasks: { checked: showLooseTasks, onChange: setShowLooseTasks },
  };

  const resetView = () => {
    setZoom(DEFAULT_ZOOM);
    setShowCompleted(false);
    setShowLooseTasks(false);
    setLeafView(false);
    setHoverLabels(true);
    setMarkers(DEFAULT_MARKERS);
  };

  const spans = useMemo(
    () => buildRootSpans(calendar, planner),
    [calendar, planner],
  );
  const orderingSpans = useMemo(
    () => buildRootOrderingSpans(calendar, planner),
    [calendar, planner],
  );
  const leafSpans = useMemo(
    () => (leafView ? buildLeafSpans(calendar, planner) : null),
    [leafView, calendar, planner],
  );
  const lanes = useMemo(
    () =>
      buildGraphLanes({
        planner,
        queues,
        dependencies,
        categories,
        spans,
        orderingSpans,
        leafSpans,
        showCompleted,
        showLooseTasks,
        allPlanner,
      }),
    [
      planner,
      queues,
      dependencies,
      categories,
      spans,
      orderingSpans,
      leafSpans,
      showCompleted,
      showLooseTasks,
      allPlanner,
    ],
  );
  const layout = useMemo(
    () => layoutGraph(lanes, { pxPerDay, now }),
    [lanes, pxPerDay, now],
  );
  const nodeCount = useMemo(
    () => lanes.reduce((sum, lane) => sum + lane.nodes.length, 0),
    [lanes],
  );

  const handleAddDependency = (predecessorId: string, successorId: string) => {
    const cycle = wouldCreateCycleAddingDependency(
      queues,
      dependencies,
      predecessorId,
      successorId,
      allPlanner,
    );
    if (cycle) {
      setCycleError(
        describeCycleRefusal("link", cycle, allPlanner, queues),
      );
      return;
    }
    setCycleError(null);
    const nowIso = new Date().toISOString();
    updateDependencyArray(
      (prev) =>
        appendDependencyEdge(prev, predecessorId, successorId, userId, nowIso),
      historyMessages.dependency.add(
        planner.find((p) => p.id === predecessorId)?.title,
      ),
    );
  };

  const handleRemoveDependency = (edgeId: string) => {
    setCycleError(null);
    updateDependencyArray(
      (prev) => removeDependencyEdge(prev, edgeId),
      historyMessages.dependency.remove(
        dependencyEdgeLabel(edgeId, dependencies, planner),
      ),
    );
  };

  const handleReorderMember = (
    queueId: string,
    plannerId: string,
    toIndex: number,
  ) => {
    const result = reorderQueueMember({
      queues,
      dependencies,
      queueId,
      plannerId,
      toIndex,
      planner: allPlanner,
    });
    if (!result.ok) {
      setCycleError(
        describeCycleRefusal("order", result.cycle, allPlanner, queues),
      );
      return;
    }
    setCycleError(null);
    updateQueueArray(
      result.queues,
      historyMessages.queue.reorderMember(
        planner.find((p) => p.id === plannerId)?.title,
      ),
    );
  };

  const hasAnything = nodeCount > 0 || queues.length > 0;

  return (
    <div className={page}>
      <div className={subHeader}>
        {isMobile && (
          <button
            type="button"
            className={backButton}
            onClick={goBack}
            aria-label="Back"
          >
            <ArrowLeft size={17} strokeWidth={2.2} aria-hidden />
          </button>
        )}
        <div className={titleGroup}>
          <h1 className={pageTitle}>Graph</h1>
          <span className={titleSummary}>
            {queues.length} {pluralize(queues.length, "queue")} ·{" "}
            {dependencies.length}{" "}
            {pluralize(dependencies.length, "dependency", "dependencies")} ·{" "}
            {nodeCount} {pluralize(nodeCount, "item")}
          </span>
        </div>
        {isMobile ? (
          <button
            type="button"
            className={settingsButton}
            onClick={() => setSettingsOpen(true)}
            aria-label="Settings"
          >
            <Sliders size={16} strokeWidth={2} aria-hidden />
          </button>
        ) : (
          <div className={headerControls}>
            <MarkerMenu value={markers} onChange={setMarkers} />
            <GraphViewControls
              toggles={viewToggles}
              zoom={zoom}
              onZoomChange={setZoom}
              classNames={{
                row: controlGroup,
                label: controlLabel,
                zoomTrack,
              }}
            />
            <Button variant="ghost" size="sm" onClick={resetView}>
              Reset view
            </Button>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className={legendRow}>
          <GraphLegend />
          <span className={legendKeys}>
            {coarsePointer ? (
              <span>
                <GraphTouchHint />
              </span>
            ) : (
              <>
                <Kbd keys="Scroll" instruction="pan" />
                <Kbd keys={["Shift", "Scroll"]} instruction="vertical" />
                <Kbd keys={[modKey, "Scroll"]} instruction="zoom" />
              </>
            )}
          </span>
        </div>
      )}

      {cycleError && <div className={errorBanner}>{cycleError}</div>}

      <div className={canvasCard}>
        {!isLoaded ? (
          <div className={emptyMain}>
            <Loader size="md" label="Loading graph" />
          </div>
        ) : !hasAnything ? (
          <div className={emptyMain}>
            Nothing to map yet — goals, queues, and dependencies show up here as
            a timeline of what happens when.
          </div>
        ) : (
          <GraphCanvas
            layout={layout}
            weekStartDay={weekStartDay}
            markers={markers}
            planner={planner}
            queues={queues}
            dependencies={dependencies}
            categories={categories}
            queueCategoryByRootId={queueCategoryByRootId}
            onAddDependency={handleAddDependency}
            onRemoveDependency={handleRemoveDependency}
            onReorderMember={handleReorderMember}
            onLinkRefused={setCycleError}
            hoverLabels={hoverLabels}
            touch={coarsePointer}
            onZoomDelta={handleZoomDelta}
            onFitWeek={handleFitWeek}
          />
        )}
      </div>

      {isMobile && (
        <BottomSheet
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          title="Settings"
        >
          <div className={sheetColumns}>
            <div className={sheetColumn}>
              <span className={sheetSection}>View</span>
              <GraphViewControls
                toggles={viewToggles}
                zoom={zoom}
                onZoomChange={setZoom}
                classNames={{
                  row: sheetRow,
                  label: sheetRowLabel,
                  zoomTrack: sheetZoomTrack,
                }}
              />
            </div>
            <div className={sheetColumn}>
              <span className={sheetSection}>Time markers</span>
              {MARKER_UNIT_ROWS.map((unit) => (
                <div key={unit.key} className={sheetRow}>
                  <span className={sheetRowLabel}>{unit.label}</span>
                  <Switch
                    checked={markers[unit.key]}
                    onCheckedChange={(checked) =>
                      setMarkers((prev) => ({ ...prev, [unit.key]: checked }))
                    }
                    aria-label={`Show ${unit.label.toLowerCase()} markers`}
                  />
                </div>
              ))}
              <div className={sheetHint}>
                <GraphLegend />
              </div>
              <div className={sheetHint}>
                <GraphTouchHint />
              </div>
              <div className={sheetRow}>
                <Button variant="ghost" size="sm" onClick={resetView}>
                  Reset view
                </Button>
              </div>
            </div>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
