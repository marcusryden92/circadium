"use client";

import { useState, type CSSProperties } from "react";
import { Plus, X } from "lucide-react";
import { FieldStack } from "@/components/ui";
import {
  rowInsertIndex,
  useRowDragReorder,
  type RowDropZone,
} from "@/components/draggable/_hooks/useRowDragReorder";
import { AddRow } from "../_components/AddRow";
import { StepFooter } from "../_components/StepFooter";
import { StepFrame } from "../_components/StepFrame";
import { normalizeName, sameName } from "../_lib/nameMatching";
import {
  STARTER_ROLE_PRESETS,
  CUSTOM_ROLE_COLORS,
  type RoleSelection,
} from "../_lib/starterCategories";
import {
  roleColumns,
  roleColumn,
  roleColumnTitle,
  roleRow,
  roleRowLabel,
  roleRowIcon,
  roleSelectedList,
  roleSelectedRow,
  roleDot,
  roleRowDragging,
  roleRowDropBefore,
  roleRowDropAfter,
  roleRowRemove,
  roleEmptyNote,
  selectionCaption,
} from "../onboarding.css";

// The non-assistant path: shown in the assistant's place when the assistant
// can't be used (daily budget spent, Anthropic unreachable), so setup still
// ends with roles.
type RolesStepProps = {
  stepIndex: number;
  totalSteps: number;
  selections: RoleSelection[];
  onChange: (next: RoleSelection[]) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
  // True while the initial calendar snapshot is still loading — committing
  // before it lands would be wholesale-replaced by the fetch.
  continueDisabled?: boolean;
};

function roleColorVar(color: string): CSSProperties {
  return { ["--role-color"]: color } as CSSProperties;
}

export function RolesStep({
  stepIndex,
  totalSteps,
  selections,
  onChange,
  onBack,
  onContinue,
  onSkip,
  continueDisabled = false,
}: RolesStepProps) {
  const [customName, setCustomName] = useState("");

  const selectedKeys = new Set(selections.map((s) => s.key));
  // Dedupe by normalized name, not key: the preset "Self" (key `self`) and a
  // typed custom "Self" (key `custom:self`) are the same role to the user, and
  // the commit reconciles by name anyway.
  const hasName = (name: string) =>
    selections.some((s) => sameName(s.name, name));

  // Reorder relative to a target row: pull the source out first, then insert
  // before/after the target in the remaining list so the math is correct in
  // both drag directions.
  const moveRelative = (
    sourceKey: string,
    targetKey: string,
    zone: RowDropZone,
  ) => {
    const insertIdx = rowInsertIndex(
      selections.map((s) => s.key),
      sourceKey,
      targetKey,
      zone,
    );
    if (insertIdx === null) return;
    const moved = selections.find((s) => s.key === sourceKey);
    if (!moved) return;
    const next = selections.filter((s) => s.key !== sourceKey);
    next.splice(insertIdx, 0, moved);
    onChange(next);
  };

  const { draggedId, dropZoneFor, rowDragProps } = useRowDragReorder({
    onMove: moveRelative,
  });

  const addPreset = (key: string, name: string, color: string) => {
    if (selectedKeys.has(key) || hasName(name)) return;
    onChange([...selections, { key, name, color }]);
  };

  const removeSelection = (key: string) => {
    onChange(selections.filter((s) => s.key !== key));
  };

  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    if (hasName(name)) {
      setCustomName("");
      return;
    }
    const key = `custom:${normalizeName(name)}`;
    const color =
      CUSTOM_ROLE_COLORS[selections.length % CUSTOM_ROLE_COLORS.length];
    onChange([...selections, { key, name, color }]);
    setCustomName("");
  };

  const availablePresets = STARTER_ROLE_PRESETS.filter(
    (preset) => !selectedKeys.has(preset.key) && !hasName(preset.name),
  );

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Choose your roles"
      subtitle="The assistant isn't available right now, so pick the key roles you play in life yourself. Everything you wrote down is already saved as tasks."
      onSkip={onSkip}
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={onContinue}
          continueDisabled={continueDisabled}
        />
      }
    >
      <div className={roleColumns}>
        <FieldStack>
          <span className={roleColumnTitle}>Suggestions</span>
          <div className={roleColumn}>
            {availablePresets.map((preset) => (
              <button
                key={preset.key}
                type="button"
                className={roleRow}
                style={roleColorVar(preset.color)}
                onClick={() => addPreset(preset.key, preset.name, preset.color)}
              >
                <span className={roleRowLabel}>{preset.name}</span>
                <span className={roleRowIcon}>
                  <Plus size={15} strokeWidth={2.2} />
                </span>
              </button>
            ))}
          </div>
        </FieldStack>
        <FieldStack>
          <span className={roleColumnTitle}>Your roles</span>
          <div className={roleColumn}>
            {selections.length === 0 ? (
              <span className={roleEmptyNote}>
                Nothing yet — add from the left or type your own.
              </span>
            ) : (
              <div className={roleSelectedList}>
                {selections.map((sel) => {
                  const dropZone = dropZoneFor(sel.key);
                  return (
                    <div
                      key={sel.key}
                      className={`${roleSelectedRow} ${
                        draggedId === sel.key ? roleRowDragging : ""
                      } ${
                        dropZone === "before"
                          ? roleRowDropBefore
                          : dropZone === "after"
                            ? roleRowDropAfter
                            : ""
                      }`}
                      style={roleColorVar(sel.color)}
                      {...rowDragProps(sel.key)}
                    >
                      <span className={roleDot} aria-hidden />
                      <span className={roleRowLabel}>{sel.name}</span>
                      <button
                        type="button"
                        className={roleRowRemove}
                        onClick={() => removeSelection(sel.key)}
                        aria-label={`Remove ${sel.name}`}
                      >
                        <X size={13} strokeWidth={2.2} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>{" "}
          <AddRow
            value={customName}
            onValueChange={setCustomName}
            onAdd={addCustom}
            placeholder="Add your own role…"
            maxLength={40}
          />
          <span className={selectionCaption}>
            {selections.length === 0
              ? "None selected yet"
              : `${selections.length} selected`}
          </span>
        </FieldStack>
      </div>
    </StepFrame>
  );
}
