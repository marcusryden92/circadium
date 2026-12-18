# Onboarding rebuild: brief

You are rebuilding the first-run onboarding flow of the Circadium web app in your own git worktree (branch `skylla/onboarding`, based on `feature/server`).

## Why

The current flow (Welcome, Roles, Locations, Week, BrainDump, AI) asks for configuration before delivering anything, so it feels like filling out a form. The new flow gives relief first and ends on a payoff. The audience is people with executive dysfunction: every extra decision costs.

## The new flow

1. **Welcome and brain dump on one screen.** Pure capture as today (every jot is a plain task).
2. **Mark what matters most.** The user stars one to three of their jots (optional, skippable in one tap). Starred items get the top priority value when committed. This works with or without the assistant.
3. **The assistant shapes the dump.** The embedded assistant (`intent="onboarding"`) runs without an opt-in gate: it shapes jots into tasks or goals with subtasks, sets durations and deadlines, and now also SUGGESTS ROLES from the dump (three to six top-level categories, created through its category tools) and files each item under one. It must keep the priority of starred items. The user reviews in the existing review pane and saves.
4. **Two questions: sleep and work hours.** Nothing else from the old Week step (no exercise, no routines).
5. **The reveal.** The user's week appears with their items placed. Prefer a read-only embed of the existing own calendar renderer inside the overlay, with one button that finishes onboarding and lands on the calendar. If a read-only embed is more than a moderate change, finish straight onto `/calendar` instead and say so in your report.

Leaving the flow: the Locations step, the preset Roles step as a normal step, exercise and routines. They stay reachable from their own pages. Do not add "set this up later" prompts.

## Constraints and decisions

- **The assistant is always on.** Remove the opt-in gate from the onboarding step and record `aiMode = MANAGED` without asking when the flow needs the assistant. Do NOT touch Settings, the `OFF` value, `AssistantGate` itself, or anything on the server.
- **A non-assistant path is still required**, because the daily budget can run out and Anthropic can be unreachable. When the assistant is unavailable or a turn fails, fall back to the existing preset roles picker (the current Roles step UI and `reconcileRoleCategories`) and keep the jots as plain tasks. The user must be able to finish onboarding without the assistant.
- **Work hours** are today time windows on a Work sub-category under a "Professional" preset role (`applyWorkCategory`). Roles now come from the assistant, so attach to an existing matching role or category by normalized name where one exists (see `_lib/nameMatching`), else create as today. Do not mint a duplicate work role.
- Keep the existing guarantees: it is a server-gated overlay, commits as it advances, re-commits reconcile and never stack, commits are gated on `isLoaded`, skipping means skipping, the overlay swallows the shell shortcuts.
- **Stored progress** (`localStorage`, StoredProgress v4) changes shape: bump the version and migrate or safely reset older blobs. There is one production user, already onboarded, so no data migration beyond that.
- The assistant's onboarding intent text lives in `client/shared/src/draft/assistantEngine/` (search for the onboarding `intentBlock`). The kickoff message is sent by `AIDraftModal` / `OnboardingAIStep`.

## Where things are

- Flow: `client/web/app/(protected)/onboarding/` (20 files, about 100 KB): `OnboardingFlow.tsx`, `_steps/`, `_components/`, `_lib/`.
- Tests: `client/web/__tests__/onboarding/`.
- Current behaviour is documented in `client/web/CLAUDE.md` under "## First-run onboarding" (about 14 lines starting near line 713) and the embedded mode under "**Embedded mode (onboarding AI step).**". Read ONLY those sections by offset or Grep. Do NOT read that file whole: it is 220 KB and will exhaust your context.

## Conventions

- Run pnpm from `client/` (there is no root package.json). In a fresh worktree run `pnpm install --frozen-lockfile --prefer-offline` there first.
- Vanilla Extract for styling, co-located `*.css.ts`; no Tailwind. Reuse primitives from `@/components/ui` and tokens from `@/lib/theme`.
- Web imports use `@/`; shared code is imported straight from `@circadium/shared/<path>`.
- Pure logic goes in `_lib/` with unit tests; `_steps/` and `_components/` are UI.
- No emojis anywhere. Comments explain why, never what, and never narrate a change. No references to plans or roadmap steps in code. No summary, changelog or notes markdown files.
- Spell out "category", never "cat". The location surface is "Locations", never "Places".
- Update the "First-run onboarding" section and the onboarding line of the directory map in `client/web/CLAUDE.md` to describe the new flow (edit by targeted replacement, without reading the whole file).

## Checks (the machine is small)

Run only: `pnpm --filter web type-check` (and the shared package's type-check if you touched shared), eslint on the files you changed, and the related jest tests (`__tests__/onboarding`, plus any draft tests you touched). Do NOT run the full lint or test suites or a build.

## Finishing

- Commit on your branch in small commits, one sentence-style message per change that states the new behaviour (for example "Onboarding starts with the brain dump"). No merge commits. Do not push.
- Do not `git checkout` any other branch.
- Report: the commits, what you verified and how, what you could not verify (you cannot click through the flow in a browser unless you start the app yourself; say plainly which parts are untested by hand), the reveal approach you chose, and any decision you made that the user should know about.
