"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";

export type ListKeyboardNavOptions = {
  // Circular walk: ArrowDown on the last row lands on the first, ArrowUp on
  // the first lands on the last. Without it the walk clamps at the ends.
  wrap?: boolean;
  // 0 highlights the first row from the start and after every reset; null
  // leaves nothing highlighted until the first arrow key.
  initialIndex?: 0 | null;
};

// Arrow-key navigation for an inline list that lives next to its trigger
// input (a typeahead dropdown). ArrowDown / ArrowUp walk the items, Enter
// commits the highlighted one (or the first row if none is highlighted yet).
// The active index resets whenever the items array reference changes so a
// fresh search doesn't carry a stale highlight — pass a memoized array.
//
// Attach `containerRef` to the scrollable list element and set
// `data-knav-index={i}` on each row — the hook scrolls the active row into
// view when keyboard navigation moves the highlight past the visible bounds.
export function useListKeyboardNav<T>(
  items: T[],
  onSelect: (item: T) => void,
  { wrap = false, initialIndex = null }: ListKeyboardNavOptions = {},
): {
  activeIndex: number | null;
  setActiveIndex: (i: number | null) => void;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  containerRef: RefObject<HTMLDivElement | null>;
} {
  const [activeIndex, setActiveIndex] = useState<number | null>(initialIndex);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveIndex(initialIndex);
  }, [items, initialIndex]);

  useEffect(() => {
    if (activeIndex === null) return;
    const root = containerRef.current;
    if (!root) return;
    const el = root.querySelector<HTMLElement>(
      `[data-knav-index="${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (items.length === 0) return;
    const last = items.length - 1;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((cur) => {
        if (cur === null) return 0;
        if (wrap) return (cur + 1) % items.length;
        return Math.min(cur + 1, last);
      });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((cur) => {
        if (cur === null) return last;
        if (wrap) return (cur - 1 + items.length) % items.length;
        return Math.max(cur - 1, 0);
      });
    } else if (e.key === "Enter") {
      const target = activeIndex !== null ? items[activeIndex] : items[0];
      if (target !== undefined) {
        e.preventDefault();
        onSelect(target);
      }
    }
  };

  return { activeIndex, setActiveIndex, onKeyDown, containerRef };
}
