import type { Planner, SimpleEvent } from "../../contracts";
import { TIME_CONSTANTS } from "../../engine/constants";
import { dateTimeService } from "../../engine/utils/dateTimeService";
import { plannerIsCompleted } from "../plannerCompletion";

// A task completed while its tile is running is credited at least this long:
// the start is pulled back from now when less has elapsed.
const MIN_IN_PROGRESS_MINUTES = 20;

// Toggles a task's completion from its calendar tile and drops the tile from
// the calendar, so the regen that follows renders the completion window and
// never reschedules the task. The window depends on where now falls:
//   - already completed: the completion is cleared
//   - inside the tile: it ends now, starting at the tile's start
//   - before the tile: it ends now and keeps the task's length
//   - after the tile: it is the tile's own window
// Undefined when the tile has no start or end.
export function getPlannerAndCalendarForCompletedTask(
  planner: Planner[],
  calendar: SimpleEvent[] = [],
  tile: { id: string; start: Date | null; end: Date | null },
):
  | {
      manuallyUpdatedTaskArray: Planner[];
      manuallyUpdatedCalendar: SimpleEvent[];
    }
  | undefined {
  const { start, end } = tile;
  if (!start || !end) return undefined;

  const now = new Date();
  const window = (from: Date, to: Date) => ({
    completedStartTime: from.toISOString(),
    completedEndTime: to.toISOString(),
  });
  const minutesBefore = (minutes: number) =>
    new Date(now.getTime() - minutes * TIME_CONSTANTS.MS_PER_MINUTE);

  const manuallyUpdatedCalendar = calendar.filter((e) => e.id !== tile.id);

  const manuallyUpdatedTaskArray = planner.map((task) => {
    if (task.id !== tile.id) return task;

    if (plannerIsCompleted(task)) {
      return { ...task, completedStartTime: null, completedEndTime: null };
    }

    if (now >= start && now <= end) {
      const elapsed = dateTimeService.getMinutesDifference(start, now);
      const from =
        elapsed < MIN_IN_PROGRESS_MINUTES
          ? minutesBefore(MIN_IN_PROGRESS_MINUTES)
          : start;
      return { ...task, ...window(from, now) };
    }

    if (
      dateTimeService.floorToSeconds(now) <
      dateTimeService.floorToSeconds(start)
    ) {
      const duration =
        task.duration || dateTimeService.getMinutesDifference(start, end);
      return { ...task, ...window(minutesBefore(duration), now) };
    }

    return { ...task, ...window(start, end) };
  });

  return { manuallyUpdatedTaskArray, manuallyUpdatedCalendar };
}
