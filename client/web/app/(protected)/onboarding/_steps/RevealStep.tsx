"use client";

import { useMemo } from "react";
import { Button } from "@/components/ui";
import { useWeekStartDay } from "@/hooks/useCalendarData";
import { useIsMobile } from "@/hooks/useIsMobile";
import OwnCalendar from "@/app/(protected)/calendar/_components/own/OwnCalendar";
import { renderDayHeader } from "@/app/(protected)/calendar/_components/own/dayHeader";
import {
  anchorForView,
  selectViewType,
} from "@/app/(protected)/calendar/_components/own/ownCalendarGeometry";
import { StepFrame } from "../_components/StepFrame";
import { footerActions, revealCalendar } from "../onboarding.css";

type RevealStepProps = {
  stepIndex: number;
  totalSteps: number;
  onBack: () => void;
  onFinish: () => void;
  finishing: boolean;
};

// The payoff: the user's own week, already planned, in the calendar's own
// renderer. Read-only so nothing here competes with the one way forward.
export function RevealStep({
  stepIndex,
  totalSteps,
  onBack,
  onFinish,
  finishing,
}: RevealStepProps) {
  const isMobile = useIsMobile();
  const weekStartDay = useWeekStartDay();
  const view = selectViewType(isMobile);
  const initialDate = useMemo(
    () => anchorForView(view, new Date(), weekStartDay),
    [view, weekStartDay],
  );

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      wide
      title="Here's your week"
      subtitle="Everything you wrote down, planned around your sleep and work."
      footer={
        <>
          <Button variant="glass" onClick={onBack} disabled={finishing}>
            Back
          </Button>
          <div className={footerActions}>
            <Button variant="glassInk" onClick={onFinish} disabled={finishing}>
              Go to my calendar
            </Button>
          </div>
        </>
      }
    >
      <div className={revealCalendar}>
        <OwnCalendar
          initialDate={initialDate}
          dayHeaderContent={renderDayHeader}
          readOnly
          fitHeight
        />
      </div>
    </StepFrame>
  );
}
