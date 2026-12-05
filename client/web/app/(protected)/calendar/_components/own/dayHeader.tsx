import clsx from "clsx";
import { WEEKDAY_SHORT_LABELS } from "@circadium/shared/domain/weekdays";
import {
  dayHeaderStack,
  dayHeaderLabel,
  dayHeaderLabelToday,
  dayHeaderNum,
  dayHeaderNumToday,
} from "../../page.css";
import type { DayHeaderArg } from "./OwnCalendar";

// Module-level so its identity is stable across renders: OwnCalendar is
// memoized, and the calendar page re-renders on every hover-label change,
// including during drags.
export function renderDayHeader(arg: DayHeaderArg) {
  return (
    <div className={dayHeaderStack}>
      <span
        className={clsx(dayHeaderLabel, arg.isToday && dayHeaderLabelToday)}
      >
        {WEEKDAY_SHORT_LABELS[arg.date.getDay()]}
      </span>
      <span
        className={clsx(dayHeaderNum, arg.isToday && dayHeaderNumToday)}
      >
        {arg.date.getDate()}
      </span>
    </div>
  );
}
