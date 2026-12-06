// True when a keyboard event's target is a text-entry surface (a field, or an
// element inside one, or contentEditable content), so a global shortcut should
// leave the key to the browser. Checks ancestors because the focused node can
// be a child of the real field.
export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.closest("input, textarea, select") !== null ||
    target.isContentEditable === true
  );
}
