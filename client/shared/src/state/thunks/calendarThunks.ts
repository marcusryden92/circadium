import {
  Planner,
  SimpleEvent,
  EventTemplate,
  Category,
  Queue,
  PlannerDependency,
} from "../../contracts";
import {
  runEngineCalculation,
  type EngineWorkerRequest,
} from "../../engine/engineWorkerClient";
import { dateTimeService } from "../../engine/utils/dateTimeService";
import { plannerIsCompleted } from "../../domain/plannerCompletion";
import type { AppDispatch, RootState } from "../store";
import {
  commitSource,
  shiftHistoryForUndo,
  shiftHistoryForRedo,
  type SourceSnapshot,
} from "../slices/calendarSourceSlice";
import { applyEngineRun } from "../slices/engineOutputSlice";
import { deriveOccurrenceCompletions } from "../slices/occurrenceCompletionsSlice";
import { deriveExternalBusyEvents } from "../../domain/external-calendar/deriveExternalBusyEvents";
import { pushToast } from "../slices/toastSlice";
import {
  travelTimeArrayToMap,
  deriveTravelTimeMatrix,
} from "../slices/schedulingSettingsSlice";
import {
  pruneQueueMembers,
  pruneDependencies,
  prunePlannerDetours,
} from "../../domain/precedence/prunePrecedenceInputs";
import { coupleCompletionAndLifecycle } from "../../domain/lifecycleCompletion";

type Update<T> = T | ((prev: T) => T);

type EngineMode = "inline" | "worker";

export type CalendarPayload = {
  planner?: Update<Planner[]>;
  /**
   * Previous placements handed to the engine for this run. Never stored: the
   * calendar in Redux is always the engine's output.
   */
  calendar?: Update<SimpleEvent[]>;
  template?: Update<EventTemplate[]>;
  categories?: Update<Category[]>;
  queues?: Update<Queue[]>;
  dependencies?: Update<PlannerDependency[]>;
  /**
   * "inline" runs the engine synchronously on the main thread so the source
   * update and the engine output commit before the next paint — no
   * intermediate frame. Used by calendar drag/resize, where an async regen
   * would briefly render the edited tile overlapping stale placements.
   * Everything else defaults to the worker.
   */
  engineMode?: EngineMode;
  /**
   * "skip" suppresses the undo-history entry — used by the undo/redo thunks
   * so a restore doesn't record itself. Default is "record".
   */
  history?: "record" | "skip";
  /**
   * Human-readable name for the edit ("move task", "change duration…"),
   * stored on the history entry and surfaced as `Undid/Redid <label>` toasts.
   * Call sites supply it via useCalendarStateActions / historyMessages.
   */
  label?: string;
};

const applyUpdate = <T>(update: Update<T> | undefined, current: T): T => {
  if (update === undefined) return current;
  return typeof update === "function"
    ? (update as (prev: T) => T)(current)
    : update;
};

// The source arrays an edit produces. Central pruning lives here: members,
// edges and detour links whose planner was deleted, retyped, nested, or
// untriaged are dropped regardless of where the planner edit originated.
// Completion and the item lifecycle are coupled here for the same reason: a
// goal archives on completion and returns on un-completion whoever wrote it.
// A history restore is taken verbatim: it puts back a state this step already
// produced, and coupling a snapshot that predates it (a completed goal loaded
// before goals archived) would redo part of what the undo took back.
// Identity-preserving: an array nothing touched comes back as the same
// object, so an untouched pass dispatches nothing and the sync diff stays
// empty.
export const resolveSourceUpdate = (
  current: SourceSnapshot,
  updates: CalendarPayload,
): SourceSnapshot => {
  const written = applyUpdate(updates.planner, current.planner);
  const planner = prunePlannerDetours(
    updates.history === "skip"
      ? written
      : coupleCompletionAndLifecycle(current.planner, written),
  );
  return {
    planner,
    template: applyUpdate(updates.template, current.template),
    categories: applyUpdate(updates.categories, current.categories),
    queues: pruneQueueMembers(
      applyUpdate(updates.queues, current.queues),
      planner,
    ),
    dependencies: pruneDependencies(
      applyUpdate(updates.dependencies, current.dependencies),
      planner,
    ),
  };
};

// The one place an engine request is assembled, so every regen — edit, undo,
// manual refresh — feeds the engine the same inputs. Everything outside the
// source arrays is derived fresh from the store per run: new locations,
// refreshed travel times, a transport-mode switch, an external-calendar
// refresh or exception toggle, a just-logged occurrence completion and the
// strategy sliders all take effect on the next regen without a reload.
const buildEngineRequest = (
  state: RootState,
  userId: string,
  source: SourceSnapshot,
  prevCalendar: SimpleEvent[],
): EngineWorkerRequest => {
  const settings = state.schedulingSettings;
  const travelTimeMap = travelTimeArrayToMap(
    deriveTravelTimeMatrix(
      settings.allTravelTimes,
      settings.defaultTransportMode,
    ),
  );
  const { weights, locationGrouping } = settings.debugStrategyConfig;

  return {
    userId,
    weekStartDay: settings.weekStartDay,
    template: source.template,
    planner: source.planner,
    prevCalendar,
    options: {
      bufferTimeMinutes: settings.bufferTimeMinutes,
      travelTimeMatrix: travelTimeMap ?? undefined,
      injectTravelEvents: settings.enableTravelEvents,
      strategyWeights: weights,
      locationGroupingScores: locationGrouping.scores,
      locationGroupingPenalties: locationGrouping.penalties,
      categories: source.categories,
      queues: source.queues,
      dependencies: source.dependencies,
      externalBusyEvents: deriveExternalBusyEvents(
        state.externalCalendar.sources,
        state.externalCalendar.events,
      ),
      occurrenceCompletions: deriveOccurrenceCompletions(
        state.occurrenceCompletions.rows,
      ),
      previousEngineMessages: state.engineOutput.engineMessages,
    },
  };
};

const runEngineAndApply = async (
  dispatch: AppDispatch,
  request: EngineWorkerRequest,
  mode: EngineMode,
): Promise<void> => {
  let result: Awaited<ReturnType<typeof runEngineCalculation>>;
  try {
    result = await runEngineCalculation(request, mode);
  } catch (error) {
    // Inline mode runs synchronously inside the dispatch call stack — an
    // uncaught throw would unwind into the pointer handler that committed
    // the drag. Source state is already committed and the diff sync
    // persists it; only the calendar output stays stale, which the user
    // would otherwise have no way to notice.
    console.error("Engine run failed; source edit kept", error);
    dispatch(
      pushToast(
        "The schedule could not be recalculated and may be out of date. Nothing you entered was lost.",
      ),
    );
    return;
  }

  // Null means a newer regen superseded this one mid-flight; its result
  // will land instead.
  if (!result) return;

  dispatch(
    applyEngineRun({
      calendar: result.events,
      categoryEvents: result.categoryEvents,
      travelEvents: result.travelEvents,
      engineMessages: result.messages,
      plannerScores: result.plannerScores,
      ranAt: new Date().toISOString(),
    }),
  );
};

export const updateAllCalendarStates =
  (updates: CalendarPayload) =>
  async (
    dispatch: AppDispatch,
    getState: () => RootState,
  ): Promise<void> => {
    const state = getState();
    const { planner, template, categories, queues, dependencies } =
      state.calendarSource;
    const current: SourceSnapshot = {
      planner,
      template,
      categories,
      queues,
      dependencies,
    };
    const next = resolveSourceUpdate(current, updates);

    // Identity comparison: an occasional redundant commit from a caller that
    // rebuilt an identical array is harmless, and no-arg regen passes (source
    // untouched) commit and record nothing.
    const sourceChanged =
      next.planner !== current.planner ||
      next.template !== current.template ||
      next.categories !== current.categories ||
      next.queues !== current.queues ||
      next.dependencies !== current.dependencies;

    // Source state lands immediately (optimistic UI); engine output follows
    // when the worker replies. This dispatch must stay BEFORE the await so
    // functional updates from rapid consecutive calls chain off fresh state.
    // The history entry snapshots the pre-edit arrays for undo, once per
    // logical edit. Out-of-band domains (locations, external calendars,
    // occurrence completions, habits) never enter history — an undo of an
    // assistant save reverts the synced domains only.
    if (sourceChanged) {
      dispatch(
        commitSource({
          ...next,
          historyLabel:
            updates.history === "skip" ? undefined : (updates.label ?? "change"),
        }),
      );
    }

    // Only the engine run needs userId (it stamps generated events). The
    // source dispatches above must never be gated on it: userId hydrates a
    // beat after page load, and dropping the whole update here silently
    // swallowed edits made in that window — the dragged tile stayed put
    // visually while nothing was saved. The diff sync authenticates
    // server-side via the session, so the planner change still persists;
    // the next regen from any trigger re-derives the calendar.
    const userId = state.user.user?.id;
    if (!userId) {
      console.warn("No userId in state yet; source updated, engine run skipped");
      return;
    }

    await runEngineAndApply(
      dispatch,
      buildEngineRequest(
        state,
        userId,
        next,
        applyUpdate(updates.calendar, state.engineOutput.calendar),
      ),
      updates.engineMode ?? "worker",
    );
  };

// The user-triggered regen. Placements the engine would otherwise keep must
// not pin unfinished work where it was: only events that began before now and
// do not belong to an uncompleted item ride along as previous placements, so
// everything else is scheduled afresh.
export const refreshCalendarState =
  () =>
  (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const now = dateTimeService.floorToSeconds(new Date());
    const uncompletedIds = new Set(
      getState()
        .calendarSource.planner.filter((item) => !plannerIsCompleted(item))
        .map((item) => item.id),
    );
    return dispatch(
      updateAllCalendarStates({
        calendar: (previous) =>
          previous.filter(
            (event) =>
              !uncompletedIds.has(event.id) &&
              dateTimeService.floorToSeconds(new Date(event.start)) < now,
          ),
      }),
    );
  };

// Undo/redo restore a source snapshot through the normal update path, so
// central pruning, the engine regen, and the debounced diff sync all apply.
// Rapid repeats coalesce via the worker's latest-wins + the sync's debounce.
const stepHistory =
  (direction: "undo" | "redo") =>
  async (dispatch: AppDispatch, getState: () => RootState): Promise<void> => {
    const { past, future } = getState().calendarSource;
    const stack = direction === "undo" ? past : future;
    const entry = stack[stack.length - 1];
    if (!entry) return;
    dispatch(
      direction === "undo" ? shiftHistoryForUndo() : shiftHistoryForRedo(),
    );
    dispatch(
      pushToast(`${direction === "undo" ? "Undid" : "Redid"} "${entry.label}"`),
    );
    await dispatch(
      updateAllCalendarStates({
        planner: entry.planner,
        template: entry.template,
        categories: entry.categories,
        queues: entry.queues,
        dependencies: entry.dependencies,
        history: "skip",
      }),
    );
  };

export const undoCalendarState = () => stepHistory("undo");
export const redoCalendarState = () => stepHistory("redo");
