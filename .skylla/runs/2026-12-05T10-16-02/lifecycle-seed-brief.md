# Local seed: a lifecycle scenario set

You are extending the local development seed of the Circadium Java server so that a freshly seeded account shows every item-lifecycle feature of the web app on first load. The user will click through them once, on a local pre-built app, to sign the feature off. A seed that is subtly wrong makes a working feature look broken, so correctness of the data matters more than volume.

## Where things are

- The seed: `server/src/main/java/app/circadium/seed/DemoSeeder.java` (about 14 KB; `@Profile("local")`, on only when `circadium.seed.enabled=true`). It wipes and re-creates the admin account's data (`admin@circadium.app` / `password`) with JdbcTemplate inserts. Read it whole first and follow its conventions (helper methods, id style, dates relative to "now").
- Schema: `server/src/main/resources/db/migration/` (`V1__baseline.sql` plus later files; `V5__planner_lifecycle.sql` adds the lifecycle columns). Read `server/CLAUDE.md` section "Calendar data", bullet "Planner lifecycle columns".
- The rules the data must obey (TypeScript, read-only for you):
  - `client/shared/src/domain/plannerLifecycle.ts` (transitions: what each one stamps and on which rows) and `plannerLifecycleConstants.ts` (park prompt after 3 postpones, Agenda window 3 days, catch-up from 5 older items, Trash retention 30 days).
  - `client/shared/src/domain/lifecycleCompletion.ts` (the archive rule and the load sweep).
  - `client/web/app/(protected)/dashboard/_data/buildUncompletedItems.ts`, `buildLifecycleBar.ts`, `buildCatchUpQueue.ts`, `dropDecision.ts` (what the dashboard shows and from which rows and events).
  - `client/web/hooks/useTrashPurgeOnLoad.ts`, `useArchiveSweepOnLoad.ts` (what runs at load and would change your seeded rows).
  - `client/web/app/(protected)/library/_lib/lifecycleRows.ts` (the Paused / Parking Lot / Archive / Trash views).
- Do NOT read `client/web/CLAUDE.md` whole (about 225 KB). If you need it, Grep for "### Item lifecycle" and Read that section by offset.

## What the seeded account must show on first load

Keep the existing demo data working (the active goals, templates, categories, locations). Add, with clear human titles that say what each item is for (for example "Paused: reminder due today"), so the user can find them:

1. **Paused, reminder due:** a root goal with steps, PAUSED, `pausedRemindAt` today or yesterday, so the dashboard's bar offers Resume / remind later / Park it.
2. **Paused, no reminder:** a PAUSED task with no reminder date (appears only in the library's Paused view and on its item page).
3. **Parked:** a PARKED goal with steps.
4. **Archived as completed:** a goal with every step completed, ARCHIVED with `archivedReason` COMPLETED, its completed work in the past so it shows as past tiles. Check the load sweep and the completion coupling leave it as it is.
5. **Archived as let go:** an ARCHIVED goal with `archivedReason` LET_GO and open steps.
6. **Trash, recent:** a trashed root goal with steps (one shared `trashedAt` across the batch).
7. **Trash, a single step:** one step trashed on its own under an otherwise ACTIVE goal (its own `trashedAt`; the goal keeps other live steps so it stays ready).
8. **Trash, about to expire:** a trashed task with `trashedAt` 29 days ago, so the user can see it is still there one day before the purge. Add nothing already past retention: the load purge would delete it before anyone saw it.
9. **Park prompt:** an ACTIVE root with `postponeCount` 3 and `parkPromptOptOut` false, so the bar asks whether to park it.
10. **Agenda's unanswered rows:** a few ACTIVE tasks whose placements ended within the last three days and were never answered, so the Agenda card shows them with Done / Postpone / Drop. Work out from `buildUncompletedItems.ts` exactly what makes a row appear (which stored events it reads, and whether a regeneration at load keeps or drops a past placement that only exists in the seed). If seeded past events do not survive the first regeneration, find the representation that does and say so in your report.
11. **Catch-up bar:** at least five further unanswered placements older than the Agenda window, so the bar offers Catch up. Read `buildLifecycleBar.ts` for the order of precedence: the bar says one thing at a time (catch-up, then the park prompt, then the paused reminder). Do not try to defeat that; say in the report which one shows first and what the user must answer to reach the next.
12. **A repeating item** with a recent unanswered occurrence, so Drop on it skips one period instead of trashing the item (see `dropDecision.ts`).

Every row of an item must carry the state its transition would have stamped: read `plannerLifecycle.ts` for which fields live on the root only, which rows a transition touches, and what `isReady` / `isTriaged` look like afterwards. Dates are computed from the moment the seeder runs, in the formats the existing columns use (ISO strings in TEXT for domain dates; check `DbTime` use for timestamp columns).

## Constraints

- Local profile only, behind the existing switch. No new configuration property unless the existing structure forces it. No schema change, no change outside `server/src/main/java/app/circadium/seed/` and its tests.
- If the seeder has no test today, add one integration test (Testcontainers, the pattern of the other `*IntegrationTest` classes in `server/src/test/java/app/circadium/`) that runs the seeder and asserts the lifecycle rows: one assertion per scenario above on the columns that define it.
- No emojis. Comments explain why, never what, and never mention plans or steps of a roadmap. Spell out "category".

## Checks

From `server/` in your worktree: `.\mvnw.cmd -q "-Dtest=<YourTestClass>" test` (PowerShell; needs Docker Desktop, which is running). Compile must be clean. Do not run the full `verify`.

Do NOT start the server against the shared local database, and do not touch the Docker container `circadium-postgres` or its volume: the orchestrator resets and seeds it.

## Finishing

- Small commits on your branch, one sentence-style message per change stating the new behaviour. No merge commits. Do not push. Do not check out another branch.
- Your report reaches the orchestrator truncated to its tail, so put the essentials LAST: the commits; the list of seeded items by title with the state each demonstrates; what makes the unanswered rows appear and whether they survive the first load; which bar message shows first; what you verified and how; what you could not verify.
