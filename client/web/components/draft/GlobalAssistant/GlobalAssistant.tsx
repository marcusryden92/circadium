"use client";

import { usePathname } from "next/navigation";
import { useAssistant } from "@/components/ui/shell/_context/AssistantContext";
import { useShellOverlay } from "@/components/ui/shell/_context/ShellOverlayContext";
import { usePlanner } from "@/hooks/useCalendarData";
import { getRootParentId } from "@circadium/shared/domain/goalPageHandlers";
import { AIDraftModal, type AIDraftFocus } from "@/components/draft/AIDraftModal";

// Thin shell-level wrapper: resolves what the assistant should focus on
// (an explicit scope from the opener wins; otherwise the /items/[id] route
// is detected) and mounts the modal into the AppShell assistant slot.
export function GlobalAssistant() {
  const { open, scope, close } = useAssistant();
  useShellOverlay(open);
  const pathname = usePathname();
  const planner = usePlanner();

  const routeItemId = pathname?.match(/^\/items\/([^/]+)/)?.[1] ?? null;
  const focusItemId = scope?.focusItemId ?? routeItemId;
  const rootId = focusItemId
    ? getRootParentId(planner, focusItemId) ?? null
    : null;
  const focus: AIDraftFocus | null = rootId
    ? { rootId, itemId: focusItemId }
    : null;

  return (
    <AIDraftModal
      open={open}
      onClose={close}
      focus={focus}
      initialPrompt={scope?.initialPrompt ?? null}
      intent={scope?.intent ?? null}
    />
  );
}
