"use client";

import { createContext, useContext } from "react";
import type { Planner } from "@/types/prisma";
import { usePlanner } from "./useCalendarData";

// The rows a page shows, when they are not just the active ones: the detail
// page of a paused or parked item adds that item's own rows, and the shared
// task-list pieces under it read the same rows through usePlannerView.
// A read only: writes run on the store's whole array, never on these.
export const PlannerViewContext = createContext<Planner[] | null>(null);

// The provided view, or usePlanner() where no page provides one.
export function usePlannerView(): Planner[] {
  const active = usePlanner();
  return useContext(PlannerViewContext) ?? active;
}
