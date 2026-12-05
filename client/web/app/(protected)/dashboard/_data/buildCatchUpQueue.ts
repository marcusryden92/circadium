import type { UncompletedItem } from "./types";

// The cards of one catch-up session, fixed when the overlay opens so the
// counter ("7 of 30") keeps its total while answers remove rows from the
// live list. Most recently scheduled first, as the list is sorted.
export function buildCatchUpQueue(older: UncompletedItem[]): string[] {
  return older.map((row) => row.id);
}

export type CatchUpPosition = {
  current: UncompletedItem | null;
  // 1-based number of the card on screen, answered cards included.
  index: number;
  total: number;
};

// The card to show now: the first queued row still unanswered. A row that
// left the live list, however it left, counts as answered.
export function catchUpPosition(
  queue: string[],
  live: UncompletedItem[],
): CatchUpPosition {
  const liveById = new Map(live.map((row) => [row.id, row]));
  const total = queue.length;
  for (let i = 0; i < total; i++) {
    const row = liveById.get(queue[i]);
    if (row) return { current: row, index: i + 1, total };
  }
  return { current: null, index: total, total };
}
