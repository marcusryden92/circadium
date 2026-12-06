# Brief: who can be paused (worker pause-rule)

You work directly in the main checkout `C:\Users\marcu\Desktop\circadium` on branch `feature/server` (no worktree). The tree already holds uncommitted changes from the orchestrator (dashboard bar, catch-up dialog, library Trash view, calendar header CSS, `DemoSeeder.java` title renames): build on them, never revert or reformat them. Do NOT commit, push, stash, or switch branches; leave your work uncommitted for review. Run pnpm from `client/`.

Do NOT read `client/web/CLAUDE.md` whole (213 KB). Grep it for "### Item lifecycle" and read only that section.

## The rule

Paused and Parked were the same thing with different names. From now on:

- **Pause** is allowed only on an ACTIVE root that is either
  (a) a goal with at least one completed step that is not itself complete (`subtreeHasCompletedWork` in `client/shared/src/domain/plannerStatus.ts`, `plannerIsCompleted` in `plannerCompletion.ts`), or
  (b) a repeating item: a root whose `recurrence` parses, flexible on tasks/goals or fixed on plans (`client/shared/src/domain/planRecurrence.ts`).
- Everything else can only be parked. An item that is already paused stays paused and can be resumed, parked, archived or trashed exactly as today.
- One rule in one place: a `canPause(planner, rootId)` predicate in `client/shared/src/domain/plannerLifecycle.ts`, enforced inside `pauseItem` (the array is returned unchanged when not allowed) and read by the UI. Mind import cycles between `plannerLifecycle.ts` and `plannerStatus.ts`.

Nothing else about pausing changes: no new stored fields, no change to habit statistics, the dashboard bar, the catch-up overlay, the library views or the assistant.

## Work

1. Domain: `canPause` + the `pauseItem` guard, with tests in `client/shared/src/__tests__/domain/plannerLifecycle.test.ts` (started goal yes; untouched goal no; finished goal no; plain task no; repeating task, goal and plan yes; a step is never pausable on its own).
2. Item detail `client/web/app/(protected)/items/[id]/_components/LifecycleControls/LifecycleControls.tsx` (and `_hooks/useLifecycleActions.ts` if needed): the Pause button and its reminder offer are rendered only when `canPause`. Park and Archive are unchanged. Check every other caller of `pauseItem` (`grep -rn "pauseItem" client`).
3. Existing tests that pause a plain task or an untouched goal must switch to an eligible item rather than weaken the assertion: at least `client/web/__tests__/lifecycle/lifecyclePiecesFit.test.ts`, `client/web/__tests__/items/itemLifecycle.test.ts`, `client/shared/src/__tests__/state/lifecyclePruning.test.ts`, and whatever else fails. Fixtures that only set `lifecycleState: "PAUSED"` on a row directly need no change.
4. Docs: in `client/web/CLAUDE.md`, the "Item lifecycle" section only: say who can be paused, in the sentences that describe Pause (the intro or "Other surfaces" bullet). In-place edits, no new section.
5. Local seed, `server/src/main/java/app/circadium/seed/DemoSeeder.java` (`seedLifecycleScenarios`) and `server/src/test/java/app/circadium/seed/DemoSeederIntegrationTest.java`:
   - `seed-lc-paused-reminder` "Declutter the attic" (PAUSED goal, reminder today) must be a genuinely started goal: steps with at least one completed and at least one open.
   - `seed-lc-paused-plain` is a paused plain task ("Sort the photo archive"), which the rule now forbids. Keep the id, make it a paused repeating task with an ordinary name (for example "Go for a morning run", daily), no reminder.
   - Titles stay ordinary item names, never labels describing the scenario.
   - Known seed defect to fix: in the web calendar the seeded data draws one solid green block over the whole of Tuesday of the seed week (from before 05:00 to past 14:00, seeded Dec 5/6 2026, so Tuesday Dec 1). Most likely a seeded completed item whose completed start and end are far apart. Find the row and give it a normal length. A seeded database is running in the container `circadium-postgres` (db `circadium_dev`, port 5433) and may be queried read-only to find it.

## Verify

- `pnpm --filter web lint`, then the full jest suites: `pnpm --filter web exec jest --silent` and the shared package's test script. Prettier is not installed; do not try to run it.
- From `server/`: `./mvnw.cmd -q test -Dtest=DemoSeederIntegrationTest` (Testcontainers; Docker Desktop is running).
- Report the real results.

## Rules

- No emojis. Comments explain why, never what, and never mention plans, steps or this brief. No summary or notes markdown files. Spell out "category".
- Never write back a filtered planner read (see the "Hiding" bullet of the lifecycle section).
- A web app (port 3000) and the API (port 8080) are running for the user from this checkout as pre-built processes. Do not stop them, do not run `next build`, a dev server or `spring-boot:run`, and do not write to the running database.

## Report

When done: the files you changed, the lint and test result lines, which seed row caused the Tuesday block and how you fixed it, and anything you decided that the brief did not settle.
