import { useEffect, useState } from "react";
import {
  isChunkEventId,
  isCompletedSegmentEventId,
} from "@circadium/shared/domain/taskSplitting";

// A tile's completed state, with an override that bridges the gap between the
// optimistic click and the regen or sync confirming it. State seeded once from
// props would go stale when the event updates in place.
//
// The override resets when the instance starts rendering a different event (the
// drag mirror is keyed by position, not by event) and when the data confirms a
// change. A split task's slices need one more rule: chunk ids are ordinals the
// engine hands out afresh on every run, so once the run confirming a chunk's
// completion lands, the tile's id (its React key) can already name the next
// chunk, which would inherit the override. A slice's override therefore holds
// only while the calendar it was set on is still the one rendered.
export function useOptimisticCompletion(
  eventId: string,
  propsCompleted: boolean,
  calendar: unknown,
) {
  const isSplitSlice =
    isChunkEventId(eventId) || isCompletedSegmentEventId(eventId);
  const [optimistic, setOptimistic] = useState<{
    value: boolean;
    calendar: unknown;
  } | null>(null);

  useEffect(() => {
    setOptimistic(null);
  }, [eventId, propsCompleted]);

  const holds =
    optimistic !== null &&
    (!isSplitSlice || optimistic.calendar === calendar);
  const isCompleted = holds ? optimistic.value : propsCompleted;

  return {
    isCompleted,
    setOptimisticCompleted: (value: boolean) =>
      setOptimistic({ value, calendar }),
    clearOptimisticCompleted: () => setOptimistic(null),
  };
}
