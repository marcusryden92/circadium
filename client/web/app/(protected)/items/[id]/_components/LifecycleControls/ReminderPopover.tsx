"use client";

import * as Popover from "@radix-ui/react-popover";
import { Bell } from "lucide-react";
import { Button, DateTimePicker } from "@/components/ui";
import { popover as popoverRecipe, zIndex } from "@/lib/theme";
import { useWeekStartDay } from "@/hooks/useCalendarData";
import { formatShortDate } from "@/utils/timeFormatting";
import {
  dayKeyFromRemindAt,
  remindAtFromDayKey,
  reminderPresets,
} from "../../_utils/itemLifecycle";
import {
  iconAction,
  pickRow,
  reminderHeading,
  reminderOption,
  reminderPanel,
} from "./LifecycleControls.css";

type ReminderPopoverProps = {
  remindAt: string | null;
  onChange: (remindAt: string | null) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

// The reminder of a paused item. Opens on its own right after Pause as the
// "Remind me?" offer; clicking anywhere else closes it and leaves no
// reminder. Later it sets, moves or clears the date.
export function ReminderPopover({
  remindAt,
  onChange,
  open,
  onOpenChange,
}: ReminderPopoverProps) {
  const weekStartDay = useWeekStartDay();
  const presets = reminderPresets(new Date());
  const shown = remindAt
    ? formatShortDate(remindAt, { fallback: null })
    : null;

  const choose = (value: string | null) => {
    onChange(value);
    onOpenChange(false);
  };

  return (
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={iconAction}
          aria-label={shown ? `Reminder ${shown}` : "Set a reminder"}
          title={shown ? `Reminder ${shown}` : "Set a reminder"}
        >
          <Bell size={18} strokeWidth={2.2} fill="currentColor" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={`${popoverRecipe({ size: "md" })} ${reminderPanel}`}
          align="end"
          sideOffset={6}
          style={{ zIndex: zIndex.modal }}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className={reminderHeading}>Remind me</div>
          <Button
            variant="ghost"
            size="sm"
            className={reminderOption}
            onClick={() => choose(presets.nextWeek)}
          >
            Next week
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={reminderOption}
            onClick={() => choose(presets.nextMonth)}
          >
            Next month
          </Button>
          <div className={pickRow}>
            <DateTimePicker
              mode="date"
              variant="bare"
              size="sm"
              value={dayKeyFromRemindAt(remindAt)}
              onChange={(dayKey) => {
                if (dayKey) choose(remindAtFromDayKey(dayKey));
              }}
              weekStartsOn={weekStartDay}
              placeholder="Pick a date"
              clearable={false}
              ariaLabel="Reminder date"
            />
          </div>
          {remindAt && (
            <Button
              variant="ghost"
              size="sm"
              className={reminderOption}
              onClick={() => choose(null)}
            >
              No reminder
            </Button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
