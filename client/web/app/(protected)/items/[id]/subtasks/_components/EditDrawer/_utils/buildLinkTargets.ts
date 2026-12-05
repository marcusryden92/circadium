import type { ComboboxOption } from "@/components/ui";
import type { Planner, Queue, PlannerDependency } from "@/types/prisma";
import { canLinkAsDetour } from "@circadium/shared/domain/precedence/detourLinks";
import { isValidPrecedenceEndpoint } from "@circadium/shared/domain/precedence/endpoints";
import { plannerIsCompleted } from "@circadium/shared/domain/plannerCompletion";
import { getRootParentId } from "@circadium/shared/domain/goalPageHandlers";
import { isActive } from "@circadium/shared/domain/plannerLifecycle";

export interface LinkTargets {
  options: ComboboxOption<string | null>[];
  blocked: Set<string>;
}

// Linkable detour targets: triaged root goals/tasks, excluding this item's
// own root, completed items and items that are not active. `planner` is every
// row, so a loop through a hidden item still blocks. Cycle-forming targets
// stay listed but annotated and blocked at commit (the Combobox has no
// per-option disable).
export function buildLinkTargets(
  planner: Planner[],
  taskId: string,
  queues: Queue[],
  dependencies: PlannerDependency[],
): LinkTargets {
  const ownRoot = getRootParentId(planner, taskId);
  const blocked = new Set<string>();
  const options: ComboboxOption<string | null>[] = planner
    .filter(
      (p) =>
        isActive(p) &&
        isValidPrecedenceEndpoint(p) &&
        p.id !== ownRoot &&
        !plannerIsCompleted(p),
    )
    .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
    .map((t) => {
      const ok = canLinkAsDetour(
        planner,
        taskId,
        t.id,
        queues,
        dependencies,
      ).ok;
      if (!ok) blocked.add(t.id);
      return {
        value: t.id,
        label: ok
          ? t.title || "Untitled"
          : `${t.title || "Untitled"} — would create a loop`,
        searchLabel: t.title ?? undefined,
      };
    });
  return { options, blocked };
}
