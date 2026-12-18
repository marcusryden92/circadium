"use client";

import { FieldStack, PriorityPicker } from "@/components/ui";
import { useItem } from "../../ItemContext";

// Plans are fixed-time — the engine never scores them, so the field ghosts
// instead of unmounting (keeps the grid stable across type switches).
export function PrioritySection() {
  const { item, updateField } = useItem();

  return (
    <FieldStack label="Priority" disabled={item.plannerType === "plan"}>
      <PriorityPicker
        value={item.priority}
        onChange={(p) => updateField("priority", p)}
      />
    </FieldStack>
  );
}
