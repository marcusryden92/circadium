"use client";

import { FieldStack } from "@/components/ui";
import { useItem } from "../../ItemContext";
import {
  typePicker,
  typePickerThumb,
  typePickerBtn,
} from "./TypePickerSection.css";

export function TypePickerSection() {
  const { item, subtasks, setPlannerType } = useItem();
  // Only leaves are scheduled and rendered, so a row with children has to be
  // a goal: as a task or plan it would stand in for its steps.
  const hasSubtasks = subtasks.length > 0;

  return (
    <FieldStack label="Type">
      <div className={typePicker}>
        <span
          className={typePickerThumb}
          data-position={
            item.plannerType === "plan"
              ? "0"
              : item.plannerType === "task"
                ? "1"
                : "2"
          }
          aria-hidden="true"
        />
        {(["plan", "task", "goal"] as const).map((t) => {
          const blocked = hasSubtasks && t !== "goal";
          return (
            <button
              key={t}
              type="button"
              className={typePickerBtn}
              data-active={item.plannerType === t}
              disabled={blocked}
              title={blocked ? "An item with subtasks is always a goal" : undefined}
              onClick={() => setPlannerType(t)}
            >
              {t}
            </button>
          );
        })}
      </div>
    </FieldStack>
  );
}
