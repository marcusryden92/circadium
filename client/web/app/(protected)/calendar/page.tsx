"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  CalendarCog,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Settings,
} from "lucide-react";
import { format } from "date-fns";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@circadium/shared/state/store";
import {
  dismissEngineMessage,
  undismissEngineMessage,
} from "@circadium/shared/state/slices/engineOutputSlice";
import {
  BottomSheet,
  Button,
  ConicDot,
  UndoRedoControls,
  vars,
} from "@/components/ui";
import { useCalendarActions } from "@/context/CalendarProvider";
import {
  useWeekStartDay,
  usePlanner,
  useQueues,
  useLocations,
  useCategories,
  useTemplate,
  useEngineMessages,
} from "@/hooks/useCalendarData";
import { useIsMobile } from "@/hooks/useIsMobile";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import OwnCalendar from "./_components/own/OwnCalendar";
import { worstUnresolved } from "@/utils/engineTones";

import { WeekStructureModal } from "@/components/calendar/WeekStructureModal";
import { EngineConsole, toneColor } from "./_components/EngineConsole";
import {
  page,
  subHeader,
  rangeTitle,
  navCluster,
  hoverChip,
  hoverChipDot,
  hoverChipName,
  actionCluster,
  actionLabel,
  headerActionBtn,
  headerIconBtn,
  headerEngineLabel,
  engineCogBtn,
  engineCogAlertDot,
  calendarRegion,
  mainGrid,
  calendarCard,
  engineCol,
  engineContainer,
  engineTitle,
  calendarWrap,
  dayHeaderStack,
  dayHeaderLabel,
  dayHeaderLabelToday,
  dayHeaderNum,
  dayHeaderNumToday,
  rangeTitleLandscape,
} from "./page.css";

import clsx from "clsx";
import { desktopGuard, mobileGuard } from "@/lib/theme";
import useRenderEngineMessages from "@/hooks/useRenderEngineMessage";

const CONSOLE_COLLAPSE_KEY = "circadium.engine.collapsed";

// Module-level so its identity is stable across renders: OwnCalendar is
// memoized, and the page re-renders on every hover-label change, including
// during drags.
function renderDayHeader(arg: { date: Date; isToday: boolean }) {
  return (
    <div className={dayHeaderStack}>
      <span
        className={`${dayHeaderLabel} ${arg.isToday ? dayHeaderLabelToday : ""}`}
      >
        {format(arg.date, "EEE")}
      </span>
      <span
        className={`${dayHeaderNum} ${arg.isToday ? dayHeaderNumToday : ""}`}
      >
        {arg.date.getDate()}
      </span>
    </div>
  );
}

export default function CalendarPage() {
  const weekStartDay = useWeekStartDay();
  const planner = usePlanner();
  const queues = useQueues();
  const locations = useLocations();
  const categories = useCategories();
  const template = useTemplate();
  const engineMessages = useEngineMessages();
  const { manuallyRefreshCalendar } = useCalendarActions();
  const dispatch = useDispatch<AppDispatch>();

  const calendarEvents = useSelector(
    (state: RootState) => state.engineOutput.calendar,
  );

  const lastEngineRunAt = useSelector(
    (state: RootState) => state.engineOutput.lastEngineRunAt,
  );
  const bufferTimeMinutes = useSelector(
    (state: RootState) => state.schedulingSettings.bufferTimeMinutes,
  );
  // Placed count is derived from live calendar state, not the SCHEDULED_OK
  // payload, so the header stays accurate after user edits (dismissed card,
  // pending regen). Both sources agree at emit time; only diverge in the
  // seam between an edit and the next regen.
  const placedCount = useMemo(
    () =>
      calendarEvents.filter((e) => e.extendedProps?.eventType === "planner")
        .length,
    [calendarEvents],
  );

  const { messages: renderedMessages, dismissed: dismissedMessages } =
    useRenderEngineMessages(
      planner,
      locations,
      queues,
      categories,
      template,
      engineMessages,
      bufferTimeMinutes,
    );

  const failCount = renderedMessages.filter((m) => m.tone === "fail").length;
  const warnCount = renderedMessages.filter((m) => m.tone === "warn").length;

  const handleDismiss = useCallback(
    (id: string) => dispatch(dismissEngineMessage(id)),
    [dispatch],
  );
  const handleRestore = useCallback(
    (id: string) => dispatch(undismissEngineMessage(id)),
    [dispatch],
  );
  // Mobile renders a 3-day window anchored on any date; desktop renders the
  // full week anchored on the week start. Navigation steps match the window.
  const isMobile = useIsMobile();
  const handleGoToDate = useCallback(
    (iso: string) => {
      const target = new Date(iso);
      if (Number.isNaN(target.getTime())) return;
      setInitialDate(
        isMobile
          ? target
          : dateTimeService.getWeekFirstDate(target, weekStartDay),
      );
      setMobileConsoleOpen(false);
    },
    [weekStartDay, isMobile],
  );
  const [initialDate, setInitialDate] = useState<Date>(() =>
    dateTimeService.getWeekFirstDate(new Date(), weekStartDay),
  );
  useEffect(() => {
    // Crossing the breakpoint re-anchors the window: to today on mobile (the
    // week start can put today outside a 3-day window), back to the week
    // start of whatever was in view on desktop.
    if (isMobile) setInitialDate(new Date());
    else
      setInitialDate((d) =>
        dateTimeService.getWeekFirstDate(d, weekStartDay),
      );
  }, [isMobile, weekStartDay]);
  const [consoleCollapsed, setConsoleCollapsed] = useState(false);
  // Mobile has no docked engine column — the cog opens the console as a
  // bottom sheet instead of toggling the (persisted) collapse state.
  const [mobileConsoleOpen, setMobileConsoleOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  // Suppresses the engineCol transition during the first frame so syncing
  // collapsed state from localStorage doesn't animate width 340 → 0 on mount.
  const [transitionsReady, setTransitionsReady] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState<{
    name: string;
    color: string | null;
  } | null>(null);
  // The header chip reflects the category window physically under the cursor,
  // resolved by hit-testing the DOM stack rather than relying on each element's
  // own mouseenter. A foreground tile no longer hides the background window it
  // sits on; a travel tile still wins over a window it is painted on top of
  // (elementsFromPoint returns topmost-first, and the tiles carry data-hover-*
  // markers). Guarded by a serialized ref so a move that doesn't change the
  // label never re-renders the page (the pointer moves continuously during
  // drags).
  const lastHoverKeyRef = useRef<string>("");
  const applyHoverLabel = useCallback(
    (next: { name: string; color: string | null } | null) => {
      const key = next ? `${next.name}\u0000${next.color ?? ""}` : "";
      if (key === lastHoverKeyRef.current) return;
      lastHoverKeyRef.current = key;
      setHoveredCategory(next);
    },
    [],
  );
  const handleCalendarPointerMove = useCallback(
    (e: React.MouseEvent) => {
      const stack = document.elementsFromPoint(e.clientX, e.clientY);
      let next: { name: string; color: string | null } | null = null;
      for (const el of stack) {
        if (!(el instanceof HTMLElement)) continue;
        if (el.dataset.hoverTravel !== undefined) {
          next = { name: el.dataset.hoverName ?? "Travel", color: null };
          break;
        }
        if (el.dataset.hoverWindow !== undefined) {
          next = {
            name: el.dataset.hoverName ?? "",
            color: el.dataset.hoverColor || null,
          };
          break;
        }
      }
      applyHoverLabel(next);
    },
    [applyHoverLabel],
  );
  const handleCalendarPointerLeave = useCallback(
    () => applyHoverLabel(null),
    [applyHoverLabel],
  );

  useLayoutEffect(() => {
    try {
      const stored = window.localStorage.getItem(CONSOLE_COLLAPSE_KEY);
      if (stored === "1") setConsoleCollapsed(true);
    } catch {
      // localStorage may be unavailable (private mode, disabled cookies)
    }
    setHydrated(true);
    const id = requestAnimationFrame(() => setTransitionsReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useLayoutEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(
        CONSOLE_COLLAPSE_KEY,
        consoleCollapsed ? "1" : "0",
      );
    } catch {
      // localStorage may be unavailable (private mode, quota exceeded)
    }
  }, [consoleCollapsed, hydrated]);

  const toggleConsole = () => setConsoleCollapsed((c) => !c);

  const alertTone = worstUnresolved(renderedMessages);

  const windowDays = isMobile ? 3 : 7;
  const finalDate = dateTimeService.shiftDays(initialDate, windowDays - 1);
  const range = `${format(initialDate, "MMM d")} – ${format(finalDate, "MMM d")}`;

  const goPrev = () =>
    setInitialDate((d) => dateTimeService.shiftDays(d, -windowDays));
  const goNext = () =>
    setInitialDate((d) => dateTimeService.shiftDays(d, windowDays));
  const goToday = () =>
    setInitialDate(
      isMobile
        ? new Date()
        : dateTimeService.getWeekFirstDate(new Date(), weekStartDay),
    );

  return (
    <div
      className={page}
      data-console-collapsed={consoleCollapsed}
      data-no-transitions={transitionsReady ? undefined : "true"}
    >
      <div className={calendarRegion}>
        <button
          type="button"
          className={clsx(engineCogBtn, mobileGuard)}
          onClick={() =>
            isMobile ? setMobileConsoleOpen(true) : toggleConsole()
          }
          aria-pressed={isMobile ? undefined : !consoleCollapsed}
          aria-label={
            consoleCollapsed || isMobile
              ? "Open engine console"
              : "Collapse engine console"
          }
          title={
            consoleCollapsed || isMobile
              ? "Open engine console"
              : "Collapse engine console"
          }
        >
          <Settings size={isMobile ? 18 : 16} strokeWidth={1.8} />
          {alertTone && (
            <span
              className={engineCogAlertDot}
              style={{ background: toneColor(alertTone) }}
            />
          )}
        </button>
        <div className={mainGrid}>
          <div className={subHeader}>
            <h1 className={rangeTitle}>{range}</h1>

            <div className={navCluster}>
              <Button
                variant="glass"
                size="sm"
                className={headerIconBtn}
                onClick={goPrev}
                aria-label="Previous week"
              >
                <ChevronLeft size={14} strokeWidth={2} />
              </Button>
              <Button
                variant="glass"
                size="sm"
                className={headerActionBtn}
                onClick={goToday}
              >
                Today
              </Button>
              <Button
                variant="glass"
                size="sm"
                className={headerIconBtn}
                onClick={goNext}
                aria-label="Next week"
              >
                <ChevronRight size={14} strokeWidth={2} />
              </Button>
            </div>

            <h1 className={rangeTitleLandscape}>{range}</h1>

            <div className={actionCluster}>
              <UndoRedoControls buttonClassName={headerIconBtn} />
              <Button
                variant="glass"
                size="sm"
                className={headerIconBtn}
                onClick={() => setPlanOpen(true)}
                aria-label="Edit week templates and category windows"
                title="Week structure"
              >
                <CalendarCog size={13} strokeWidth={2.2} />
                <span className={actionLabel}>Week structure</span>
              </Button>
              <Button
                variant="solid"
                size="sm"
                className={headerIconBtn}
                onClick={manuallyRefreshCalendar}
                aria-label="Regenerate calendar"
                title="Regenerate"
              >
                <RotateCw size={13} strokeWidth={2.4} />
                <span className={actionLabel}>Regenerate</span>
              </Button>
              <button
                type="button"
                className={clsx(engineCogBtn, desktopGuard)}
                onClick={() =>
                  isMobile ? setMobileConsoleOpen(true) : toggleConsole()
                }
                aria-pressed={isMobile ? undefined : !consoleCollapsed}
                aria-label={
                  consoleCollapsed || isMobile
                    ? "Open engine console"
                    : "Collapse engine console"
                }
                title={
                  consoleCollapsed || isMobile
                    ? "Open engine console"
                    : "Collapse engine console"
                }
              >
                <Settings size={isMobile ? 18 : 16} strokeWidth={1.8} />
                {alertTone && (
                  <span
                    className={engineCogAlertDot}
                    style={{ background: toneColor(alertTone) }}
                  />
                )}
              </button>
            </div>
          </div>
          <div className={calendarCard}>
            {hoveredCategory && (
              <span className={hoverChip}>
                <span
                  aria-hidden
                  className={hoverChipDot}
                  style={{ background: hoveredCategory.color ?? vars.muted }}
                />
                <span className={hoverChipName}>{hoveredCategory.name}</span>
              </span>
            )}
            <div
              className={calendarWrap}
              onMouseMove={handleCalendarPointerMove}
              onMouseLeave={handleCalendarPointerLeave}
            >
              <OwnCalendar
                initialDate={initialDate}
                dayHeaderContent={renderDayHeader}
              />
            </div>
          </div>
        </div>

        <div className={engineCol}>
          <div className={engineContainer}>
            <span className={headerEngineLabel}>
              <ConicDot size={10} />
              <span className={engineTitle}>Engine</span>
            </span>
            <EngineConsole
              messages={renderedMessages}
              dismissedMessages={dismissedMessages}
              lastEngineRunAt={lastEngineRunAt}
              failCount={failCount}
              warnCount={warnCount}
              placedCount={placedCount}
              onDismiss={handleDismiss}
              onRestore={handleRestore}
              onGoToDate={handleGoToDate}
            />
          </div>
        </div>

        {isMobile && (
          <BottomSheet
            open={mobileConsoleOpen}
            onOpenChange={setMobileConsoleOpen}
            title="Engine"
          >
            <EngineConsole
              messages={renderedMessages}
              dismissedMessages={dismissedMessages}
              lastEngineRunAt={lastEngineRunAt}
              failCount={failCount}
              warnCount={warnCount}
              placedCount={placedCount}
              onDismiss={handleDismiss}
              onRestore={handleRestore}
              onGoToDate={handleGoToDate}
            />
          </BottomSheet>
        )}

        <WeekStructureModal
          open={planOpen}
          onClose={() => setPlanOpen(false)}
        />
      </div>
    </div>
  );
}
