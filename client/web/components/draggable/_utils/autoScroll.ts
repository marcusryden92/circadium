// Edge auto-scroll shared by the grip-initiated drag hooks: within
// AUTO_SCROLL_EDGE_PX of the scroll container's top or bottom, the list
// scrolls faster the closer the pointer sits to the edge.
export const AUTO_SCROLL_EDGE_PX = 48;
const AUTO_SCROLL_MAX_STEP_PX = 14;

export function getScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node) {
    const { overflowY } = window.getComputedStyle(node);
    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      node.scrollHeight > node.clientHeight
    )
      return node;
    node = node.parentElement;
  }
  return document.scrollingElement as HTMLElement | null;
}

export function speedForDistance(distance: number): number {
  const clamped = Math.min(Math.max(distance, 0), AUTO_SCROLL_EDGE_PX);
  return Math.ceil(
    (1 - clamped / AUTO_SCROLL_EDGE_PX) * AUTO_SCROLL_MAX_STEP_PX,
  );
}
