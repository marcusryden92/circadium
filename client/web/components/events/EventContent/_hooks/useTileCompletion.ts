import { useRef } from "react";
import { useDispatch } from "react-redux";

import { useCalendarActions } from "@/context/CalendarProvider";
import { useCalendarEvents } from "@/hooks/useCalendarData";
import {
  logOccurrenceCompletion,
  unlogOccurrenceCompletion,
} from "@/lib/api/occurrenceCompletions";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { handleClickCompleteTask } from "@/utils/calendarEventHandlers";
import type { AppDispatch } from "@circadium/shared/state/store";
import {
  removeOccurrenceCompletion,
  upsertOccurrenceCompletion,
} from "@circadium/shared/state/slices/occurrenceCompletionsSlice";

import type {
  EventTileInfo,
  OccurrenceLogTarget,
} from "../_utils/describeEventTile";
import { useOptimisticCompletion } from "./useOptimisticCompletion";

interface TimeWindow {
  start: Date;
  end: Date;
}

// Recurring occurrences are scheduled forward, so a per-period slot is almost
// always ahead of now; they must be completable ahead of time or a repeating
// task could never be checked off (the occurrence tile is its only completion
// surface). Completing one early displays it at now, when it was actually
// done, mirroring a regular task completed ahead of its slot. The occurrence
// key still pins the completion to its original period, and the habit's
// streak and rate grade by period (not by this window), so doing today's and
// tomorrow's both today keeps both periods credited. The engine skips a logged
// period, so there is no double-book.
function endingNowIfEarly(window: TimeWindow, now: Date): TimeWindow {
  if (window.start <= now) return window;
  const length = window.end.getTime() - window.start.getTime();
  return { start: new Date(now.getTime() - length), end: now };
}

// A tile's completed state and the actions that change it. Flexible
// occurrences and plan tiles write the out-of-band occurrence log; every other
// tile completes its planner row.
export function useTileCompletion(event: TileEvent, tile: EventTileInfo) {
  const calendar = useCalendarEvents();
  const { updateAll } = useCalendarActions();
  const dispatch = useDispatch<AppDispatch>();
  // Serializes log writes so a rapid double-click can't leave the DB
  // reflecting the earlier click via out-of-order writes.
  const writeChain = useRef<Promise<unknown>>(Promise.resolve());
  const { isCompleted, setOptimisticCompleted, clearOptimisticCompleted } =
    useOptimisticCompletion(event.id, tile.completedInData, calendar);

  const writeLog = (
    target: OccurrenceLogTarget,
    window: TimeWindow | null,
    regen: boolean,
  ) => {
    const write = writeChain.current
      .catch(() => {})
      .then(async () => {
        if (window) {
          const row = await logOccurrenceCompletion({
            ...target,
            start: window.start.toISOString(),
            end: window.end.toISOString(),
          });
          dispatch(upsertOccurrenceCompletion(row));
        } else {
          await unlogOccurrenceCompletion(target);
          dispatch(removeOccurrenceCompletion(target));
        }
        if (regen) updateAll();
      });
    writeChain.current = write;
    return write;
  };

  const toggleCompleted = (window: TimeWindow) => {
    if (!tile.isPlanTile && !tile.isFlexibleOccurrence) {
      handleClickCompleteTask(
        event,
        isCompleted,
        (value) =>
          setOptimisticCompleted(
            typeof value === "function" ? value(isCompleted) : value,
          ),
        calendar,
        updateAll,
      );
      return;
    }

    if (!tile.logTarget) return;
    const completing = !isCompleted;
    const now = new Date();
    // "Did this actually happen?" only means something once it has.
    if (completing && tile.isPlanTile && window.start > now) return;

    const logged = !completing
      ? null
      : tile.isFlexibleOccurrence
        ? endingNowIfEarly(window, now)
        : window;
    setOptimisticCompleted(completing);
    // Plan check-offs skip the regen: the engine never reads them, and the
    // tile re-renders off the slice.
    writeLog(tile.logTarget, logged, tile.isFlexibleOccurrence).catch(() =>
      clearOptimisticCompleted(),
    );
  };

  // A completed flexible occurrence stores its window in the log, not on the
  // planner row, so "when I did it" is edited by re-logging under the same
  // period key. The frozen tile re-derives from the log on the next regen
  // (occurrence-completed tiles are never memoized).
  const relogTarget =
    tile.isFlexibleOccurrence && isCompleted ? tile.logTarget : null;
  const relogWindow = relogTarget
    ? (window: TimeWindow) => {
        if (window.end <= window.start) return;
        writeLog(relogTarget, window, true).catch(() => {});
      }
    : undefined;

  return { isCompleted, toggleCompleted, relogWindow };
}
