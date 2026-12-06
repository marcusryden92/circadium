# misc function inventory

Covers client/web/app: (protected)/admin, (protected)/_mock, the files directly in (protected) (ProtectedProviders.tsx, error.tsx, layout.tsx), (dev), auth, privacy, and the files directly in app (layout.tsx, page.tsx, global-error.tsx).

## 1. Inventory

### client/web/app/(protected)/admin/feedback/page.tsx

- `formatDateTime` (private, line 41): ISO string to "Dec 3, 2026, 14:05" via date-fns `format(date, "MMM d, yyyy, HH:mm")` (24h clock); empty string for an invalid date. No null input accepted.
- `AdminFeedbackPage` (default export): admin report inspector page; rail of reports plus main card with snapshot, impersonate, download, clear, delete.
- Inline (line 61): admin gate `role === "ADMIN" && session?.twoFactorVerified === true`, a client-side copy of the "ADMIN session that signed in with the emailed 2FA code" rule.
- Inline (lines 71-73): selected report is the one matching `selectedId`, else the first report, else null (default-to-first selection).
- Inline (lines 75-95): per-id snapshot fetch with a `cancelled` flag, caching results in a `Record<id, data | null>` (null = failed or cleared, undefined = not loaded).
- Inline (lines 101-109): download a JSON value as a file: `JSON.stringify(data, null, 2)` into a `Blob` of `application/json`, object URL, temporary `<a download>` click, then `URL.revokeObjectURL`. File name `circadium-report-<id>.json`.
- Inline (line 147): pluralize "report" / "reports" by `length === 1`, rendered as "3 reports".
- Inline (line 173): user display label `userName ?? userEmail ?? "Unknown user"`; (lines 196-197) `"<userName ?? 'Unnamed'> · <userEmail ?? 'no email'>"`; (lines 211-214) impersonation label `userEmail ?? userName ?? "user"` (note the reversed preference order vs line 173).

### client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx

Read-only structured view of a `circadium.data-export.v1` blob. Declares lenient local interfaces (`SnapshotPlanner`, `SnapshotTemplate`, `SnapshotWindow`, `SnapshotCategory`, `SnapshotQueue`, `SnapshotDependency`, `SnapshotHabitBucket`, `SnapshotHabit`, `SnapshotHabitItem`, `SnapshotLocation`, `Snapshot`, lines 34-130) with every field optional; these partially mirror the shared contracts and the export shape.

- Constant `TEMPLATE_DAY_ORDER` (private, line 132): lowercase weekday names "monday".."sunday", Monday first (the order templates are listed in). Template `startDay` is a lowercase weekday string.
- `formatMinutes` (private, line 142): minutes to a duration label via `formatDurationWithZero` ("45m" / "1h" / "1h 30m"); null for zero, negative, or non-number.
- `formatDate` (private, line 147): ISO to "Dec 3, 2026" via date-fns `format(date, "MMM d, yyyy")`; null for null, undefined, empty, or invalid.
- `PlannerChips` (private component, line 154): chip row for a planner: type, duration, "starts <date>", "due <date>", "repeats", "split", "detour link", "not ready" (only when `isReady === false`), "priority N" (hidden when priority is 4, the default; magic number), category name, "@ <location>".
- `SnapshotInspector` (exported component, line 185): overview counts, item trees, untriaged inbox, week templates, category tree with windows, queues, dependencies, habits.
- Inline (lines 192-203): id maps `plannerById` (id to row), `categoryNameById` and `locationNameById` (id to `name ?? "Unnamed"`).
- Inline (lines 205-212): children-by-parent for planners via shared `groupByParent`, siblings by `sortOrder` (missing = 0).
- Inline (lines 214-220): triaged roots (`!parentId && isTriaged !== false`), sorted by title with `localeCompare` (missing title = "").
- Inline (lines 221-224): untriaged roots (`!parentId && isTriaged === false`), input order.
- Inline (line 227): category children-by-parent via `groupByParent` with no sort (input order).
- Inline (lines 231-243): group templates by `startDay` ("unknown" for missing) into a Map, each list sorted by `startTime` string compare. Hand-rolled group-by.
- Inline (lines 245-254): group habits by `bucketId` (null for unsorted) into a Map, input order. Hand-rolled group-by.
- Inline (lines 256-265): habit id to tracked planner ids, skipping rows missing either id. Hand-rolled group-by.
- `plannerTitle` (helper inside the component, line 267): planner id to its title, "Unknown item" for missing id, unknown id, or empty title.
- `renderChildren` (helper inside the component, line 270): recursive planner subtree renderer, indent `depth * 16` px; null when no children.
- `renderCategoryTree` (helper inside the component, line 295): recursive category tree from the root (null parent), indent `depth * 16` px, chips for windows / strict / own windows only / location; a category whose parent is missing is never reached (dropped).
- Inline (lines 325-327): weekday int to long label via shared `WEEKDAY_LONG_LABELS[day] ?? "Day N"`, "?" for non-number.
- Inline (line 329): window range rendered "HH:MM–HH:MM" with an en dash, no overnight marker.
- Inline (lines 339-350): count list of export collections as `[label, length]` pairs, rendered "12 items".
- Inline (line 357-359): profile line `name ?? "Unnamed user"` · `email ?? "no email"` · "exported <date>".
- Inline (line 432): capitalize first letter `day.charAt(0).toUpperCase() + day.slice(1)` ("monday" to "Monday").
- Inline (lines 479-480): queue members sorted by `sortOrder` (missing = 0), rendered as a 1-based numbered list.
- Inline (lines 499-500): dependency edge rendered `"<pred> → before → <succ>"`.
- Inline (lines 511-517): buckets in input order plus a trailing `[null, "Unsorted"]` group, empty groups filtered out.
- Inline (lines 524-526): tracked item titles joined with ", ", or "no tracked items" when empty.

### client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/index.ts

- Barrel re-export of `SnapshotInspector`. Nothing to list.

### client/web/app/(protected)/_mock/calendar.ts

Dead code: a repo-wide grep over `client/` finds no importer of this file or of any of its exports (`buildMockCalendar`, `ENGINE_MSGS`, `ENGINE_SUMMARY`, `AreaKey`, `MockFCEvent`, `MockEventKind`, `EngineTone`, `EngineMsg`). It is a leftover FullCalendar-era mock week.

- Type `AreaKey` (line 4): "career" | "health" | "home" | "growth" | "rel" | "finance" (mock life areas).
- Constant `areaColor` (private, line 12): `AreaKey` to a `vars.swatches.*` theme color.
- Types `MockEventKind`, `MockEventInput`, `MockStrictBand`, `MockFCEvent` (lines 21-110): mock event shapes; `MockFCEvent` mirrors a FullCalendar EventInput (`backgroundColor`, `borderColor`, `textColor`, `display`).
- Constants `RAW_EVENTS`, `RAW_STRICT` (private, lines 41, 84): mock events and strict bands as day offset plus fractional hours (9.5 = 09:30).
- `hoursToDate` (private, line 90): week start + day offset + fractional hours to a Date, minutes rounded; date-fns `addDays` + `addMinutes`.
- `buildMockCalendar` (exported, line 112): builds a Monday-start mock week (date-fns `startOfWeek(now, { weekStartsOn: 1 })`), per-kind tile colors (travel transparent, template 20% color-mix tint, plan ink on paper, task area color with an accent border when warned), strict bands as 4% ink background events; returns `{ weekStart, weekEnd, range, events }`.
- Inline (line 141, 179): `color-mix(in srgb, <color> N%, transparent)` tint string built by hand with raw percentages 20 and 4 (`lib/theme/effects.ts` `colorMixAlpha` is only a table of named percentages, not a builder, and has no 20 or 4 entry).
- Inline (line 186): week range label "Jun 1 – Jun 7" via date-fns `format(d, "MMM d")` joined with an en dash.
- Type `EngineTone` (line 191): exact copy of `EngineTone` in `client/web/utils/engineTones.ts` ("fail" | "warn" | "info" | "done").
- Type `EngineMsg` and constants `ENGINE_MSGS`, `ENGINE_SUMMARY` (lines 193-233): mock engine console cards and a mock summary.

### client/web/app/(protected)/ProtectedProviders.tsx

- `GlobalAssistant` (private, line 21): `next/dynamic` lazy import of the global assistant with `ssr: false`.
- `ProtectedProviders` (exported component, line 27): provider stack StoreProvider > UserProvider > CalendarProvider > `CircadiumShell`.
- `CircadiumShell` (private component, line 55): AiAccessProvider > AssistantProvider > AppShell with assistant, onboarding overlay, loading slots, toasts and save indicator.
- Inline (line 67): user display name `user?.name ?? user?.email ?? ""`.
- Inline (line 68): avatar initial: `userName.trim().charAt(0).toUpperCase() || "?"` (first character uppercased, "?" when empty).

### client/web/app/(protected)/error.tsx

- `ProtectedError` (default export, line 12): error boundary with one automatic `reset()` per 15 s, then a manual Reload button (`window.location.reload()`).
- Inline (lines 20-26): session-storage throttle: key "circadium.protectedRetryAt", retry only when `Date.now() - last > 15_000` (magic number 15 s), storing the timestamp first. Uses `sessionStorage` directly.

### client/web/app/(protected)/layout.tsx

- `CircadiumLayout` (default export, async server component, line 12): reads the session via `auth()`, treats a throw as "unknown" (undefined) and null as signed out (`redirect("/auth/login")`).
- Inline (line 33): `needsOnboarding = session ? session.user.onboardedAt == null : false` (unknown session never forces onboarding).
- Inline (lines 34-35): `aiMode` / `aiModel` from the session with null fallback.

### client/web/app/(dev)/layout.tsx

- `DevLayout` (default export): calls `notFound()` when `process.env.NODE_ENV === "production"`, else renders children.

### client/web/app/(dev)/logo-test/page.tsx

- `LogoTest` (default export): renders the brand mark plus "Circadium" wordmark. No logic.

### client/web/app/(dev)/test-shell/page.tsx

- `TestShellPage` (default export): renders `TestShellContent` through `next/dynamic` with `ssr: false`. No logic.

### client/web/app/(dev)/test-shell/TestShellContent.tsx

- `TestShellContent` (default export): static AppShell demo with hard-coded copy ("Good morning, Marcus", "4h 40m planned work"); no logic. Hard-codes `ProgressBar` ticks `[10, 25, 50, 75, 90]` and color "#6366f1" (same literals as test-tokens).

### client/web/app/(dev)/test-tokens/page.tsx

- Type `BackdropVariant` (private, line 24): "pinstripe" | "none".
- Constant `SWATCHES` (private, line 26): eight named hex colors (blue #3b82f6, green #22c55e, violet #8b5cf6, indigo #6366f1, cyan #06b6d4, amber #f59e0b, rose #f43f5e, teal #14b8a6), labeled "suggested picker palette".
- Constant `BACKDROPS` (private, line 37): `["pinstripe", "none"]`.
- `TestTokensPage` (default export): design-token showcase (theme toggle, backdrops, glass, buttons, badges, swatches, progress, type scale). No other logic.

### client/web/app/auth/layout.tsx

- `AuthLayout` (default export): forces `themeLight`, split layout with the landing `VectorField` and `Logo` (hard-coded tone "#f5f0e8") on one side, a "← back" link to "/" and the page in a `Suspense` on the other. No logic.

### client/web/app/auth/*/page.tsx (8 files)

- `confirm-deletion`, `login`, `new-password`, `new-verification`, `oauth/complete`, `oauth/confirm`, `register`, `reset`: each a one-line page rendering the matching `@/components/auth` form (`ConfirmDeletionForm`, `LoginForm`, `NewPasswordForm`, `NewVerificationForm`, `OAuthComplete`, `OAuthConfirm`, `RegisterForm`, `ResetForm`). No logic. (Style note only: `new-password` uses a `function` declaration, the other seven an arrow constant.)

### client/web/app/privacy/page.tsx

- `metadata` (exported, line 24): page title and description.
- Constants `CONTACT_EMAIL` ("support@circadium.app"), `LAST_UPDATED` ("November 22, 2026"), `CONTROLLER_NAME` (a placeholder "[Your name or company]"), `CONTROLLER_COUNTRY` ("Sweden") (private, lines 30-35). `CONTACT_EMAIL` is a candidate shared constant if any other surface shows the support address.
- `PrivacyPage` (default export): static policy text. No logic.
- Inline (line 330): footer copyright "© <current year> Circadium" via `new Date().getFullYear()`.

### client/web/app/layout.tsx

- `inter` (private, line 11): `next/font/google` Inter, latin subset.
- `metadata` (exported, line 13): title "Circadium", description.
- `RootLayout` (default export, async server component, line 18): reads the session via `getSession()` (a throw degrades to null), then SessionProvider > PostHogProvider > ThemeProvider.
- Inline (lines 26-31): try/catch session read degrading to null. Same pattern as `(protected)/layout.tsx` lines 20-25, which degrades to undefined instead and calls `auth()` (the `getSession` re-export).

### client/web/app/page.tsx

Landing page.

- Types `Line`, `ShotKey`, `Shot`, `Section`, `Feature` (private, lines 85-125): landing copy shapes.
- Constants `SHOTS`, `FEATURES`, `EXTRAS`, `SECTIONS` (private, lines 91, 127, 150, 193): landing copy and screenshot paths. Page content, not shareable.
- Constant `SECTION_TOTAL` (private, line 288): section count zero-padded to two digits ("04").
- `Home` (default export, line 290): landing page; `goLogin` / `goRegister` (helpers inside the component, lines 294-295) push "/auth/login" and "/auth/register".
- Inline (lines 297-306): IntersectionObserver on the hero (threshold 0) setting `pastHero = !entry.isIntersecting`, guarded for a missing `IntersectionObserver`. A "has scrolled past element" hook candidate.
- Inline (lines 396, 463, also 288): two-digit zero pad `String(i + 1).padStart(2, "0")` ("01"); used three times in the file.
- Inline (line 454): alternate row direction by index parity (`i % 2 === 1`).
- Inline (line 541): footer copyright "© <current year> Circadium" via `new Date().getFullYear()` (identical to privacy/page.tsx line 330).

### client/web/app/global-error.tsx

- `GlobalError` (default export, line 15): top-level error boundary with its own html/body and inline styles; auto-reloads the tab once per 20 s, else shows a Reload button.
- Inline (lines 23-34): session-storage throttle: key "circadium.autoReloadedAt", reload only when `Date.now() - last > 20_000` (magic number 20 s), storing the timestamp first. Same pattern as `(protected)/error.tsx` lines 19-27 with a different key, a 15 s window, and `reset()` instead of `window.location.reload()`.

## 2. Duplicates of existing helpers

- `client/web/app/(protected)/admin/feedback/page.tsx:61` re-implements `isAdminSession` in `client/web/lib/auth.ts:20` (`session?.user.role === "ADMIN" && session.twoFactorVerified`). Identical rule; the page adds `=== true` and reads `role` separately because it also needs `role` to pick the refusal message (ADMIN without 2FA vs not admin). Could call `isAdminSession(session)` directly.
- `client/web/app/(protected)/admin/feedback/page.tsx:101-109` duplicates the JSON file download in `client/web/app/(protected)/settings/_components/DataSection/DataSection.tsx:46-56` (outside this chunk, not a helper yet). Same steps (`JSON.stringify(data, null, 2)`, `application/json` Blob, object URL, `<a download>`, click, revoke). Differences: DataSection appends the anchor to `document.body` before clicking and removes it after (more robust in Firefox); the admin page clicks a detached anchor. File names differ (`circadium-report-<id>.json` vs `circadium-data-<YYYY-MM-DD>.json`). No `download*` helper exists in web/utils.
- `client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:142` `formatMinutes` is `formatDurationCompact` (`client/web/utils/timeFormatting.ts:37`) except for the empty value: `formatMinutes` returns null for zero / negative / non-number (callers then hide the chip or show "?"), `formatDurationCompact` returns an em dash for zero or less and takes only a number. Both delegate to `formatDurationWithZero`.
- `SnapshotInspector.tsx:432` inline capitalize matches private `capitalize` in `client/web/utils/renderEngineMessage.ts:574` (`s.charAt(0).toUpperCase() + s.slice(1)`) and the inline one in `client/web/components/ui/shell/SearchPalette/SearchPalette.tsx:76`. Identical behavior. No exported capitalize helper exists in web/utils or shared.
- `SnapshotInspector.tsx:132` `TEMPLATE_DAY_ORDER` (lowercase names, Monday first) is derivable from shared `WEEKDAY_NAMES` (`client/shared/src/engine/constants.ts`, Sunday first) via shared `orderedWeekDays(1)` (`client/shared/src/domain/weekdays.ts`). Same values, different representation (strings rather than ints); the inspector keys on the snapshot's lowercase `startDay` string.
- `SnapshotInspector.tsx:231-243` (templates grouped by day, each day sorted by `startTime`, listed Monday first through `TEMPLATE_DAY_ORDER` at line 426) is close to `groupTemplatesByDay` in `client/shared/src/draft/diffDraftTemplates.ts:68`. Differences: shared takes integer `startDay` and a `weekStartDay` (default Monday), breaks `startTime` ties by title, and returns an ordered array of `{ day, rows }`; the inspector takes lowercase string days, keeps an "unknown" bucket (never rendered, since it is not in `TEMPLATE_DAY_ORDER`), has no tiebreak, and always starts Monday. Not a drop-in, because snapshot rows are loose (string day, optional fields); `startDayAsInt` in `client/shared/src/calendar-core/weekStructure.ts` already converts the string form.
- `SnapshotInspector.tsx:499` renders a dependency as `"<pred> → before → <succ>"`, the same wording as `client/web/components/draft/PrecedenceView/PrecedenceView.tsx:139` and `client/web/app/(protected)/graph/_components/GraphCanvas/GraphCanvas.tsx:1665`. Only the copy is shared, not logic; a shared label constant would keep the three in step.
- `SnapshotInspector.tsx:176` hides the priority chip when `priority !== 4`; the literal 4 is `PRIORITY_DEFAULT` in `client/shared/src/domain/plannerPriority.ts:9` ("4 is the neutral middle a new item starts at"). Same value; should import the constant.
- `client/web/app/(protected)/_mock/calendar.ts:191` `EngineTone` is an exact copy of `EngineTone` in `client/web/utils/engineTones.ts:1`. The mock file is dead (no importers), so the fix is deleting the file.
- `client/web/app/(dev)/test-tokens/page.tsx:26` `SWATCHES` is an exact copy of the light theme's `swatches` block in `client/web/lib/theme/themes.css.ts:62-71` (same eight names, same hex values, same order). The token showcase could read `vars.swatches` (as `_mock/calendar.ts` does) so it shows the live values, including the dark theme's.
- `client/web/app/(dev)/test-tokens/page.tsx` and `test-shell/TestShellContent.tsx` hard-code `ProgressBar` color "#6366f1", which is `swatches.indigo`.

Checked and not duplicates: `formatDateTime` ("MMM d, yyyy, HH:mm") and `formatDate` ("MMM d, yyyy") in the admin files have no twin in web/utils, web/components, web/lib or shared/src (the nearest are `JsonTreeView` `formatStarts` "MMM d, HH:mm" and `formatDeadline` "MMM d", both without the year, and returning the raw string on invalid input instead of "" / null). The category tree in SnapshotInspector already uses shared `groupByParent` (whose comment names the snapshot rows as a caller).

## 3. Duplicates within the chunk

- Retry-once throttle through sessionStorage: `client/web/app/global-error.tsx:23-34` and `client/web/app/(protected)/error.tsx:19-27`. Same shape: read a timestamp key, act only when `Date.now() - last` exceeds a window, write the timestamp first. Differences: key ("circadium.autoReloadedAt" vs "circadium.protectedRetryAt"), window (20 s vs 15 s), action (`window.location.reload()` plus an `autoReloading` flag vs `reset()`). Suggested home: a tiny `shouldRetryOnce(key, windowMs): boolean` in `client/web/utils/` (e.g. `retryThrottle.ts`). Caveat: `global-error.tsx` must stay self-contained (it renders when the root layout failed), so importing a plain no-dependency util is fine, but nothing that pulls in theme or providers.
- Footer copyright "© <year> Circadium": `client/web/app/page.tsx:541` and `client/web/app/privacy/page.tsx:330`. Identical. Too small for a helper; a shared footer component for the public pages would remove it (both pages also share the `themeLight` + `custom-scrollbar` main wrapper and a `Logo` home link).
- Session read with degrade-on-throw: `client/web/app/layout.tsx:26-31` (`getSession()`, throw gives null) and `client/web/app/(protected)/layout.tsx:20-25` (`auth()`, which is the same `getSession`, throw gives undefined so the protected layout can tell "unknown" from "signed out"). The difference is deliberate; not worth merging.
- User display-name fallbacks: `ProtectedProviders.tsx:67` (`name ?? email ?? ""`), `admin/feedback/page.tsx:173` (`userName ?? userEmail ?? "Unknown user"`), `page.tsx:211-214` (`userEmail ?? userName ?? "user"`, reversed order), `SnapshotInspector.tsx:357` (`profile.name ?? "Unnamed user"`). Similar idea, different fallbacks and order each time; not worth a helper unless a wider sweep finds more.
- Two-digit zero pad `String(n).padStart(2, "0")`: three times in `client/web/app/page.tsx` (lines 288, 396, 463). Same file; a local `pad2` would do, and `client/web/components/ui/TimePicker/TimePicker.tsx` has a private `pad` doing the same job.
- Group-into-Map loops: `SnapshotInspector.tsx:231-243`, `245-254`, `256-265` are the same hand-rolled "get list or new list, push, set" loop three times with different keys. A generic `groupBy(rows, keyFn)` would cover all three (no such generic exists in web/utils or shared; only `groupByParent`). Suggested home: `client/shared/src/domain/groupBy.ts` next to `groupByParent`, if other workers find the same loop elsewhere; otherwise leave it.

## 4. Bloat marks

- `client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx` (535 lines). About 100 lines of lenient snapshot interfaces (lines 34-130), two formatters, a day-order constant, and six memoized derivations (id maps, roots / untriaged split, templates by day, habits by bucket, items by habit) sit in front of a long render. Worth moving to a sibling `SnapshotInspector.ts`: the `Snapshot*` interfaces, `TEMPLATE_DAY_ORDER`, `formatMinutes`, `formatDate`, and a pure `buildSnapshotIndex(snapshot)` that returns the maps (`plannerById`, `categoryNameById`, `locationNameById`, `childrenByParent`, `categoryChildren`, `roots`, `untriaged`, `templatesByDay`, `habitsByBucket`, `habitItemsByHabit`) so the component keeps one `useMemo`. The section renderers (items, templates, categories, queues, dependencies, habits) could also become small `_components`, but that is a separate, optional split.
- `client/web/app/page.tsx` (556 lines): long mostly because of landing copy (`SHOTS`, `FEATURES`, `EXTRAS`, `SECTIONS`, about 200 lines). Not function bloat, but moving the copy to a sibling `page.content.ts` (or `_lib/landingCopy.ts`) would leave the page as layout only. Marginal gain; optional.
- `client/web/app/(protected)/admin/feedback/page.tsx` (297 lines): moderate. The snapshot fetch-and-cache effect (lines 75-95) and the JSON download (lines 97-110) could move out (download to a shared util, see section 2), but the file reads fine as is. Not marked.
- `client/web/app/(protected)/_mock/calendar.ts` (233 lines): not bloat but dead. Recommend deleting it.

Nothing else in the chunk qualifies: auth, privacy, (dev), the protected layout, providers and error boundaries are thin.

## 5. Compare index

topic | name or "inline" | file:line | behavior in at most 12 words
--- | --- | --- | ---
format-date | formatDateTime | client/web/app/(protected)/admin/feedback/page.tsx:41 | ISO to "Dec 3, 2026, 14:05"; "" if invalid
admin-gate | inline | client/web/app/(protected)/admin/feedback/page.tsx:61 | ADMIN role and twoFactorVerified; duplicates lib/auth isAdminSession
default-selection | inline | client/web/app/(protected)/admin/feedback/page.tsx:71 | selected id match, else first report, else null
fetch-cache | inline | client/web/app/(protected)/admin/feedback/page.tsx:75 | fetch snapshot per id with cancel flag; cache null on failure
file-download | inline | client/web/app/(protected)/admin/feedback/page.tsx:101 | JSON value to downloaded .json file via Blob and anchor
pluralize | inline | client/web/app/(protected)/admin/feedback/page.tsx:147 | "N report" / "N reports" by count === 1
user-label | inline | client/web/app/(protected)/admin/feedback/page.tsx:173 | userName ?? userEmail ?? "Unknown user"; line 211 reverses order
weekday-labels | TEMPLATE_DAY_ORDER | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:132 | lowercase weekday names, Monday first
format-duration | formatMinutes | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:142 | formatDurationWithZero, null for zero, negative or missing
format-date | formatDate | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:147 | ISO to "Dec 3, 2026"; null if missing or invalid
planner-status | PlannerChips | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:154 | planner flags to chips; hides priority 4 (literal, not PRIORITY_DEFAULT)
id-map | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:192 | planner by id; category and location name by id
category-tree | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:205 | groupByParent planners by sortOrder; categories unsorted (line 227)
sort-planners | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:214 | triaged roots sorted by title localeCompare
filter-planners | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:221 | untriaged roots, input order
group-by | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:231 | templates by startDay string, each sorted by startTime
group-by | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:245 | habits by bucketId, null for unsorted
group-by | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:256 | habit id to tracked planner ids
planner-lookup | plannerTitle | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:267 | planner id to title, "Unknown item" fallback
category-tree | renderCategoryTree | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:295 | recursive category render from root, 16px indent per depth
weekday-labels | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:325 | WEEKDAY_LONG_LABELS[day] ?? "Day N"
capitalize | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:432 | uppercase first letter of weekday name
sort-queue-members | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:479 | queue members by sortOrder, 1-based numbering
precedence-label | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:499 | "A → before → B" dependency wording
join-list | inline | client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:524 | titles joined ", " or "no tracked items"
color | areaColor | client/web/app/(protected)/_mock/calendar.ts:12 | mock area key to vars.swatches color (dead file)
layout-math | hoursToDate | client/web/app/(protected)/_mock/calendar.ts:90 | week start + day offset + fractional hours to Date (dead file)
format-date | buildMockCalendar | client/web/app/(protected)/_mock/calendar.ts:112 | Monday-start mock week; range "Jun 1 – Jun 7" (dead file)
engine-tone | EngineTone | client/web/app/(protected)/_mock/calendar.ts:191 | exact copy of utils/engineTones EngineTone (dead file)
user-label | inline | client/web/app/(protected)/ProtectedProviders.tsx:67 | name ?? email ?? ""; initial uppercased or "?"
retry-throttle | inline | client/web/app/(protected)/error.tsx:20 | sessionStorage timestamp; reset() at most once per 15 s
session-read | inline | client/web/app/(protected)/layout.tsx:20 | auth() with throw to undefined; null redirects to login
onboarding-gate | inline | client/web/app/(protected)/layout.tsx:33 | needsOnboarding when onboardedAt null; unknown session never
color | SWATCHES | client/web/app/(dev)/test-tokens/page.tsx:26 | eight named hex colors; copy of themes.css.ts swatches
session-read | inline | client/web/app/layout.tsx:26 | getSession() with throw degrading to null
zero-pad | inline | client/web/app/page.tsx:288 | String(n).padStart(2, "0"), three uses (288, 396, 463)
dom-geometry | inline | client/web/app/page.tsx:297 | IntersectionObserver flag: scrolled past hero
copyright-year | inline | client/web/app/page.tsx:541 | "© <year> Circadium"; same in privacy/page.tsx:330
retry-throttle | inline | client/web/app/global-error.tsx:23 | sessionStorage timestamp; reload at most once per 20 s
