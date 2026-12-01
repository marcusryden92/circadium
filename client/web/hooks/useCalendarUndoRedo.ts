"use client";

import { useCallback, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import type { AppDispatch, RootState } from "@/redux/store";
import {
  undoCalendarState,
  redoCalendarState,
} from "@/redux/thunks/calendarThunks";

// Undo/redo over the source arrays, plus the global keyboard shortcut for it.
export function useCalendarUndoRedo(
  dispatch: AppDispatch,
  isCalendarLoaded: boolean,
) {
  // Lengths, not the stacks — the caller re-renders only when availability
  // flips or the stack depth changes, never on the snapshot contents.
  const canUndo = useSelector(
    (state: RootState) => state.calendarSource.past.length > 0,
  );
  const canRedo = useSelector(
    (state: RootState) => state.calendarSource.future.length > 0,
  );

  const undoCalendar = useCallback(() => {
    void dispatch(undoCalendarState());
  }, [dispatch]);
  const redoCalendar = useCallback(() => {
    void dispatch(redoCalendarState());
  }, [dispatch]);

  // Mirrored into refs so the keydown listener reads fresh values without
  // re-registering per stack change.
  const canUndoRef = useRef(canUndo);
  canUndoRef.current = canUndo;
  const canRedoRef = useRef(canRedo);
  canRedoRef.current = canRedo;
  const isCalendarLoadedRef = useRef(isCalendarLoaded);
  isCalendarLoadedRef.current = isCalendarLoaded;

  // mod+Z / mod+shift+Z (+ ctrl+Y) — the SearchContext/AssistantContext
  // window-listener pattern. Skipped inside editable targets so native text
  // undo wins; preventDefault only when a step is actually available. The
  // onboarding overlay stops propagation of these in capture phase while
  // visible, so mid-onboarding undo can't fire.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      const isUndo = key === "z" && !e.shiftKey;
      const isRedo = (key === "z" && e.shiftKey) || key === "y";
      if (!isUndo && !isRedo) return;
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (
        target &&
        (target.closest("input, textarea, select") || target.isContentEditable)
      ) {
        return;
      }
      if (!isCalendarLoadedRef.current) return;
      if (isUndo && canUndoRef.current) {
        e.preventDefault();
        void dispatch(undoCalendarState());
      } else if (isRedo && canRedoRef.current) {
        e.preventDefault();
        void dispatch(redoCalendarState());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch]);

  return { undoCalendar, redoCalendar, canUndo, canRedo };
}
