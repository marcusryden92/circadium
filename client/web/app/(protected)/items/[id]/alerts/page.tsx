"use client";

import { RootState, AppDispatch } from "@circadium/shared/state/store";
import { useMemo, useCallback } from "react";
import {
  useLocations,
  useQueues,
  useCategories,
  useTemplate,
  useEngineMessages,
  useCalendarEvents,
} from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { useSelector, useDispatch } from "react-redux";
import { useItem } from "../_components/ItemContext";
import {
  dismissEngineMessage,
  undismissEngineMessage,
} from "@circadium/shared/state/slices/engineOutputSlice";
import { formatLastRun } from "@/utils/timeFormatting";
import {
  EngineMessageCard,
  type ConsoleMessage,
} from "@/components/engine/EngineMessageCard/EngineMessageCard";
import { engineSummaryCounts } from "@/utils/engineTones";
import { getTaskTreeIds } from "@circadium/shared/domain/goalPageHandlers";
import { notScheduledNote } from "../_utils/itemLifecycle";
import {
  root,
  engineList,
  engineHeader,
  engineLastRun,
  engineSummary,
  engineDismissedToggle,
  emptyState,
} from "./page.css";

import useRenderEngineMessages from "@/hooks/useRenderEngineMessage";

export default function ItemAlertsPage() {
  const { item } = useItem();
  const dispatch = useDispatch<AppDispatch>();
  const planner = usePlannerView();
  const locations = useLocations();
  const queues = useQueues();
  const categories = useCategories();
  const template = useTemplate();
  const engineMessages = useEngineMessages();
  const calendarEvents = useCalendarEvents();
  const lastEngineRunAt = useSelector(
    (state: RootState) => state.engineOutput.lastEngineRunAt,
  );
  const bufferTimeMinutes = useSelector(
    (state: RootState) => state.schedulingSettings.bufferTimeMinutes,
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
      item.id,
    );

  const handleDismiss = useCallback(
    (id: string) => dispatch(dismissEngineMessage(id)),
    [dispatch],
  );
  const handleRestore = useCallback(
    (id: string) => dispatch(undismissEngineMessage(id)),
    [dispatch],
  );

  const { failCount, warnCount, placedCount } = useMemo(
    () =>
      engineSummaryCounts(
        renderedMessages,
        calendarEvents,
        new Set(getTaskTreeIds(planner, item.id)),
      ),
    [renderedMessages, calendarEvents, planner, item.id],
  );

  // The engine leaves a set-aside item out, so it has nothing to report.
  const setAsideNote = notScheduledNote(item);

  const renderCard = (m: ConsoleMessage, dismissed: boolean) => (
    <EngineMessageCard
      key={m.id}
      message={m}
      dismissed={dismissed}
      onDismiss={handleDismiss}
      onRestore={handleRestore}
    />
  );

  return (
    <div className={root}>
      <section>
        <div className={engineHeader}>
          <span className={engineLastRun}>
            last run · {formatLastRun(lastEngineRunAt)}
          </span>
          <div className={engineSummary}>
            {failCount} fail · {warnCount} warn · {placedCount} placed
          </div>
        </div>
        <div className={engineList}>
          {setAsideNote && <div className={emptyState}>{setAsideNote}</div>}
          {renderedMessages.map((m) => renderCard(m, false))}
          {dismissedMessages.length > 0 && (
            <div className={engineDismissedToggle}>
              Dismissed ({dismissedMessages.length})
            </div>
          )}
          {dismissedMessages.map((m) => renderCard(m, true))}
        </div>
      </section>
    </div>
  );
}
