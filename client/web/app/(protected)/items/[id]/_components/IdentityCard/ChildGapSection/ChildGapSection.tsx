"use client";

import { DurationField, FieldStack } from "@/components/ui";
import { formatDurationWithZero } from "@/utils/timeFormatting";
import { useItem } from "../../ItemContext";
import { RuleRow } from "../RuleRow";

const DEFAULT_CHILD_GAP_MINUTES = 15;

export function ChildGapSection() {
  const { item, updateField } = useItem();

  // Any goal, at any depth: the gap holds between this goal's own steps only,
  // so a nested goal shows its own toggle rather than inheriting its parent's.
  if (item.plannerType !== "goal") return null;

  const gap = item.childGapMinutes;
  const enabled = typeof gap === "number" && gap > 0;

  return (
    <RuleRow
      label="Gap between steps"
      enabled={enabled}
      summary={enabled ? `${formatDurationWithZero(gap)} between steps` : "Off"}
      onToggle={(checked) =>
        updateField(
          "childGapMinutes",
          checked ? DEFAULT_CHILD_GAP_MINUTES : null,
        )
      }
    >
      {enabled && (
        <FieldStack label="Minimum gap" size="sm">
          <DurationField
            minutes={gap}
            minMinutes={5}
            ariaLabel="Gap between steps"
            onCommit={(minutes) => updateField("childGapMinutes", minutes)}
          />
        </FieldStack>
      )}
    </RuleRow>
  );
}
