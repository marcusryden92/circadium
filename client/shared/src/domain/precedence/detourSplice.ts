import type { Planner } from "../../contracts";
import { isActive } from "../plannerLifecycle";

// A detour placeholder whose target is not active splices nothing: the host's
// chain flows through the placeholder, as it does for an unready or completed
// target, and the link itself stays so the target returns to its host when it
// is restored. Kept apart from bridgeInactive.ts because the engine's detour
// enumerator in goalPageHandlers.ts reads it, and the bridge reads
// goalPageHandlers.
export function detourSplicesTarget(target: Planner | undefined): boolean {
  return target !== undefined && isActive(target);
}
