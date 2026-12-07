"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownRight } from "lucide-react";
import { ConfirmModal } from "@/components/ui";
import { GoalPickerList } from "@/components/goals/GoalPickerList";
import { useCalendarActions } from "@/context/CalendarProvider";
import {
  usePlanner,
  useAllPlanner,
  useQueues,
  useDependencies,
} from "@/hooks/useCalendarData";
import {
  buildDemoteLossManifest,
  demoteRootIntoGoal,
} from "@circadium/shared/domain/goal-handlers/demoteRootIntoGoal";
import { demoteTargetGoals } from "@circadium/shared/domain/goal-handlers/demoteTargetGoals";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { joinQuoted } from "@/utils/joinList";
import { pluralize } from "@/utils/pluralize";
import { useItem } from "../ItemContext";
import { canMoveAcrossItems } from "../../_utils/itemLifecycle";
import { card, cardError } from "../SideCard/SideCard.css";
import { nestActionRow, nestModalBody } from "./NestIntoGoalCard.css";

// Demote entry point: nest this top-level item as a subtask of another goal.
// A rare structural action, so it rests as a single quiet row — picking the
// target and confirming happen in one modal, whose body enumerates everything
// the thunk's central pruning will drop (the helper itself never prunes).
export function NestIntoGoalCard() {
  const { item } = useItem();
  const planner = usePlanner();
  // Nesting rewrites the whole array and checks loops over it, and the
  // manifest must list every link it drops, hidden items' included.
  const allPlanner = useAllPlanner();
  const queues = useQueues();
  const dependencies = useDependencies();
  const { updatePlannerArray } = useCalendarActions();
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [demoteError, setDemoteError] = useState<string | null>(null);

  const eligible =
    item.parentId == null &&
    item.isTriaged &&
    item.plannerType !== "plan" &&
    canMoveAcrossItems(item);

  const targetGoals = useMemo(
    () => demoteTargetGoals(planner, new Set([item.id])),
    [planner, item.id],
  );

  const manifest = useMemo(
    () =>
      targetId
        ? buildDemoteLossManifest(allPlanner, queues, dependencies, item.id)
        : null,
    [targetId, allPlanner, queues, dependencies, item.id],
  );

  if (!eligible || targetGoals.length === 0) return null;

  const dropsAnything =
    !!manifest &&
    (manifest.queueTitle !== null || manifest.inboundHostTitles.length > 0);

  const closeModal = () => {
    setPickerOpen(false);
    setTargetId(null);
  };

  const confirmDemote = () => {
    if (!targetId) return;
    const result = demoteRootIntoGoal(
      allPlanner,
      item.id,
      targetId,
      queues,
      dependencies,
    );
    if (!Array.isArray(result)) {
      setDemoteError(result.error);
      return;
    }
    setDemoteError(null);
    updatePlannerArray(
      result,
      historyMessages.item.demote(
        item.title,
        planner.find((p) => p.id === targetId)?.title ?? "goal",
      ),
    );
    router.push(`/items/${targetId}/subtasks`);
  };

  return (
    <div className={card}>
      <button
        type="button"
        className={nestActionRow}
        onClick={() => setPickerOpen(true)}
      >
        <CornerDownRight size={13} strokeWidth={2.2} />
        Nest under a goal…
      </button>
      {demoteError && <div className={cardError}>{demoteError}</div>}

      <ConfirmModal
        open={pickerOpen}
        title="Nest under a goal"
        body={
          <div className={nestModalBody}>
            <div>
              <strong>{item.title}</strong> and everything under it move inside
              the goal you pick, adopting its category and readiness. It stops
              being its own top-level item.
            </div>
            <GoalPickerList
              goals={targetGoals}
              onSelect={setTargetId}
              onSubmit={confirmDemote}
            />
            {targetId && manifest && (
              <div>
                {manifest.queueTitle && (
                  <div>
                    It leaves the <strong>{manifest.queueTitle}</strong> queue.
                  </div>
                )}
                {manifest.dependsOnTitles.length > 0 && (
                  <div>
                    It keeps waiting for {joinQuoted(manifest.dependsOnTitles)}
                    .
                  </div>
                )}
                {manifest.requiredByTitles.length > 0 && (
                  <div>
                    {joinQuoted(manifest.requiredByTitles)} still{" "}
                    {pluralize(
                      manifest.requiredByTitles.length,
                      "waits",
                      "wait",
                    )}{" "}
                    for it, now as part of the new goal.
                  </div>
                )}
                {manifest.inboundHostTitles.length > 0 && (
                  <div>
                    Links into it from {joinQuoted(manifest.inboundHostTitles)}{" "}
                    are removed.
                  </div>
                )}
                {manifest.outboundTargetTitles.length > 0 && (
                  <div>
                    Its links to {joinQuoted(manifest.outboundTargetTitles)}{" "}
                    stay, but now run in the new goal&apos;s order.
                  </div>
                )}
                {dropsAnything && (
                  <div>
                    Dropped connections cannot be restored by promoting it back
                    later.
                  </div>
                )}
              </div>
            )}
          </div>
        }
        confirmLabel="Nest"
        cancelLabel="Cancel"
        confirmDisabled={!targetId}
        onCancel={closeModal}
        onConfirm={confirmDemote}
      />
    </div>
  );
}
