"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  CalendarCog,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from "lucide-react";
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
import { WEEKDAY_SHORT_LABELS } from "@circadium/shared/domain/weekdays";
import { formatDateRange } from "@/utils/timeFormatting";
import OwnCalendar from "./_components/own/OwnCalendar";
import {
  anchorForView,
  selectViewType,
  viewDayCount,
} from "./_components/own/ownCalendarGeometry";
import { worstUnresolved } from "@/utils/engineTones";

import { WeekStructureModal } from "@/components/calendar/WeekStructureModal";
import { useHoverWindowLabel } from "./_hooks/useHoverWindowLabel";
import { EngineConsole } from "./_components/EngineConsole";
import { EngineCogButton } from "./_components/EngineCogButton/EngineCogButton";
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

import { desktopGuard, mobileGuard } from "@/lib/theme";
import { usePersistedFlag } from "@/hooks/usePersistedFlag";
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
        {WEEKDAY_SHORT_LABELS[arg.date.getDay()]}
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
  const view = selectViewType(isMobile);
  const handleGoToDate = useCallback(
    (iso: string) => {
      const target = new Date(iso);
      if (Number.isNaN(target.getTime())) return;
      setInitialDate(anchorForView(view, target, weekStartDay));
      setMobileConsoleOpen(false);
    },
    [weekStartDay, view],
  );
  const [initialDate, setInitialDate] = useState<Date>(() =>
    dateTimeService.getWeekFirstDate(new Date(), weekStartDay),
  );
  useEffect(() => {
    // Crossing the breakpoint re-anchors the window: to today on mobile (the
    // week start can put today outside a 3-day window), back to the week
    // start of whatever was in view on desktop.
    if (isMobile) setInitialDate(new Date());
    else setInitialDate((d) => anchorForView(view, d, weekStartDay));
  }, [isMobile, view, weekStartDay]);
  // Suppresses the engineCol transition during the first frame so syncing
  // collapsed state from localStorage doesn't animate width 340 → 0 on mount.
  const [consoleCollapsed, setConsoleCollapsed, transitionsReady] =
    usePersistedFlag(CONSOLE_COLLAPSE_KEY, { suppressFirstTransition: true });
  // Mobile has no docked engine column — the cog opens the console as a
  // bottom sheet instead of toggling the (persisted) collapse state.
  const [mobileConsoleOpen, setMobileConsoleOpen] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const { hoveredCategory, handleCalendarPointerMove, handleCalendarPointerLeave } =
    useHoverWindowLabel();

  const toggleConsole = () => setConsoleCollapsed((c) => !c);
  const onCogClick = () =>
    isMobile ? setMobileConsoleOpen(true) : toggleConsole();

  const alertTone = worstUnresolved(renderedMessages);

  const windowDays = viewDayCount(view);
  const finalDate = dateTimeService.shiftDays(initialDate, windowDays - 1);
  const range = formatDateRange(initialDate, finalDate, { fallback: "" });

  const goPrev = () =>
    setInitialDate((d) => dateTimeService.shiftDays(d, -windowDays));
  const goNext = () =>
    setInitialDate((d) => dateTimeService.shiftDays(d, windowDays));
  const goToday = () =>
    setInitialDate(anchorForView(view, new Date(), weekStartDay));

  return (
    <div
      className={page}
      data-console-collapsed={consoleCollapsed}
      data-no-transitions={transitionsReady ? undefined : "true"}
    >
      <div className={calendarRegion}>
        <EngineCogButton
          className={mobileGuard}
          isMobile={isMobile}
          consoleCollapsed={consoleCollapsed}
          alertTone={alertTone}
          onClick={onCogClick}
        />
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
              <EngineCogButton
                className={desktopGuard}
                isMobile={isMobile}
                consoleCollapsed={consoleCollapsed}
                alertTone={alertTone}
                onClick={onCogClick}
              />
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
