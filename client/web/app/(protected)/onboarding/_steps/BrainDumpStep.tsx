"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { AddRow } from "../_components/AddRow";
import { StepFooter } from "../_components/StepFooter";
import { StepFrame } from "../_components/StepFrame";
import type { DumpItem } from "../_lib/brainDumpRows";
import {
  dumpList,
  dumpRow,
  dumpRowTitle,
  dumpRemove,
  dumpEmpty,
} from "../onboarding.css";

type BrainDumpStepProps = {
  stepIndex: number;
  totalSteps: number;
  items: DumpItem[];
  onChange: (next: DumpItem[]) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
  continueDisabled?: boolean;
};

export function BrainDumpStep({
  stepIndex,
  totalSteps,
  items,
  onChange,
  onBack,
  onContinue,
  onSkip,
  continueDisabled = false,
}: BrainDumpStepProps) {
  const [jot, setJot] = useState("");

  const addItem = () => {
    const title = jot.trim();
    if (!title) return;
    onChange([...items, { id: uuidv4(), title, type: "task", starred: false }]);
    setJot("");
  };

  const removeItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Clear your mental desk"
      subtitle="Write down the things on your mind that you need to do — big or small, vague or specific. The assistant sorts them out with you next: what's a quick task, what's a bigger goal, what needs a deadline."
      onSkip={onSkip}
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={onContinue}
          continueDisabled={continueDisabled}
        />
      }
    >
      <AddRow
        value={jot}
        onValueChange={setJot}
        onAdd={addItem}
        placeholder="Add something…"
        maxLength={120}
      />

      {items.length === 0 ? (
        <span className={dumpEmpty}>
          Nothing yet — jot your first item above.
        </span>
      ) : (
        <div className={dumpList}>
          {items.map((item) => (
            <div key={item.id} className={dumpRow}>
              <span className={dumpRowTitle}>{item.title}</span>
              <button
                type="button"
                className={dumpRemove}
                onClick={() => removeItem(item.id)}
                aria-label="Remove"
              >
                <X size={15} strokeWidth={2.2} />
              </button>
            </div>
          ))}
        </div>
      )}
    </StepFrame>
  );
}
