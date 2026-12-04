import { useFlashValue } from "@/hooks/useFlashAnimation";
import type { useCalendarActions } from "@/context/CalendarProvider";
import {
  dependencyReadyBlockers,
  readyDependents,
} from "@circadium/shared/domain/precedence/readinessBlockers";
import {
  dependencyEdgeLabel,
  removeDependencyEdge,
} from "@circadium/shared/domain/precedence/dependencyEdges";
import { setGoalIsReady } from "@circadium/shared/domain/goal-handlers/toggleGoalIsReady";
import { goalReadinessBlockers } from "@circadium/shared/domain/plannerReadiness";
import { subtreeHasCompletedWork } from "@circadium/shared/domain/plannerStatus";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { joinWithAnd } from "@/utils/joinList";
import type { Planner, PlannerDependency } from "@/types/prisma";
import {
  gateEntryLabel,
  quotedTitle,
  type GateEntry,
} from "../_components/ItemDetailLayout/DependencyGatePopover";
import { READY_MESSAGE_MS } from "../_constants";

type CalendarActions = ReturnType<typeof useCalendarActions>;

// Dependency gate: a prerequisite under an unready goal root blocks readying;
// a READY goal depending on this one (or any node in its subtree) blocks
// un-readying. Node-level edges resolve through the endpoint's containing
// root — interior endpoints render "part of <root>" and withhold the shortcut
// (readiness cascades from roots only). Entries carry the edge id so the
// popover's Disconnect removes the exact row.
const toGateEntry = (entry: {
  edgeId: string;
  endpoint: Planner;
  root: Planner;
}): GateEntry => ({
  edgeId: entry.edgeId,
  goal: entry.root,
  viaNode: entry.endpoint.id !== entry.root.id ? entry.endpoint : undefined,
});

// The Ready button's gate: what blocks readying or un-readying the item, the
// hint shown when a blocked toggle is attempted, and the popover's shortcut
// and disconnect actions. Accepts an absent item so the caller can call it
// above its early returns.
export function useReadinessGate({
  item,
  planner,
  dependencies,
  updatePlannerArray,
  updateDependencyArray,
  toggleReady,
}: {
  item: Planner | undefined;
  planner: Planner[];
  dependencies: PlannerDependency[];
  updatePlannerArray: CalendarActions["updatePlannerArray"];
  updateDependencyArray: CalendarActions["updateDependencyArray"];
  toggleReady: () => void;
}) {
  // Transient hint shown under the Ready button — only set when the user
  // attempts a blocked toggle.
  const [readyMessage, flashReadyMessage] = useFlashValue<string | null>(
    READY_MESSAGE_MS,
    null,
  );

  const isGoal = item?.plannerType === "goal";
  const isTask = item?.plannerType === "task";

  // Readiness is the scheduling gate for both goals and standalone tasks, so
  // the toggle appears on either (root items only — readiness is a whole-tree
  // property). A goal has prerequisites before it can be readied; a task has
  // none — it is freely held on or off the calendar.
  const showReadyToggle = !!item && !item.parentId && (isGoal || isTask);
  const readyBlockers =
    item && isGoal ? goalReadinessBlockers(item, planner) : [];
  const canMarkReady = readyBlockers.length === 0;

  const dependencyBlockerEntries: GateEntry[] = item
    ? dependencyReadyBlockers(item.id, dependencies, planner).map(toGateEntry)
    : [];
  const readyDependentEntries: GateEntry[] = item
    ? readyDependents(item.id, dependencies, planner).map(toGateEntry)
    : [];

  // Block un-readying when the item already has completed work — the item
  // itself, or for a goal anything in its subtree.
  const hasCompletedActivity = !item
    ? false
    : isGoal
      ? subtreeHasCompletedWork(planner, item.id)
      : !!plannerCompletedEnd(item);

  const onReadyClick = () => {
    if (!item) return;
    if (
      !item.isReady &&
      (!canMarkReady || dependencyBlockerEntries.length > 0)
    ) {
      const parts: string[] = [];
      if (!canMarkReady) {
        parts.push(`Needs ${joinWithAnd(readyBlockers)}.`);
      }
      for (const entry of dependencyBlockerEntries) {
        parts.push(`Awaiting ${gateEntryLabel(entry, "message")}.`);
      }
      flashReadyMessage(parts.join(" "));
      return;
    }
    if (item.isReady && hasCompletedActivity) {
      flashReadyMessage("Has completed work — cannot un-ready.");
      return;
    }
    if (item.isReady && readyDependentEntries.length > 0) {
      flashReadyMessage(
        `Required by ${readyDependentEntries
          .map((entry) => gateEntryLabel(entry, "message"))
          .join(", ")}.`,
      );
      return;
    }
    flashReadyMessage(null);
    toggleReady();
  };

  // Shortcut actions on the gate popover. Each is itself gated — a blocked
  // target shows its blockers in place rather than cascading.
  const applyReadyShortcut = (goal: Planner): string | null => {
    const missing = goalReadinessBlockers(goal, planner);
    const ownBlockers = dependencyReadyBlockers(goal.id, dependencies, planner);
    if (missing.length > 0 || ownBlockers.length > 0) {
      const parts: string[] = [];
      if (missing.length > 0) parts.push(`needs ${joinWithAnd(missing)}`);
      if (ownBlockers.length > 0) {
        parts.push(
          `awaiting ${ownBlockers.map((b) => quotedTitle(b.endpoint)).join(", ")}`,
        );
      }
      return `${quotedTitle(goal)} ${parts.join("; ")}.`;
    }
    setGoalIsReady(
      updatePlannerArray,
      goal.id,
      true,
      historyMessages.item.ready(goal.title, true),
    );
    return null;
  };

  const applyUnreadyShortcut = (goal: Planner): string | null => {
    if (subtreeHasCompletedWork(planner, goal.id)) {
      return `${quotedTitle(goal)} has completed work — cannot un-ready.`;
    }
    const dependents = readyDependents(goal.id, dependencies, planner);
    if (dependents.length > 0) {
      return `${quotedTitle(goal)} is required by ${dependents
        .map((d) => quotedTitle(d.root))
        .join(", ")}.`;
    }
    setGoalIsReady(
      updatePlannerArray,
      goal.id,
      false,
      historyMessages.item.ready(goal.title, false),
    );
    return null;
  };

  const disconnectDependency = (edgeId: string) => {
    updateDependencyArray(
      (prev) => removeDependencyEdge(prev, edgeId),
      historyMessages.dependency.remove(
        dependencyEdgeLabel(edgeId, dependencies, planner),
      ),
    );
  };

  return {
    showReadyToggle,
    readyMessage,
    dependencyBlockerEntries,
    readyDependentEntries,
    onReadyClick,
    applyReadyShortcut,
    applyUnreadyShortcut,
    disconnectDependency,
  };
}
