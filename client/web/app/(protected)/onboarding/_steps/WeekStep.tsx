"use client";

import clsx from "clsx";
import { Switch, TimePicker } from "@/components/ui";
import { useWeekStartDay } from "@/hooks/useCalendarData";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import {
  orderedWeekDays,
  WEEKDAY_LETTER_LABELS,
} from "@circadium/shared/domain/weekdays";
import { StepFooter } from "../_components/StepFooter";
import { StepFrame } from "../_components/StepFrame";
import type { WeekUIState } from "../_lib/weekTemplates";
import {
  fieldStack,
  fieldLabel,
  timeRow,
  timeDash,
  dayToggles,
  dayToggle,
  dayToggleOn,
  sectionToggleRow,
} from "../onboarding.css";

type WeekStepProps = {
  stepIndex: number;
  totalSteps: number;
  value: WeekUIState;
  onChange: (next: WeekUIState) => void;
  onBack: () => void;
  onContinue: () => void;
  onSkip: () => void;
  continueDisabled?: boolean;
};

type TimeKey = "sleepStart" | "sleepEnd" | "workStart" | "workEnd";

// Only the two anchors that decide where everything else can go. Exercise,
// routines, and the full week grid stay on the calendar's own Week structure.
export function WeekStep({
  stepIndex,
  totalSteps,
  value,
  onChange,
  onBack,
  onContinue,
  onSkip,
  continueDisabled = false,
}: WeekStepProps) {
  const weekStartDay = useWeekStartDay();
  const patch = (next: Partial<WeekUIState>) => onChange({ ...value, ...next });

  const toggleWorkDay = (day: WeekDayIntegers) => {
    patch({
      workDays: value.workDays.includes(day)
        ? value.workDays.filter((d) => d !== day)
        : [...value.workDays, day],
    });
  };

  const timeRange = (startKey: TimeKey, endKey: TimeKey, label: string) => (
    <div className={timeRow}>
      <TimePicker
        value={value[startKey]}
        onChange={(v) => patch({ [startKey]: v })}
        ariaLabel={`${label} start`}
      />
      <span className={timeDash}>to</span>
      <TimePicker
        value={value[endKey]}
        onChange={(v) => patch({ [endKey]: v })}
        ariaLabel={`${label} end`}
      />
    </div>
  );

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      title="Two quick questions"
      subtitle="So nothing gets planned while you sleep or work."
      onSkip={onSkip}
      footer={
        <StepFooter
          onBack={onBack}
          onContinue={onContinue}
          continueDisabled={continueDisabled}
        />
      }
    >
      <div className={fieldStack}>
        <div className={sectionToggleRow}>
          <span className={fieldLabel}>When do you usually sleep?</span>
          <Switch
            checked={value.sleepEnabled}
            onCheckedChange={(checked) => patch({ sleepEnabled: checked })}
          />
        </div>
        {value.sleepEnabled && timeRange("sleepStart", "sleepEnd", "Sleep")}
      </div>

      <div className={fieldStack}>
        <div className={sectionToggleRow}>
          <span className={fieldLabel}>Do you have regular working hours?</span>
          <Switch
            checked={value.workEnabled}
            onCheckedChange={(checked) => patch({ workEnabled: checked })}
          />
        </div>
        {value.workEnabled && (
          <>
            {timeRange("workStart", "workEnd", "Work")}
            <div className={dayToggles}>
              {orderedWeekDays(weekStartDay).map((day) => {
                const on = value.workDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    className={clsx(dayToggle, on && dayToggleOn)}
                    onClick={() => toggleWorkDay(day)}
                    aria-pressed={on}
                  >
                    {WEEKDAY_LETTER_LABELS[day]}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </StepFrame>
  );
}
