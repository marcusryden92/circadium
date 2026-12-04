import { format } from "date-fns";
import type { RecurringInstance } from "@circadium/shared/domain/recurringInstances";
import { formatDateRange } from "@/utils/timeFormatting";
import { TIME_CONSTANTS } from "@circadium/shared/engine/constants";

// "Mon, Jan 5" for single-day (daily) periods, "Jan 5 – Jan 11" for multi-day
// (weekly/monthly) ones. The period end is exclusive, so the range end is the
// day before.
export function formatPeriodLabel(instance: RecurringInstance): string {
  const spanDays = Math.round(
    (instance.end.getTime() - instance.start.getTime()) /
      TIME_CONSTANTS.MS_PER_DAY,
  );
  if (spanDays <= 1) return format(instance.start, "EEE, MMM d");
  const lastDay = new Date(instance.end.getTime() - TIME_CONSTANTS.MS_PER_DAY);
  return formatDateRange(instance.start, lastDay, { fallback: "" });
}
