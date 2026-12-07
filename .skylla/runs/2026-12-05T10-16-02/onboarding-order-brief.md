# Onboarding: step order and the reveal at a glance

You are making two small changes to the first-run onboarding flow of the Circadium web app, in your own git worktree branched from `feature/server`. The user tried the flow on staging and asked for both.

## Where things are

- Flow: `client/web/app/(protected)/onboarding/` (`OnboardingFlow.tsx`, `_steps/`, `_lib/`, `onboarding.css.ts`).
- Step order: `_lib/onboardingSteps.ts` (`STEP`, `TOTAL_STEPS`, `nextStepIndex`, `prevStepIndex`, `stepIndexFromV4`). Its comment says a reorder needs a progress version bump and a mapping in `migrateProgress` (`_lib/onboardingProgress.ts`, currently StoredProgress v5).
- Current order: capture (brain dump), priorities (star up to three), assistant, rhythm (sleep and work hours), reveal.
- The assistant's onboarding instructions: `client/shared/src/draft/assistantEngine/systemPrompt.ts` (the `ONBOARDING SESSION` block). The kickoff message is sent from `client/web/components/draft/AIDraftModal/AIDraftModal.tsx`.
- Work hours: `_lib/workCategory.ts` attaches them to an existing work role or Work category, else creates Professional > Work.
- The reveal: `_steps/RevealStep.tsx` renders `OwnCalendar` (`client/web/app/(protected)/calendar/_components/own/OwnCalendar.tsx`) with `readOnly`. The calendar takes its hour height from `hourHeightFor(isMobile)` and scrolls to `SCROLL_TIME_MINUTES` on mount.
- Tests: `client/web/__tests__/onboarding/`, `client/web/__tests__/calendar/`.
- Docs: `client/web/CLAUDE.md`, section "## First-run onboarding". Do NOT read that file whole (about 225 KB): Grep for the section and Read it by offset, edit by targeted replacement.

## Change 1: sleep and work before the assistant

New order: capture, priorities, rhythm, assistant, reveal.

- Update the step order and the next/previous navigation, including the rule that the priorities step is passed over when there are no jots, and every Back and Continue target. Saving the assistant's proposals now leads straight to the reveal.
- The rhythm step now runs before any roles exist, so it creates Professional > Work itself when the user has work hours (the existing else-branch). Check that nothing in the step assumed roles were already there.
- Assistant instructions: sleep and working hours are already set when the session starts. Replace the sentence that says the next setup step covers them with one saying they are in the live state and must not be duplicated or changed unless the user asks. Keep the instruction to reuse a role that already exists under the same name, and make sure it covers the Professional role the rhythm step may have created.
- The non-assistant fallback (preset roles when the assistant is unavailable) must still work in the new position, including when a Professional role already exists from the rhythm step: no duplicate role.
- Saved progress: bump the version and map a stored step index from the old order to the new one so someone mid-flow resumes on a sensible step with their data intact. Keep the older migrations working.
- Update copy that refers to the order (for example a subtitle that says what comes next), the tests, and the docs section.

## Change 2: the reveal shows the whole day without scrolling

Today the reveal opens at normal zoom scrolled to the morning, so only the tail of the sleep block shows and the user has to scroll. The user wants to see the whole week at a glance.

- Add an opt-in mode to `OwnCalendar` (a prop, off by default) in which the hour height is derived from the height available to the grid so that all 24 hours fit without scrolling, and no initial scroll offset is applied. Observe the container's size so it adapts on resize. Use it only from the reveal step, together with `readOnly`.
- Below a minimum hour height (choose a sensible floor, a named constant) keep that minimum and let the grid scroll, starting from the top.
- The main calendar must be unchanged: same hour height, same initial scroll, same memoization behaviour. `OwnCalendar` is memoized and the calendar page passes stable props; do not introduce a prop or state change that re-renders it on the normal path.
- At this zoom short items are thin. Make sure tiles still render sanely at small heights (no overflowing text, no broken layout); it is fine for a thin tile to show little or no title.
- If the reveal's frame has a fixed or max height in `onboarding.css.ts`, adjust it so the grid uses the space the step has without pushing the footer off screen, on desktop and on a phone.
- Put the hour-height calculation in a pure function with a unit test.

## Conventions

- Run pnpm from `client/` inside your worktree; in a fresh worktree run `pnpm install --frozen-lockfile --prefer-offline` there first.
- Vanilla Extract with co-located `*.css.ts`; primitives from `@/components/ui`, tokens from `@/lib/theme`; web imports use `@/`, shared code is imported from `@circadium/shared/<path>`.
- No emojis. Comments explain why, never what, and never narrate a change or mention plans or steps of a roadmap. No summary or notes markdown files.
- Spell out "category"; the location surface is "Locations".

## Checks (the machine is small)

Only: `pnpm --filter web type-check`, the shared package's type-check if you touched shared, eslint on the files you changed, and the related jest tests (`__tests__/onboarding`, `__tests__/calendar`, and any draft test you touched). Never the full suites or a build.

## Finishing

- Small commits on your branch, one sentence-style message per change stating the new behaviour. No merge commits. Do not push. Do not check out another branch.
- Before reporting, compare each file you rewrote against its previous version to make sure nothing was dropped, and check that no added line holds a collapsed block or a literal control character.
- Your report reaches the orchestrator truncated to its tail, so put the essentials LAST: the commits, what you verified and how, what you did not verify (you cannot see the reveal in a browser unless you run the app; say so), the minimum hour height you chose, and any decision the user should know about.
