# Orchestrator handoff (gen 1 -> gen 2)

Written 2026-12-04, about 15:30 local. Repo: `C:\Users\marcu\Desktop\circadium`,
branch `refactor/function-cleanup` (never check out `main`; nothing has been
pushed and nothing should be pushed unless the user asks).

## The user's task

The user (Marcus) deduplicated `client/web/utils` by hand and recorded the
helpers in `_notes/utils-dedup-inventory.md`. He asked for the same sweep over
`client/web/app`: inventory every function, find duplicates against the
inventory and between pages/components, merge duplicates into shared helpers,
and mark bloated pages/components whose functions belong in `_utils`,
`_hooks` or a sibling logic file. Later he said the bloat moves should also be
carried out ("everything needs to be done eventually"), answered 19 behavior
questions in `_notes/app-dedup/answers.md`, approved a follow-up bug-fix
package, and finally said: "Fix the last few bugs yourself. Use your best
judgment."

## State: essentially finished, one commit outstanding

Everything planned is landed and verified. The only open work is committing
my own last batch of fixes, which is written, type-checked, and uncommitted in
the main checkout while the full check suite runs.

### Landed (35 commits on top of `1159f487`, HEAD `77fe304c`)

- Phase 1, inventory: 13 chunk inventories and a verified
  `_notes/app-dedup/findings.md` (sections A-E; untracked on purpose, the
  user decides whether to commit `_notes/app-dedup/`).
- Phase 2, merges, all from findings.md section E:
  - 8 mechanical packages (E1, E2, E3, E4, E5a, E5b, E6, E14) plus my own
    `isAdminSession` move.
  - 10 decision packages (E7, E8, E9, E10, E11, E12, E13a, E13b, E13c, E15)
    using the owner's answers (worker-facing copy: `decisions.md` in this run
    folder).
  - 12 per-route splits (E16a-E16l).
  - 1 bug-fix package (seven fixes from findings section D), commit
    `27a20c62`.
  - Docs commits `982b64ef`, `57c29770`, `77fe304c` keep
    `client/web/CLAUDE.md` and `_notes/utils-dedup-inventory.md` in line.
- Last full verified state: HEAD `27a20c62` code (docs-only commit after it):
  web lint + type-check + tests pass (102 suites, 956 tests); shared lint +
  type-check + tests pass (96 suites, 760 tests).

### Uncommitted in the main checkout (my own fixes, "use your best judgment")

Do NOT discard these. They are the user's last request.

1. Week step preview count: `workWindowSpans` exported from
   `client/web/app/(protected)/onboarding/_lib/workCategory.ts`
   (`buildWorkWindows` now maps over it); `WeekStep.tsx` counts work blocks
   with it, so an overnight shift counts as the two saved windows. Three new
   tests in `client/web/__tests__/onboarding/onboardingHelpers.test.ts`.
2. `onboarding/_components/LocationRows.tsx`: the session-token backfill
   skips rows with a `createdId` (existing locations never search again), so
   no extra `onChange`.
3. Theme-blind fallback color: `PriorityGoalsCard.tsx`, `HabitsClient.tsx`,
   `BucketModal.tsx`, `HabitCard.tsx` now use `useCategoryColorResolver()`
   from `@/components/ui/useResolvedCategoryColor` instead of calling
   `categoryColor({ color })` without a theme.
4. Cross-route imports: `useOccurrenceCompletion.ts` moved (git mv) from
   `items/[id]/_components/RecurringCompletion/` to `client/web/hooks/`,
   three importers repointed; `TriageType` now defined in
   `client/shared/src/domain/plannerFactory.ts`, importers in capture and
   onboarding repointed, the local definition in `capture/_constants.ts`
   removed.
5. Docs: `client/web/CLAUDE.md` (new `useOccurrenceCompletion` line in the
   hooks list) and `_notes/utils-dedup-inventory.md` (the hook, `TriageType`,
   `workWindowSpans`).

Deliberately NOT changed: the admin feedback page's name/email fallback order
(list shows name first, impersonation label shows email first; judged
intentional and told the user so).

Checks on these fixes so far: `tsc --noEmit` and
`tsc -p tsconfig.test.json --noEmit` in `client/web` and `tsc --noEmit` in
`client/shared` are clean. The full suite was started in the background (task
`b95kvgx4e`); it writes logs to Git Bash `/tmp/last-web-lint.log`,
`/tmp/last-web-test.log`, `/tmp/last-shared-lint.log`,
`/tmp/last-shared-tc.log`, `/tmp/last-shared-test.log`. A new session will not
receive that task's notification, so check the logs or simply re-run.

## Concrete next steps

1. `git status --short` in the repo; confirm the uncommitted set matches the
   list above (20 modified files plus one rename; ignore
   `.claude/worktrees/agent-a452682d66577ffd4`, which predates this run, and
   `.skylla/`).
2. Verify the full suite on the working tree, from `client/`:
   `pnpm --filter web lint`, `pnpm --filter web test`,
   `pnpm --filter "./shared" lint`, `pnpm --filter "./shared" type-check`,
   `pnpm --filter "./shared" test`. Run them one after another in the
   background (the machine is small; each run takes about 5 minutes when
   nothing else is running). Check with
   `tasklist //FI "IMAGENAME eq node.exe"` that an earlier run is not still
   going before starting another.
3. If green, make ONE commit of exactly those files (not `.skylla/`, not
   `_notes/app-dedup/`). Branch style: the subject is a plain sentence
   stating the resulting state, body wrapped at about 72 characters, ending
   with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. Suggested
   subject: "The onboarding week count, location rows and fallback colors
   follow the saved data and the theme" with a body naming the five items
   above. Use `git add` with explicit paths, including both sides of the
   rename.
4. Report to the user: what the commit contains, the final check numbers,
   the item deliberately left (admin name/email order), and the standing
   reminders below. Then emit `@@DONE`.

## Standing reminders for the final report

- Nothing was ever run in a browser. Manual pass still needed, in this
  order: graph and mindmap canvases; calendar move/resize/delete;
  drag-reorder (queues rail, queue members, onboarding roles, categories
  tree); connecting and disconnecting a real Google and Microsoft calendar
  account; onboarding for a brand-new account; the subtask drawer,
  item-detail side cards and goal picker; the two-factor toggle.
- `_notes/app-dedup/` (13 inventories, `findings.md`, `answers.md`) is
  untracked; the user has been told and has not said whether to commit it.
- Leftover folders `.skylla/trees/d-bug-fixes` and
  `.skylla/trees/e15-window-spans` (and a stray `du.exe.stackdump`) could not
  be deleted while sessions held them; they are untracked and safe to remove
  (`cmd /c rmdir /s /q <path>` works where `rm -rf` stalls).
- No worker worktrees or `skylla/*` branches remain in git.

## Workers (all finished and killed; none running)

Inventory phase (Opus, read-only): first attempt `inv-items`, `inv-graph`,
`inv-schedule`, `inv-entities`, `inv-flows`, `inv-settings` were killed at
start (context overflow); second attempt `inv-items-a`, `inv-items-b`,
`inv-graph`, `inv-mindmap`, `inv-calendar`, `inv-dashboard`,
`inv-categories`, `inv-locations`, `inv-library`, `inv-onboarding`,
`inv-tutorials`, `inv-settings`, `inv-misc` each wrote
`_notes/app-dedup/<chunk>.md`; `compare` (Opus) wrote `findings.md`.

Merge phase (each in a worktree, landed by cherry-pick, then killed):

| worker | model | package | landed as |
|---|---|---|---|
| e1-ui-hooks | sonnet | E1 shared UI hooks | 7fb2b44b |
| e3-drag | sonnet | E3 drag primitives | 8a47ccc2 |
| e5a-precedence-queue | sonnet | E5a precedence and queue helpers | d3ecdfe5 |
| e6-canvas-zoom | sonnet | E6 zoom kit | 5649b929 |
| e14-calendar-grid | sonnet | E14 calendar grid and edit routing | dac6492f |
| e5b-row-factories | opus | E5b row factories | db24a004 |
| e2-small-utils | sonnet | E2 small utils | 832a03f3 |
| e4-date-weekday | sonnet | E4 date and weekday formatting | c716b4d8 |
| docs-follow | sonnet | docs | 982b64ef |
| e9-engine-console | sonnet | E9 | b7a0c096 |
| e13b-item-readiness | sonnet | E13b | 8817f50d |
| e12-server-actions | opus | E12 | 965d1c23 |
| e13c-sidecards | sonnet | E13c | 00f2c2bc |
| e15-window-spans | sonnet | E15 | b8afef5b |
| e10-pickers | sonnet | E10 | a4655e4f |
| e11-category-completion | sonnet | E11 | 72ec5300 |
| e8-locations | sonnet | E8 | e8cdfc42 |
| e16c-mindmap | sonnet | E16c | e56ad971 |
| e13a-subtask-editor | sonnet | E13a | b36164fa |
| e16a-graph | opus | E16a | 629b60ee |
| e16b-library | sonnet | E16b (sent back once) | ee6f68e1 |
| e7-theme-forms | opus | E7 | d66bee82 |
| e16g-queues | sonnet | E16g | 68483a34 |
| e16e-capture | sonnet | E16e | bd408ebc |
| e16f-categories | sonnet | E16f | 87e45521 |
| e16j-habits | sonnet | E16j | f4ac17bc |
| e16i-onboarding | sonnet | E16i | ddcdd348 |
| e16d-integrations | opus | E16d | a0061258 |
| e16h-admin-inspector | sonnet | E16h | fa7df5c2 |
| e16k-dependency-picker | sonnet | E16k | 1447e61e |
| e16l-leftovers | sonnet | E16l + D audit | d6bec2f3 |
| docs-follow-2 | sonnet | docs | 57c29770 |
| d-bug-fixes | sonnet | seven D bugs | 27a20c62 |

My own commits: `47496703` (isAdminSession), `77fe304c` (docs for the
bug-fix package), plus the pending one above.

## Budget

The user set no budget limit. Worker cost reporting was unreliable (most
reports showed $0.00). The few that reported: compare $8.94, e12 $4.41,
e16l $2.63, docs-follow-2 $1.79, e15 $1.25, e13c $1.09, e16b $0.88,
e13b $0.79. Plan estimates given to the user totalled roughly 10 (inventory)
+ 30 (mechanical) + 3 (docs) + 100 (decisions and splits) + 4 (bug fixes).
The governor flagged plan usage as high twice. No further spawns are needed.

## How this user and this harness behave (learned this run)

- The user approves plans from the dashboard and reads final summaries; lead
  with the state, keep it plain, list what was not verified.
- `client/web/CLAUDE.md` is 213 KB: never tell a worker to read it, and do
  not read it whole yourself; grep and narrow reads only.
- The machine is small: at most three code workers at once; workers run only
  `tsc`, eslint on changed files and related tests; the orchestrator runs the
  full suite once per wave. After killing a worker, check for orphaned node
  processes under its `.skylla/trees/<name>` path.
- Put `@@KILL` at the end of a reply; kills written between tool calls often
  do not register. "Still alive" notices arriving after a kill are usually
  lagging.
- Worker reports arrive truncated to their tail; ask for a file in this run
  folder when a full table is needed.
- Project rules: no emojis; comments explain why, not what changed; no plan
  or package references in code; no summary/changelog markdown files in the
  repo; spell out "category"; the surface is "Locations", never "Places".
- Brief files in this folder: `inventory-brief.md`, `compare-brief.md`,
  `merge-brief.md`, `decisions.md`, `d-bugs-audit.md`.

The remaining work (verify, one commit, final report) does not need a
stronger model.

NEXT_MODEL: fable
