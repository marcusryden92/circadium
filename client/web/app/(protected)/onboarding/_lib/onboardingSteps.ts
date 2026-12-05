// The flow's steps in order. The index is persisted in StoredProgress, so a
// reorder needs a progress version bump and a mapping in migrateProgress.
export const STEP = {
  capture: 0,
  priorities: 1,
  assistant: 2,
  rhythm: 3,
  reveal: 4,
} as const;

export const TOTAL_STEPS = 5;

// Starring needs something to star: with an empty dump the priorities step is
// passed over in both directions.
export function nextStepIndex(current: number, hasJots: boolean): number {
  const next = Math.min(current + 1, TOTAL_STEPS - 1);
  return next === STEP.priorities && !hasJots ? next + 1 : next;
}

export function prevStepIndex(current: number, hasJots: boolean): number {
  const prev = Math.max(current - 1, 0);
  return prev === STEP.priorities && !hasJots ? prev - 1 : prev;
}

// Step order before the rebuild: Welcome(0) Roles(1) Locations(2) Week(3)
// BrainDump(4) AI(5). Anything before the AI step resumes on capture, where
// the persisted jots are waiting; the AI step resumes on the assistant.
export function stepIndexFromV4(v4Index: number): number {
  return v4Index >= 5 ? STEP.assistant : STEP.capture;
}
