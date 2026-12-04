import type { Planner } from "../contracts";

// Patches one planner row and stamps updatedAt. Pass nowIso to share one
// timestamp across several writes.
export function patchPlanner(
  planner: Planner[],
  id: string,
  patch: Partial<Planner>,
  nowIso: string = new Date().toISOString(),
): Planner[] {
  return planner.map((p) =>
    p.id === id ? { ...p, ...patch, updatedAt: nowIso } : p,
  );
}

// An explicit location pick stops the row inheriting its location: while
// useParentLocation is set the engine ignores the row's own locationId.
export function setPlannerLocation(
  planner: Planner[],
  id: string,
  locationId: string | null,
  nowIso?: string,
): Planner[] {
  return patchPlanner(
    planner,
    id,
    { locationId, useParentLocation: false },
    nowIso,
  );
}
