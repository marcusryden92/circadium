"use client";

import clsx from "clsx";
import { Star } from "lucide-react";
import { StepFooter } from "../_components/StepFooter";
import { StepFrame } from "../_components/StepFrame";
import {
  MAX_STARRED,
  toggleStar,
  type DumpItem,
} from "../_lib/brainDumpRows";
import {
  dumpList,
  dumpRowTitle,
  selectionCaption,
  starIcon,
  starRow,
  starRowOn,
} from "../onboarding.css";

type PrioritiesStepProps = {
  stepIndex: number;
  totalSteps: number;
  items: DumpItem[];
  onChange: (next: DumpItem[]) => void;
  onBack: () => void;
  onContinue: () => void;
  continueDisabled?: boolean;
};

// Optional by design: with nothing starred the primary button reads "Skip",
// so moving on is still a single tap.
export function PrioritiesStep({
  stepIndex,
  totalSteps,
  items,
  onChange,
  onBack,
  onContinue,
  continueDisabled = false,
}: PrioritiesStepProps) {
  const starredCount = items.filter((it) => it.starred).length;
  const full = starredCount >= MAX_STARRED;

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="What matters most?"
      subtitle={`Star up to ${MAX_STARRED}. They get planned first.`}
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={onContinue}
          continueDisabled={continueDisabled}
          continueLabel={starredCount === 0 ? "Skip" : "Continue"}
        />
      }
    >
      <div className={dumpList}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={clsx(starRow, item.starred && starRowOn)}
            onClick={() => onChange(toggleStar(items, item.id))}
            disabled={!item.starred && full}
            aria-pressed={item.starred}
          >
            <span className={dumpRowTitle}>{item.title}</span>
            <Star
              className={starIcon}
              size={17}
              strokeWidth={2}
              fill={item.starred ? "currentColor" : "none"}
              aria-hidden
            />
          </button>
        ))}
      </div>
      <span className={selectionCaption}>
        {starredCount} of {MAX_STARRED} starred
      </span>
    </StepFrame>
  );
}
