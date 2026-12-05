import {
  isInSmartView,
  isLifecycleView,
  lifecycleViewRows,
  type SmartView,
} from "@circadium/shared/domain/plannerStatus";
import type { Planner } from "@/types/prisma";
import { SMART_VIEWS } from "./smartViews";

// Counts over every row: the date and type views count active roots, each
// lifecycle view the rows it lists (Trash counts single steps too).
export function countSmartViews(
  planner: Planner[],
  now: Date,
): Record<SmartView, number> {
  const counts = Object.fromEntries(
    SMART_VIEWS.map((v) => [v.key, 0]),
  ) as Record<SmartView, number>;
  for (const v of SMART_VIEWS) {
    if (isLifecycleView(v.key)) {
      counts[v.key] = lifecycleViewRows(planner, v.key).length;
      continue;
    }
    for (const item of planner) {
      if (item.parentId == null && isInSmartView(item, v.key, now)) {
        counts[v.key]++;
      }
    }
  }
  return counts;
}
