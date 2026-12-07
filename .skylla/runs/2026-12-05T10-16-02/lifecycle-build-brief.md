# Item lifecycle: build brief (shared by every lifecycle worker)

You are building one step of the item lifecycle feature in your own git worktree, branched from `feature/server`. Your spawn prompt names your step. Other workers build the other steps; stay inside yours.

All three files below are untracked files in the MAIN checkout. They are read-only for you and are not present in your worktree, so use the absolute paths:

- Feature as decided by the user: `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\lifecycle-scope-brief.md` (read the section "The feature as decided by the user").
- Verified current behaviour, data model, touch map, steps, risks: `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\lifecycle-scope.md`. Read sections 1, 2 and 7 in full, then the parts of 3, 4 and 5 that concern your step. Its `path:line` citations are a starting point: verify against the code before relying on them.

## Decisions made after the scope file (these override its open questions)

1. Data model as in scope section 2: `lifecycleState` (ACTIVE, PAUSED, PARKED, ARCHIVED, TRASHED) as TEXT with a CHECK constraint, default ACTIVE; `archivedReason` (COMPLETED, LET_GO); `pausedRemindAt` (date-only, same convention as `deadline`); `postponeCount`; `parkPromptOptOut`; `trashedAt`. A missing `lifecycleState` on the client reads as ACTIVE, so existing test fixtures need no edits.
2. Subtree semantics as in scope section 2: every row of the affected subtree is stamped; a transition only touches rows currently in the source state; a root Trash stamps one shared `trashedAt` and Restore reverts only rows with that stamp. `isReady` and `isTriaged` are never changed by a lifecycle action.
3. Completed archived goals keep their past calendar tiles and count in statistics. Abandoned (LET_GO) and all other non-active items do not.
4. Un-completing any step of an archived goal returns the goal to ACTIVE.
5. A paused or parked repeating item is skipped in habit statistics going forward, not counted as missed.
6. The AI assistant's deletes go to Trash.
7. Trash is purged on the client at app load (30 days), through the normal sync path. No server job.
8. Trash is bridged silently like Pause. Only permanent deletion repoints dependencies (A then B then C becomes A then C), and its confirm lists the repointed pairs.
9. Constants live in one shared file: park bar after 3 postpones, Agenda shows the last 3 days, catch-up bar at 5 or more older items, Trash kept 30 days.
10. Non-active rows must keep passing the pruning predicates (`prunePrecedenceInputs`, `endpoints.ts`). Pause then Resume must leave queue order, dependencies and detour links identical. Hiding happens at the engine input boundary and in the planner selector hook, never in the pruning predicates.
11. Cycle validation keeps seeing non-active rows (full logical order), so Resume cannot resurrect a latent cycle. Bridging applies to the engine's gated input only.

## Conventions

- Run pnpm from `client/` inside your worktree (there is no root package.json). In a fresh worktree run `pnpm install --frozen-lockfile --prefer-offline` there first.
- Do NOT read `client/web/CLAUDE.md` whole (220 KB) or `client/web/documentation/calendar-generation-deep-dive.md` whole. Grep them or read a section by offset. `server/CLAUDE.md` is fine to read.
- Web: Vanilla Extract with co-located `*.css.ts`, no Tailwind; primitives from `@/components/ui`, tokens from `@/lib/theme`; imports with `@/`; shared code imported straight from `@circadium/shared/<path>`. Pure logic gets unit tests.
- No emojis anywhere. Comments explain why, never what, and never narrate a change. No references to plans, steps or roadmap in code or comments. No summary, changelog or notes markdown files.
- Spell out "category", never "cat". The location surface is "Locations", never "Places". User-facing state names: Paused, Parking Lot, Archive, Trash.

## Checks (the machine is small)

Run only: type-check for the packages you touched (`pnpm --filter web type-check`, and the shared package's own type-check), eslint on the files you changed, and the jest tests related to your change. Never the full lint or test suites, never a web build. Server workers: run the targeted Maven tests for what you touched; say plainly if Docker or Testcontainers was unavailable.

## Finishing

- Small commits on your branch, one sentence-style message per change stating the new behaviour (example: "A paused goal keeps its queue position and dependencies"). No merge commits. Do not push. Do not check out any other branch. Never run a migration against anything but a local or Testcontainers database.
- Write work incrementally so a context compaction cannot lose it.
- Your chat report reaches the orchestrator truncated to its tail. Put the essentials LAST: the commit list, what you verified and how, what you could not verify, and any decision you made that the user should know about. If you found that the brief or scope is wrong about the code, say so there.
