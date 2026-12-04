import { useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "@circadium/shared/state/store";
import type { Planner } from "@/types/prisma";
import { usePlanner } from "@/hooks/useCalendarData";
import {
  buildRecurringInstances,
  INSTANCE_HORIZON_DAYS,
  INSTANCE_MAX_ROWS,
} from "@circadium/shared/domain/recurringInstances";

export function useRecurringInstances(item: Planner) {
  const planner = usePlanner();
  const completions = useSelector(
    (s: RootState) => s.occurrenceCompletions.rows,
  );
  const instances = useMemo(
    () =>
      buildRecurringInstances({
        item,
        planners: planner,
        completions,
        now: new Date(),
        horizonDays: INSTANCE_HORIZON_DAYS,
        limit: INSTANCE_MAX_ROWS,
      }),
    [item, planner, completions],
  );
  return { instances, completions };
}
