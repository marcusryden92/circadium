import { useEffect, type RefObject } from "react";

// The delay lets the dialog finish mounting and its own focus management run
// first, so the field keeps focus instead of losing it to the dialog root.
const FOCUS_DELAY_MS = 30;

export function useFocusOnOpen(
  open: boolean,
  inputRef: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS);
    return () => clearTimeout(t);
  }, [open, inputRef]);
}
