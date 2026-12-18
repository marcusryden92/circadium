# Item lifecycle: scoping brief (read-only)

You are scoping a feature, not building it. Make no edits to tracked files. Your only output is one file:

`C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\lifecycle-scope.md`

Write it incrementally (create it early, append as you go) so nothing is lost if your context compacts. Your chat report reaches the orchestrator truncated, so everything that matters must be in the file.

## Ground rules

- Repo: `C:\Users\marcu\Desktop\circadium`, branch `feature/server`. Do not switch branches, commit, or run the full test or lint suites.
- Do NOT read `client/web/CLAUDE.md` whole (it is 220 KB). Grep it, or Read a section by offset. Same for `client/web/documentation/calendar-generation-deep-dive.md`.
- `server/CLAUDE.md` is fine to read.
- `_notes/` is personal scratch; do not treat it as authority.
- Layout: `client/web` (Next.js), `client/shared/src` (engine, domain, contracts, state, sync, draft), `server/` (Spring Boot, Flyway migrations in `server/src/main/resources/db/migration/`, currently V1 to V4).

## The feature as decided by the user

Every Planner item gets a lifecycle state. Today there is only `isReady` (scheduling gate), `isTriaged` (draft/inbox), completion timestamps, and hard delete.

States:
- **Active**: today's behaviour.
- **Paused**: started, intend to finish. Not scheduled, hidden from every surface. Optional user-set reminder date. Pause acts at once; a small non-blocking "Remind me?" option (next week, next month, pick a date) sits beside the button.
- **Parking Lot**: a maybe. Not scheduled, hidden. Never prompts.
- **Archived**: completed goals and abandoned ("let go") goals, marked which. Completed goals archive immediately on completion, no prompt. Never prompts.
- **Trash**: deleted items, restorable, purged automatically after 30 days. Dropping a single step sends that step to Trash.

Rules:
- Pause, Parking Lot and Archive apply to whole items (a root with its subtree). Trash applies to roots and to single steps.
- Non-active items stay LOADED on the client (no load-on-demand in this piece) but are invisible on every surface except dedicated library views.
- Ordering routes through non-active items silently: with A then B then C and B non-active, C is ordered after A. No refusal to pause an item others depend on, no loud engine message. Applies to queues, dependencies and detours.
- Permanent deletion (Trash purge or "Delete permanently") repoints dependencies: A then B then C becomes A then C. The confirm lists which dependencies will be repointed.
- A postpone counter per item (counts explicit postpones and "not yet" answers), plus a per-item "don't ask again" flag for the park prompt.
- Completing a goal does NOT answer for its steps. Each unconfirmed step keeps its own question.

UI:
- **Dashboard Agenda card**: the "Uncompleted" section shows only rows from the last few days; each row gets Drop beside Complete and Postpone; the "late"/"missed" labels become neutral ("3d ago").
- **One yellow bar** (theme `status.warning`, green `status.success` primary button, quiet text links for other answers) at the top of the Agenda card, one message at a time, in this order: older unanswered items ("12 older items, about a minute to clear", button "Catch up", no close button, shown above a threshold of about five); a repeatedly postponed item ("park it?" with Park / No / Don't ask again); a paused item whose reminder date arrived (Resume / new date / Park it). No dialogs, toasts or notifications for prompts.
- **Catch-up overlay** opened from the bar: one card at a time (title, parent goal, when it was scheduled), Done / Not yet / Drop, a "7 of 30" counter, closable at any point with answers kept. Bottom sheet on phones.
- **Dashboard goals card**: completed goals leave on completion; paused and parked goals are not shown.
- **Item detail**: Pause/Resume, Park, Archive, Delete on whole items; a state badge with Restore on non-active ones; reminder date editable on a paused item.
- **Library**: four new smart views in the rail (Paused, Parking Lot, Archive, Trash), each with Restore; Trash shows the purge date and Delete permanently.
- **Everything else** (calendar, graph, mind map, queues, search palette, capture and nest pickers, habits pickers, AI assistant): non-active items hidden, no new controls.

Out of scope here: cropping calendar history / load on demand, weekly role picks, onboarding (another worker is rebuilding it), mobile.

## What to produce in lifecycle-scope.md

1. **Current behaviour, verified in code** (cite `path:line`):
   - how delete works today for roots, subtrees and single steps, including what happens to queue members, dependency edges and detour links (central pruning);
   - what "postpone" does (dashboard `postponeUncompleted`, `handlePostponeTask`);
   - how a goal becomes completed (row-level, auto-complete from segments, parent/child rules) and whether completing a parent touches its children;
   - what the engine does with a past, uncompleted, non-recurring placement (memoized or re-placed);
   - how unready items behave in queues, dependencies and detours today (transparency, loud fallbacks, the readiness gate refusals);
   - how recurring items and habit statistics would see a paused item.
2. **Recommended data model**: columns on the planner row (state enum, archived reason, paused reminder date, postpone count, prompt opt-out, trashed-at) versus alternatives; how it interacts with `isReady` and `isTriaged`; whether the new columns ride the existing planner sync diff unchanged.
3. **Touch map**: every file or seam that must change, grouped as server / shared contracts and sync / engine / domain helpers / web surfaces / AI assistant draft layer / tests and fixtures / docs. For each group give the files, their size in KB, and one line on the change. Say where a single central filter can hide non-active items (for example the input boundary of the engine, the planner selector hook) and which surfaces need their own handling.
4. **Purge**: where the 30-day Trash purge should run (server scheduled job versus client at load) with the reason, and what repointing needs.
5. **Ordered step list**: steps sized so each touches roughly 65 to 100 KB of source, with dependencies between steps, which can run in parallel (at most three at once), and which are high-stakes (schema migration, sync protocol, engine ordering gate). The first step should be the smallest slice that is usable on its own.
6. **Open questions** for the user, each with your recommended answer.
7. **Risks**: anything where the decided behaviour conflicts with an existing invariant.

Keep the file factual and compact. No emojis.
