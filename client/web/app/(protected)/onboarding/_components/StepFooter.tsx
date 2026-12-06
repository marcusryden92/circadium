"use client";

import { Button } from "@/components/ui";
import { footerActions } from "../onboarding.css";

type StepFooterProps = {
  onBack: () => void;
  onContinue: () => void;
  // Disables Back (while a save is in flight).
  backDisabled?: boolean;
  continueDisabled?: boolean;
  continueLabel?: string;
  // A default action that should not draw the eye, like Skip.
  continueQuiet?: boolean;
};

export function StepFooter({
  onBack,
  onContinue,
  backDisabled = false,
  continueDisabled = false,
  continueLabel = "Continue",
  continueQuiet = false,
}: StepFooterProps) {
  return (
    <>
      <Button variant="glass" onClick={onBack} disabled={backDisabled}>
        Back
      </Button>
      <div className={footerActions}>
        <Button
          variant={continueQuiet ? "glass" : "glassInk"}
          onClick={onContinue}
          disabled={continueDisabled}
        >
          {continueLabel}
        </Button>
      </div>
    </>
  );
}
