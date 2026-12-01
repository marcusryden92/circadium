"use client";

import React, {
  createContext,
  useContext,
  ReactNode,
  useMemo,
  useState,
} from "react";

import { useDispatch, useSelector } from "react-redux";
import { AppDispatch } from "@/redux/store";
import { RootState } from "@/redux/store";

import {
  Planner,
  SimpleEvent,
  EventTemplate,
  Category,
  CategoryEvent,
  TravelEvent,
  Queue,
  PlannerDependency,
  EngineMessage,
} from "@/types/prisma";
import { WeekDayIntegers } from "@/types/calendarTypes";
import { useFetchCalendarData } from "@/hooks/useFetchCalendarData";
import type { UserSettings } from "@/types/userTypes";

import useCalendarStateActions, {
  type CalendarUpdateOptions,
} from "@/hooks/useCalendarStateActions";
import useManuallyRefreshCalendar from "@/hooks/useManuallyRefreshCalendar";
import useCalendarServerSync from "@/hooks/useCalendarServerSync";
import { useCalendarUndoRedo } from "@/hooks/useCalendarUndoRedo";
import { useRegenOnSettingsChange } from "@/hooks/useRegenOnSettingsChange";
import { useColdLoadAutoregen } from "@/hooks/useColdLoadAutoregen";
import { useExternalCalendarBootstrap } from "@/hooks/useExternalCalendarBootstrap";
import { useOccurrenceCompletionBootstrap } from "@/hooks/useOccurrenceCompletionBootstrap";
import {
  type SerializedLocation,
  type SerializedTravelTime,
} from "@/redux/slices/schedulingSettingsSlice";
import {
  buildInheritedLocationMap,
  InheritedLocationInfo,
} from "@/utils/goalPageHandlers";
import {
  buildQueueCategoryByRootId,
  buildQueueByPlannerId,
} from "@/utils/queue-handlers/queueLookups";
import { readInspectionTarget } from "@/utils/inspection";
import { useInspectionData } from "@/hooks/useInspectionData";
import { InspectionBanner } from "@/components/ui/InspectionBanner";
import type {
  ExternalCalendarSource,
  ExternalEvent,
} from "@/types/prisma";

type CalendarContextType = {
  userId: string;
  userSettings: UserSettings;
  // True once the initial server snapshot has hydrated Redux. Consumers that
  // commit against prev-state (onboarding) must wait for this — an update
  // dispatched before hydration is wholesale-replaced when the fetch lands.
  isLoaded: boolean;
  weekStartDay: WeekDayIntegers;
  planner: Planner[];
  calendar: SimpleEvent[];
  template: EventTemplate[];
  categories: Category[];
  calendarEvents: SimpleEvent[];
  categoryEvents: CategoryEvent[];
  travelEvents: TravelEvent[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  locations: SerializedLocation[];
  engineMessages: EngineMessage[];
  externalSources: ExternalCalendarSource[];
  externalEvents: ExternalEvent[];
  updatePlannerArray: (
    planner: Planner[] | ((prev: Planner[]) => Planner[]),
    label: string,
    options?: CalendarUpdateOptions,
  ) => void;
  updateTemplateArray: (
    template: EventTemplate[] | ((prev: EventTemplate[]) => EventTemplate[]),
    label: string,
    options?: CalendarUpdateOptions,
  ) => void;
  updateQueueArray: (
    queues: Queue[] | ((prev: Queue[]) => Queue[]),
    label: string,
    options?: CalendarUpdateOptions,
  ) => void;
  updateDependencyArray: (
    dependencies:
      | PlannerDependency[]
      | ((prev: PlannerDependency[]) => PlannerDependency[]),
    label: string,
    options?: CalendarUpdateOptions,
  ) => void;
  updateAll: (
    planner?: Planner[] | ((prev: Planner[]) => Planner[]),
    calendar?: SimpleEvent[] | ((prev: SimpleEvent[]) => SimpleEvent[]),
    template?: EventTemplate[] | ((prev: EventTemplate[]) => EventTemplate[]),
    categories?: Category[] | ((prev: Category[]) => Category[]),
    queues?: Queue[] | ((prev: Queue[]) => Queue[]),
    dependencies?:
      | PlannerDependency[]
      | ((prev: PlannerDependency[]) => PlannerDependency[]),
    options?: CalendarUpdateOptions,
  ) => void;
  manuallyRefreshCalendar: () => void;
  // Undo/redo over the source arrays (planner/template/categories/queues/
  // dependencies). In-memory per session; restores run through the normal
  // update path, so the regen + diff sync persist them.
  undoCalendar: () => void;
  redoCalendar: () => void;
  canUndo: boolean;
  canRedo: boolean;
  inheritedLocationMap: Map<string, InheritedLocationInfo>;
  // Shared queue-lookup seam: every surface rendering queue membership or
  // effective category reads these, never a page-local build, so all views
  // agree with the engine's applyQueueCategoryInheritance.
  queueCategoryByRootId: Map<string, string>;
  queueByPlannerId: Map<string, Queue>;
  // Direct server actions that bypass the diff sync (Location create needs
  // Google Places, travel-time refresh needs Google distances) must call this
  // after dispatching their result to Redux, or the next sync pass treats the
  // new rows as missing-on-server and re-sends them as creates.
  markSynced: (
    kind: "categories" | "locations" | "travelTimes",
    current: Category[] | SerializedLocation[] | SerializedTravelTime[],
  ) => void;
};

const CalendarContext = createContext<CalendarContextType | null>(null);

// Static render config — module-level so the context value memo isn't
// invalidated by a fresh object literal every render.
const USER_SETTINGS: UserSettings = {
  styles: {
    events: {
      borderRadius: "0",
      completedColor: "#0ebf7e",
      errorColor: "#ef4444",
    },
    template: { event: { borderLeft: "4px solid black" } },
    calendar: { event: { borderLeft: "4px solid #ADD8E6" } },
    travel: { event: { borderLeft: "5px solid #70757F" } },
  },
};

export default function CalendarProvider({
  children,
}: {
  children: ReactNode;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.user.user);

  // Snapshot impersonation (admin debugging): read once per mount, before any
  // bootstrap effect fires. While set, Redux hydrates from the stored report
  // snapshot instead of the account, the diff sync is hard-disabled, and every
  // own-account bootstrap below is skipped.
  const [inspectionTarget] = useState(readInspectionTarget);
  const inspecting = inspectionTarget !== null;

  // Field-level subscriptions instead of whole-slice: a write to a field the
  // provider doesn't read (e.g. plannerScores after an engine run) no longer
  // re-renders the provider tree.
  const planner = useSelector(
    (state: RootState) => state.calendarSource.planner,
  );
  const template = useSelector(
    (state: RootState) => state.calendarSource.template,
  );
  const categories = useSelector(
    (state: RootState) => state.calendarSource.categories,
  );
  const queues = useSelector((state: RootState) => state.calendarSource.queues);
  const dependencies = useSelector(
    (state: RootState) => state.calendarSource.dependencies,
  );
  const isCalendarLoaded = useSelector(
    (state: RootState) => state.calendarSource.isLoaded,
  );
  const calendar = useSelector(
    (state: RootState) => state.engineOutput.calendar,
  );
  const categoryEvents = useSelector(
    (state: RootState) => state.engineOutput.categoryEvents,
  );
  const travelEvents = useSelector(
    (state: RootState) => state.engineOutput.travelEvents,
  );
  const engineMessages = useSelector(
    (state: RootState) => state.engineOutput.engineMessages,
  );

  const userId = user?.id;

  const weekStartDay: WeekDayIntegers = useSelector(
    (state: RootState) => state.schedulingSettings.weekStartDay,
  );

  const {
    updatePlannerArray,
    updateTemplateArray,
    updateQueueArray,
    updateDependencyArray,
    updateAll,
  } = useCalendarStateActions(dispatch);

  const manuallyRefreshCalendar = useManuallyRefreshCalendar(
    userId,
    { planner, calendar, template, categories },
    weekStartDay,
    dispatch,
  );

  const locations = useSelector(
    (state: RootState) => state.schedulingSettings.locations,
  );
  const travelTimes = useSelector(
    (state: RootState) => state.schedulingSettings.allTravelTimes,
  );

  const { undoCalendar, redoCalendar, canUndo, canRedo } = useCalendarUndoRedo(
    dispatch,
    isCalendarLoaded,
  );
  useRegenOnSettingsChange(userId, isCalendarLoaded, updateAll);
  useColdLoadAutoregen(userId, isCalendarLoaded, updateAll);

  // Only the sync-relevant arrays — ephemeral fields (plannerScores,
  // lastEngineRunAt, isLoaded) live outside this object, so they can't
  // invalidate it and wake the sync effect.
  const syncState = useMemo(
    () => ({
      planner,
      calendar,
      template,
      categories,
      categoryEvents,
      travelEvents,
      engineMessages,
      queues,
      dependencies,
      locations,
      travelTimes,
    }),
    [
      planner,
      calendar,
      template,
      categories,
      categoryEvents,
      travelEvents,
      engineMessages,
      queues,
      dependencies,
      locations,
      travelTimes,
    ],
  );
  const { initializeState, markSynced } = useCalendarServerSync(
    userId,
    syncState,
    inspecting,
  );

  useFetchCalendarData(inspecting ? undefined : userId, initializeState);
  useInspectionData(inspectionTarget);

  // The silent travel-time top-up is the Java server's nightly job now (plan
  // 2.2) — fresh rows arrive with the next bootstrap, no per-load trigger.

  const externalSources = useSelector(
    (state: RootState) => state.externalCalendar.sources,
  );
  const externalEvents = useSelector(
    (state: RootState) => state.externalCalendar.events,
  );

  const outOfBandBootstrap = {
    userId,
    isCalendarLoaded,
    disabled: inspecting,
    dispatch,
    updateAll,
  };
  useExternalCalendarBootstrap(outOfBandBootstrap);
  useOccurrenceCompletionBootstrap(outOfBandBootstrap);

  const queueCategoryByRootId = useMemo(
    () => buildQueueCategoryByRootId(queues),
    [queues],
  );
  const queueByPlannerId = useMemo(
    () => buildQueueByPlannerId(queues),
    [queues],
  );
  const inheritedLocationMap = useMemo(
    () =>
      buildInheritedLocationMap(
        planner,
        categories,
        locations,
        queueCategoryByRootId,
      ),
    [planner, categories, locations, queueCategoryByRootId],
  );

  // Memoized so a provider re-render (any calendar-slice write) only reaches
  // consumers when something they can read actually changed — every event
  // tile and popover subscribes to this context.
  const value = useMemo<CalendarContextType | null>(
    () =>
      userId
        ? {
            userId,
            userSettings: USER_SETTINGS,
            isLoaded: isCalendarLoaded,
            weekStartDay,
            planner,
            calendar,
            calendarEvents: calendar,
            template,
            categories,
            categoryEvents,
            travelEvents,
            queues,
            dependencies,
            locations,
            engineMessages,
            externalSources,
            externalEvents,
            updatePlannerArray,
            updateTemplateArray,
            updateQueueArray,
            updateDependencyArray,
            updateAll,
            manuallyRefreshCalendar,
            undoCalendar,
            redoCalendar,
            canUndo,
            canRedo,
            inheritedLocationMap,
            queueCategoryByRootId,
            queueByPlannerId,
            markSynced,
          }
        : null,
    [
      userId,
      isCalendarLoaded,
      weekStartDay,
      planner,
      calendar,
      template,
      categories,
      categoryEvents,
      travelEvents,
      queues,
      dependencies,
      locations,
      engineMessages,
      externalSources,
      externalEvents,
      updatePlannerArray,
      updateTemplateArray,
      updateQueueArray,
      updateDependencyArray,
      updateAll,
      manuallyRefreshCalendar,
      undoCalendar,
      redoCalendar,
      canUndo,
      canRedo,
      inheritedLocationMap,
      queueCategoryByRootId,
      queueByPlannerId,
      markSynced,
    ],
  );

  if (!value) return null;

  return (
    <CalendarContext.Provider value={value}>
      {children}
      {inspectionTarget && (
        <InspectionBanner targetLabel={inspectionTarget.label} />
      )}
    </CalendarContext.Provider>
  );
}

export function useCalendarProvider() {
  const context = useContext(CalendarContext);
  if (!context) {
    throw new Error(
      "useCalendarProvider must be used within a CalendarProvider",
    );
  }
  return context;
}
