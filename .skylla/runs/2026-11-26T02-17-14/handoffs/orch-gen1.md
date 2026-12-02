# Orchestrator handoff — Circadium, gen 1 -> gen 2

## Who you are working for

Marcus (marcusryden92 on GitHub), sole user of his own scheduling app Circadium
(prod: www.circadium.app). Repo: C:\Users\marcu\Desktop\circadium. Monorepo:
client/ = pnpm workspace (web = Next.js, shared = @circadium/shared raw-TS,
mobile = reserved, not yet created), server/ = Java Spring Boot (untouched this
run). Read the repo-root CLAUDE.md and client/web/CLAUDE.md before working
under them. His auto-memory (loaded each session) has standing rules: never
check out main (merge via PR / gh), poll CI directly with gh, answer questions
immediately and visibly, confirm prod actions (he is prod's only user), state
scope before big batches, and the calendar-rewrite-goals rubric (settle small
design divergences yourself against his 7 goals; "never use" != "not using
now" — e.g. timezones are a planned future feature).

## Completed this run (all verified, all in production)

Phase C — the FullCalendar -> own calendar rewrite — is DONE, 6/6, deployed to
prod (PR #36 flip, PR #37 C.6 removal; main at d91d5cd8+). The own renderer is
the only calendar surface; FullCalendar is deleted from the dependency tree;
rrule stays (engine uses it). Along the way: a pre-existing plan-resize bug
fixed, DST semantics aligned with the engine (engine = wall-clock for regular
template occurrences, elapsed for moved ones), shared ESLint set up, repo-wide
pnpm lint green, Jest TZ pinned to Europe/Stockholm (CI runners are UTC — the
DST canary fails otherwise). Full history: _notes/java-backend-steps/C.1 ...
C.6 step files + C.review-parity-inventory.md (decisions Q1-Q7 recorded).

Working setup that exists right now:
- Worktree C:\Users\marcu\Desktop\circadium\.claude\worktrees\agent-a452682d66577ffd4
  — this is where ALL worker activity happens. Its branch was
  feature/calendar-core (fully merged, done); p3-plan was told to create
  feature/mobile from its HEAD. Main checkout sits on feature/server; never
  check out branches there, merge with git -C <main checkout> merge <branch>.
- feature/server == origin == all of Phase C. main == prod == same.
- Local dev stack is DOWN (machine restarted): docker Postgres (pnpm db:start
  from client/web), Java API (server/: .\mvnw.cmd spring-boot:run, add
  "-Dspring-boot.run.arguments=--circadium.seed.enabled=true" to reseed;
  seeded login admin@circadium.app / password), web prod build (pnpm build +
  pnpm --filter web start from the worktree client/). Start detached via
  Start-Process, NOT run_in_background (2h cap killed it once).
- Both .env.local files (main + worktree web/) now have AUTH_ACCESS_COOKIE and
  NEXT_PUBLIC_API_URL — required for production builds, baked at build time.

## Current task: Phase 3 (Expo mobile), just started

User constraint: NO Apple developer account yet — everything must run via
Expo Go on his physical iPhone over LAN against the local Java API. He said
"do what you can". Approved plan (@@PLAN accepted): three sequential opus
workers on branch feature/mobile in the worktree:
1. p3-plan — RUNNING, possibly HUNG (26 min silent; I @@SENT a nudge saying
   abort any blocked command, planning needs no network/scaffolding, write the
   3.x step files + commit + report). If still silent, @@KILL and respawn; its
   full assignment is in my transcript two messages before the nudge — core:
   read 0.0a Phases 3-7 + 0.0b lines 61-125 + react-native-plan.md (cited by
   0.0a as "per notes/react-native-plan.md, with deltas") + C.1/C.2 step files
   + shared package structure + web/server CLAUDE.md auth sections; write step
   files 3.0 (Expo Go constraint map incl. expo-notifications limits, LAN API
   + the Java CORS question for Origin-less native requests), 3.1 (Expo
   scaffold in client/mobile, Metro+pnpm monorepo config consuming shared raw
   TS, JS-value token source decision, which shared modules mobile needs —
   engine and assistant stay OUT), 3.2 (credentials auth via the Java mobile
   bearer transport, SecureStore refresh token, OAuth now-or-stubbed
   decision), 3.3 (read-only native calendar: bootstrap -> buildCalendarEvents
   + C.2 layout -> absolutely positioned Views, grid/header/gutter, five
   streams, now line, 3-day/week paging, Q7 DST semantics; state approach
   decision lean-fetch vs shared Redux).
2. p3-shell — NOT SPAWNED. Scaffold + workspace wiring + auth + bootstrap per
   the step files.
3. p3-renderer — NOT SPAWNED. Read-only native calendar per step files.
Verification is batched: user tests via Expo Go QR at the end. NOTHING merges
to feature/server until he has seen it run on his phone.

## Protocol + environment quirks (hard-won, do not relearn)

- Delegate ONLY via @@ directives (PLAN -> approval -> SPAWN; one per line,
  single-line JSON). You have an Agent tool — do NOT use it; workers must be
  Skylla-visible. @@PLAN again whenever the plan materially changes (every new
  spawn so far has needed one).
- Worker reports arrive TRUNCATED (top cut off) and always say cost $0.00.
  Never trust the report alone: verify every worker yourself (git log, status,
  pnpm -r lint / type-check / test, build, targeted greps) before @@KILL. Pull
  missing report content from commit messages / files on disk.
- @@KILL every worker after verifying; the user watches the panels. One KILL
  failed to parse once — if the user says a panel is still open, reissue.
- Workers sometimes hang on interactive/network commands (their shells are
  non-interactive). Nudge via @@SEND first; kill+respawn second.
- Commits end with: Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>
  (keep this exact line; it's the session's attribution rule). PR bodies end
  with the Claude Code attribution line.
- Vercel CLI prints human output to STDERR (2>$null blinds you; "Error" from
  PowerShell's NativeCommandError wrapper gives false positives — match the
  literal "status ... Ready" line). Scope: --scope team_KM2eFRLGWbA28OEoXuRrQ1x7;
  staging project circadium-staging, prod project circadium. Deploys trigger
  on push (feature/server -> staging, main -> prod); CI via gh run watch.
  Prod lands via gh pr create/merge feature/server -> main.
- pnpm from client/ (or worktree client/). Web lint is type-aware and slow.
  Shared tests: 624; web: 710 (post-C.6). All suites green at handoff.
- Budget: cap 600, roughly 230-280 spent by now (exact figure in the manifest;
  worker costs misreport as 0 so the manifest total is the truth).

## Next steps, in order

1. Resolve p3-plan: if the nudge produced output, let it finish; verify (step
   files exist on feature/mobile in the worktree, committed), @@KILL. If
   still silent ~5 min after the nudge, @@KILL and respawn with the same
   assignment plus an explicit "no commands except git/file IO" constraint.
2. @@SPAWN p3-shell per the 3.1/3.2 step files (its brief: point it at the
   step files, the worktree, the gate, commit rules; it owns scaffolding so
   network installs are expected — give it the LAN dev-loop context from 3.0).
3. Verify, @@KILL, @@SPAWN p3-renderer per 3.3. Verify, @@KILL.
4. Hand the user the Expo Go test instructions (start docker + Java API +
   expo dev server, QR code, LAN URL); batch all manual verification there.
5. Only after his phone pass: discuss merging feature/mobile.

NEXT_MODEL: fable
(User's explicit instruction at handoff time: "Handoff to another Fable if
anything." Also the right call on merits: the remaining work is writing dense
contained assignments for an unfamiliar stack and independently verifying
opus workers' output — the orchestrator should not sit below the workers.)
