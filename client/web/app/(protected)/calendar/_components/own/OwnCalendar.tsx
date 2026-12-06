"use client";

import { useTickingNow } from "@/hooks/useTickingNow";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { isSameDay } from "date-fns";

import {
  useCalendarUserId,
  useCalendarActions,
} from "@/context/CalendarProvider";
import {
  useWeekStartDay,
  useCalendarEvents,
  useTemplate,
  useCategories,
  useCategoryEvents,
  useTravelEvents,
  useExternalSources,
  useExternalEvents,
  useAllPlanner,
  useLocations,
} from "@/hooks/useCalendarData";
import { useIsMobile } from "@/hooks/useIsMobile";
import { useCoarsePointer } from "@/hooks/useCoarsePointer";
import { CALENDAR_LONG_PRESS_DELAY_MS } from "@/utils/calendarUtils";
import { createPlanFromSelection } from "@circadium/shared/calendar-core/eventHandlers";
import {
  tileEventFromCalendarEvent,
  type TileEvent,
} from "@/utils/calendar-rendering/tileEvent";
import { NewPlanModal } from "@/components/events/NewPlanModal";
import { EventType } from "@/types/prisma";
import {
  buildCalendarEvents,
  type CalendarEvent,
} from "@circadium/shared/calendar-core/model";
import {
  enumerateDays,
  minutesToPx,
} from "@circadium/shared/calendar-core/layout";
import type { CommittedState } from "@circadium/shared/calendar-core/interaction";
import type { EditContext } from "@circadium/shared/calendar-core/edit";

import { buildEditContext } from "../editRouting";
import { useCalendarEdits } from "./_hooks/useCalendarEdits";
import {
  ScopeModals,
  type PendingTemplateScope,
} from "../ScopeModals";
import { TileContent } from "../TileContent";
import {
  EVENT_MIN_HEIGHT,
  DEFAULT_SNAP_MINUTES,
  commitIntent,
  dragIntent,
  layoutEventsByDay,
  mirrorSpanFor,
  sliceEdges,
  spanSegments,
  tileBox,
  type PreviewSegment,
  type TimeSpan,
} from "@/components/calendar/TimeGridShell/_utils/timeGridGeometry";
import {
  TILE_ID_ATTR,
  useDragInteraction,
} from "@/components/calendar/TimeGridShell/_hooks/useDragInteraction";
import {
  TimeGridShell,
  type TimeGridColumn,
} from "@/components/calendar/TimeGridShell";
import * as styles from "@/components/calendar/TimeGridShell/TimeGridShell.css";
import {
  SCROLL_TIME_MINUTES,
  hourHeightFor,
  fitHourHeight,
  nowLinePosition,
  selectViewType,
  viewDayCount,
  viewRange,
} from "./ownCalendarGeometry";
import { bodyClearance } from "./OwnCalendar.css";

export interface DayHeaderArg {
  date: Date;
  isToday: boolean;
}

interface OwnCalendarProps {
  initialDate: Date;
  dayHeaderContent: (arg: DayHeaderArg) => ReactNode;
  // A preview of the week (the onboarding reveal): the grid still scrolls,
  // but no drag, tile, or popover reacts to the pointer or to focus, and no
  // edit modal can open.
  readOnly?: boolean;
  // Fits all 24 hours into the height the grid is given, so a preview shows
  // the whole day without scrolling (down to MIN_FIT_HOUR_HEIGHT, below which
  // it scrolls from the top). Meant for a read-only preview in a container of
  // definite height; off, the calendar keeps its normal zoom and opens on the
  // morning.
  fitHeight?: boolean;
}

const NOW_TICK_MS = 60_000;

const NO_HANDLERS = {};

interface OwnTileProps {
  tileEvent: TileEvent;
  box: { top: number; height: number; left: number; right: number; zIndex: number };
  editable: boolean;
  isStart: boolean;
  isEnd: boolean;
  hidden: boolean;
  selected: boolean;
  // On coarse pointers the resize handles exist only on the selected tile.
  showHandles: boolean;
  getEditContext: () => EditContext;
  onTemplateScope: (scope: PendingTemplateScope) => void;
}

// Memoized so a drag (which re-renders the grid on every pointer move) only
// re-renders the tiles whose own props changed.
const OwnTile = memo(function OwnTile({
  tileEvent,
  box,
  editable,
  isStart,
  isEnd,
  hidden,
  selected,
  showHandles,
  getEditContext,
  onTemplateScope,
}: OwnTileProps) {
  return (
    <div
      className={styles.tileHarness}
      style={{
        top: box.top,
        height: box.height,
        left: `${box.left}%`,
        right: `${box.right}%`,
        zIndex: box.zIndex,
        visibility: hidden ? "hidden" : undefined,
      }}
    >
      <div
        className={styles.tile}
        {...{ [TILE_ID_ATTR]: tileEvent.id }}
        data-tile-selected={selected ? "" : undefined}
      >
        <TileContent
          event={tileEvent}
          getEditContext={getEditContext}
          onTemplateScope={onTemplateScope}
        />
        {editable && showHandles && isStart && (
          <div className={styles.resizer} data-resize="start" />
        )}
        {editable && showHandles && isEnd && (
          <div className={styles.resizer} data-resize="end" />
        )}
      </div>
    </div>
  );
});

function OwnCalendar({
  initialDate,
  dayHeaderContent,
  readOnly = false,
  fitHeight = false,
}: OwnCalendarProps) {
  const userId = useCalendarUserId();
  const weekStartDay = useWeekStartDay();
  const calendar = useCalendarEvents();
  const template = useTemplate();
  const categories = useCategories();
  const categoryEvents = useCategoryEvents();
  const travelEvents = useTravelEvents();
  const externalSources = useExternalSources();
  const externalEvents = useExternalEvents();
  // Edit routing resolves a tile to its row; a goal archived as completed
  // still renders its completed tiles, so every row must be findable.
  const planner = useAllPlanner();
  const locations = useLocations();
  const { updatePlannerArray } = useCalendarActions();
  const isMobile = useIsMobile();
  const coarsePointer = useCoarsePointer();

  const plannerRef = useRef(planner);
  const templateRef = useRef(template);
  useEffect(() => {
    plannerRef.current = planner;
    templateRef.current = template;
  }, [planner, template]);
  const getEditContext = useCallback(
    () => buildEditContext(templateRef.current, plannerRef.current),
    [],
  );

  const view = selectViewType(isMobile);
  const dayCount = viewDayCount(view);
  const anchorTime = initialDate.getTime();
  const range = useMemo(
    () => viewRange(view, new Date(anchorTime), weekStartDay),
    [view, anchorTime, weekStartDay],
  );
  const days = useMemo(() => enumerateDays(range), [range]);
  const baseHourHeight = hourHeightFor(isMobile);
  const [fitAvailablePx, setFitAvailablePx] = useState<number | null>(null);
  const hourHeight =
    fitHeight && fitAvailablePx !== null
      ? fitHourHeight(fitAvailablePx, baseHourHeight)
      : baseHourHeight;

  const calendarEvents = useMemo(
    () =>
      buildCalendarEvents({
        calendar,
        templates: template,
        categories,
        categoryEvents,
        travelEvents,
        locations,
        externalEvents,
        externalSources,
        range,
      }),
    [
      calendar,
      template,
      categories,
      categoryEvents,
      travelEvents,
      locations,
      externalEvents,
      externalSources,
      range,
    ],
  );

  const {
    held,
    pendingOccurrenceMove,
    pendingTemplateScope,
    resolveOccurrenceMove,
    resolveTemplateScope,
    commitMove,
    commitResize,
  } = useCalendarEdits(getEditContext, plannerRef);
  const displayEvents = useMemo(
    () =>
      held
        ? calendarEvents.map((e) =>
            e.id === held.pending.event.id
              ? { ...e, start: held.start, end: held.end }
              : e,
          )
        : calendarEvents,
    [calendarEvents, held],
  );
  const eventsById = useMemo(
    () => new Map(displayEvents.map((e) => [e.id, e])),
    [displayEvents],
  );
  const tileEvents = useMemo(
    () =>
      new Map(displayEvents.map((e) => [e.id, tileEventFromCalendarEvent(e)])),
    [displayEvents],
  );

  // Category windows are background events: full column width, behind the
  // foreground tiles, outside the overlap placement.
  const { foreground, background } = useMemo(() => {
    const fg: CalendarEvent[] = [];
    const bg: CalendarEvent[] = [];
    for (const e of displayEvents) {
      (e.kind === EventType.category ? bg : fg).push(e);
    }
    return { foreground: fg, background: bg };
  }, [displayEvents]);

  const foregroundByDay = useMemo(
    () => layoutEventsByDay(foreground, range, days, hourHeight),
    [foreground, range, hourHeight, days],
  );

  const backgroundByDay = useMemo(() => {
    const byDay: { event: CalendarEvent; segment: PreviewSegment }[][] =
      days.map(() => []);
    for (const event of background) {
      for (const segment of spanSegments(event, range, hourHeight)) {
        if (segment.dayIndex >= 0) byDay[segment.dayIndex].push({ event, segment });
      }
    }
    return byDay;
  }, [background, range, hourHeight, days]);

  const [pendingPlan, setPendingPlan] = useState<TimeSpan | null>(null);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);

  const onCommit = useCallback(
    (state: CommittedState, pointerType: string) => {
      const intent = commitIntent(state, DEFAULT_SNAP_MINUTES);
      if (!intent) {
        // A touch long-press released in place selects the tile, exposing
        // its resize handles.
        if (pointerType !== "mouse" && state.kind === "move" && state.event) {
          setSelectedTileId(state.event.id);
        }
        return;
      }
      if (intent.type === "create") {
        setPendingPlan(intent.span);
        return;
      }
      if (intent.type === "move") commitMove(intent.event, intent.span);
      else commitResize(intent.event, intent.span);
    },
    [commitMove, commitResize],
  );

  const scrollerRef = useRef<HTMLDivElement>(null);
  const columnsRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const resolveEvent = useCallback(
    (id: string) => eventsById.get(id),
    [eventsById],
  );
  const onTouchEmpty = useCallback(() => setSelectedTileId(null), []);
  const { state: dragState, handlers } = useDragInteraction({
    columnsRef,
    scrollerRef,
    range,
    hourHeight,
    dayCount,
    snapMinutes: DEFAULT_SNAP_MINUTES,
    longPressDelay: CALENDAR_LONG_PRESS_DELAY_MS,
    resolveEvent,
    onCommit,
    onTouchEmpty,
  });

  // The room under the sticky header, kept current through the container's
  // size changes. Only mounted for a fitted grid: the normal calendar never
  // observes anything and never sets this state.
  useLayoutEffect(() => {
    if (!fitHeight) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const measure = () => {
      const headerHeight = headerRef.current?.offsetHeight ?? 0;
      setFitAvailablePx(Math.max(0, scroller.clientHeight - headerHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [fitHeight]);

  // Every date range opens scrolled to 05:00; a fitted grid starts at the top.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollTop = fitHeight
      ? 0
      : minutesToPx(SCROLL_TIME_MINUTES, hourHeight);
  }, [range, hourHeight, fitHeight]);

  const now = useTickingNow(NOW_TICK_MS);
  const nowLine = nowLinePosition(now, range, hourHeight);

  // The live drag: the mirror (or create highlight) follows the machine's
  // current hit; the dragged event's own tiles hide.
  const dragging = dragState.phase === "dragging" ? dragState : null;
  const liveIntent = dragging ? dragIntent(dragging, DEFAULT_SNAP_MINUTES) : null;
  const draggedEvent = dragging?.event ?? null;
  const mirrorSpan = mirrorSpanFor(draggedEvent, liveIntent);
  const highlightSpan: TimeSpan | null =
    liveIntent?.type === "create" ? liveIntent.span : pendingPlan;
  const mirrorSegments = mirrorSpan
    ? spanSegments(mirrorSpan, range, hourHeight)
    : [];
  const highlightSegments = highlightSpan
    ? spanSegments(highlightSpan, range, hourHeight)
    : [];
  const mirrorTileEvent = useMemo(() => {
    if (!draggedEvent || !mirrorSpan) return null;
    return tileEventFromCalendarEvent({
      ...draggedEvent,
      start: mirrorSpan.start,
      end: mirrorSpan.end,
    });
  }, [draggedEvent, mirrorSpan]);

  const columns: TimeGridColumn[] = days.map((date, dayIndex) => {
    const isToday = isSameDay(date, now);
    return {
      key: date.getTime(),
      today: isToday,
      header: dayHeaderContent({ date, isToday }),
      content: (
        <>
          {/* inert keeps tiles out of hit-testing and the tab order while the
              column beneath still takes the wheel, so a preview scrolls. */}
          <div className={styles.backgroundLayer} inert={readOnly}>
            {backgroundByDay[dayIndex].map(({ event, segment }) => {
              const tileEvent = tileEvents.get(event.id);
              if (!tileEvent) return null;
              return (
                <div
                  key={event.id}
                  className={styles.backgroundTile}
                  style={{ top: segment.top, height: segment.height }}
                >
                  <TileContent
                    event={tileEvent}
                    getEditContext={getEditContext}
                    onTemplateScope={resolveTemplateScope}
                  />
                </div>
              );
            })}
            {highlightSegments
              .filter((s) => s.dayIndex === dayIndex)
              .map((s) => (
                <div
                  key={`highlight-${s.top}`}
                  className={styles.highlight}
                  style={{ top: s.top, height: s.height }}
                />
              ))}
          </div>
          <div className={styles.eventsLayer} inert={readOnly}>
            {foregroundByDay[dayIndex].map((tile) => {
              const tileEvent = tileEvents.get(tile.event.id);
              if (!tileEvent) return null;
              const edges = sliceEdges(tile.event, tile);
              const selected = selectedTileId === tile.event.id;
              return (
                <OwnTile
                  key={tile.event.id}
                  tileEvent={tileEvent}
                  box={tileBox(tile)}
                  editable={!readOnly && tile.event.editable}
                  isStart={edges.isStart}
                  isEnd={edges.isEnd}
                  hidden={draggedEvent?.id === tile.event.id}
                  selected={selected}
                  showHandles={!coarsePointer || selected}
                  getEditContext={getEditContext}
                  onTemplateScope={resolveTemplateScope}
                />
              );
            })}
          </div>
          {mirrorTileEvent && (
            <div className={styles.mirrorLayer}>
              {mirrorSegments
                .filter((s) => s.dayIndex === dayIndex)
                .map((s) => (
                  <div
                    key={`mirror-${s.top}`}
                    className={styles.tileHarness}
                    style={{
                      top: s.top,
                      height: Math.max(s.height, EVENT_MIN_HEIGHT),
                      left: 0,
                      right: 0,
                    }}
                  >
                    <div className={styles.mirrorTile}>
                      <TileContent
                        event={mirrorTileEvent}
                        getEditContext={getEditContext}
                        onTemplateScope={resolveTemplateScope}
                      />
                    </div>
                  </div>
                ))}
            </div>
          )}
          {nowLine?.dayIndex === dayIndex && (
            <div className={styles.nowLine} style={{ top: nowLine.top }} />
          )}
        </>
      ),
    };
  });

  return (
    <TimeGridShell
      scrollerRef={scrollerRef}
      columnsRef={columnsRef}
      headerRef={headerRef}
      handlers={readOnly ? NO_HANDLERS : handlers}
      hourHeight={hourHeight}
      columns={columns}
      // The clearance is for the app's floating bottom menu, which a preview
      // hosted in an overlay does not sit above.
      bodyClassName={readOnly ? undefined : bodyClearance}
    >
      {!readOnly && (
        <>
          <ScopeModals
            pendingOccurrenceMove={pendingOccurrenceMove}
            setPendingOccurrenceMove={resolveOccurrenceMove}
            pendingTemplateScope={pendingTemplateScope}
            setPendingTemplateScope={resolveTemplateScope}
          />
          <NewPlanModal
            open={pendingPlan !== null}
            start={pendingPlan?.start ?? null}
            end={pendingPlan?.end ?? null}
            onCancel={() => setPendingPlan(null)}
            onCreate={(title) => {
              if (pendingPlan) {
                createPlanFromSelection(
                  userId,
                  updatePlannerArray,
                  pendingPlan.start,
                  pendingPlan.end,
                  title,
                );
              }
              setPendingPlan(null);
            }}
          />
        </>
      )}
    </TimeGridShell>
  );
}

export default memo(OwnCalendar);
