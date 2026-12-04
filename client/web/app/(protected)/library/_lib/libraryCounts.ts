import {
  isInSmartView,
  type SmartView,
} from "@circadium/shared/domain/plannerStatus";
import type { Planner } from "@/types/prisma";
import { SMART_VIEWS } from "./smartViews";

export function countSmartViews(
  rootItems: Planner[],
  now: Date,
): Record<SmartView, number> {
  const counts: Record<SmartView, number> = {
    today: 0,
    "this-week": 0,
    inbox: 0,
    overdue: 0,
    "all-goals": 0,
    "all-plans": 0,
    "done-7d": 0,
  };
  for (const item of rootItems) {
    for (const v of SMART_VIEWS) {
      if (isInSmartView(item, v.key, now)) counts[v.key]++;
    }
  }
  return counts;
}
