// The flow's steps in order. The index is persisted in StoredProgress, so a
// reorder needs a progress version bump and a mapping in migrateProgress.
export const STEP = {
  capture: 0,
  priorities: 1,
  rhythm: 2,
  calendars: 3,
  assistant: 4,
  reveal: 5,
} as const;

export const TOTAL_STEPS = 6;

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

// Step order of progress version 6: capture(0) priorities(1) rhythm(2)
// assistant(3) reveal(4). The calendars step now sits before the assistant,
// so someone on the assistant or reveal step stays there.
export function stepIndexFromV6(v6Index: number): number {
  if (v6Index <= 2) return v6Index;
  return v6Index === 3 ? STEP.assistant : STEP.reveal;
}

// Step order of progress versions 5 and earlier: capture(0) priorities(1)
// assistant(2) rhythm(3) reveal(4). Someone stored at the assistant or the
// rhythm step resumes on the rhythm step: the rhythm answers now come first,
// and a stored assistant conversation reopens when they continue.
export function stepIndexFromV5(v5Index: number): number {
  switch (v5Index) {
    case 0:
      return STEP.capture;
    case 1:
      return STEP.priorities;
    case 2:
    case 3:
      return STEP.rhythm;
    default:
      return STEP.reveal;
  }
}

// Step order before the rebuild: Welcome(0) Roles(1) Locations(2) Week(3)
// BrainDump(4) AI(5). Anything before the AI step resumes on capture, where
// the persisted jots are waiting; the AI step resumes where the assistant
// step of the v5 order does.
export function stepIndexFromV4(v4Index: number): number {
  return v4Index >= 5 ? stepIndexFromV5(2) : STEP.capture;
}
