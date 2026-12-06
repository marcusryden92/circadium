"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { v4 as uuidv4 } from "uuid";
import { Button } from "@/components/ui";
import { AddRow } from "../_components/AddRow";
import { StepFrame } from "../_components/StepFrame";
import type { DumpItem } from "../_lib/brainDumpRows";
import {
  dumpList,
  dumpRow,
  dumpRowTitle,
  dumpRemove,
  dumpEmpty,
  footerActions,
  skipLink,
} from "../onboarding.css";

type BrainDumpStepProps = {
  stepIndex: number;
  totalSteps: number;
  items: DumpItem[];
  onChange: (next: DumpItem[]) => void;
  // Receives the jots to commit, including one still sitting in the input:
  // typing a single thought and pressing Continue must not lose it.
  onContinue: (items: DumpItem[]) => void;
  onSkipSetup: () => void;
  finishing: boolean;
  // True while the initial calendar snapshot is still loading — committing
  // before it lands would be wholesale-replaced by the fetch.
  continueDisabled?: boolean;
};

function newJot(title: string): DumpItem {
  return { id: uuidv4(), title, type: "task", starred: false };
}

// The first screen is the welcome and the brain dump at once, so the flow
// starts with relief (getting things out of the head) instead of a form.
export function BrainDumpStep({
  stepIndex,
  totalSteps,
  items,
  onChange,
  onContinue,
  onSkipSetup,
  finishing,
  continueDisabled = false,
}: BrainDumpStepProps) {
  const [jot, setJot] = useState("");

  const addItem = () => {
    const title = jot.trim();
    if (!title) return;
    onChange([...items, newJot(title)]);
    setJot("");
  };

  const removeItem = (id: string) => {
    onChange(items.filter((it) => it.id !== id));
  };

  const handleContinue = () => {
    const pending = jot.trim();
    if (!pending) {
      onContinue(items);
      return;
    }
    setJot("");
    onContinue([...items, newJot(pending)]);
  };

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Welcome to Circadium"
      subtitle="What's on your mind? Write down the things you need to do, big or small, vague or specific. Nothing needs sorting yet."
      footer={
        <>
          <button
            type="button"
            className={skipLink}
            onClick={onSkipSetup}
            disabled={finishing}
          >
            Skip setup
          </button>
          <div className={footerActions}>
            <Button
              variant="glassInk"
              onClick={handleContinue}
              disabled={continueDisabled || finishing}
            >
              Continue
            </Button>
          </div>
        </>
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
