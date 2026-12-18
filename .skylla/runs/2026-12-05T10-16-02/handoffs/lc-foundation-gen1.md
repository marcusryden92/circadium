# Handoff: lc-foundation (generation 1)

## Where
- Worktree: `C:\Users\marcu\Desktop\circadium\.skylla\trees\lc-foundation`, branch `skylla/lc-foundation`.
- Build brief (read-only, main checkout): `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\lifecycle-build-brief.md`; scope: `lifecycle-scope-brief.md`, `lifecycle-scope.md` in the same folder.
- Run pnpm from `client/`; jest/tsc/eslint for the shared package from `client/shared`.
- Never check out main or any other branch; never bare `git stash`; do not push; no merge commits.
- Docker Desktop was started during S1 and left running (Testcontainers for server tests).

## Goal
Build the item lifecycle feature (Paused, Parking Lot, Archive, Trash) step by step as directed by the orchestrator. Each step: do exactly the task, commit in small sentence-style commits stating new behaviour (ending `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`), then STOP and report with essentials last (commits, verification, what was not verified, decisions, brief inaccuracies), ending the reply with `===TASK_DONE===`. Do not start the next step until told.

Conventions: no emojis; comments explain why, never narrate; no references to plans/steps/roadmap/decisions in code; no summary/notes markdown in the repo; spell out "category"; "Locations" never "Places"; user-facing names Paused, Parking Lot, Archive, Trash. Checks only: type-check touched packages, eslint changed files, related jest tests (never full suites, never web build). Do not read `client/web/CLAUDE.md` whole.

## Done
### S1 (schema + contracts) — accepted, landed on feature/server by cherry-pick
- `47376678` server: V5 migration (lifecycle_state TEXT+CHECK default ACTIVE, archived_reason, paused_remind_at, postpone_count, park_prompt_opt_out, trashed_at), enums, entity, contracts record, change writer defaults, bootstrap mapper, export/import (older export -> ACTIVE), DemoSeeder, tests.
- `117dab93` shared TS: `contracts/enums.ts`, `models.ts` (six optional Planner fields), `schemas.ts`, `domain/plannerFactory.ts` defaults (ACTIVE, nulls, 0, false), tests.

### S2 (pure domain layer) — committed, reported, awaiting review
- `9e8a6ff4` `client/shared/src/domain/plannerLifecycleConstants.ts` (PARK_PROMPT_POSTPONE_THRESHOLD 3, AGENDA_UNCOMPLETED_WINDOW_DAYS 3, CATCH_UP_MIN_OLDER_ITEMS 5, TRASH_RETENTION_DAYS 30) and `domain/plannerLifecycle.ts`: lifecycleStateOf, isActive, activePlanner (same ref if all active), pauseItem(planner, rootId, remindAt?), resumeItem, parkItem, archiveItem(reason), trashItem(planner, itemId, trashedAt), restoreBlocker, restoreItem, trashPurgeAt, postponeItem, isParkPromptDue, archiveOnCompletion, reactivateOnUncompletion. Tests: `__tests__/domain/plannerLifecycle.test.ts` (35).
- `ff17a2d8` `domain/precedence/bridgeInactive.ts`: bridgeInactiveEndpoints(planner, queues, dependencies) -> {queues, dependencies, bridged}, bridgedDependencyId, detourSplicesTarget. Not called from the engine. Tests: `__tests__/domain/precedence/bridgeInactive.test.ts` (15).
- `581a102d` `domain/precedence/permanentDelete.ts`: repointOnPermanentDelete(planner, queues, dependencies, ids, nowIso) -> PermanentDeleteResult (planner, queues, dependencies, deletedIds, repointed, refused, removedDependencies, removedQueueMembers, clearedDetourPlaceholderIds); purgeExpiredTrash(planner, queues, dependencies, now). Tests: `__tests__/domain/precedence/permanentDelete.test.ts` (24, incl. 2x300 seeded random graphs).
- Verification: shared type-check (incl. tsconfig.test.json) clean; eslint clean; jest 17 suites / 203 tests pass (precedence folder, lifecycle, plannerFactory, goal-handlers).

## Decisions made (reported to orchestrator; keep consistent)
- "Root left with no ACTIVE children" read as "no non-TRASHED direct children": only Trash applies the un-readying rule; paused siblings under a paused root count as live; Restore never re-readies.
- Pause/resume/park/archive act on roots only; wrong source state or non-root returns the same array. Park from ACTIVE/PAUSED; Archive from ACTIVE/PAUSED/PARKED; nothing leaves TRASHED except Restore. Transitions touch only rows whose state equals the root's source state; root-only fields (pausedRemindAt, archivedReason, postponeCount, parkPromptOptOut) live on the root and are cleared on leaving the relevant state.
- Restore: Paused/Parked/Archived from root only -> ACTIVE. Trash restore reverts rows in the item's subtree carrying the item's own trashedAt; a restored step takes its parent's current state; refused while parent is TRASHED (restoreBlocker returns parent id). Same-ms re-trash bumps the stamp by 1 ms.
- Restoring a completed goal leaves it ACTIVE and complete.
- Bridge: replicates gated-builder semantics (queue "flowing" = valid endpoint, not completed, not unready goal; deps need valid endpoints and uncompleted predecessor). Non-active queue members removed; deps touching non-active dropped; bridged rows id `bridge:P->S`, userId/timestamps from predecessor's createdAt; skips self, already-direct, duplicate, same-root pairs; sources sorted for determinism. Validation graph untouched.
- Permanent delete: expands ids to subtrees; clears linkedItemId of surviving placeholders pointing into the deleted set; removes queue members; repoints only along dependency chains through the same deleted endpoint ids; refusal order same-item -> exists -> invalid-endpoint -> cycle (wouldCreateCycleAddingNodeDependency against state including already-added repoints). Not repointed: queue-derived order; order between two different deleted nodes of one item (X->R, R1->Y). No readiness rule applied (callers delete trashed rows). New rows uuid v4, nowIso timestamps.
- Not added: setters for editing pausedRemindAt / parkPromptOptOut (left for UI steps).

## Current state
- Working tree clean at `581a102d`. S2 reported with `===TASK_DONE===`; waiting for the orchestrator's review or the next step (S3: engine wiring of activePlanner + bridgeInactiveEndpoints at the engine input boundary, per the build brief).

## Next steps
1. Wait for the orchestrator's message. If it asks for S2 fixes, apply them in this branch with new commits (no amend), rerun the three new test files plus `src/__tests__/domain/precedence`, `pnpm --filter @circadium/shared type-check`, eslint on changed files, and report.
2. If it assigns S3 or later, read the relevant build-brief section first; S3 wires `activePlanner` and `bridgeInactiveEndpoints` into the engine's gated input only (never into pruning predicates or the validation graph; keep `buildPrecedenceEdges` and `collectValidationEdges` separate), and uses `detourSplicesTarget` for detour splicing.
3. Stop after each step's commits and report, essentials last, ending with `===TASK_DONE===`.
