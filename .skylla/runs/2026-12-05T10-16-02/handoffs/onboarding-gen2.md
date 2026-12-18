# Handoff: onboarding rebuild (generation 2)

## Goal

Rebuild the first-run onboarding flow of the Circadium web app. The full brief is in the main checkout and is untracked: `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\onboarding-brief.md`.

The flow is now five steps:

1. Welcome and brain dump on one screen.
2. Star up to 3 jots.
3. The assistant (`intent="onboarding"`), with no opt-in gate. It suggests roles and keeps the stars. If it is unavailable, the preset roles picker is shown instead.
4. Two questions: sleep and work hours.
5. A read-only view of the user's week, with a button that finishes onto `/calendar`.

## Current state

- **The task is complete.** The orchestrator accepted the work and it has landed. Generation 2 only resumed and confirmed this state. It made no changes.
- **Branch:** `skylla/onboarding` in the worktree `C:\Users\marcu\Desktop\circadium\.skylla\trees\onboarding`. The working tree is clean and nothing was pushed. This was checked on 2026-12-05.
- **Commits** (on top of `de21fdbf`):
  1. `7427abe4` Work hours attach to an existing work role or Work category
  2. `6982d7bf` Starred brain-dump jots commit with the top priority
  3. `dd9df5cb` The onboarding assistant suggests roles from the dump and keeps starred priorities
  4. `7d7dc2dc` The embedded assistant tells its host when a turn fails
  5. `d1025f33` The own calendar renders read-only for a preview
  6. `db2b6d1e` Onboarding starts with the brain dump and ends on the user's week
  7. `d31f31c5` The web CLAUDE.md describes the five-step onboarding flow
- **Full report:** `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\onboarding-report.md` in the main checkout.
- **Verified:**
  - `pnpm --filter web type-check` passes.
  - The shared package's type-check passes.
  - eslint is clean on every changed file.
  - `npx jest __tests__/onboarding` passes: 84 tests.
- **Not verified:**
  - The app was never started, so nothing was clicked through in a browser.
  - The read-only calendar preview was never seen rendering.
  - The assistant's real behaviour (role suggestions, keeping stars) was not seen.
  - The fallback was not triggered by a real error.
  - The mobile layout was not checked.

## Where things are

All paths below are under `client/web/` in the worktree.

- **Flow:** `app/(protected)/onboarding/OnboardingFlow.tsx`.
- **Step order:** `_lib/onboardingSteps.ts` (`STEP`, `TOTAL_STEPS = 5`, `nextStepIndex` / `prevStepIndex`, `stepIndexFromV4`).
- **Steps** in `_steps/`:
  - `BrainDumpStep`: welcome and brain dump.
  - `PrioritiesStep`: starring jots.
  - `OnboardingAIStep`: the assistant.
  - `RolesStep`: the preset roles picker (fallback).
  - `WeekStep`: sleep and work hours only.
  - `RevealStep`: the read-only week.
- **Stars:** `_lib/brainDumpRows.ts` has `DumpItem.starred`, `MAX_STARRED`, `toggleStar` and `priorityForStar`. `applyBrainDump` snapshots the star along with title and type.
- **Stored progress:** `_lib/onboardingProgress.ts`, now `StoredProgress` v5. Older blobs keep their jots and owned ids. Their step index is mapped through `stepIndexFromV4`.
- **Work hours:** `_lib/workCategory.ts` has `findWorkCategoryIndex`. It matches roles named Professional, Career or Job, and a top-level Work role.
- **Sleep:** `_lib/weekTemplates.ts`, narrowed to sleep and work only.
- **Read-only calendar:** `OwnCalendar` takes a `readOnly` prop. The day-header helper moved to `app/(protected)/calendar/_components/own/dayHeader.tsx`.
- **Failed turns:** `AIDraftModal` has an `onTurnError` prop.
- **Assistant prompt** (shared package):
  - The onboarding intent block is in `client/shared/src/draft/assistantEngine/systemPrompt.ts`.
  - The goal index now shows any priority other than 4 (`promptContext.ts`).

## Decisions made

- Reaching the assistant step sets `aiMode` to MANAGED without asking, even if it was OFF. If that call fails, the fallback is shown.
- The fallback (preset roles picker) appears only in two cases:
  - turning the assistant on fails, or
  - a turn fails before anything was drafted.
- The fallback is not saved in stored progress, so a reload retries the assistant.
- The stars step has no top-right Skip. The main button reads "Skip" when nothing is starred. The whole step is skipped when the dump is empty.
- On the first screen, Continue adds any text left in the input box as a jot.
- Work hours:
  - They are matched by name to an existing work role or category, so no duplicate work role is created.
  - A null work location no longer wipes an existing category's location.
  - The location picker was removed. A location named "Work" is picked automatically.
- The read-only week imports from the calendar page's `_components`, across routes. It has a Back button next to "Go to my calendar".
- Removed:
  - the Welcome and Locations steps,
  - `LocationRows.tsx` and `locationRowRules.ts`,
  - the exercise and routine builders.
- Known edge case, carried over from the old flow: suppose the assistant deletes a jot's row. If the user then goes back to the first screen and presses Continue, the row is recreated.

## Concrete next steps (only if asked)

1. Click through the flow by hand. Start the Java API and the Next dev server, then use an account where `onboardedAt` is null. Check:
   - each step,
   - that the read-only week renders and scrolls, and that its tiles can't be clicked,
   - the mobile 3-day view,
   - that "Go to my calendar" lands on `/calendar`.
2. Watch a real onboarding assistant session. Check that it creates 3–6 roles, files every item, and keeps starred items at priority 7.
3. Force the fallback, by exhausting the daily budget or blocking the API. Check that the roles picker appears and that setup can finish.
4. Optional: fix the old edge case where `applyBrainDump` recreates jot rows the assistant deleted.

## Constraints to remember

- Run pnpm from `client/`. There is no root package.json.
- Never read `client/web/CLAUDE.md` whole: it is about 220 KB. Read only the sections you need, by offset or Grep.
- Run only type-check, eslint on changed files, and the related jest tests. Never run the full suites or a build.
- Commit in small, sentence-style commits. Do not push. Do not check out other branches.
