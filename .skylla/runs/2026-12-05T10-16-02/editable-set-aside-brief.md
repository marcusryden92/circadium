# Brief: paused and parked items stay editable (worker editable-set-aside)

You work in your own git worktree of the Circadium monorepo (branch `skylla/editable-set-aside`), only under `client/`. Run pnpm from `client/` inside your worktree. Commit on your branch; do not push, do not merge, do not touch the main checkout at `C:\Users\marcu\Desktop\circadium` (the user runs a pre-built app from it on ports 3000 and 8080: never stop those processes, never run `next build`, a dev server or `spring-boot:run`).

Do NOT read `client/web/CLAUDE.md` whole (213 KB). Grep it for "### Item lifecycle" and read only that section (about 15 long lines); it is the map of everything below. Make your doc edit to that file your LAST step, because editing it attaches the whole file to your session.

## What the user wants

Today an item that is not ACTIVE opens as a read-only page: `ItemDetailLayout` (`client/web/app/(protected)/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx`) computes `live = isActive(item)`, and when not live it drops the tab bar and renders an inert overview with a "Resume it to make changes" note.

The user's words: "you still have to be able to go in and look at or rearrange sub items even if the goal is paused. You shouldn't have to schedule it to the calendar to look at it. Maybe you want to edit it but don't want to resume it just yet."

So:

- A **PAUSED or PARKED** item's page is fully usable: the tab bar (Overview, Subtasks, Schedule, Alerts), every field on the overview, and on Subtasks adding, editing (the EditDrawer), reordering, nesting, completing and deleting steps. One rule for both states, no per-state special cases.
- The item stays set aside: nothing about editing resumes it, schedules it, or shows it on any other surface. The header keeps Resume / Restore, the reminder bell and the ellipsis menu exactly as they are now (`_components/LifecycleControls/`, recently reworked: do not redesign it).
- **ARCHIVED and TRASHED** items stay read-only exactly as today (including a step trashed on its own).
- The same applies when the page shown is a step of a paused or parked goal.

## Why this is delicate

Non-active rows stay in the store but `usePlanner()` (`client/web/hooks/useCalendarData.ts`) returns active rows only; `useAllPlanner()` returns every row. The standing rule: **never write back a filtered read**. A write built from the active rows would drop the hidden ones, and the sync would then delete them on the server. That is the failure this task must not introduce.

- About eleven files under `client/web/app/(protected)/items/[id]/` call `usePlanner()` (`grep -rln "usePlanner()"` there), plus hooks they share. The page already has `itemViewRows(all, item)` in `_utils/itemLifecycle.ts` (the rows a non-active item's page reads: active rows plus the item's own tree in its state). Reads on the item page should come from one place of that kind; writes must be functions of the store's full array (`updatePlannerArray((prev) => ...)` on every row), or computed on the view and merged back with `withHiddenRows(all, next)` from `client/shared/src/domain/plannerLifecycle.ts`. Audit every write path reachable from the four tabs, including helpers in `client/shared/src/domain/` they call (goal-handlers, moveItem, plannerPatch, plannerBulkActions, addSubtask, deleteGoal, promote/demote).
- A row created under a paused or parked root must carry the root's lifecycle state (there is existing handling and a test, `client/shared/src/__tests__/domain/addSubtask.test.ts`; confirm it covers PARKED and every creation path the tabs offer).
- Completion and the lifecycle are coupled on every planner write (`coupleCompletionAndLifecycle`, `client/shared/src/domain/lifecycleCompletion.ts`): an ACTIVE goal that becomes complete moves to the Archive. Decide and test what completing the last open step of a paused or parked goal does. Expected: the goal's completion is re-derived as for any goal; it is not silently resumed. If the existing rule already archives it as COMPLETED, that is acceptable; state what happens in your report.
- Promote ("Promote to top level") and demote ("Nest under a goal") cross the root boundary: a promoted step of a paused goal must not become an active root by accident, and a paused item must not be nestable into an active goal in a way that leaves mixed states the rest of the app does not expect. If a move cannot be made safe simply, hide it on set-aside items and say so in the report.
- The Schedule and Alerts tabs of a set-aside item have nothing scheduled: they must render without errors and say so plainly (existing empty states are fine). The Connections card, dependency picker and readiness gate must not offer links that the validators would refuse or that only make sense for active items; legality checks already read the full order.
- The engine is unaffected: `applyLifecycleBoundary` already drops non-active rows. Do not change the engine.

## Tests and docs

- Add or extend tests that prove the data-loss case cannot happen: for each write path on the page, starting from a store with other hidden items (a different paused goal, a parked item, a trashed step), assert every untouched row survives by identity. The real-store harness in `client/web/__tests__/lifecycle/lifecyclePiecesFit.test.ts` is the model; `client/web/__tests__/items/itemLifecycle.test.ts` covers the view helpers.
- Update the "Item lifecycle" section of `client/web/CLAUDE.md` in place (the sentences describing the read-only page and "Other surfaces"), last.
- Verify with `pnpm --filter web lint` and the FULL jest suites of web and shared (`pnpm --filter web exec jest --silent`, and the shared package's test script). Prettier is not installed; do not try to run it. Report the real result lines.

## Rules

- No emojis. Comments explain why, never what, and never mention plans, steps or this brief. No summary or notes markdown files. Spell out "category". Styling is Vanilla Extract (`*.css.ts`) with theme tokens; a lint rule requires `space` tokens for spacing values.
- Small commits. Each message is one sentence stating the new behaviour (not "add/fix ...").

## Report

When done: the commits, the lint and test result lines, the list of write paths you audited and what you changed in each, what completing the last step of a paused goal does, any action you hid on set-aside items and why, and anything you decided that the brief did not settle.
