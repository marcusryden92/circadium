import { useEffect, useRef } from "react";
import { dragBox } from "@/components/tasks/lumenTasks.css";

interface FloatingDragPillProps {
  // The text to show; null keeps the last one so the pill keeps its text
  // through the fade-out after a drop.
  label: string | null;
  visible: boolean;
}

// Floating title pill that follows the pointer. Mounted permanently so the
// pointer position is already current when a drag starts; pointermove (not
// mousemove) so the pill also follows touch drags.
export function FloatingDragPill({ label, visible }: FloatingDragPillProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const frameRef = useRef<number | null>(null);

  const shownLabel = useRef("");
  if (label !== null) shownLabel.current = label;

  useEffect(() => {
    function handlePointerMove(e: PointerEvent) {
      pointerRef.current = { x: e.clientX, y: e.clientY };
    }

    document.addEventListener("pointermove", handlePointerMove);

    function frame() {
      if (boxRef.current) {
        const { offsetWidth, offsetHeight } = boxRef.current;
        const style = boxRef.current.style;
        style.top = `${pointerRef.current.y - offsetHeight * 0.7}px`;
        style.left = `${pointerRef.current.x - offsetWidth / 2}px`;
      }
      frameRef.current = requestAnimationFrame(frame);
    }

    frameRef.current = requestAnimationFrame(frame);

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      document.removeEventListener("pointermove", handlePointerMove);
    };
  }, []);

  return (
    <div
      ref={boxRef}
      className={dragBox}
      style={{ opacity: visible ? 0.85 : 0 }}
    >
      {shownLabel.current}
    </div>
  );
}
