"use client";

import React, {
  createContext,
  useContext,
  ReactNode,
  useMemo,
  useState,
} from "react";

import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@circadium/shared/state/store";

import type { Queue } from "@/types/prisma";
import { useFetchCalendarData } from "@/hooks/useFetchCalendarData";
import useCalendarStateActions from "@/hooks/useCalendarStateActions";
import useManuallyRefreshCalendar from "@/hooks/useManuallyRefreshCalendar";
import useCalendarServerSync from "@/hooks/useCalendarServerSync";
import {
  useAllPlanner,
  useTemplate,
  useCategories,
  useQueues,
  useDependencies,
  useIsCalendarLoaded,
  useCalendarEvents,
  useCategoryEvents,
  useTravelEvents,
  useEngineMessages,
  useLocations,
} from "@/hooks/useCalendarData";
import { useCalendarUndoRedoShortcut } from "@/hooks/useCalendarUndoRedoShortcut";
import { useRegenOnSettingsChange } from "@/hooks/useRegenOnSettingsChange";
import { useColdLoadAutoregen } from "@/hooks/useColdLoadAutoregen";
import { useExternalCalendarBootstrap } from "@/hooks/useExternalCalendarBootstrap";
import { useOccurrenceCompletionBootstrap } from "@/hooks/useOccurrenceCompletionBootstrap";
import { useTrashPurgeOnLoad } from "@/hooks/useTrashPurgeOnLoad";
import { useArchiveSweepOnLoad } from "@/hooks/useArchiveSweepOnLoad";
import {
  buildInheritedLocationMap,
  InheritedLocationInfo,
} from "@circadium/shared/domain/goalPageHandlers";
import {
  buildQueueCategoryByRootId,
  buildQueueByPlannerId,
} from "@circadium/shared/domain/queue-handlers/queueLookups";
import { readInspectionTarget } from "@/utils/inspection";
import { useInspectionData } from "@/hooks/useInspectionData";
import { InspectionBanner } from "@/components/ui/InspectionBanner";

type CalendarActions = ReturnType<typeof useCalendarStateActions> & {
  manuallyRefreshCalendar: () => void;
  // Direct server actions that bypass the diff sync (Location create needs
  // Google Places, travel-time refresh needs Google distances) must call this
  // after dispatching their result to Redux, or the next sync pass treats the
  // new rows as missing-on-server and re-sends them as creates.
  markSynced: ReturnType<typeof useCalendarServerSync>["markSynced"];
};

type CalendarLookups = {
  inheritedLocationMap: Map<string, InheritedLocationInfo>;
  // Shared queue-lookup seam: every surface rendering queue membership or
  // effective category reads these, never a page-local build, so all views
  // agree with the engine's applyQueueCategoryInheritance.
  queueCategoryByRootId: Map<string, string>;
  queueByPlannerId: Map<string, Queue>;
};

// Three contexts, split by how often the value changes, so a consumer only
// re-renders for what it reads: the user id and the actions never change
// after mount, the lookups change with the source arrays they derive from.
// Calendar data itself is not on a context — read it through the selector
// hooks in hooks/useCalendarData.
const CalendarUserIdContext = createContext<string | null>(null);
const CalendarActionsContext = createContext<CalendarActions | null>(null);
const CalendarLookupsContext = createContext<CalendarLookups | null>(null);

export default function CalendarProvider({
  children,
}: {
  children: ReactNode;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const userId = useSelector((state: RootState) => state.user.user?.id);

  // Snapshot impersonation (admin debugging): read once per mount, before any
  // bootstrap effect fires. While set, Redux hydrates from the stored report
  // snapshot instead of the account, the diff sync is hard-disabled, and every
  // own-account bootstrap below is skipped.
  const [inspectionTarget] = useState(readInspectionTarget);
  const inspecting = inspectionTarget !== null;

  // The full array: the sync diffs it against the server, so a filtered read
  // would delete every hidden row, and the location lookups also serve the
  // completed tiles of archived goals.
  const planner = useAllPlanner();
  const template = useTemplate();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const isCalendarLoaded = useIsCalendarLoaded();
  const calendar = useCalendarEvents();
  const categoryEvents = useCategoryEvents();
  const travelEvents = useTravelEvents();
  const engineMessages = useEngineMessages();
  const locations = useLocations();
  const travelTimes = useSelector(
    (state: RootState) => state.schedulingSettings.allTravelTimes,
  );

  const {
    updatePlannerArray,
    updateTemplateArray,
    updateQueueArray,
    updateDependencyArray,
    updateAll,
  } = useCalendarStateActions(dispatch);

  const manuallyRefreshCalendar = useManuallyRefreshCalendar(dispatch);

  useCalendarUndoRedoShortcut(dispatch, isCalendarLoaded);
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

  const outOfBandBootstrap = {
    userId,
    isCalendarLoaded,
    disabled: inspecting,
    dispatch,
    updateAll,
  };
  useExternalCalendarBootstrap(outOfBandBootstrap);
  useOccurrenceCompletionBootstrap(outOfBandBootstrap);
  useTrashPurgeOnLoad(outOfBandBootstrap);
  useArchiveSweepOnLoad(outOfBandBootstrap);

  // Every member is referentially stable, so this value never changes after
  // mount and its consumers never re-render on its account. Keep it that way:
  // an action that closes over state belongs behind a ref, not in the deps.
  const actions = useMemo<CalendarActions>(
    () => ({
      updatePlannerArray,
      updateTemplateArray,
      updateQueueArray,
      updateDependencyArray,
      updateAll,
      manuallyRefreshCalendar,
      markSynced,
    }),
    [
      updatePlannerArray,
      updateTemplateArray,
      updateQueueArray,
      updateDependencyArray,
      updateAll,
      manuallyRefreshCalendar,
      markSynced,
    ],
  );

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
  const lookups = useMemo<CalendarLookups>(
    () => ({ inheritedLocationMap, queueCategoryByRootId, queueByPlannerId }),
    [inheritedLocationMap, queueCategoryByRootId, queueByPlannerId],
  );

  if (!userId) return null;

  return (
    <CalendarUserIdContext.Provider value={userId}>
      <CalendarActionsContext.Provider value={actions}>
        <CalendarLookupsContext.Provider value={lookups}>
          {children}
          {inspectionTarget && (
            <InspectionBanner targetLabel={inspectionTarget.label} />
          )}
        </CalendarLookupsContext.Provider>
      </CalendarActionsContext.Provider>
    </CalendarUserIdContext.Provider>
  );
}

function useRequiredContext<T>(
  context: React.Context<T | null>,
  hookName: string,
): T {
  const value = useContext(context);
  if (value === null) {
    throw new Error(`${hookName} must be used within a CalendarProvider`);
  }
  return value;
}

// The signed-in user's id. Never undefined: the provider renders nothing
// until the session user has landed in Redux.
export const useCalendarUserId = () =>
  useRequiredContext(CalendarUserIdContext, "useCalendarUserId");

export const useCalendarActions = () =>
  useRequiredContext(CalendarActionsContext, "useCalendarActions");

export const useCalendarLookups = () =>
  useRequiredContext(CalendarLookupsContext, "useCalendarLookups");
