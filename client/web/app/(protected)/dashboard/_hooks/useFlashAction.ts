import { useEffect, useRef, useState } from "react";

export type FlashTone = "success" | "info";

type FlashState = { id: string; tone: FlashTone } | null;

// Briefly tints a row before running an action so the user gets visible
// confirmation that the click registered. The default 500ms window matches
// the dashboard's Complete/Postpone affordance — long enough to be felt,
// short enough not to feel laggy. Re-clicking the same row while it's
// already flashing is a no-op so a fast double-click doesn't double-fire.
// Flashing another row replaces the pending timer, and unmounting drops it.
export function useFlashAction(durationMs = 500) {
  const [flash, setFlash] = useState<FlashState>(null);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const run = (id: string, tone: FlashTone, action: () => void) => {
    if (flash?.id === id) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    setFlash({ id, tone });
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setFlash(null);
      action();
    }, durationMs);
  };

  const toneFor = (id: string): FlashTone | null =>
    flash?.id === id ? flash.tone : null;

  return { run, toneFor };
}
