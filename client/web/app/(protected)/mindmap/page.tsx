"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { ArrowLeft, Sliders } from "lucide-react";
import {
  BottomSheet,
  Button,
  Kbd,
  Loader,
  usePreviousPathname,
  useTheme,
} from "@/components/ui";
import {
  useIsCalendarLoaded,
  usePlanner,
  useCategories,
} from "@/hooks/useCalendarData";
import { usePlatform } from "@/hooks/usePlatform";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  logSliderToValue,
  valueToLogSlider,
} from "@/utils/logScale";
import { pluralize } from "@/utils/pluralize";
import { clamp } from "@/utils/clamp";
import type { RootState } from "@circadium/shared/state/store";
import {
  buildMindmapTree,
  layoutMindmap,
  MINDMAP_ZOOM_MIN_SCALE,
  MINDMAP_ZOOM_MAX_SCALE,
} from "./_lib/mindmapModel";
import { useMindmapViewSettings } from "./_hooks/useMindmapViewSettings";
import { MindmapCanvas } from "./_components/MindmapCanvas";
import { MindmapViewToggles } from "./_components/MindmapViewToggles";
import {
  MindmapControls,
  MindmapControlsBody,
} from "./_components/MindmapControls";
import {
  page,
  subHeader,
  titleGroup,
  pageTitle,
  titleSummary,
  headerControls,
  backButton,
  settingsButton,
  legendRow,
  legendKeys,
  canvasCard,
  emptyMain,
  mobileSettingsButton,
  sheetSection,
  sheetHint,
  sheetColumns,
  sheetColumn,
} from "./page.css";
import { sheetRow } from "./_components/MindmapViewToggles/MindmapViewToggles.css";

export default function MindmapPage() {
  const isLoaded = useIsCalendarLoaded();
  const planner = usePlanner();
  const categories = useCategories();
  const user = useSelector((state: RootState) => state.user.user);
  const { dark } = useTheme();
  const { modKey } = usePlatform();
  const coarsePointer = useCoarsePointer();
  const isMobile = useIsMobile();
  const router = useRouter();
  const previousPathname = usePreviousPathname();

  const goBack = () => router.push(previousPathname ?? "/dashboard");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const {
    zoom,
    setZoom,
    showCompleted,
    setShowCompleted,
    hideEmpty,
    setHideEmpty,
    showLeaves,
    setShowLeaves,
    layoutOptions,
    patchLayoutOptions,
    resetView,
  } = useMindmapViewSettings(user?.id);
  const scale = logSliderToValue(
    zoom,
    MINDMAP_ZOOM_MIN_SCALE,
    MINDMAP_ZOOM_MAX_SCALE,
  );


  const tree = useMemo(
    () =>
      buildMindmapTree({
        planner,
        categories,
        userName: "me",
        theme: dark ? "dark" : "light",
        showCompleted,
        hideEmpty,
        showLeaves,
      }),
    [planner, categories, dark, showCompleted, hideEmpty, showLeaves],
  );
  const layout = useMemo(
    () => layoutMindmap(tree, layoutOptions),
    [tree, layoutOptions],
  );

  const rolesCount = useMemo(
    () => categories.filter((c) => !c.parentId).length,
    [categories],
  );
  const itemsCount = tree.itemCount;

  const handleZoomDelta = useCallback((delta: number) => {
    setZoom((prev) => clamp(prev + delta, 0, 100));
  }, []);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  // Fits whenever the canvas asks (initial mount + a layout-mode switch); the
  // canvas gates the timing so tuning sliders never yanks the view.
  const handleFit = useCallback((viewportWidth: number, viewportHeight: number) => {
    if (viewportWidth <= 0 || viewportHeight <= 0) return;
    const current = layoutRef.current;
    const fit =
      Math.min(
        viewportWidth / current.width,
        viewportHeight / current.height,
      ) * 0.92;
    const clamped = clamp(fit, MINDMAP_ZOOM_MIN_SCALE, 1.1);
    setZoom(
      valueToLogSlider(clamped, MINDMAP_ZOOM_MIN_SCALE, MINDMAP_ZOOM_MAX_SCALE),
    );
  }, []);

  // Gate on what the tree actually renders, not raw counts — Hide-empty can
  // prune every branch down to a lone "Me", which should read as empty.
  const viewToggleProps = {
    showLeaves,
    onShowLeavesChange: setShowLeaves,
    hideEmpty,
    onHideEmptyChange: setHideEmpty,
    showCompleted,
    onShowCompletedChange: setShowCompleted,
    zoom,
    onZoomChange: setZoom,
  };
  const hasAnything = tree.children.length > 0;
  const hiddenByToggle =
    !hasAnything && hideEmpty && (rolesCount > 0 || itemsCount > 0);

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
          <h1 className={pageTitle}>Mindmap</h1>
          <span className={titleSummary}>
            {rolesCount} {pluralize(rolesCount, "role")} · {itemsCount}{" "}
            {pluralize(itemsCount, "item")}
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
            <MindmapViewToggles variant="header" {...viewToggleProps} />
            <Button variant="ghost" size="sm" onClick={resetView}>
              Reset view
            </Button>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className={legendRow}>
          <span>
            Your roles and everything you&rsquo;re working on, organized.
          </span>
          <span className={legendKeys}>
            {coarsePointer ? (
              <span>Pinch to zoom · Tap to focus · Tap Open to navigate</span>
            ) : (
              <>
                <Kbd keys="Drag" instruction="pan" />
                <Kbd keys={[modKey, "Scroll"]} instruction="zoom" />
              </>
            )}
          </span>
        </div>
      )}

      <div className={canvasCard}>
        {!isLoaded ? (
          <div className={emptyMain}>
            <Loader size="md" label="Loading mindmap" />
          </div>
        ) : !hasAnything ? (
          <div className={emptyMain}>
            {hiddenByToggle
              ? "Everything is hidden — turn off “Hide empty” to see your roles."
              : "Nothing to map yet — add roles and items and they’ll branch out from here."}
          </div>
        ) : (
          <>
            <MindmapCanvas
              layout={layout}
              scale={scale}
              refitToken={layoutOptions.layout}
              touch={coarsePointer}
              onZoomDelta={handleZoomDelta}
              onFit={handleFit}
            />
            {isMobile ? null : coarsePointer ? (
              <>
                <button
                  type="button"
                  className={mobileSettingsButton}
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Layout settings"
                >
                  <Sliders size={15} strokeWidth={2} aria-hidden />
                  Layout
                </button>
                <BottomSheet
                  open={settingsOpen}
                  onOpenChange={setSettingsOpen}
                  title="Layout settings"
                >
                  <MindmapControlsBody
                    options={layoutOptions}
                    onChange={patchLayoutOptions}
                  />
                </BottomSheet>
              </>
            ) : (
              <MindmapControls
                options={layoutOptions}
                onChange={patchLayoutOptions}
              />
            )}
          </>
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
              <MindmapViewToggles variant="sheet" {...viewToggleProps} />
            </div>
            <div className={sheetColumn}>
              <span className={sheetSection}>Layout</span>
              <MindmapControlsBody
                options={layoutOptions}
                onChange={patchLayoutOptions}
              />
              <div className={sheetHint}>
                Pinch to zoom · Tap to focus · Tap Open to navigate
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
