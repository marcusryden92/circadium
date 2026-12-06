# Onboarding: "Anything already in a calendar?"

You are adding one short page to the first-run onboarding flow of the Circadium web app, in your own git worktree branched from `feature/server`. It lets a new user bring in calendars they already keep elsewhere, so the assistant and the first week shown to them already work around those commitments.

## Where things are

- Flow: `client/web/app/(protected)/onboarding/` (`OnboardingFlow.tsx`, `OnboardingOverlay.tsx`, `_steps/`, `_lib/`, `_components/StepFrame|StepFooter|AddRow`, `onboarding.css.ts`).
- Step order: `_lib/onboardingSteps.ts` (`STEP`, `TOTAL_STEPS`, `nextStepIndex`, `prevStepIndex`, `stepIndexFromV5`, `stepIndexFromV4`). Saved progress: `_lib/onboardingProgress.ts` (`StoredProgress`, currently v6, `migrateProgress`).
- Current order: capture (brain dump), priorities (star up to three), rhythm (sleep and work hours), assistant, reveal.
- Settings -> Integrations, the existing calendar-import UI you will reuse: `client/web/app/(protected)/settings/_components/IntegrationsSection/` (`IntegrationsSection.tsx`, `_hooks/useProviderConnection.ts`, `_hooks/useExternalSourceActions.ts`, `_utils/providers.tsx` with `GOOGLE_PROVIDER` / `MICROSOFT_PROVIDER` and their `connectPath`, `_utils/integrationsDisplay.ts`, `_components/ProviderAccountRow`, `CalendarPickerList`, `SourceRow`). About 33 KB in all; read it before designing.
- Web API: `client/web/lib/api/externalCalendars.ts` (`addExternalCalendarSource` for a pasted link, `refreshExternalCalendarSource`, the Google and Microsoft status / list / add-source calls). State: the `externalCalendar` slice in `client/shared/src/state/slices/externalCalendarSlice.ts`; `client/web/hooks/useExternalCalendarBootstrap.ts` hydrates it and refreshes sources once per app load.
- The assistant's onboarding instructions: `client/shared/src/draft/assistantEngine/systemPrompt.ts` (the `ONBOARDING SESSION` block).
- `client/web/hooks/usePlatform` exists for device-aware copy.
- Tests: `client/web/__tests__/onboarding/`, `client/web/__tests__/settings/`.
- Docs: `client/web/CLAUDE.md`. Do NOT read that file whole (about 225 KB): Grep for "## First-run onboarding" and for "Three connection paths" and Read those parts by offset; edit by targeted replacement.

## The server side is already done (do not touch `server/`)

`GET {api}/integrations/google/connect` and `.../microsoft/connect` now accept `?from=onboarding`. With it, the callback redirects to `{web}/dashboard?google=connected|error` (or `?microsoft=...`) instead of `/settings?...`. Onboarding is an overlay over every protected route, so the overlay reappears on the stored step. Without the parameter the behaviour is unchanged (Settings keeps working as is). The value is a fixed keyword; never send a URL or path.

## The page

New order: capture, priorities, rhythm, **calendars**, assistant, reveal.

Title: "Anything already in a calendar?" One short line under it saying why (the plan will work around what is already booked). Then the options, each a quiet row or button, and a footer with Back and a default, unemphasized **Skip**. Skipping is the expected path for many people: no confirmation, no reminder later, nothing asked again.

Build the options from a **provider list**: a typed array of entries (id, label, how it behaves) defined in one module under `_lib/`, with the list itself and any pure logic (link normalization checks, which entries a platform shows, what the page's primary action is) kept free of React so a future phone app can extend the same list with a "This phone's calendars" entry without reworking the page. Do NOT render a disabled or "coming soon" entry for the phone now. A short comment at the list saying why it is a list (platforms add their own entries) is welcome; do not mention plans or roadmap steps.

Entries:

1. **Google** and **Microsoft**. The button navigates the browser to the provider's `connectPath` with `?from=onboarding` (build on the existing providers config; Settings must keep navigating without the parameter). Before leaving, make sure the stored progress says this step, so the return lands here. On return, read `?google=connected|error` / `?microsoft=connected|error` from the URL on this step, remove it from the URL (see how `IntegrationsSection.tsx` does it), and:
   - connected: show the account as connected and open the calendar picker straight away, reusing `useProviderConnection` and `CalendarPickerList` so the behaviour matches Settings. Adding calendars is optional; the user moves on with Continue.
   - error: one plain sentence and the button again.
   A provider that is already connected when the step opens shows as connected with its picker available.
2. **Apple**. Apple offers no web sign-in for calendars, so this reveals inline instructions plus a paste field (not a popup). The copy must say plainly, before the user does it, that this makes the calendar viewable by anyone who has the link. Steps, device-aware where `usePlatform` allows, otherwise show all three compactly. These are checked against Apple's help pages (December 2026); keep the button names exactly:
   - iPhone or iPad: open Calendar, tap **Calendars**, tap the **Info** button next to the iCloud calendar, turn on **Public Calendar**, tap **Share Link** and copy it.
   - Mac: open Calendar, hold the pointer over the calendar's name in the list, click the **Share Calendar** button, select **Public Calendar**, then copy the link shown.
   - iCloud.com (computer or tablet): go to icloud.com/calendar, select the **Calendar Information** button next to the calendar's name, turn on **Public Calendar**, select **Copy**.
   Then: paste the link below. Add a line that if the calendars in their Apple Calendar belong to a Google or Outlook account, the Google or Microsoft button above is the better route. Link to Apple's help: `https://support.apple.com/guide/icloud/share-a-calendar-mm6b1a9479/icloud`. One link imports one calendar, so after a successful add the field clears and stays available for another.
3. **Other calendar**. Just the paste field with a one-line hint (any calendar that offers a subscription or ICS link).

The paste field uses the existing ICS path (`addExternalCalendarSource`; the server normalizes `webcal://` and `https://`). Reuse `useExternalSourceActions` if it fits; otherwise call the API and dispatch the same slice actions it does. Show added calendars as a compact list on the page (name, a remove action), reusing `SourceRow` only if it does not drag the whole Settings feature set onto the page. Imported calendars default to blocking time (BUSY); do not ask about that here.

Put the Apple instructions in one component and use the same component in Settings -> Integrations next to the existing add-by-URL field (collapsed behind a small "From Apple Calendar" disclosure there), so the two places cannot drift.

## Data must be in place before the assistant and the reveal

When the user continues from this step, any added source's events must already be in the `externalCalendar` slice and the calendar regenerated, so the assistant's live state and the reveal work around them. The add calls return the events (see `applyExternalRefresh` + `updateAll()` in `useProviderConnection.addCalendar`); follow that pattern for every add and remove on this page. Check whether the once-per-load bootstrap also covers a reload mid-onboarding (it should; say in your report if it does not).

In the assistant's `ONBOARDING SESSION` instructions add one sentence: commitments from the user's connected calendars already block time in the schedule and are not items to create. Keep it to that.

## Step order and saved progress

- Insert the step between rhythm and assistant; update `STEP`, `TOTAL_STEPS`, next/previous navigation (the rule that priorities is passed over without jots stays), every Back and Continue target, and any copy that mentions what comes next.
- Bump `StoredProgress` to v7 with a mapping from the v6 step index (someone on the assistant or reveal step stays there), and keep the older migrations working by chaining them.
- The existing rule on the assistant step (Back out of it confirms when there are unsaved proposals) must still hold with the new previous step.

## What must not change

- Settings -> Integrations behaves exactly as before, apart from the new Apple disclosure. Its connect buttons still return to Settings.
- The main calendar and everything outside onboarding and the Integrations section.
- No new popups or modals in onboarding; no nagging after Skip.

## Conventions

- Run pnpm from `client/` inside your worktree; in a fresh worktree run `pnpm install --frozen-lockfile --prefer-offline` there first.
- Vanilla Extract with co-located `*.css.ts`; primitives from `@/components/ui`, tokens from `@/lib/theme`; web imports use `@/`, shared code is imported from `@circadium/shared/<path>`.
- No emojis. Comments explain why, never what, and never narrate a change or mention plans or steps of a roadmap. No summary or notes markdown files.
- Spell out "category"; the location surface is "Locations".
- Tests: the pure parts (provider list, step order, the v6 -> v7 mapping, the return-parameter reading) get unit tests under `__tests__/onboarding/`.
- Docs: update the onboarding section of `client/web/CLAUDE.md` (step count, order, the new step, StoredProgress v7) and the "Three connection paths" bullet (the `from=onboarding` return), by targeted replacement.

## Checks (the machine is small)

Only: `pnpm --filter web type-check`, the shared package's type-check if you touched shared, eslint on the files you changed, and the related jest tests (`__tests__/onboarding`, `__tests__/settings`, and any draft test you touched). Never the full suites or a build.

## Finishing

- Small commits on your branch, one sentence-style message per change stating the new behaviour. No merge commits. Do not push. Do not check out another branch.
- Before reporting, compare each file you rewrote against its previous version to make sure nothing was dropped, and check that no added line holds a collapsed block or a literal control character.
- Your report reaches the orchestrator truncated to its tail, so put the essentials LAST: the commits, what you verified and how, what you did not verify (you cannot see the page in a browser unless you run the app, and the provider round trip cannot be exercised locally; say so), and any decision the user should know about.
