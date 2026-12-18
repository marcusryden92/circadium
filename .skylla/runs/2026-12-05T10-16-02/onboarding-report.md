# Onboarding rebuild: report

The onboarding flow was rebuilt on branch `skylla/onboarding` in 7 commits. Type-check, lint and the onboarding tests all pass. I did NOT start the app and did NOT click through any of it in a browser. Nothing was pushed.

## Commits

1. `7427abe4` Work hours attach to an existing work role or Work category
2. `6982d7bf` Starred brain-dump jots commit with the top priority
3. `dd9df5cb` The onboarding assistant suggests roles from the dump and keeps starred priorities
4. `7d7dc2dc` The embedded assistant tells its host when a turn fails
5. `d1025f33` The own calendar renders read-only for a preview
6. `db2b6d1e` Onboarding starts with the brain dump and ends on the user's week
7. `d31f31c5` The web CLAUDE.md describes the five-step onboarding flow

## The new flow (five steps)

1. **Welcome and brain dump on one screen.** Every jot commits as a plain task. "Skip setup" finishes onboarding without doing anything else.
2. **Stars.** The user stars up to 3 jots. A starred jot commits with priority 7; unstarring puts it back to 4. The step is passed over in both directions when there are no jots.
3. **Assistant** (`intent="onboarding"`), with no opt-in gate. It suggests roles from the dump, files items under them, and keeps starred items at priority 7. If it is unavailable, the preset roles picker is shown instead (see "Decisions" below).
4. **Two questions:** sleep and work hours.
5. **Reveal.** The week is shown in the calendar's own renderer, read-only, with "Go to my calendar", which finishes onboarding and navigates to `/calendar`.

## What I verified, and how

- `pnpm --filter web type-check` (runs `tsc --noEmit` and the test tsconfig): exit 0 on the final code.
- `pnpm --filter @circadium/shared type-check`: exit 0. This run came before one string-only edit to the goal-index header text in `promptContext.ts`; the web type-check that ran after it compiles the shared sources too, and passed.
- eslint on every changed file (the onboarding folder, the onboarding tests, `AIDraftModal.tsx`, `OwnCalendar.tsx`, `dayHeader.tsx`, the calendar `page.tsx`, and the two shared prompt files): no errors.
- `npx jest __tests__/onboarding`: 2 suites, 84 tests, all pass. They include new tests for:
  - work-role matching (`findWorkCategoryIndex` / `applyWorkCategory` / `clearWorkCategoryWindows` with Career, Job and top-level Work roles, and keeping an existing location),
  - stars (the `starred` priority in `buildBrainDumpRow` / `applyBrainDump`, and `toggleStar` with the 3-star cap),
  - the progress migration to v5, including the old step indices and dropping the v4 exercise and routine fields,
  - step order (skipping the stars step when the dump is empty),
  - `toWeekState` narrowed to sleep and work.

  One earlier run printed a jest "worker process has failed to exit gracefully" warning; the final run was clean.
- I didn't touch any draft tests, so I didn't run them. I didn't run the full lint or test suites, or a build, as the brief asked.
- I read the code of `OwnCalendar`'s drag hook to confirm that its window listeners (Escape key, touchmove) only act during a drag, which can't start in read-only mode.

## What I did NOT verify by hand

- **I did not run the app and did not click through the flow** in a browser, on desktop or mobile.
- **I did not see the read-only calendar preview render.** Not checked: its layout inside the overlay, that it scrolls with the mouse wheel while the tiles can't be clicked (that depends on the `inert` attribute and is untested), the mobile 3-day view, and that the final button lands on `/calendar`.
- **Assistant behaviour:** whether it actually suggests 3–6 roles, files every item under one, keeps starred items at 7, and leaves sleep and work hours alone. That is prompt behaviour and only shows up in a real session.
- **The fallback with a real error:** daily budget used up, Anthropic unreachable, or the `setMode(MANAGED)` call failing.
- **The new and changed screens' visual design:** the star rows, the "Starting the assistant…" line, the narrowed sleep and work step, and the capture screen without the logo.

## The reveal

I used the read-only embed you preferred; the change was moderate.

- `OwnCalendar` takes a new `readOnly` prop. With it:
  - the pointer handlers aren't attached, so nothing can be dragged,
  - the tile layers are marked `inert`, so they can't be clicked or tabbed to, while the column underneath still takes the mouse wheel and the grid scrolls,
  - no resize handles, edit pop-ups or new-plan pop-up are rendered,
  - the spacing for the floating bottom menu is dropped.
- The onboarding code imports `OwnCalendar` straight from the calendar page's folder (`app/(protected)/calendar/_components/own/`).
- I moved the day-header helper out of the calendar `page.tsx` into `_components/own/dayHeader.tsx`, so both places can use it.
- The week is anchored the same way as the calendar page (`anchorForView`).
- Besides the "Go to my calendar" button, the reveal also has a Back button.

## Decisions you should know about

- **Turning the assistant on:** reaching the assistant step sets `aiMode` to MANAGED without asking if it isn't already, even if it was OFF. Skipping setup from the first screen does not touch `aiMode`. I didn't touch Settings, `AssistantGate` or the server.
- **When the fallback kicks in:** it switches to the preset roles picker (`RolesStep`, saved with `reconcileRoleCategories`) only when:
  - turning the assistant on fails, or
  - a turn fails (the new `onTurnError` callback on `AIDraftModal`) before the assistant has drafted anything.

  If proposals are already on screen, the assistant stays so the user can save them or retry in the chat. In both cases the user can finish onboarding.
- **Fallback doesn't stick:** it isn't saved in stored progress, so a reload tries the assistant again.
- **Fallback picker prefill:** it is pre-filled from the existing top-level categories once it shows and the data has loaded. Roles the assistant saved are never owned by the flow, so the picker never deletes them.
- **Priority in every assistant session:** the shared goal index now lists any priority other than the neutral 4. That's how the assistant sees the stars, but it applies to the normal assistant too, not just onboarding.
- **Kickoff message:** the onboarding kickoff now also asks for a few roles to file the jots under.
- **Work hours:**
  - They attach to a Work sub-category under a Professional, Career or Job role, or to a top-level Work role itself.
  - Only if none of those exist does the flow create a Work sub-category: under the first of those roles if one exists, otherwise under a new Professional role. No duplicate work role is created.
  - Leaving the work location empty no longer wipes the location of an existing category.
  - The location picker is gone from the step; a location named "Work" is picked silently.
- **Stars:**
  - The stars step has no top-right Skip. The main button reads "Skip" when nothing is starred, which is the one-tap skip.
  - A fourth star is refused rather than unstarring another jot.
- **Capture:** text still sitting in the input box is added as a jot when the user presses Continue, so a single typed thought isn't lost.
- **Leaving the assistant step:** Back and Skip both ask before throwing away unsaved proposals. Skip and Continue move on to the sleep and work step (the old AI step's Skip finished onboarding instead).
- **Removed:**
  - the Welcome and Locations steps,
  - `LocationRows.tsx` and `locationRowRules.ts`,
  - the exercise and routine template builders,
  - their tests, and the styles that were no longer used.
- **Stored progress:** it is now version 5.
  - Older saved progress keeps its jots and owned-id sets.
  - Someone mid-flow resumes on the first screen, or on the assistant if they were on the old AI step.
  - Exercise and routine fields in an old saved week form are dropped.
- **Analytics:** `onboarding_finished` gained an `assistantFallback` property. No new event was added.
- **Edge case from the old flow:** if the assistant deletes or merges a jot's row and the user goes back to the first screen and presses Continue, that row is recreated. The old flow already did this.
- **Docs:** I updated `client/web/CLAUDE.md` by targeted edits only (the file was never read in full). Changed: the onboarding line of the directory map, the onboarding tests line, the "First-run onboarding" section, the embedded-mode paragraph, the Roles wording note, the `aiMode` migration note, and the `OwnCalendar` stack line.
