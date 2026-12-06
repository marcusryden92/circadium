# Handoff: lc-dashboard (S6), generation 2

## Goal
Build step S6 of the item lifecycle feature in the worktree `C:\Users\marcu\Desktop\circadium\.skylla\trees\lc-dashboard` (branch `skylla/lc-dashboard`). Scope: everything under `client/web/app/(protected)/dashboard` plus `handlePostponeTask` in `client/web/utils/calendarEventHandlers.ts`. Briefs are in `.skylla\runs\2026-12-05T10-16-02\` (`lifecycle-build-brief.md`, `lifecycle-wave2.md`, `lifecycle-scope-brief.md`). Do not edit `plannerLifecycle.ts`, `plannerLifecycleConstants.ts`, `bridgeInactive.ts`, `permanentDelete.ts`, `subtaskCompletion.ts`, `calendarThunks.ts`, `historyMessages.ts`, or anything under items or library.

## Current state
S6 is complete, committed, and accepted by the reviewer. The worktree is clean and nothing has been pushed. Gen2 made no changes; it only re-read the gen1 handoff and confirmed this state.

Commits on top of `3fac93ec`:
- `861198be` plannerPromptAnswers helper and test (new shared file `client/shared/src/domain/plannerPromptAnswers.ts`)
- `72db3104` handlePostponeTask also calls postponeItem; tile filtered from the live calendar array
- `e8985e26` buildUncompletedItems returns `{recent, older}`; goalTitle on rows; uncompletedAgeLabel; buildCatchUpQueue / catchUpPosition
- `43253a15` buildLifecycleBar (catch-up, park prompt, paused reminder in that order) plus LifecycleBar component and css
- `b25eff41` buildPriorityGoals filters isActive and counts active rows only
- `54319a76` AgendaCard bar, Drop button on UncompletedItemRow, CatchUpOverlay (Radix Dialog on desktop, BottomSheet on phones), hook and DashboardClient wiring
- `67aebddb` Drop on an occurrence of a repeating item skips only that period (decideDrop in `_data/dropDecision.ts`, then applyOccurrenceDelete on the repeating root); other rows go to Trash

## Decisions made
- A new shared helper file is allowed (new file next to plannerLifecycle, not an edit of it).
- The catch-up overlay fixes its queue of row ids at open, so the counter total stays stable.
- Estimate is 5 seconds per card for "about a minute to clear".
- Complete on an occurrence row logs to the occurrence log. "Not yet" counts postponeItem on the structural root. Both judged correct.

## Verified
- `pnpm --filter web type-check`
- Shared package type-check (run before the last commit, which touched only web files)
- eslint on the dashboard and its tests
- `jest __tests__/dashboard` (8 suites, 50 tests)
- Shared jest test for plannerPromptAnswers (9 tests)

## Not verified
- No browser pass: lifecycle bar in light and dark themes, desktop overlay in the shell canvas, phone bottom sheet, Drop button layout on mobile.
- No end-to-end run against the store or engine regeneration.
- Whether a skipped period disappears from the Agenda after a regen (read from `enumerateRecurrencePeriods`, not run).
- eslint ignores `client/shared`, so the new shared helper and its test were not linted.

## Caveats for the orchestrator
- `e8985e26` changes the builder return shape before the hook is updated in `54319a76`, so intermediate commits are not each type-clean. The final state is.
- `archiveOnCompletion` and `reactivateOnUncompletion` are not wired anywhere yet (the calendarThunks owner's job). Catch-up Done and row Complete do not auto-archive a goal until that lands.
- `handlePostponeTask` keeps its `calendar` parameter only as a presence check, because EventContent (S4's file) calls it.

## Next steps
1. None required for S6.
2. If asked, cherry-pick the seven commits above onto the integration branch.
3. If asked, do a manual browser pass on the items under Not verified.
4. Final reply convention: end with `===TASK_DONE===`.
