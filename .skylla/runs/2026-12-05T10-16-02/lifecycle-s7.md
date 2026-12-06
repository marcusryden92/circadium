# Item lifecycle: step S7 (assistant, habits, integration, docs)

Read the build brief (`lifecycle-build-brief.md`) and the rules in `lifecycle-wave2.md` first (same folder; the file-ownership table there no longer applies: steps S1 to S6 are all landed on your base branch and you are the only worker). The S3 audit (`lc-engine-audit.md`) lists lines marked LATER S7.

## What is on your base branch

Everything through S6: the lifecycle fields, `plannerLifecycle.ts`, the engine boundary and bridging, active-only `usePlanner` with `useAllPlanner`, the central completion and archive coupling in the calendar thunk (`domain/lifecycleCompletion.ts`), item detail controls, Delete as Trash, the four library views with Delete permanently and the purge at load (`client/web/hooks/useTrashPurgeOnLoad.ts`), and the dashboard bar, Drop and catch-up overlay.

## Deliver

### 1. AI assistant draft layer (the high-stakes part)
- The assistant keeps seeing ACTIVE items only, and its prompt and tool descriptions never mention the lifecycle.
- Its deletes go to Trash: a root or node the assistant deletes (delete_items, a propose_goals deletedGoalIds entry, a retained goal's tree that drops a node) is trashed with `trashItem`, never hard-deleted. The review pane's wording for a delete stays as it is.
- Close the two gaps S3 left: (a) when the save restamps a retained goal's sibling order, a hidden step under that goal keeps a sort key that still places it where it was relative to its visible neighbours; (b) when the save re-mints a parent's id, or replaces a subtree, hidden rows under it are never hard-deleted: they follow their parent where one survives, and otherwise go to Trash with it.
- Rows the assistant creates start ACTIVE through the row factory; a retained row keeps all six lifecycle fields (spread-preserve). Check every place the draft apply builds a row from scratch.
- Queue, dependency, detour and habit references to hidden items survive a save untouched (S3 did the minimal version in `client/shared/src/draft/hiddenScope.ts` and `AIDraftModal`; verify and tighten).
- Tests: a save with hidden items present changes nothing about them (rows identical by reference, queue slots, edges, habit links); an assistant delete is restorable from Trash; the two gaps above.

### 2. Habit statistics
- A paused, parked, archived or trashed repeating item is skipped in habit statistics from now on: periods while it is non-active are not counted as missed, and it is not offered or shown as an active tracked item. Do not backfill by timestamps. Tracked-item links are kept, so restoring the item brings its statistics back. Tests.

### 3. Integration loose ends from the parallel steps
- Undo labels: the library (`library/_lib/lifecycleHistoryLabels.ts`) and the dashboard use their own or generic labels. Point every lifecycle action at the labels in `client/shared/src/domain/historyMessages.ts` and delete the duplicates.
- Opening a trashed single step from the library Trash view goes to `/items/{stepId}`. Check what item detail does with a step id and make that link land on something sensible (the step shown under its goal, read-only, with Restore), using the app's existing deep-link shape for steps if there is one.
- Goals completed before this feature existed stay active, because the central coupling only archives a goal touched by a write. Add a load-time sweep beside the purge hook, with the same guards (once per load, after hydration, never during inspection, writes nothing when nothing qualifies): every ACTIVE root goal that is complete with every step answered is archived as COMPLETED through `archiveOnCompletion`. A goal the user restored from the Archive is reopened by `restoreItem`, so the sweep must not catch it; test that.
- Dashboard copy: a paused reminder whose date has already passed must not say "until today"; say the date it was paused until.
- Check the pieces fit: pausing from item detail makes the reminder bar appear on its date; three postpones make the park bar appear; completing or dropping the last step of a goal from the dashboard archives it and it shows in the library Archive as done; Restore from each library view returns the item to every surface. Do this by reading the code paths and with tests at the pure and thunk level; say plainly what you could not exercise.

### 4. Docs
- `client/web/CLAUDE.md`: add a compact "Item lifecycle" subsection to the core domain model (states, the six fields, stamping rule, hiding rule and `usePlanner` versus `useAllPlanner`, bridging, archive rule, Trash, purge, the dashboard bar) and update the lines this feature made wrong (Planner field list, delete behaviour, dashboard, library smart views, directory map entries). Edit by targeted replacement; never read or rewrite the file whole (it is about 225 KB). Describe the code as it is: no history, no "new", no plan or step references.
- `server/CLAUDE.md`: the planner lifecycle columns and migration V5, in the style of the file.

## Limits

- Do not change `plannerLifecycle.ts`, `bridgeInactive.ts`, `permanentDelete.ts` or the engine boundary unless you find a bug; if you do, fix it in its own commit with a test and say so at the end of your report.
- Same conventions, checks and finishing rules as the build brief: targeted type-checks, eslint on changed files, related tests only; small sentence-style commits; no push; essentials last in the report.
