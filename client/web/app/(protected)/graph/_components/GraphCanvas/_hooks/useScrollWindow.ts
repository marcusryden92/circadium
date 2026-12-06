import { useEffect, useState, type RefObject } from "react";

// The scroller's visible window: its height, and the horizontal range the
// hour ticks are built for.
export function useScrollWindow(scrollerRef: RefObject<HTMLDivElement | null>) {
  const [viewportHeight, setViewportHeight] = useState(0);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() =>
      setViewportHeight(el.clientHeight),
    );
    observer.observe(el);
    setViewportHeight(el.clientHeight);
    return () => observer.disconnect();
  }, []);

  // Viewport window for hour ticks, quantized so scrolling rarely changes it.
  const [tickWindow, setTickWindow] = useState<{
    start: number;
    end: number;
  } | null>(null);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      const start = Math.max(
        0,
        Math.floor((el.scrollLeft - 2000) / 1000) * 1000,
      );
      const end =
        Math.ceil((el.scrollLeft + el.clientWidth + 2000) / 1000) * 1000;
      setTickWindow((prev) =>
        prev && prev.start === start && prev.end === end
          ? prev
          : { start, end },
      );
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    return () => el.removeEventListener("scroll", update);
  }, []);

  return { viewportHeight, tickWindow };
}
