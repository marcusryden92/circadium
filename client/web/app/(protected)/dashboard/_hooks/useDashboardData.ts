"use client";

import { useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import {
  useCalendarActions,
  useCalendarLookups,
} from "@/context/CalendarProvider";
import {
  useIsCalendarLoaded,
  usePlanner,
  useCalendarEvents,
  useTemplate,
  useCategories,
  useTravelEvents,
  useLocations,
} from "@/hooks/useCalendarData";
import type { RootState } from "@circadium/shared/state/store";
import {
  formatLongDate,
  greetingForHour,
} from "@/utils/timeFormatting";
import { buildTodayAgenda } from "../_data/buildTodayAgenda";
import { buildUncompletedItems } from "../_data/buildUncompletedItems";
import { buildPriorityGoals } from "../_data/buildPriorityGoals";
import { groupAgenda } from "../_data/groupAgenda";
import {
  pruneAgendaForRollover,
  summarizeAgenda,
} from "../_data/agendaSummary";
import type {
  AgendaRow,
  DashboardGoal,
  DashboardSummary,
  UncompletedItem,
} from "../_data/types";
import { useTickingNow } from "@/hooks/useTickingNow";
import { useOccurrenceCompletion } from "@/app/(protected)/items/[id]/_components/RecurringCompletion/useOccurrenceCompletion";
import { handlePostponeTask } from "@/utils/calendarEventHandlers";
import { getPlannerAndCalendarForCompletedTask } from "@circadium/shared/domain/goal-handlers/completeFromTile";
import {
  isRecurrenceOccurrenceId,
  occurrenceKeyFromEventId,
} from "@circadium/shared/domain/planRecurrence";
import {
  isChunkEventId,
  parseCompletedSegments,
  serializeCompletedSegments,
} from "@circadium/shared/domain/taskSplitting";

type DashboardData = {
  isLoaded: boolean;
  greetingText: string;
  dateText: string;
  summary: DashboardSummary;
  uncompleted: UncompletedItem[];
  agendaRows: AgendaRow[];
  goals: DashboardGoal[];
  openItem: (plannerId: string) => void;
  completeUncompleted: (item: UncompletedItem) => void;
  postponeUncompleted: (item: UncompletedItem) => void;
};

export function useDashboardData(): DashboardData {
  const router = useRouter();
  const sessionUser = useCurrentUser();

  const isLoaded = useIsCalendarLoaded();
  const planner = usePlanner();
  const calendar = useCalendarEvents();
  const template = useTemplate();
  const categories = useCategories();
  const travelEvents = useTravelEvents();
  const locations = useLocations();
  const { updateAll } = useCalendarActions();
  const setOccurrenceCompleted = useOccurrenceCompletion(updateAll);
  const { inheritedLocationMap, queueCategoryByRootId } = useCalendarLookups();

  const plannerScores = useSelector(
    (state: RootState) => state.engineOutput.plannerScores,
  );

  const now = useTickingNow();

  const rawAgenda = useMemo(
    () =>
      buildTodayAgenda({
        now,
        calendar,
        travelEvents,
        templates: template,
        planners: planner,
        categories,
        locations,
        inheritedLocationMap,
        queueCategoryByRootId,
      }),
    [
      now,
      calendar,
      travelEvents,
      template,
      planner,
      categories,
      locations,
      inheritedLocationMap,
      queueCategoryByRootId,
    ],
  );

  const uncompleted = useMemo(
    () =>
      buildUncompletedItems({
        now,
        planners: planner,
        categories,
        calendar,
        queueCategoryByRootId,
      }),
    [now, planner, categories, calendar, queueCategoryByRootId],
  );

  const agenda = useMemo(
    () => pruneAgendaForRollover(rawAgenda, now, uncompleted),
    [rawAgenda, now, uncompleted],
  );

  const summary = useMemo(() => summarizeAgenda(agenda), [agenda]);

  const goals = useMemo(
    () =>
      buildPriorityGoals({
        now,
        planners: planner,
        categories,
        calendar,
        plannerScores,
        queueCategoryByRootId,
      }),
    [now, planner, categories, calendar, plannerScores, queueCategoryByRootId],
  );

  const agendaRows = useMemo(() => groupAgenda(agenda), [agenda]);

  const greetingText = greetingForHour(now.getHours(), sessionUser?.name);
  const dateText = formatLongDate(now);

  const openItem = useCallback(
    (plannerId: string) => router.push(`/items/${plannerId}`),
    [router],
  );

  // The row's own past window is what gets credited. A split chunk adds that
  // window to the task's completed segments, a recurring occurrence logs its
  // completion, and any other task takes the shared tile-completion rule; the
  // missed calendar instance is removed so the next regen leaves the slot free.
  const completeUncompleted = useCallback(
    (item: UncompletedItem) => {
      const startIso = item.scheduledStart.toISOString();
      const endIso = item.scheduledEnd.toISOString();

      const occurrenceKey = occurrenceKeyFromEventId(item.eventId);
      if (isRecurrenceOccurrenceId(item.eventId) && occurrenceKey) {
        setOccurrenceCompleted(item.plannerId, occurrenceKey, {
          start: startIso,
          end: endIso,
        });
        return;
      }

      if (isChunkEventId(item.eventId)) {
        updateAll(
          (prev) =>
            prev.map((p) =>
              p.id === item.plannerId
                ? {
                    ...p,
                    completedSegments: serializeCompletedSegments([
                      ...parseCompletedSegments(p.completedSegments),
                      { start: startIso, end: endIso },
                    ]),
                  }
                : p,
            ),
          (prev) => prev.filter((e) => e.id !== item.eventId),
        );
        return;
      }

      updateAll(
        (prev) =>
          getPlannerAndCalendarForCompletedTask(prev, [], {
            id: item.plannerId,
            start: item.scheduledStart,
            end: item.scheduledEnd,
          })?.manuallyUpdatedTaskArray ?? prev,
        (prev) => prev.filter((e) => e.id !== item.eventId),
      );
    },
    [updateAll, setOccurrenceCompleted],
  );

  const postponeUncompleted = useCallback(
    (item: UncompletedItem) =>
      handlePostponeTask({ id: item.eventId }, calendar, updateAll),
    [calendar, updateAll],
  );

  return {
    isLoaded,
    greetingText,
    dateText,
    summary,
    uncompleted,
    agendaRows,
    goals,
    openItem,
    completeUncompleted,
    postponeUncompleted,
  };
}
