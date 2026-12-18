# Orchestrator handoff (gen 2 -> gen 3)

Written 2026-12-06 by the outgoing SKYLLA orchestrator (claude-fable-5-2). Repo: `C:\Users\marcu\Desktop\circadium`, branch `feature/server`. Platform: Windows, PowerShell primary, Git Bash available. No python on this machine.

## State in one paragraph

No worker is alive, no plan is pending, no question from the user is unanswered. All feature work is finished and committed locally on `feature/server`; NOTHING from 2026-12-06 is pushed (see "Local commits"). The user has signed off on the item-lifecycle work and handed you the release and cleanup sequence below. Their words (2026-12-06): "When all that's done, write a handoff and pass to a new agent. It can do all the steps you mentioned including prod keys and merging." The steps they refer to are the seven listed under "Your job", which they had just read, including the notes on which ones I had said needed a go-ahead. Treat that sentence as the go-ahead for those seven steps as written. Anything outside them (a different branch name than the one below, deleting anything not listed, rewriting history, changing a prod value that already exists) is not covered: ask.

## The user's task, plan and progress

The run's overall task, in the user's sequence:

1. Onboarding calendar-import step with a future phone option. DONE, pushed (title "Connect external calendars").
2. Calendar OAuth redirect-URI fixes for Google and Microsoft on staging and prod. DONE.
3. A local pre-built try-out of the item lifecycle on a fresh Docker Postgres with a tailored seed, plus the UI feedback from the user's click-through. DONE, committed locally, not pushed (see "Local commits").
4. The release and cleanup sequence (push, prod env keys, merge to `main`, fresh `staging` branch, retire `feature/mobile`, delete `feature/server`, plan file). NOT STARTED. This is your job; see "Your job".
5. After that the user starts a fresh Skylla session for mobile themselves. Not yours.

## Workers in this generation

Every worker is finished and killed; none is alive. `git worktree list` shows only the main checkout and the old `feature/mobile` worktree. No `skylla/*` branches remain.

| Name | Model | Assignment | Status |
|---|---|---|---|
| `onboarding-calendars` | not recorded in my context (spawned before a context compaction) | The onboarding calendars step and shared Apple instructions | Done, landed, pushed, killed |
| `lifecycle-seed` | not recorded in my context | `DemoSeeder` lifecycle scenarios and their integration test | Done, landed (`17e2de92`, `728b1c24`), killed |
| `pause-rule` | sonnet | `canPause` rule, item-detail Pause visibility, tests, docs, seed fixes; worked in the main checkout | Done, reviewed, committed by me (`24b42431`, `22a44404`), killed |
| `editable-set-aside` | opus | Paused and parked items editable in place, in its own worktree | Done, reviewed, cherry-picked (six commits ending `6e797b36`), killed, worktree and branch removed |

Everything else in this generation (dashboard bar, catch-up dialog, Trash view, calendar header, item header, progress bars, Completed button, the OAuth controller change, the Microsoft app registrations) I did myself.

## Budget

The user set no budget limit, global or per worker. The dashboard reported `cost $0.00` on every worker report I received, so I have no real spend figure to pass on. Approved plan estimates in this generation: 0.8 (`pause-rule`) and 3.0 (`editable-set-aside`); earlier plans' estimates are not in my context. No plan is pending. The release sequence should need no workers, so no new `@@PLAN` unless you decide to spawn.

## The user and how to work with them

- One person (Marcus), prod's only user. Informal, quick, pushes back; wants plain answers and honest disagreement.
- Read the memory index (auto-loaded), especially `answer-before-resuming-work.md`, `poll-ci-directly.md` (no background watchers: poll CI and deploys with direct `gh` / `flyctl` calls), `never-checkout-main.md`, `staging-access.md`, `use-available-clis.md`, `prod-single-user.md`, `orchestrating-workers-in-circadium.md`, `state-scope-before-big-batches.md`.
- The user needs visible, prompt status. Long silent stretches got "Hello?" and "Status?". Say in a few words what you are doing before long operations, and answer a question before resuming work.
- Final reports: plain statements of what was verified and what was not.
- Commit style: one sentence stating the new behaviour, ending with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>` (use your own model's trailer if the session gives you one).
- Project rules (root `CLAUDE.md`): no emojis; comments explain why and never mention plans or steps; no summary / changelog markdown files in the repo; spell out "category"; "Locations" not "Places".
- Directives (`@@PLAN`, `@@SPAWN`, `@@KILL`, `@@DONE`) only work in the FINAL message of a turn. Verify a worker exists (`git worktree list`) before saying it is running.

## Local commits (not pushed)

`origin/feature/server` is at `759d684e`. Local HEAD is ahead by the following, oldest first:

1. `17e2de92`, `728b1c24`: local lifecycle seed + its integration test.
2. `24b42431`: seed items get ordinary names, paused examples are eligible ones, the all-day completed block is fixed.
3. `22a44404`: only a goal under way or a repeating item can be paused (`canPause`, enforced in `pauseItem`); the dashboard bar quotes item titles.
4. `52033d99`: dashboard bar pinned under the Agenda header, catch-up in the standard modal, Trash "Empty trash", calendar day-header left edge.
5. `645cdc74`: item header has one main button + ellipsis menu (Park, Archive, Delete), footer removed, flat green progress bars.
6. Six commits ending `6e797b36` (worker `editable-set-aside`, opus): a paused or parked item's page is fully editable without resuming; Archive and Trash stay read-only.
7. `c6c4d9b9` (HEAD, 13 commits ahead of origin in total): a completed item's main button reads "Completed", greyed and disabled. Checked on screen, lint clean; the jest suites were not rerun after this one-file change.

Check with `git log --oneline origin/feature/server..HEAD` and `git status --short`. Expected uncommitted leftovers, to leave alone until the step that uses them:
- ` M _notes/java-backend-steps/0.0a.java-backend-plan.md`: the note about the tag `archive/mobile-first-slice` (commit it in step 5).
- ` D .skylla/runs/2026-12-03T16-57-22/hosts/orch.meta.json` and the untracked `.skylla/runs/...` folders: run bookkeeping, not yours to commit.
- `?? .claude/worktrees/agent-a452682d66577ffd4`: the old `feature/mobile` worktree (removed in step 5).

Verified before handoff: `pnpm --filter web lint` clean; full web jest 1121 passing and shared jest 972 passing (run at `6e797b36`); `DemoSeederIntegrationTest` 15 passing (reported by the worker). NOT run: the full server suite (`./mvnw.cmd -q verify` from `server/`, needs Docker Desktop). CI will run it on push.

## Your job: the release and cleanup sequence

Do them in this order. Tell the user what you are about to do at each step and report the result; the go-ahead is already given (see the first paragraph).

1. **Push `feature/server`.** The commits touch `server/` (seed only, no migration), so `server-ci.yml` redeploys Fly `circadium-server-staging`, and Vercel `circadium-staging` rebuilds. Poll with `gh run list --branch feature/server --limit 5` / `gh run view <id>` and `flyctl status -a circadium-server-staging`. Confirm both green before going on.

2. **Reconcile prod env keys.** Read-only gap list first: compare key NAMES (never print values) between Fly staging and prod (`flyctl secrets list -a circadium-server-staging` vs `-a circadium-server`), Vercel staging and prod (`vercel env ls --scope circadium-team` in each linked project, or `vercel env ls production` / `preview`), GitHub Actions secrets (`gh secret list`), and what the code reads (`server/src/main/resources/application*.yml` / `@Value` / `System.getenv`, and `process.env.` / `NEXT_PUBLIC_` in `client/web`). Known gap: prod has no `ANTHROPIC_API_KEY` (the AI assistant proxy). Show the user the gap list. Then set the missing prod keys. Rules:
   - NEVER write the staging `ANTHROPIC_API_KEY` (or any secret value) into a file, a commit, a log or chat. If prod needs a secret whose value you do not have, ask the user to supply it (for example via `flyctl secrets set` run by them, or pasted into a prompt you pipe straight to the CLI). Do not copy staging's Anthropic key to prod without asking: it may be a separate key by intent.
   - Do not change or remove a prod key that already exists; only add missing ones. A value that must differ per environment (URLs, OAuth client ids, redirect bases) is derived from prod's own existing config, not copied from staging.
   - Calendar OAuth redirect URIs are already registered for both environments (Google by the user, Microsoft by the previous orchestrator via `az`). No `gcloud` on this machine; Google Cloud Console changes are the user's.
   - `NEXT_PUBLIC_*` values are inlined at build time: a Vercel change needs a redeploy to take effect.

3. **Merge `feature/server` into `main` by PR** (`gh pr create --base main --head feature/server`, then merge once CI is green). NEVER check out `main` locally (see memory `never-checkout-main.md`). `main` pushes deploy prod: Fly `circadium-server` (runs Flyway `V5__planner_lifecycle` on the prod database: additive columns with constant defaults, no row rewritten) and Vercel `circadium`. Watch the deploy (`gh run watch` is a watcher; prefer repeated `gh run view`), then smoke-check prod: API health endpoint, the login page loads, and ask the user to sign in and glance at the dashboard since you have no prod credentials. PR bodies end with the attribution line your session specifies.

4. **Create a fresh staging branch from `main`**, named `staging` (the name suggested to the user; they did not pick another). After the merge: `git fetch origin && git push origin origin/main:refs/heads/staging`. Then repoint:
   - `.github/workflows/server-ci.yml` line ~73: the staging deploy condition `github.ref == 'refs/heads/feature/server'` becomes `refs/heads/staging`, and the comment above it; add `staging` to the `branches:` push triggers in both `ci.yml` and `server-ci.yml` (today `[main, develop, 'feature/**']`).
   - Docs that name `feature/server` as the staging branch: root `CLAUDE.md`, `server/CLAUDE.md`, `client/web/CLAUDE.md` (213 KB: grep, do not read whole), the plan file, memory `staging-access.md`.
   - Vercel project `circadium-staging`: change its tracked/production branch to `staging` (`vercel` CLI with `--scope circadium-team`; if the CLI cannot set the git branch, tell the user the one dashboard setting to change).
   - Make these edits on a branch off the new `staging` (a worktree, not a checkout of main), push, and verify a push to `staging` deploys Fly staging and Vercel staging. Then bring the same workflow change to `main` by PR so both branches agree.

5. **Retire the old mobile branch.** Create and push the tag first: `git tag archive/mobile-first-slice feature/mobile && git push origin archive/mobile-first-slice`. Then remove the worktree `.claude/worktrees/agent-a452682d66577ffd4` (`git worktree remove --force`), delete `feature/mobile` locally and on origin. Commit the pending plan-file note about the tag (it says to delete the tag once used or judged not useful). Nothing from the old mobile branch is ported.

6. **Delete `feature/server`** locally and on origin once step 3's merge is confirmed on `main` and step 4's `staging` is deploying. You will be standing on it: move your working checkout to `staging` first (`git switch staging`). Check `git branch -r --contains` to be sure nothing is lost.

7. **Update the plan file** `_notes/java-backend-steps/0.0a.java-backend-plan.md` for the next session: Phase P and the lifecycle are released to prod; staging is the `staging` branch; mobile (Phase 3) starts fresh from `main`/`staging`; the user now has an Apple developer account and wants to set the mobile app up "semi manually" to learn, in a NEW Skylla session they will start themselves. Then report and emit `@@DONE`.

Classification guidance: steps 1 to 6 are infra, secrets, a prod migration and destructive branch operations. Per the criticality policy do them yourself if you are opus or fable; never hand them to sonnet or haiku. They are small; a spawn would cost more than doing it.

## Decisions closed in this session (do not reopen)

- Pause only for a goal with a completed step that is not finished, or a repeating item. Everything else parks. Habits-view greying of paused spans: explicitly skipped ("we can skip the greying for now"); no pause spans are stored.
- A paused or parked item is editable in place; Promote to top level and Nest under a goal are hidden on such items; an unready parked goal's steps cannot be checked off until it is restored. The user accepted these.
- Item header: one main button (Ready / Pause / Resume / Restore / Completed), bell and ellipsis as bare grey icons 18px apart, no footer.
- Onboarding calendars step title is "Connect external calendars"; no "Optional" label.
- Signing in with one Google account and connecting calendars from another is fine and intended.

## Local try-out environment (running now)

- Web `http://localhost:3000` (pre-built `next start`), API `http://localhost:8080` (Spring Boot with `CIRCADIUM_SEED_ENABLED=true`, reseeds on every start), Postgres container `circadium-postgres` (port 5433). Login `admin@circadium.app` / `password`.
- The user may still be clicking. Ask before stopping it; stop with `Get-NetTCPConnection -LocalPort 3000,8080 -State Listen | % { Stop-Process -Id $_.OwningProcess -Force }` and `docker compose -f server/docker-compose.dev.yml down`.
- Rebuild recipe if needed: stop the web process; `cd client && NODE_OPTIONS=--max-old-space-size=3072 pnpm --filter web build` (about 6 minutes); `Start-Process pnpm.cmd --filter web start` from `client/`. Server: `Start-Process -FilePath server\mvnw.cmd -ArgumentList "-q","spring-boot:run"` with the seed env var set.
- Headless screenshots: `node C:\Users\marcu\AppData\Local\Temp\circ-shots\shoot.mjs <outDir> '<json steps>'` from Git Bash (steps: `goto`, `wait`, `click`, `press`, `eval`, `shot`; `DSF=1.25` env for display scaling). It logs in by itself.

## Tools and access

- Signed in: `gh`, `flyctl`, `vercel` (always `--scope circadium-team`), `az`. No `gcloud`. Docker Desktop is running.
- Fly apps: `circadium-server-staging`, `circadium-server` (prod). Vercel projects: `circadium-staging`, `circadium` (prod).
- Prettier is not installed; use `pnpm --filter web lint` (eslint + both tsc passes). Run pnpm from `client/`.
- Treat the user's email and project details as private in any request to an outside service.
