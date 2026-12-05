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
  useAllPlanner,
  useCalendarEvents,
  useTemplate,
  useCategories,
  useTravelEvents,
  useLocations,
} from "@/hooks/useCalendarData";
import type { RootState } from "@circadium/shared/state/store";
import { formatLongDate, greetingForHour } from "@/utils/timeFormatting";
import { buildTodayAgenda } from "../_data/buildTodayAgenda";
import { buildUncompletedItems } from "../_data/buildUncompletedItems";
import { buildPriorityGoals } from "../_data/buildPriorityGoals";
import { decideDrop } from "../_data/dropDecision";
import { buildLifecycleBar } from "../_data/buildLifecycleBar";
import { groupAgenda } from "../_data/groupAgenda";
import {
  pruneAgendaForRollover,
  summarizeAgenda,
} from "../_data/agendaSummary";
import type {
  AgendaRow,
  DashboardGoal,
  DashboardSummary,
  LifecycleBarModel,
  UncompletedItem,
} from "../_data/types";
import { useTickingNow } from "@/hooks/useTickingNow";
import { useOccurrenceCompletion } from "@/hooks/useOccurrenceCompletion";
import { applyOccurrenceDelete } from "@circadium/shared/calendar-core/eventHandlers";
import { handlePostponeTask } from "@/utils/calendarEventHandlers";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import {
  parkItem,
  resumeItem,
  trashItem,
} from "@circadium/shared/domain/plannerLifecycle";
import {
  optOutOfParkPrompt,
  remindDateFrom,
  resetPostponeCount,
  setPausedRemindAt,
  type RemindOffset,
} from "@circadium/shared/domain/plannerPromptAnswers";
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

// The updateAll arguments after the calendar one, carrying an undo label.
const withLabel = (label: string) =>
  [undefined, undefined, undefined, undefined, { label }] as const;

type DashboardData = {
  isLoaded: boolean;
  greetingText: string;
  dateText: string;
  summary: DashboardSummary;
  uncompleted: UncompletedItem[];
  olderUncompleted: UncompletedItem[];
  lifecycleBar: LifecycleBarModel | null;
  agendaRows: AgendaRow[];
  goals: DashboardGoal[];
  openItem: (plannerId: string) => void;
  completeUncompleted: (item: UncompletedItem) => void;
  postponeUncompleted: (item: UncompletedItem) => void;
  dropUncompleted: (item: UncompletedItem) => void;
  parkItemFromBar: (plannerId: string) => void;
  keepActiveFromBar: (plannerId: string) => void;
  stopAskingToPark: (plannerId: string) => void;
  resumeFromBar: (plannerId: string) => void;
  remindLater: (plannerId: string, offset: RemindOffset) => void;
};

export function useDashboardData(): DashboardData {
  const router = useRouter();
  const sessionUser = useCurrentUser();

  const isLoaded = useIsCalendarLoaded();
  const planner = usePlanner();
  const allPlanner = useAllPlanner();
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

  const { recent: uncompleted, older: olderUncompleted } = useMemo(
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

  const lifecycleBar = useMemo(
    () =>
      buildLifecycleBar({
        now,
        planners: allPlanner,
        olderCount: olderUncompleted.length,
      }),
    [now, allPlanner, olderUncompleted.length],
  );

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

  // The bar answers name the item they act on in the undo label.
  const titleOf = useMemo(() => {
    const byId = new Map(allPlanner.map((row) => [row.id, row.title]));
    return (plannerId: string) => byId.get(plannerId);
  }, [allPlanner]);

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
          ...withLabel(historyMessages.item.complete(item.title)),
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
        ...withLabel(historyMessages.item.complete(item.title)),
      );
    },
    [updateAll, setOccurrenceCompleted],
  );

  const postponeUncompleted = useCallback(
    (item: UncompletedItem) =>
      handlePostponeTask(
        { id: item.eventId, title: item.title },
        calendar,
        updateAll,
      ),
    [calendar, updateAll],
  );

  // Every write below is a functional updater on the store's array, so a row
  // hidden from the planner selector is carried through untouched.
  const dropUncompleted = useCallback(
    (item: UncompletedItem) => {
      const decision = decideDrop(item, allPlanner);
      if (decision.kind === "skipOccurrence") {
        applyOccurrenceDelete(
          updateAll,
          decision.rootId,
          decision.occurrenceKey,
          item.eventId,
          item.title,
          historyMessages.lifecycle.drop(item.title),
        );
        return;
      }
      updateAll(
        (prev) => trashItem(prev, decision.itemId, new Date().toISOString()),
        undefined,
        ...withLabel(historyMessages.lifecycle.drop(item.title)),
      );
    },
    [updateAll, allPlanner],
  );

  const parkItemFromBar = useCallback(
    (plannerId: string) =>
      updateAll(
        (prev) => parkItem(prev, plannerId),
        undefined,
        ...withLabel(historyMessages.lifecycle.park(titleOf(plannerId))),
      ),
    [updateAll, titleOf],
  );

  const keepActiveFromBar = useCallback(
    (plannerId: string) =>
      updateAll(
        (prev) => resetPostponeCount(prev, plannerId),
        undefined,
        ...withLabel(historyMessages.lifecycle.keepActive(titleOf(plannerId))),
      ),
    [updateAll, titleOf],
  );

  const stopAskingToPark = useCallback(
    (plannerId: string) =>
      updateAll(
        (prev) => optOutOfParkPrompt(prev, plannerId),
        undefined,
        ...withLabel(
          historyMessages.lifecycle.stopParkPrompt(titleOf(plannerId)),
        ),
      ),
    [updateAll, titleOf],
  );

  const resumeFromBar = useCallback(
    (plannerId: string) =>
      updateAll(
        (prev) => resumeItem(prev, plannerId),
        undefined,
        ...withLabel(historyMessages.lifecycle.resume(titleOf(plannerId))),
      ),
    [updateAll, titleOf],
  );

  const remindLater = useCallback(
    (plannerId: string, offset: RemindOffset) => {
      const remindAt = remindDateFrom(new Date(), offset);
      updateAll(
        (prev) => setPausedRemindAt(prev, plannerId, remindAt),
        undefined,
        ...withLabel(historyMessages.lifecycle.remind(titleOf(plannerId), true)),
      );
    },
    [updateAll, titleOf],
  );

  return {
    isLoaded,
    greetingText,
    dateText,
    summary,
    uncompleted,
    olderUncompleted,
    lifecycleBar,
    agendaRows,
    goals,
    openItem,
    completeUncompleted,
    postponeUncompleted,
    dropUncompleted,
    parkItemFromBar,
    keepActiveFromBar,
    stopAskingToPark,
    resumeFromBar,
    remindLater,
  };
}
