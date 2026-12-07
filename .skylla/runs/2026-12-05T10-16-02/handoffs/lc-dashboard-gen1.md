# Handoff: lc-dashboard (S6), generation 1

## Goal
Build step S6 of the item lifecycle feature in the worktree `C:\Users\marcu\Desktop\circadium\.skylla\trees\lc-dashboard` (branch `skylla/lc-dashboard`). Scope: everything under `client/web/app/(protected)/dashboard` plus `handlePostponeTask` in `client/web/utils/calendarEventHandlers.ts`. Briefs live in `.skylla\runs\2026-12-05T10-16-02\` (`lifecycle-build-brief.md`, `lifecycle-wave2.md`, `lifecycle-scope-brief.md`). Do not edit `plannerLifecycle.ts`, `plannerLifecycleConstants.ts`, `bridgeInactive.ts`, `permanentDelete.ts`, `subtaskCompletion.ts`, `calendarThunks.ts`, `historyMessages.ts`, or anything under items or library.

## State: S6 is complete and committed, and was accepted by the reviewer
The worktree is clean. Nothing was pushed. Commits on top of `3fac93ec`:
- `861198be` plannerPromptAnswers helper + test (new shared file `client/shared/src/domain/plannerPromptAnswers.ts`: resetPostponeCount, optOutOfParkPrompt, setPausedRemindAt, remindDateFrom)
- `72db3104` handlePostponeTask also calls postponeItem; the tile is filtered from the live calendar array (functional updater)
- `e8985e26` buildUncompletedItems returns `{recent, older}` (window = AGENDA_UNCOMPLETED_WINDOW_DAYS, `daysAgo <= window` is recent); goalTitle on rows; uncompletedAgeLabel ("today", "3d ago"); buildCatchUpQueue / catchUpPosition
- `43253a15` buildLifecycleBar (catch-up, park prompt, paused reminder in that order) + LifecycleBar component and css
- `b25eff41` buildPriorityGoals filters isActive and counts active rows only
- `54319a76` AgendaCard bar, Drop button on UncompletedItemRow, CatchUpOverlay (Radix Dialog portaled to the shell target on desktop, BottomSheet on phones), hook and DashboardClient wiring
- `67aebddb` Drop on an occurrence of a repeating item skips only that period (decideDrop in `_data/dropDecision.ts`, then applyOccurrenceDelete on the repeating root); other rows go to Trash

## Decisions
- New shared helper file allowed (new file next to plannerLifecycle, not an edit of it).
- Catch-up overlay fixes its queue of row ids at open; the counter total stays stable.
- Estimate: 5 seconds per card for "about a minute to clear".
- Complete on an occurrence row logs to the occurrence log; "Not yet" counts postponeItem on the structural root. Both unchanged and judged correct.

## Verified
`pnpm --filter web type-check`, the shared package's type-check (before the last commit, which touched only web files), eslint on the dashboard and its tests, `jest __tests__/dashboard` (8 suites, 50 tests), and the shared jest test for plannerPromptAnswers (9 tests).

## Not verified
- Nothing was opened in a browser: the bar in the light and dark themes, the desktop overlay in the shell canvas, the phone bottom sheet, and Drop button layout on mobile.
- No end-to-end run against the store or engine regeneration.
- Whether a skipped period actually disappears from the Agenda after a regen (read from `enumerateRecurrencePeriods`, not run).
- eslint ignores files under `client/shared`, so the new shared helper and its test were not linted.

## Known caveats to report to the orchestrator
- Commit `e8985e26` changes the builder return shape before the hook is updated in `54319a76`, so intermediate commits are not each type-clean; the final state is.
- `archiveOnCompletion` and `reactivateOnUncompletion` are not wired anywhere yet (the calendarThunks owner's job), so the catch-up Done and row Complete do not auto-archive a goal until that lands.
- `handlePostponeTask` keeps its `calendar` parameter only as a presence check, because EventContent (S4's file) calls it.

## Next steps
None required for S6. If asked: cherry-pick the seven commits above onto the integration branch, and do a manual browser pass on the items listed under Not verified. Final reply convention: end with `===TASK_DONE===`.
