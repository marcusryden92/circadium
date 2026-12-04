import type { KeyboardEvent } from "react";

// The keydown handler for a role="button" element that is not a native
// button: Enter and Space both activate it, and Space must not scroll.
export function activateOnEnterOrSpace(
  activate: () => void,
): (e: KeyboardEvent) => void {
  return (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      activate();
    }
  };
}
