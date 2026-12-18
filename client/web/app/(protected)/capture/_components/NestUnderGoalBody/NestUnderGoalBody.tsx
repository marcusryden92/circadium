"use client";

import type { ComponentProps } from "react";
import { GoalPickerList } from "@/components/goals/GoalPickerList";
import { nestModalBody, nestNote } from "../../page.css";

type GoalPickerGoals = ComponentProps<typeof GoalPickerList>["goals"];

// Body of the "File under existing goal" confirm: the goal picker plus the
// note that previews what confirming does.
export function NestUnderGoalBody({
  goals,
  itemTitle,
  targetTitle,
  onSelect,
  onSubmit,
}: {
  goals: GoalPickerGoals;
  itemTitle: string | undefined;
  targetTitle: string | null;
  onSelect: (id: string | null) => void;
  onSubmit: () => void;
}) {
  return (
    <div className={nestModalBody}>
      <GoalPickerList goals={goals} onSelect={onSelect} onSubmit={onSubmit} />
      <div className={nestNote}>
        {targetTitle ? (
          <>
            Confirming turns <strong>{itemTitle || "this item"}</strong> into a
            goal filed under <strong>{targetTitle}</strong>. It leaves the
            triage queue; add subtasks to schedule its work.
          </>
        ) : (
          <>
            Select a goal to file <strong>{itemTitle || "this item"}</strong>{" "}
            under. Whatever type it is now, it becomes a goal nested inside the
            one you pick.
          </>
        )}
      </div>
    </div>
  );
}
