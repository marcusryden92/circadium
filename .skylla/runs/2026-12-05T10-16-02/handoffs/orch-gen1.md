# Orchestrator handoff (gen 1 -> gen 2)

Written 2026-12-06 by the outgoing SKYLLA orchestrator (claude-fable-5-2). Repo: `C:\Users\marcu\Desktop\circadium`, branch `feature/server`. Platform: Windows, PowerShell primary, Git Bash available. No python on this machine.

## State in one paragraph

**FIRST ACTION FOR YOU: the user's last message is unanswered and the pending plan was REJECTED.** While this handoff was being written two things arrived: (1) the user added, about the onboarding calendar page: "And a future phone option that says connect mobile calendar or something"; (2) `[system] Plan REJECTED by the user. Revise and emit a new @@PLAN.` The rejection almost certainly means "include the phone option", not "drop the feature". Answer the user visibly first (see "Revising the plan" below), then emit the revised `@@PLAN` as a single line and stop.

No worker is alive. All earlier work is landed. The calendar-import plan must be re-emitted in revised form and approved: do not spawn or touch server code until a `[system] Plan APPROVED` line arrives. Local `feature/server` is at `f61fa03d`, 2 commits ahead of `origin/feature/server` (`77789490`); those two commits (onboarding reorder + reveal fit-to-height) are NOT pushed, so staging still shows the old onboarding order. The user must ask before any push: a push to `feature/server` that touches `server/` deploys the Fly staging server automatically (and Vercel staging tracks the branch).

## The user and how to work with them

- One person (Marcus), the only prod user. Informal, quick, pushes back on design; expects honest disagreement and corrections.
- Read the memory index (auto-loaded) and especially: `product-design-principles.md` (no forced popups, fewer decisions, reminders only on self-set dates, no per-kind special cases, goals complete only via leaves), `orchestrating-workers-in-circadium.md` (brief files, 65-100 KB chunks, never have workers read `client/web/CLAUDE.md` whole, max three code workers, worktree quirks, cherry-pick landing, report truncation), `answer-before-resuming-work.md`, `poll-ci-directly.md`, `staging-access.md`, `never-checkout-main.md`, `state-scope-before-big-batches.md`.
- Commit or push only when the user asks. Landing approved worker branches by cherry-pick has been the accepted workflow; pushes were each asked for explicitly.
- Commit style: one sentence-style message stating the new behaviour, optional body, ending with `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`. No merge commits; land worker branches with `git cherry-pick <base>..skylla/<name>`.
- The user's final-report preference: plain statements of what was verified and what was not. Nothing in this run has been browser-verified by the orchestrator; the user has clicked through onboarding on staging once and said it "looks pretty nice".

## What this run did (all landed on feature/server)

1. Design discussion (the user's disappointment with the app; item lifecycle; onboarding). Decisions are recorded in `_notes/java-backend-steps/0.0a.java-backend-plan.md` under "Phase P" and in memory `product-design-principles.md`.
2. Onboarding rebuild (worker `onboarding`, opus): brain dump, star up to three, assistant shapes and suggests roles, sleep and work, reveal.
3. Item lifecycle, seven steps (workers `lifecycle-scope` sonnet, `lc-foundation` opus, `lc-engine` opus, `lc-item-detail` opus, `lc-library` opus, `lc-dashboard` sonnet, `lc-assistant` opus): Flyway `V5__planner_lifecycle`, states ACTIVE/PAUSED/PARKED/ARCHIVED/TRASHED, engine boundary + order bridging, active-only `usePlanner` with `useAllPlanner`, item detail controls, Delete = Trash, library views + Delete permanently + 30-day purge at load, dashboard three-day list + Drop + yellow bar + catch-up overlay, assistant save path, habit stats, load-time archive sweep, docs. One rule the orchestrator added itself: a goal archives only once complete with every step answered; restoring a completed archived goal reopens it.
4. Plan housekeeping in `_notes/java-backend-steps/0.0a...` and `0.0b...` (Phase P added, Phase 6 no longer BYOK, 2.6 ticked, the never-built OpenAPI drift check recorded under Deferred cleanups).
5. Pushed at `103be921` then `77789490`. Staging: Fly `circadium-server-staging` healthy, V5 applied; Vercel `circadium-staging` Ready.
6. CVE gate: suppression for CVE-2026-144292 (DOMPurify 3.4.17 inside swagger-ui, via springdoc 3.2.1 which is the newest release) in `server/dependency-check-suppressions.xml`, expiring 2027-03-01. Server CI fully green on `77789490`. CVE-2026-140391 is still reported but below the fail threshold.
7. Staging secret: `ANTHROPIC_API_KEY` on `circadium-server-staging` replaced with a key the user pasted in chat (validated 200 against Anthropic, confirmed on the machine by hash). The previous staging key is gone. Do not write the key anywhere; it is not recorded here.
8. After the user tried onboarding on staging (worker `onboarding-order`, sonnet, landed, NOT pushed): step order is now capture, priorities, rhythm (sleep/work), assistant, reveal (StoredProgress v6, `stepIndexFromV5`); the reveal uses `OwnCalendar` with `readOnly` + new opt-in `fitHeight` (all 24 hours fit the box; `MIN_FIT_HOUR_HEIGHT = 16`, `fitHourHeight` in `ownCalendarGeometry.ts`). Checks after landing: shared tsc, full web lint + type-check, full web jest (119 suites, 1095 tests) pass. Not seen in a browser.

Last full-suite numbers before item 8: shared jest 960 tests, web jest 1088 tests, lint clean.

## Workers

| Name | Model | Assignment | Status |
|---|---|---|---|
| lifecycle-scope | sonnet | read-only scoping of the lifecycle | done, killed |
| onboarding | opus | onboarding rebuild | landed, killed, worktree removed |
| lc-foundation | opus | S1 schema/contracts + S2 pure domain | landed, killed, removed |
| lc-engine | opus | S3 engine + central hiding | landed, killed, removed |
| lc-item-detail | opus | S4 item detail, Delete = Trash, completion coupling | landed, killed, removed |
| lc-library | opus | S5 library views, permanent delete, purge | landed, killed, removed |
| lc-dashboard | sonnet | S6 dashboard | landed, killed, removed |
| lc-assistant | opus | S7 assistant, habits, integration, docs | landed, killed, removed |
| onboarding-order | sonnet | step reorder + reveal fit-to-height | landed, killed; removal of `.skylla/trees/onboarding-order` and branch `skylla/onboarding-order` was scheduled in a background shell and appears done (no skylla branches or trees remain); verify with `git worktree list` |

No worker is alive. `.claude/worktrees/agent-a452682d66577ffd4` (branch `feature/mobile`) is NOT from skylla; leave it alone.

Budget: the dashboard reported costs only for some workers (onboarding $10.51, lc-foundation $11.37, lc-item-detail $7.01, lc-library $6.30, lc-dashboard $2.01 cumulative, others reported $0.00, which is a reporting gap, not zero cost). The user set no budget limit. Plan estimates so far: 1.8 + 10 + 0.6 eq, plus the pending 1.0.

## Rejected plan, to be revised

The rejected plan was:

`@@PLAN {"summary":"Add a calendar-import page to onboarding, after sleep and work and before the assistant. ...","workers":[{"name":"onboarding-calendars","model":"sonnet",...}],"estimate_eq":1.0}`

### Revising the plan (the outgoing orchestrator's recommendation; the user has not seen it)

The user wants "a future phone option that says connect mobile calendar or something". Read it as: when the phone app exists, the same page should offer connecting the phone's own calendars. Suggested answer and revision:

- Agree. On the phone, device calendar access (for example `expo-calendar`) reads whatever calendars the phone already has, which also covers Apple calendars properly, without the public-link workaround.
- Recommend NOT shipping a dead or "coming soon" button on the web page now: a control that does nothing is clutter, which goes against the user's own rules (memory `product-design-principles.md`). If the user explicitly wants it visible on web, do what they say; say this choice out loud and let them overrule it.
- What the revised plan adds instead: (a) the page's options are built as a provider list that a platform can extend, so the phone app adds a "This phone's calendars" entry without reworking the page, with the provider-list and paste-link logic kept framework-free where it is cheap to do so; (b) the orchestrator records the phone option in `_notes/java-backend-steps/0.0a.java-backend-plan.md` under Phase P "Carried into mobile" (and it belongs with mobile Phase 3 or 5), as a decided future item with its date.
- Everything else in the agreed design below stands. Estimate stays about 1.0 eq; the workers list is unchanged (`onboarding-calendars`, sonnet), plus the small server change and the plan-file note done by the orchestrator.

Emit the revised plan as a single `@@PLAN {...}` line and stop.

### Agreed design (from the conversation)

- A separate short page in onboarding, "Anything already in a calendar?", placed after rhythm (sleep/work) and before the assistant. New order: capture, priorities, rhythm, calendars, assistant, reveal. Saved progress needs another version bump (v6 -> v7) with a mapping.
- Google and Microsoft buttons redirect to the existing server connect flow and must return to onboarding, landing on that page showing "connected, pick your calendars" (reuse the Settings picker).
- An Apple button reveals instructions inline (go here, click here, paste here) plus a paste field. Apple has no web sign-in for calendars; this uses the existing ICS-link path (webcal links are normalized). Orchestrator's refinements, which the user has not objected to: say plainly that the link makes the calendar viewable by anyone who has it; one link per calendar, so allow adding another; a line telling people whose Apple Calendar shows a Google or Outlook account to use those buttons; device-aware steps (`usePlatform` exists) and a link to Apple's own help page; the iCloud steps are from memory and MUST be checked against Apple's current help before shipping (use WebFetch/WebSearch); reuse the same Apple instructions in Settings -> Integrations.
- "Other calendar": just the paste field.
- Quiet Skip as the default; no later nagging; no busy-versus-visual question (imported calendars default to BUSY; that choice stays in Settings).
- Imported events must be loaded (source refresh + regen) before the assistant step and the reveal.
- The user believes Google's OAuth review is already passed; not verified.

### Execution plan once approved

1. **Orchestrator does the server change itself** (small, OAuth code, criticality policy: not delegated). File: `server/src/main/java/app/circadium/calendar/CalendarOAuthController.java` (11.5 KB; read it and `server/CLAUDE.md`). Today `/integrations/{google,microsoft}/connect` sets a state cookie and the callback always redirects to `${WEB_BASE_URL}/settings?{provider}=connected|error`. Add a fixed return choice, for example `?from=onboarding` on connect, validated against an allowlist of two values (settings, onboarding), carried through the round trip bound to the state (state cookie or a sibling cookie with the same TTL and attributes), and mapped on the server to a fixed path. Never accept a URL or path from the browser. Suggested onboarding return: `${WEB_BASE_URL}/dashboard?{provider}=connected|error` (onboarding is a server-gated overlay on every protected route, so the overlay reappears at the stored step). Unknown or missing value = settings (current behaviour, so existing links and tests keep working). Add or extend the integration tests for the controller; run the targeted Maven tests from `server/` (`.\mvnw.cmd -Dtest=... test`; needs Docker Desktop for Testcontainers; an earlier worker started Docker Desktop and left it running). Check the web's connect call site too: `client/web/app/(protected)/settings/_components/IntegrationsSection/_hooks/useProviderConnection.ts`. Commit as its own change. This touches `server/`, so the eventual push redeploys the staging server.
2. **Then spawn `onboarding-calendars` (sonnet, worktree)** from the updated HEAD with a brief file in the run folder (pattern: `onboarding-order-brief.md`). Reusable web pieces, about 33 KB under `client/web/app/(protected)/settings/_components/IntegrationsSection/` (`_hooks/useProviderConnection.ts`, `_hooks/useExternalSourceActions.ts`, `_utils/providers.tsx`, `_utils/integrationsDisplay.ts`, `_components/ProviderAccountRow`, `SourceRow`, plus the calendar picker list). Web API: `client/web/lib/api/externalCalendars.ts`. Onboarding: `client/web/app/(protected)/onboarding/` (`_lib/onboardingSteps.ts`, `_lib/onboardingProgress.ts`, `OnboardingFlow.tsx`, `_steps/`). The assistant's onboarding instructions (`client/shared/src/draft/assistantEngine/systemPrompt.ts`) may need one sentence saying imported commitments already block time. Worker rules: never read `client/web/CLAUDE.md` whole; pnpm from `client/`; only type-check, eslint on changed files and related jest; small sentence-style commits; no push; essentials last in its report; sonnet-specific self-check (compare rewritten files, no collapsed blocks or control characters).
3. Review the diff (the main calendar and Settings must be unchanged in behaviour), cherry-pick, run shared tsc, `pnpm --filter web lint` (includes type-check) and full web jest on the merged branch, kill the worker, remove its worktree and branch (`git worktree remove --force`, `git worktree prune`, `git branch -D`, then `rm -rf` leftovers; a just-killed worker's folder stays locked for a while on Windows).
4. Report to the user what was and was not verified, and remind them that staging needs a push, which also carries the two unpushed onboarding commits.

## Other open items

- The two unpushed commits (`65feaa25`, `f61fa03d`): the user knows; they said nothing yet about pushing.
- `MIN_FIT_HOUR_HEIGHT` (16 px) is the user's to tune after seeing the reveal.
- Browser verification is outstanding for the whole lifecycle UI (yellow bar, catch-up overlay, item detail controls, library views, Delete permanently confirm) and for the reorder/fit changes.
- Deploy caveats already told to the user: a tab on an old build can un-pause an item by editing it (the server writes absent lifecycle fields as ACTIVE); the purge and archive sweep run on the client and trust its clock.
- `main` has two commits `feature/server` lacks; not merged, never check out `main` (memory).
- `.skylla/runs/2026-12-03T16-57-22/hosts/orch.meta.json` shows as deleted in the working tree since before this run; leave it.
- The "idea" MCP server fails to connect; irrelevant so far.

## Run-folder files worth knowing

`lifecycle-scope.md` (verified behaviour, data model, risks), `lifecycle-build-brief.md`, `lifecycle-wave2.md`, `lifecycle-s7.md`, `lc-engine-audit.md` (every planner consumer and write path), `onboarding-brief.md`, `onboarding-report.md`, `onboarding-order-brief.md`. All untracked; worktree workers must be given absolute paths in the main checkout.

## Model for the next session

The remaining work is one small OAuth-adjacent server change plus orchestration and review of a sonnet UI worker. Fable handles it; no stronger model is needed.

NEXT_MODEL: fable
