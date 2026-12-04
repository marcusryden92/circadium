# settings function inventory

Covers `client/web/app/(protected)/settings`, recursively (page, `_components/*`). The `index.ts` files are one-line re-exports and are not listed.

## 1. Inventory

### client/web/app/(protected)/settings/page.tsx
- `SettingsPage`: async server component; loads `currentUser()` from `@/lib/auth`, returns null when signed out, otherwise maps the user to the `SettingsView` prop shape (`name ?? undefined`, `email ?? undefined`, role, 2FA flag, isOAuth, signInProviders).

### client/web/app/(protected)/settings/_components/SettingsView.tsx
- `SettingsView`: client shell; left sub-nav of sections plus a header (`PageHeader`) with the user badge and a sign-out button (`useSignOut`); renders the selected section.
- Constant `SECTIONS` (private): ordered nav entries `{ id, label, lucide icon, danger? }` for profile, account, scheduling, ai, notifications, integrations, data, danger.
- Constant `SECTION_META` (private): `SectionId` to `{ title, sub }`, where `sub` is a middle-dot-separated keyword line ("email · password · two-factor · linked sign-ins").
- Constant `COMING_SOON_COPY` (private): copy for the notifications placeholder section.
- Inline (line 122): display-name fallback chain `user.name || user.email || "Signed in"`.
- Inline (line 138): class-name joining with template literals and `""` for off states (`subnavItem`, active, danger-when-inactive); no `clsx`.

### client/web/app/(protected)/settings/_components/StatusLine/StatusLine.tsx
- `StatusLine`: small generic presentational component. Props `{ status: ServerActionStatus }` (from `@/hooks/useServerAction`, shape `{ tone, text } | null`). Renders nothing for null; otherwise a `<span>` with the footer-message class plus a success class when `tone === "success"`, else the error class, containing `status.text`. Used by every settings card for save feedback.

### client/web/app/(protected)/settings/_components/ComingSoonSection/ComingSoonSection.tsx
- `ComingSoonSection`: small presentational placeholder card. Props `{ title, body }`; renders a card with "<title> · coming soon" and the body text.

### client/web/app/(protected)/settings/_components/AccountSection/AccountSection.tsx
- `AccountSection`: composes `EmailCard`, `PasswordCard` and `TwoFactorCard` (both hidden for OAuth users), and `ProvidersCard`.

### client/web/app/(protected)/settings/_components/ProfileSection/ProfileSection.tsx
- `ProfileSection`: "Identity" card with a name input (max 80) saved through `settings` from `@/lib/api/profile` via `useServerAction`; `StatusLine` feedback.
- Inline (line 20): dirty check `name.trim() !== (user.name ?? "")`.
- Inline (lines 22-28): save flow `clear(); result = await run(...); if (!result) return; error ? setError : success ? setSuccess`. The same result-to-status dispatch appears in `EmailCard`, `usePasswordChange`, `TwoFactorCard`, `DangerSection` (see section 3).
- Inline (line 24): empty-after-trim name sent as `undefined` (`name.trim() || undefined`).

### client/web/app/(protected)/settings/_components/ProvidersCard/ProvidersCard.tsx
- `ProvidersCard`: "Linked sign-ins" card; one row per `SIGN_IN_PROVIDERS` entry (from `@/lib/session/oauthSignIn`) with the first letter of `PROVIDER_NAMES[provider]` as an icon, the name, and "linked · <email>" or "not connected".
- Inline (line 23): `new Set(user.signInProviders ?? [])` membership set.
- Inline (line 29): first-character monogram `PROVIDER_NAMES[provider][0]` (no uppercasing; relies on the name already being capitalized).

### client/web/app/(protected)/settings/_components/EmailCard/EmailCard.tsx
- `sendEmailChange` (private): `{ currentPassword, newEmail }` to `{ success }` with "We sent a link to <newEmail>. Your email changes once you open it." after `requestEmailChange` (`@/lib/api/auth`), or `{ error: describeApiError(error) }` on a throw. Adapter that turns a throwing API call into the `{ success?, error? }` shape `useServerAction` callers dispatch on.
- `EmailCard`: email field, password field shown only when the email changed, validated with `EmailChangeSchema.safeParse` (first issue message, fallback "Check the details and try again."); OAuth users see a read-only field and a note.
- Inline (line 41): case-insensitive dirty check `email.trim().toLowerCase() !== (user.email ?? "").toLowerCase()`.
- Inline (line 51): zod first-issue error extraction `parsed.error.issues[0]?.message ?? <fallback>`; the same idiom is in `usePasswordChange` (line 49-54).

### client/web/app/(protected)/settings/_components/PasswordCard/PasswordCard.tsx
- `PasswordCard`: current / new / confirm password fields with `PasswordStrength` (email passed as a user input), placeholder "At least <MIN_PASSWORD_LENGTH> characters"; all state in `usePasswordChange`.

### client/web/app/(protected)/settings/_components/PasswordCard/usePasswordChange.ts
- Constant `CHANGED` (private): success copy "Password changed. Other browsers and devices were signed out."
- `submitPasswordChange` (private): `{ currentPassword, newPassword }` to `{ success: CHANGED }` after `changePassword` (`@/lib/api/auth`), or `{ error: describeApiError(error) }`. Same try/catch-to-`{ success, error }` adapter shape as `sendEmailChange` and `saveTwoFactor`.
- `usePasswordChange`: hook holding the three password strings; `filled` is true when all three are non-empty; `submit` validates with `PasswordChangeSchema.safeParse`, prefixes "New password: " to an issue whose path starts with `newPassword`, else the issue message or "Check the passwords and try again."; on success sets the status and clears all three fields (`reset`). Returns `{ values, setters, status, isPending, filled, submit, reset }`.

### client/web/app/(protected)/settings/_components/TwoFactorCard/TwoFactorCard.tsx
- `saveTwoFactor` (private): `{ currentPassword, enabled }` to `{ success: "Two-factor authentication enabled." | "... disabled." }` after `setTwoFactor` (`@/lib/api/auth`), or `{ error: describeApiError(error) }`. Same adapter shape as above.
- `TwoFactorCard`: on/off switch that opens a `ConfirmModal` asking for the current password; danger tone when turning off; the modal shows the error status inline; the card footer shows `StatusLine` only when the modal is closed.
- Inline (lines 93, 102): toggle-switch markup (button with `aria-pressed`, a knob span, on classes joined by template literal). Same markup and the same `toggleSwitch` / `toggleKnob` classes are used in `SchedulingSection` (see section 3).
- Inline (line 121): inline `style` flex column with `space["3.5"]` gap for the modal body.

### client/web/app/(protected)/settings/_components/DangerSection/DangerSection.tsx
- `sendDeletionEmail` (private): `{ confirmEmail, password? }` to `{ success: "Confirmation email sent to <confirmEmail trimmed and lowercased>." }` after `requestAccountDeletion` (`@/lib/api/auth`), or `{ error: describeApiError(error) }`. Fourth copy of the try/catch-to-`{ success, error }` adapter.
- `DangerSection`: "Account deletion" card with a danger button opening a `ConfirmModal` that asks the user to type their email (and their password unless OAuth); the request only sends the confirmation email.
- Inline (lines 41-44): email normalization `(s ?? "").trim().toLowerCase()` on both sides, then equality; empty account email never matches.
- Inline (line 45): `canRequest` gate (email matches, password present when required, not pending).
- Inline (lines 48-54, 70-72): close-and-reset of modal fields; the same "close unless pending, clear fields" shape is `TwoFactorCard.close`.
- Inline (lines 110, 137-143): modal body flex column with `space["3.5"]` gap and an inline-styled error span (`fontSize: 12, opacity: 0.85`, `aria-live="polite"`) showing `status.text` when `status.tone === "error"`; identical block in `TwoFactorCard` (lines 121, 136-140; that copy omits `color: "inherit"`).

### client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx
- Type `Status` (private): local `idle | working | done | error(message)` union, separate from `ServerActionStatus`.
- Constant `IMPORT_MODES` (private): `SegmentedControl` options `[{ key: "replace", label: "Replace everything" }, { key: "add", label: "Add a copy" }]`.
- `DataSection`: export card, import card (mode picker, hidden file input, replace confirmation modal), privacy card linking `/privacy`.
- `handleExport` (component body): calls `exportUserData` (`@/lib/api/dataTransfer`), then downloads the result as pretty-printed JSON (`JSON.stringify(data, null, 2)`, `application/json` Blob, object URL, temporary `<a download>` appended to `document.body`, clicked, removed, URL revoked). File name `circadium-data-<YYYY-MM-DD>.json`.
- Inline (line 49): date stamp `new Date().toISOString().slice(0, 10)` (UTC date, so it can be the previous or next local day near midnight).
- `onFilePicked` (component body): takes the first picked file, resets the input value so the same file can be picked again, `JSON.parse(await file.text())` with "That file isn't valid JSON." on failure; replace mode stores the parsed value for the confirmation modal, add mode imports immediately.
- `runImport` (component body): `importUserData(parsed, mode)`, error message or "done", then `window.location.reload()` after 900 ms.

### client/web/app/(protected)/settings/_components/AISection/AISection.tsx
- `AISection`: three cards over `useAiAccess` (`@/components/ui`): assistant mode (BYOK / off) via `SegmentedControl`, default model picker (shown only in BYOK mode), and the per-device API key (save with validation, remove behind a `ConfirmModal`). Each card keeps its own busy flag and a `ServerActionStatus` set by hand rather than through `useServerAction`.
- `handleModeChange` (component body): maps the "byok" / "off" choice to `AiMode.BYOK` / `AiMode.OFF`, no-op when unchanged or busy; success text "Assistant enabled." / "Assistant turned off.", error "Couldn't update — try again.".
- `handleModelChange` (component body): calls `setModel`, swallows the error (the hook reverts).
- `handleSaveKey` / `handleRemoveKey` (component body): save trims-for-emptiness but sends the raw draft; result `{ ok, message }` to a status; remove always reports success.
- Inline (line 37): `AiMode` enum to local `"byok" | "off"` choice (`mode === AiMode.BYOK ? "byok" : "off"`), reversed at line 41.
- Inline (line 68): `AI_MODELS.find((m) => m.id === model)` model lookup.
- Inline (line 116): `AI_MODELS.map((m) => ({ key: m.id, label: m.label }))` to `SegmentedControl` options.
- Inline (lines 43-54, 72-81): hand-rolled busy / status / try-catch flow that `useServerAction` exists to replace.

### client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx
- Constant `MODES` (private): `TransportMode` to label and lucide icon, in order DRIVING "Driving" (Car), TRANSIT "Transit" (Train), BICYCLING "Cycling" (Bike), WALKING "Walking" (Footprints).
- Constant `WEEK_START_OPTIONS` (private): `SegmentedControl` options keyed by the weekday integer as a string: "1" Monday, "6" Saturday, "0" Sunday (only three allowed starts; labels are long weekday names written out by hand).
- `SchedulingSection`: cards for default transport mode (icon buttons), week start (`SegmentedControl`), travel events toggle (dispatch only, no server call here), refresh-all travel times (behind a `ConfirmModal`, disabled with fewer than two locations) and a read-only buffer line. Reads Redux `schedulingSettings`, `useWeekStartDay`, `useLocations`, `useCalendarActions().markSynced`.
- `saveMode` / `saveWeekStart` (component body, `useCallback`): call `updateSchedulingPreferences` with one field and return the value, so `useServerAction.run` yields `undefined` only on failure.
- `setMode` / `setWeekStart` (component body): same optimistic flow twice: skip when unchanged, dispatch the Redux setter first, `run`, then "Failed to save <thing>." or "<Thing> updated."; no rollback of the optimistic dispatch on failure.
- `handleRefreshAll` (component body): `refreshAllTravelTimes(transportMode)`, dispatches `setAllTravelTimes`, `markSynced("travelTimes", ...)`, message "Refreshed N travel times." plus " M pair(s) couldn't be routed." when some failed.
- Inline (line 107, 178): weekday integer to and from a string key (`Number(key) as WeekDayIntegers`, `String(weekStartDay) as WeekStartKey`).
- Inline (line 135): pluralize `pair${n > 1 ? "s" : ""}` (note `> 1`, so 0 would read "pair", but this branch only runs for `failed > 0`).
- Inline (lines 197-207): toggle-switch markup identical to `TwoFactorCard` (see section 3).
- Inline (line 155): active-class join by template literal.

### client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx
- Type `ModeKey` and constant `MODE_OPTIONS` (private): `SegmentedControl` options for an external source's mode, `BUSY` "Blocks time", `VISUAL` "Overlay only".
- Constant `FALLBACK_DOT_COLOR` (private): `"#8b8b8b"`, the dot color for a picker calendar with no provider color.
- `IntegrationsSection`: the Integrations tab: Google and Microsoft connect / disconnect / calendar pickers, add-ICS-by-URL form, and the list of connected sources with per-source mode, color, location, enable, refresh, remove. About 25 `useState` hooks, two fully parallel sets for Google and Microsoft.
- Inline (lines 128-131, effect): loads Google and Microsoft connection status once on mount (`getGoogleCalendarStatus`, `getMicrosoftCalendarStatus`), `null` meaning still loading.
- Inline (lines 136-156, effect): reads `?google=` and `?microsoft=` OAuth callback flags from `window.location.search` with `URLSearchParams`, maps "connected" to "<Provider> account connected." and anything else to "<Provider> connection failed — try again.", then strips the whole query with `window.history.replaceState(null, "", window.location.pathname)`.
- Inline (lines 158-180): per provider, `externalSources.filter(s => s.kind === ExternalCalendarKind.X)` then a `Set` of their `url` (the provider calendar id) to mark already-added calendars in the picker; written out twice (Google, Microsoft).
- Inline (lines 182-188): `eventCountBySource`, a count-by-key `Map<sourceId, number>` over `externalEvents` (`counts.set(k, (counts.get(k) ?? 0) + 1)`).
- `handleAdd` (component body): ICS add through `useServerAction(addExternalCalendarSource)`; ignores a blank URL; empty name sent as `undefined`; on success dispatches `applyExternalRefresh`, `updateAll()`, clears the form and reports `Connected "<name>" — N events imported.` (no pluralization: "1 events").
- `handleRefresh` (component body): per-source busy id, `refreshExternalCalendarSource`; success dispatches `applyExternalRefresh` + `updateAll()`, failure with a returned source dispatches `upsertExternalSource` (to show `lastError`).
- `handlePatch` (component body): optimistic source patch: dispatch `upsertExternalSource({ ...source, ...patch })`, `updateAll()` when `regen`, then `updateExternalCalendarSource`; on failure re-dispatches the original source and regenerates again.
- `openPicker` / `openMsPicker` (component body): identical except the API and state setters: open, clear error, set calendars to `null` (loading), list calendars, on failure set `[]` and the error.
- `handleAddGoogle` / `handleAddMicrosoft` (component body): identical except the API and the field names (`summary` / `backgroundColor` for Google, `name` / `hexColor` for Microsoft): mark the calendar as adding, call the add API, on success `applyExternalRefresh` + `updateAll()`, else set the picker error; clear the adding id in `finally`.
- `handleDisconnect` / `handleDisconnectMicrosoft` (component body): near-identical: close the confirm, call disconnect, return on failure, mark not connected, close and reset the picker, dispatch `removeExternalSource` per `removedSourceIds`, `updateAll()` when any were removed, set a provider notice (Google varies on `result.revoked`; Microsoft always tells the user to revoke in their account settings).
- `handleRemove` (component body): optimistic source delete: snapshots the source's events (`externalEvents.filter(e => e.sourceId === id)`), dispatches `removeExternalSource` + `updateAll()`, and on failure restores with `applyExternalRefresh({ source, events })` + `updateAll()`.
- Inline (lines 412-414, 424-426): Enter-key submit handler `if (e.key === "Enter") void handleAdd()` repeated on both inputs.
- Inline (lines 444-494 and 540-590): the provider account row (title "<Provider> account · <email or 'connected'>", notice-or-hint line, picker toggle + Disconnect when connected, else a Connect button that navigates to `${apiUrl()}/integrations/<provider>/connect`) written out twice; only copy and setters differ.
- Inline (lines 496-538 and 592-629): the calendar picker list (error line, "Loading calendars…" while null, one row per calendar with a color dot falling back to `FALLBACK_DOT_COLOR`, name, role label, Add / Adding… / Added button) written out twice. Role label: Google "primary" / "free/busy only" for `accessRole === "freeBusyReader"` / raw `accessRole`; Microsoft "primary" when `isDefault`, else empty.
- Inline (lines 646-650): source kind to subtitle: GOOGLE "Google · <calendarId>", MICROSOFT "Microsoft account calendar", ICS the feed URL.
- Inline (line 641): conditional class join `${sourceRow}${enabled ? "" : " " + disabledNote}`.
- Inline (lines 713-722): source meta line "<N> events" (no singular form) + " · refreshed <date-fns format(lastFetchedAt, "MMM d, HH:mm")>" (e.g. "Dec 3, 14:05", 24h) + an overlay-only note when `mode === "VISUAL"`.
- Inline (lines 767, 785): parenthesized count suffix `count > 0 ? " (N)" : ""` in both disconnect modal bodies.

## 2. Duplicates of existing helpers

- `IntegrationsSection.tsx:715-718` formats `lastFetchedAt` with date-fns `format(new Date(iso), "MMM d, HH:mm")`. Same output as `formatStarts` (private) in `client/web/components/draft/JsonTreeView/JsonTreeView.tsx:294` ("Dec 3, 14:05"). Difference: `formatStarts` returns the raw string for an invalid ISO; the settings copy has no guard, and date-fns `format` throws `RangeError` on an Invalid Date. `GraphCanvas.tsx:1025` (graph chunk) uses the same format string as well. The two private helpers could become one exported `formatShortDateTime` in `client/web/utils/timeFormatting.ts`.
- `IntegrationsSection.tsx:84` `FALLBACK_DOT_COLOR = "#8b8b8b"` is the same value with the same job (an external calendar source with no color) as `FALLBACK_ACCENT` in `client/web/components/events/ExternalEventPopover/ExternalEventPopover.tsx:54`. One exported constant would do. `client/web/utils/colorUtils.ts` would fit, or next to the external-calendar domain in shared.
- `TwoFactorCard.tsx:91-103` and `SchedulingSection.tsx:197-207` hand-roll a toggle switch (a `<button aria-pressed>` with a knob span, styled by `toggleSwitch` / `toggleKnob` in `settings/page.css.ts`). `client/web/components/ui/Switch/Switch.tsx` (Radix `@radix-ui/react-switch`) already covers this, and `IntegrationsSection.tsx:680` in this same chunk uses it. Differences: Radix renders `role="switch"` + `aria-checked` rather than `aria-pressed`, and its look comes from `Switch.css.ts`, not the settings classes. TwoFactorCard opens a confirm modal instead of flipping state. Radix supports that too: keep it controlled (`checked={enabled}`) and open the modal from `onCheckedChange`.
- `AISection.tsx:39-55, 70-82` hand-rolls `busy` flags, `ServerActionStatus` state and try/catch, which is the job of `useServerAction` (`client/web/hooks/useServerAction.ts`). Not identical: `useServerAction` calls `ensureFreshSession()` before the action, gets pending from `useTransition`, and reports a throw as `err.message`, while AISection shows the fixed "Couldn't update — try again.". `handleSaveKey` never reaches our server (device vault plus Anthropic), so skipping the session refresh is fine there. `handleModeChange` does call the profile API.
- `EmailCard.tsx:12-24`, `usePasswordChange.ts:11-21`, `TwoFactorCard.tsx:24-38`, `DangerSection.tsx:13-25`: each wraps a throwing `lib/api/auth` call in try/catch and returns `{ error: describeApiError(error) }`. That re-implements the catch in `useServerAction.run` with a different message mapper: the hook uses `err.message` or "Something went wrong", the adapters use `describeApiError` (`client/web/lib/api/errorMessage.ts`), which rewrites network, 429, 5xx and field-error cases. If the hook used `describeApiError` in its catch, all four adapters would reduce to "call the API, return the success text", and the Locations callers of the hook would get the better messages too.
- `SchedulingSection.tsx:58-62` `WEEK_START_OPTIONS` hard-codes "Monday", "Saturday", "Sunday". These equal shared `WEEKDAY_LONG_LABELS[1]`, `[6]`, `[0]` (`client/shared/src/domain/weekdays.ts`). Same output; it could be built as `[1, 6, 0].map(d => ({ key: String(d), label: WEEKDAY_LONG_LABELS[d] }))`.
- `SchedulingSection.tsx:49-54` `MODES` lists the four transport modes in the same order as shared `TRANSPORT_MODES` (`client/shared/src/draft/draftSettings.ts:8`, values only, no labels) and as `TRANSPORT_MODE_OPTIONS` in `client/web/app/(protected)/locations/_constants.tsx:8` (locations chunk). Not identical to the locations constant: there the labels are "Bike" / "Walk" (here "Cycling" / "Walking"), the icons are size 11 with stroke 2.4 (here 16 / 2), and the label is prebuilt JSX rather than `{ label, Icon }` data. A shared `TransportMode` to `{ label, Icon }` table in `client/web/utils` would serve both if the wording is unified.
- Not duplicates, checked: no shared pluralize helper exists. `describeApiError`'s private `tryAgainLater` pluralizes inline, and settings both pluralizes inline (`SchedulingSection.tsx:135`) and fails to pluralize (`IntegrationsSection.tsx:211, 713`, "1 events"). No shared count-by-key helper exists either (`eventCountBySource` at `IntegrationsSection.tsx:182`); shared `groupByParent` groups into lists, not counts.

## 3. Duplicates within the chunk

- **try/catch-to-`{ success, error }` adapter, 4 copies**: `sendEmailChange` (EmailCard:12), `submitPasswordChange` (usePasswordChange:11), `saveTwoFactor` (TwoFactorCard:24), `sendDeletionEmail` (DangerSection:13). Same shape; only the API function and the success text differ. Home: make `useServerAction` map throws through `describeApiError` (`client/web/hooks/useServerAction.ts`). Failing that, one `withSuccessMessage(apiFn, successText)` in `settings/_utils/`.
- **result-to-status dispatch, 5 copies**: `clear(); const result = await run(...); if (!result) return; if (result.error) setError(...) else if (result.success) setSuccess(...)` in ProfileSection:22-28, EmailCard:44-62, usePasswordChange:41-68, TwoFactorCard:64-77, DangerSection:56-74. Each copy also runs its own on-success side effect (clear the password fields, close the modal, flip `enabled`). Home: a `runReporting(args, { onSuccess })` returned by `useServerAction`, or a settings-local `_hooks/useResultAction.ts`.
- **toggle-switch markup, 2 copies**: TwoFactorCard:91-103, SchedulingSection:197-207. The markup and classes are identical; only the handler and aria-label differ. IntegrationsSection:680 in the same chunk uses `components/ui/Switch` instead, so settings has two switch looks. Home: `components/ui/Switch` (see section 2).
- **password-confirm modal body, 2 copies**: TwoFactorCard:120-142 and DangerSection:109-146. Both are a flex column with `space["3.5"]` gap, a paragraph, a `PasswordInput` field and an inline-styled error span (`fontSize: 12`, `opacity: 0.85`, `aria-live="polite"`) shown when `status?.tone === "error"`. The DangerSection span adds `color: "inherit"`. Home: a `ModalErrorText` (or a `variant` on `StatusLine`) in `settings/_components/`. The flex-column inline style could become a class in `page.css.ts`.
- **close-modal-and-reset, 2 copies**: TwoFactorCard `close` (58-62) and DangerSection `closeModal` (48-54). Both return early while pending, close the modal and clear the typed fields; DangerSection also clears the status. Small enough to leave.
- **zod first-issue message, 2 copies**: EmailCard:51 (fallback "Check the details and try again.") and usePasswordChange:49-54 (fallback "Check the passwords and try again.", plus a "New password: " prefix when `issue.path[0] === "newPassword"`). `components/auth/LoginForm.tsx:147` (outside the chunk) reads `issues[0]?.message` too. Home: `firstIssueMessage(error, fallback)` in `client/web/schemas/` if more forms adopt the pattern; two copies alone are marginal.
- **email normalization, 3 sites**: DangerSection:41 and :44 (`(s ?? "").trim().toLowerCase()` on both sides), DangerSection:20 (success copy), EmailCard:41 (trims and lowercases the draft but only lowercases the stored email). Home: `normalizeEmail` in `client/web/utils` if kept; minor.
- **Google / Microsoft parallel code inside IntegrationsSection** (one file, but it is the biggest repeat in the chunk): status state + notice (lines 100-126), source filter + id set (158-180), `openPicker` / `openMsPicker`, `handleAddGoogle` / `handleAddMicrosoft`, `handleDisconnect` / `handleDisconnectMicrosoft`, the account row JSX (444-494 / 540-590), the picker list JSX (496-538 / 592-629), the disconnect modals (758-795). Per provider, only the API functions, the calendar entry field names (`summary` / `backgroundColor` / `accessRole` vs `name` / `hexColor` / `isDefault`) and the copy differ. Home: a `useProviderConnection(provider)` hook in `IntegrationsSection/_hooks/` plus `ProviderAccountRow` and `CalendarPickerList` in `IntegrationsSection/_components/`, with a small per-provider adapter that normalizes a list entry to `{ id, name, color, roleLabel }`.
- **optimistic dispatch flows, 4 sites with different rollback**: SchedulingSection `setMode` / `setWeekStart` dispatch first and never roll back on failure. IntegrationsSection `handlePatch` and `handleRemove` dispatch first and restore the snapshot on failure. Worth unifying the rule (roll back or not), not necessarily the code.
- **class joining by template literal**, many sites (SettingsView:138, TwoFactorCard:93/102, SchedulingSection:155/199/205, IntegrationsSection:641). `clsx` is already a dependency (`client/web/package.json`, used in calendar/page.tsx and DashboardHeader). Cosmetic.

Cross-chunk hints for the comparing worker (not inside this chunk):
- `StatusLine` vs the inline status spans in `app/(protected)/feedback/_components/SupportCard/SupportCard.tsx:86-97` and `SuggestionWall/SuggestionWall.tsx:161-171`. Same job (render a `{ tone, text }` status or nothing). The feedback copies color the text with an inline `vars.status.error` / `vars.status.success` style; StatusLine swaps classes from `settings/page.css.ts`. `StatusLine` could move to `client/web/components/ui/` and serve both.
- `DataSection.handleExport` (46-56) vs `admin/feedback/page.tsx` `handleDownload` (97-110): both download JSON as a pretty-printed Blob through a temporary anchor. Differences: the settings copy appends the anchor to `document.body` before clicking and removes it after; the admin copy clicks it detached. File names differ (`circadium-data-<UTC date>.json` vs `circadium-report-<id>.json`). Home: `downloadJson(data, filename)` in `client/web/utils/`.
- `AISection.tsx:116` maps `AI_MODELS` to `SegmentedControl` options; `components/draft/AIDraftModal/AIDraftModal.tsx:1281` maps the same list to its model menu (JSX). Different output; only the lookup is shared.

## 4. Bloat marks

- **`IntegrationsSection/IntegrationsSection.tsx`, 798 lines.** About 25 `useState` hooks and 10 handlers, half of them the Google / Microsoft twins listed in section 3. Moves:
  - to `IntegrationsSection/_hooks/useProviderConnection.ts`: the per-provider status / notice / picker state with `openPicker`, `handleAdd<Provider>` and `handleDisconnect<Provider>`, parameterized by a provider adapter. That removes roughly 150 lines of handler code and half the state.
  - to `IntegrationsSection/_hooks/useExternalSourceActions.ts` (or keep in the component): `handleAdd` (ICS), `handleRefresh`, `handlePatch`, `handleRemove`, the optimistic source mutations.
  - to a sibling `IntegrationsSection.ts` (pure): the OAuth callback flag read (lines 136-156, as `readOAuthNotices(search)` returning both notices), `sourceSubtitle(source)` (646-650), `sourceMetaLine(count, lastFetchedAt, mode)` (713-722), `googleCalendarRoleLabel(entry)` (519-523), `eventCountBySource` as `countBySourceId(events)`.
  - to `IntegrationsSection/_components/`: `ProviderAccountRow`, `CalendarPickerList`, `SourceRow`. These are components, but extracting them is what makes the twin JSX blocks collapse.
- **`SchedulingSection/SchedulingSection.tsx`, 266 lines.** Borderline, not marked. `setMode` / `setWeekStart` repeat one optimistic-save flow, and `MODES` / `WEEK_START_OPTIONS` could become shared tables (section 2), but the file is not hard to read as it stands.
- **The settings `_components` as a group.** No single other file qualifies. AISection (199 lines) and DataSection (202 lines) carry three or four body handlers each, all tied to their own state. The repeated adapter and dispatch code across the account cards (section 3) is better fixed once in `useServerAction` than by moving code out of any one card.

## 5. Compare index

topic | name or "inline" | file:line | behavior in at most 12 words
--- | --- | --- | ---
display-name | inline | client/web/app/(protected)/settings/_components/SettingsView.tsx:122 | name, else email, else "Signed in"
class-join | inline | client/web/app/(protected)/settings/_components/SettingsView.tsx:138 | template-literal class join with empty-string off states
section-nav | SECTIONS | client/web/app/(protected)/settings/_components/SettingsView.tsx:55 | settings nav entries: id, label, lucide icon, danger flag
section-nav | SECTION_META | client/web/app/(protected)/settings/_components/SettingsView.tsx:71 | section id to title and middle-dot keyword subtitle
status-message | StatusLine | client/web/app/(protected)/settings/_components/StatusLine/StatusLine.tsx:10 | renders `{tone,text}` status span, null renders nothing
validation | inline | client/web/app/(protected)/settings/_components/ProfileSection/ProfileSection.tsx:20 | dirty check: trimmed draft vs stored name
action-result | inline | client/web/app/(protected)/settings/_components/ProfileSection/ProfileSection.tsx:22 | run, then error/success result to status setters
provider-labels | inline | client/web/app/(protected)/settings/_components/ProvidersCard/ProvidersCard.tsx:29 | first character of provider name as monogram icon
api-error-adapter | sendEmailChange | client/web/app/(protected)/settings/_components/EmailCard/EmailCard.tsx:12 | throwing API call to `{success}` or `{error: describeApiError}`
validation | inline | client/web/app/(protected)/settings/_components/EmailCard/EmailCard.tsx:41 | case-insensitive email dirty check
validation | inline | client/web/app/(protected)/settings/_components/EmailCard/EmailCard.tsx:51 | zod first issue message with fallback text
api-error-adapter | submitPasswordChange | client/web/app/(protected)/settings/_components/PasswordCard/usePasswordChange.ts:11 | throwing API call to `{success}` or `{error: describeApiError}`
form-state | usePasswordChange | client/web/app/(protected)/settings/_components/PasswordCard/usePasswordChange.ts:23 | three password fields, zod validate, submit, reset on success
validation | inline | client/web/app/(protected)/settings/_components/PasswordCard/usePasswordChange.ts:49 | zod first issue, "New password: " prefix for newPassword path
api-error-adapter | saveTwoFactor | client/web/app/(protected)/settings/_components/TwoFactorCard/TwoFactorCard.tsx:24 | throwing API call to `{success}` or `{error: describeApiError}`
toggle-switch | inline | client/web/app/(protected)/settings/_components/TwoFactorCard/TwoFactorCard.tsx:91 | hand-rolled aria-pressed toggle button with knob
modal-error | inline | client/web/app/(protected)/settings/_components/TwoFactorCard/TwoFactorCard.tsx:136 | inline-styled error span when status tone is error
api-error-adapter | sendDeletionEmail | client/web/app/(protected)/settings/_components/DangerSection/DangerSection.tsx:13 | throwing API call to `{success}` or `{error: describeApiError}`
validation | inline | client/web/app/(protected)/settings/_components/DangerSection/DangerSection.tsx:41 | trim+lowercase both emails, require non-empty equal
modal-error | inline | client/web/app/(protected)/settings/_components/DangerSection/DangerSection.tsx:137 | inline-styled error span when status tone is error
segmented-options | IMPORT_MODES | client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx:27 | import mode options: replace everything / add a copy
file-download | inline (handleExport) | client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx:46 | JSON Blob, object URL, temporary anchor click, revoke
format-date | inline | client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx:49 | `toISOString().slice(0,10)` UTC date stamp for filename
file-upload | inline (onFilePicked) | client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx:60 | first picked file, reset input, JSON.parse with error message
ai-mode | inline | client/web/app/(protected)/settings/_components/AISection/AISection.tsx:37 | AiMode enum to "byok"/"off" choice and back
ai-models | inline | client/web/app/(protected)/settings/_components/AISection/AISection.tsx:68 | find selected model in AI_MODELS by id
ai-models | inline | client/web/app/(protected)/settings/_components/AISection/AISection.tsx:116 | AI_MODELS to SegmentedControl `{key,label}` options
action-status | inline | client/web/app/(protected)/settings/_components/AISection/AISection.tsx:43 | hand-rolled busy flag + status + try/catch
transport-mode-labels | MODES | client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx:49 | TransportMode to label and lucide icon, four modes
weekday-labels | WEEK_START_OPTIONS | client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx:58 | week start options "1" Monday, "6" Saturday, "0" Sunday
optimistic-update | inline (setMode, setWeekStart) | client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx:87 | dispatch first, save, status text; no rollback on failure
pluralize | inline | client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx:135 | "pair" plus "s" when count above one
toggle-switch | inline | client/web/app/(protected)/settings/_components/SchedulingSection/SchedulingSection.tsx:197 | hand-rolled aria-pressed toggle button with knob
segmented-options | MODE_OPTIONS | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:79 | source mode options: BUSY "Blocks time", VISUAL "Overlay only"
color | FALLBACK_DOT_COLOR | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:84 | "#8b8b8b" fallback for colorless external calendars
url-params | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:136 | read ?google / ?microsoft OAuth flags, notice text, strip query
filter-sources | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:158 | sources of one provider kind, then Set of calendar ids
count-by | inline (eventCountBySource) | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:182 | Map sourceId to imported event count
optimistic-update | handlePatch | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:238 | upsert patched source, regen, rollback to original on failure
calendar-picker | openPicker / openMsPicker | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:259 | open picker, list provider calendars, `[]` plus error on failure
calendar-picker | handleAddGoogle / handleAddMicrosoft | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:272 | add provider calendar as source, refresh slice, regen
oauth-disconnect | handleDisconnect / handleDisconnectMicrosoft | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:341 | disconnect, remove returned sources, regen, provider notice
optimistic-update | handleRemove | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:375 | remove source and events, restore both on failed delete
keyboard | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:412 | Enter key submits the add-feed form (two inputs)
calendar-picker | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:519 | Google accessRole to "primary" / "free/busy only" / raw
external-source-label | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:646 | source kind to subtitle: Google id, Microsoft text, ICS URL
format-date | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:715 | date-fns "MMM d, HH:mm", no invalid-date guard
pluralize | inline | client/web/app/(protected)/settings/_components/IntegrationsSection/IntegrationsSection.tsx:713 | "<N> events" with no singular form
