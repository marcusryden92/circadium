# onboarding function inventory

Covers `client/web/app/(protected)/onboarding/` recursively: the two root
files, `_components/`, `_lib/`, `_steps/` (`onboarding.css.ts` skipped).

## 1. Inventory

### client/web/app/(protected)/onboarding/_lib/brainDumpRows.ts
- Type `DumpItem` `{ id, title, type: TriageType }`: the id is minted at jot
  time and reused as the Planner row id (idempotency key on Back/forward).
- `durationForType`: TriageType to default minutes: 0 for "goal", else
  `DEFAULT_DRAFT_DURATION_MIN` from `app/(protected)/capture/_constants`.
- `buildBrainDumpRow`: DumpItem + userId + nowIso to a full triaged Planner
  row literal: trimmed title, `parentId: null`, `isTriaged: true`,
  `isReady` from shared `defaultReadyForType`, duration from
  `durationForType`, `priority: PRIORITY_DEFAULT` (shared plannerPriority),
  `sortOrder: 0`, `useParentLocation: false`, every other optional column
  null, createdAt/updatedAt = nowIso. Spells out all ~30 Planner columns by
  hand (a "new root planner row" factory).
- Type `CommittedDump` `{ title, type }`: snapshot of what the flow last
  committed per dump id.
- `applyBrainDump`: reconciles a planner array to the current jots. Removes
  every id in `committed` that is no longer in `items`, together with its
  subtree (shared `getTaskTreeIds` flat-mapped into a Set, then filter);
  builds an id map of the survivors; new jots are appended at the end
  (`buildBrainDumpRow`); an existing row is patched only for a field that
  differs from the committed snapshot (title trimmed; a type change also
  resets duration via `durationForType`), stamping updatedAt; rows unchanged
  since the snapshot are returned as-is (AI edits preserved). Output order:
  surviving rows in original order, then appended rows.

### client/web/app/(protected)/onboarding/_lib/onboardingProgress.ts
- Constant `PROGRESS_KEY_BASE` (private) `"circadium.onboarding.progress"`:
  the legacy unscoped localStorage key and the prefix of the scoped key.
- `progressKey`: userId to `"circadium.onboarding.progress.<userId>"`.
- Types `StoredCommittedDump` (`{id} & CommittedDump`) and `StoredProgress`
  (version 4: stepIndex, roleCommittedIds, weekTemplateIds, week form
  snapshot or null, weekWorkApplied, dumpItems, dumpCommitted,
  aiConversationId).
- Constant `TRIAGE_TYPES` (private): Set of "task" / "plan" / "goal".
- `isTriageType` (private): type guard, string in `TRIAGE_TYPES`.
- `toStringArray` (private): unknown to string[], keeping only string
  entries; non-array gives `[]`.
- `toDumpItems` (private): unknown to DumpItem[], skipping entries that are
  not objects, have an empty/non-string id, a non-string title, or a type
  outside `TRIAGE_TYPES`.
- `isTime` (private): type guard, string matching `/^\d{2}:\d{2}$/` (shape
  only; "99:99" passes).
- `toDays` (private): unknown to `WeekDayIntegers[]`, or null if not an array
  or if ANY entry is not an integer 0..6 (all-or-nothing).
- `toWeekState`: strict parse of the persisted Week form (`WeekUIState`):
  five booleans, ten "HH:MM" strings via `isTime`, workDays/exerciseDays via
  `toDays`, workLocationId string or null; any bad field returns null.
- `migrateProgress`: any persisted payload to `StoredProgress` v4, or null
  for a non-object. Versionless = v1: remaps stepIndex >= 4 to 5 and empties
  the dump / role / week fields. v2 has `dumpCommittedIds` and no
  `dumpCommitted`: rebuilds snapshots from persisted dumpItems with trimmed
  titles. Reads `roleCommittedIds ?? areaCommittedIds` (legacy key). Week via
  `toWeekState`; `weekWorkApplied` only when `=== true`; empty-string
  aiConversationId becomes null. Duplicates the `toDumpItems` entry check
  inline for `dumpCommitted` (lines 188-194).
- `loadProgress`: localStorage read of the scoped key, else adopts the legacy
  unscoped key once (migrate, delete legacy, write scoped); JSON parse errors
  or storage errors give null.
- `saveProgress`: JSON.stringify to the scoped key; swallows errors.
- `clearProgress`: removes the scoped key and the legacy key; swallows
  errors.

### client/web/app/(protected)/onboarding/_lib/starterCategories.ts
- Types `StarterRolePreset` and `RoleSelection`, both `{ key, name, color }`
  (identical shapes declared twice).
- Constant `STARTER_ROLE_PRESETS`: eight Covey role presets with light-theme
  hex colors: Self #8b5cf6, Partner #f43f5e, Parent #06b6d4, Professional
  #3b82f6, Friend #22c55e, Family #14b8a6, Community #f59e0b, Mentor #6366f1.
- Constant `CUSTOM_ROLE_COLORS`: the preset colors in the same order (palette
  custom roles cycle through).
- `prefillRoleSelections`: categories to RoleSelection[]: top-level only
  (`!parentId`), sorted ascending by `sortOrder` (no name tiebreak), each
  matched to a preset by case-insensitive trimmed name (preset key, name,
  color win), else `{ key: "custom:<lowercased trimmed name>", name: trimmed,
  color: c.color ?? CUSTOM_ROLE_COLORS[0] }`.
- `makeRoleCategory`: RoleSelection + userId + nowIso + sortOrder (+ id
  defaulting to `uuidv4()`) to a full top-level Category literal: trimmed
  name, `icon: null`, `useTimeWindows/isStrict/confineToOwnWindows: false`,
  `locationId: null`, `parentId: null`, `timeSlots: []`, timestamps = nowIso.
  A "new category row" factory.
- `buildRoleCategories`: selections to Category[] via `makeRoleCategory`,
  sortOrder = `sortOrderStart + index`, fresh uuids.
- Type `ReconcileRolesResult` `{ categories, ownedIds }`.
- `reconcileRoleCategories`: reconciles top-level role categories to the
  selection. Names compared as `trim().toLowerCase()`. Removes owned
  top-level roles no longer selected unless they have children; for each
  selection, finds a top-level category by normalized name: none -> creates
  one (sortOrder = selection index, id from `candidateIds` keyed by
  normalized name, else uuid); owned -> restamps sortOrder, color, updatedAt;
  not owned -> untouched and stays unowned. Owned ids whose row survived
  (kept by children) stay owned. Pure; returns new array + owned Set.
- Inline (lines 47, 128, 135, 145, 147): the "normalize a category name for
  matching" expression `name.trim().toLowerCase()` repeated five times.
- Inline (line 130) `hasChild`: whether any category has `parentId === id`.

### client/web/app/(protected)/onboarding/_lib/weekTemplates.ts
- Constant `ALL_WEEK_DAYS`: `[0..6]` as `WeekDayIntegers[]` (0 = Sunday).
- Constant `WEEKDAYS`: `[1, 2, 3, 4, 5]` (Mon-Fri). Same name as the engine
  constant `WEEKDAYS` in `client/shared/src/engine/constants.ts`, which is a
  different thing (lowercase name -> integer map).
- Constants (private) `SLEEP_COLOR` #1D3557, `EXERCISE_COLOR` #2E7D32,
  `MORNING_COLOR` #FFB703, `EVENING_COLOR` #6C5CE7: hex values said to come
  from the shared calendar palette.
- Type `WeekUIState`: the Week step's whole form (sleep/work/exercise/
  morning/evening enabled flags + "HH:MM" start/end, workDays, exerciseDays,
  workLocationId).
- Constant `DEFAULT_WEEK`: sleep on 22:00-07:00; work off 09:00-17:00 Mon-Fri
  (literal `[1,2,3,4,5]`, not `WEEKDAYS`); exercise off 18:00-19:00 Mon/Wed/
  Fri; morning off 07:00-07:30; evening off 21:30-22:00.
- Types `SleepInput`, `WorkInput`, `ExerciseInput`, `RitualInput`,
  `WeekFormInput`, and private `RawBlock` `{ startDay, startTime, duration }`.
- `expandDailyRange`: days + "HH:MM" start/end (+ `allowOvernight`, default
  true) to one `{startDay, startTime, duration}` per day. end > start ->
  duration end - start; end <= start (incl. equal) -> overnight duration
  `1440 - start + end` when allowed (equal bounds give a 24h block), else the
  day is dropped. Uses shared `hhmmToMinutes` (engine dateTimeService).
- `buildWeekTemplates`: WeekFormInput to EventTemplate[]: Sleep on all seven
  days (overnight allowed), Exercise on its days (no overnight, skipped when
  no days), "Morning routine" and "Evening routine" on all seven days (no
  overnight); each row a fresh uuid, `recurrenceExceptions: null`, timestamps
  = nowIso. Work is NOT a template (see workCategory). Inner helper `push`
  builds the EventTemplate literal.
- `reconcileWeekTemplateRows`: for each freshly built row, reuses the first
  previously owned row with equal title, startDay, startTime, duration,
  color and locationId (consuming it from a pool so duplicates do not share a
  match); otherwise keeps the new row. Output order follows `built`.

### client/web/app/(protected)/onboarding/_lib/workCategory.ts
- Constants (private) `PROFESSIONAL_ROLE_NAME` "Professional", `WORK_NAME`
  "Work", `PROFESSIONAL_COLOR` "#3b82f6" (duplicates the Professional preset
  color in `starterCategories.ts`), `END_OF_DAY` "23:59" (the end-of-day
  sentinel).
- `buildWorkWindows` (private): WorkInput to CategoryTimeWindow[]: per picked
  day, end > start gives one window; otherwise splits at midnight into
  start-"23:59" on the day plus "00:00"-end on `(day + 1) % 7` (the second
  piece omitted when end is "00:00"). Equal bounds take the overnight path.
  Fresh uuid per window. Uses shared `hhmmToMinutes`.
- `applyWorkCategory`: categories + WorkInput (null or no days -> returns
  prev) to categories with a top-level "Professional" role (found by
  case-insensitive trimmed name, else created with sortOrder = array length,
  #3b82f6) and a "Work" child (found by name under that role, else created
  with sortOrder = sibling count, `color: null`); Work gets
  `useTimeWindows: true`, the form's locationId and windows rebuilt
  wholesale. The created Professional row repeats the Category literal of
  `makeRoleCategory`.
- `clearWorkCategoryWindows`: finds Professional -> Work the same way and
  sets `useTimeWindows: false`, `timeSlots: []`, updatedAt; returns prev when
  either is missing or already clear.
- Inline (lines 81-85 / 153-157, 107-111 / 159-163): "find top-level category
  by normalized name" and "find child category by normalized name under a
  parent" each written twice in this file.

### client/web/app/(protected)/onboarding/_components/LocationRows.tsx
- Type `LocationRow` `{ key, name, query, selected: Prediction | null,
  createdId, sessionToken? }`: one editable "name + Places address" row.
- `makeEmptyRow`: optional name to a blank LocationRow with fresh uuid `key`
  and fresh uuid `sessionToken` (one Places autocomplete session per row).
- `isRowFilled` (private): trimmed name non-empty AND (a prediction selected
  OR already created).
- `LocationRows`: controlled list of rows. Effect (line 59): backfills
  missing session tokens first; otherwise, when every row is filled, appends
  one empty row ("always one trailing blank row" pattern).
- Inline (line 71) `patchRow`: shallow-merge a patch into the row with a
  given key (map by key).
- `LocationRowItem` (private): name Input (max 40) + address Input driving
  `usePlaceSearch` (from `locations/_hooks`) and `usePredictionsList` (from
  `locations/_components/PredictionsList`); typing a query different from the
  selected description clears the selection (line 133); read-only once
  created.

### client/web/app/(protected)/onboarding/_components/StepFrame.tsx
- `StepFrame`: onboarding step card. Props: stepIndex, totalSteps, title,
  subtitle?, children, footer, onSkip?, skipDisabled?, wide?. Renders a
  segmented progress row (one span per step, filled while `i <= stepIndex`),
  an optional "Skip" text button, h1 title + optional subtitle, body, footer.
  The segmented progress is a small generic "step dots" indicator written
  inline (line 49).

### client/web/app/(protected)/onboarding/OnboardingOverlay.tsx
- Constants (private) `SUPPRESSED_SHORTCUT_KEYS` Set("i", "j", "k") and
  `PROPAGATION_ONLY_KEYS` Set("z", "y"): shell shortcut keys to swallow.
- `OnboardingOverlay`: shows `OnboardingFlow` over the shell until complete.
  Effect (line 33): capture-phase window keydown listener; with meta or ctrl
  held, lowercased key in i/j/k -> preventDefault + stopImmediatePropagation;
  z/y -> stopImmediatePropagation only. Inline mod-key test
  `e.metaKey || e.ctrlKey` (line 36).

### client/web/app/(protected)/onboarding/OnboardingFlow.tsx
- Constant (private) `TOTAL_STEPS` = 6.
- `OnboardingFlow`: the six-step state machine (Welcome, Roles, Locations,
  Week, BrainDump, AI) holding every step's form state, the committed-id refs,
  and the commit handlers; persists progress on each step change.
- Inline (line 74): clamps the resumed stepIndex to `[0, TOTAL_STEPS - 1]`
  with `Math.min(Math.max(...))`; goNext/goBack (lines 228, 230) clamp the
  same way.
- Inline (lines 114-119 and 202-206): converts `StoredCommittedDump[]` to a
  `Map<id, {title, type}>` and back (array <-> id map, written both ways
  inline).
- Inline (lines 164-172): maps existing Location rows to `LocationRow`
  (`key: uuidv4()`, name, `query: l.address`, `selected: null`,
  `createdId: l.id`, NO sessionToken, so `LocationRows` backfills one) plus a
  trailing `makeEmptyRow()`. A second hand-built LocationRow literal beside
  `makeEmptyRow`.
- Inline (line 183): finds a location by name `trim().toLowerCase() ===
  "work"`; inline (line 262): the same for `"home"` (location lookup by
  normalized name, written twice).
- Inline (line 241): candidate id map keyed by `name.trim().toLowerCase()`
  (same normalization as starterCategories).
- `commitRoles` (inner callback): runs `reconcileRoleCategories` against the
  live categories and pushes through `updateAll` with
  `historyMessages.onboarding.commit`.
- `commitWeek` (inner callback, lines 257-323): maps `WeekUIState` to
  `WeekFormInput` inline (sleep/morning/evening get the Home location id),
  builds and reconciles templates, replaces owned templates, then applies or
  clears the Work category in one `updateAll`. The `WeekUIState ->
  WeekFormInput` mapping (lines 263-288) is pure logic that belongs in
  `_lib/weekTemplates.ts`.
- `commitBrainDump` (inner callback): `applyBrainDump` through
  `updatePlannerArray`, then snapshots `{ title: trimmed, type }` per id.
- `finish` (inner callback): analytics, `completeOnboarding()` (errors
  swallowed), clears stored progress only when the stamp landed, then
  `onComplete`.
- Inline `new Date().toISOString()` "now" stamps (lines 233, 289, 326).

### client/web/app/(protected)/onboarding/_steps/WelcomeStep.tsx
- `WelcomeStep`: StepFrame with the Logo, tagline, a "Skip setup" text button
  and "Get started". No logic.

### client/web/app/(protected)/onboarding/_steps/BrainDumpStep.tsx
- `BrainDumpStep`: jot list editor (input + Add, Enter submits, X removes),
  wrapped in StepFrame with Back / Continue footer.
- `addItem` (inner): trims the jot, ignores empty, appends `{ id: uuidv4(),
  title, type: "task" }`, clears the input.
- `removeItem` (inner): filters the item out by id.
- Inline (line 85): "Enter submits" keydown handler (preventDefault + add).

### client/web/app/(protected)/onboarding/_steps/LocationsStep.tsx
- `upsertIntoList` (private): `SerializedLocation[]` + row to a new array
  with the row replacing the same-id entry in place, or appended when absent.
  Generic "upsert by id", typed to locations only.
- `isIncomplete` (private): LocationRow is started but not creatable: not
  created, has a trimmed query or a selection, but lacks a trimmed name or a
  selection.
- `incompleteLabel` (private): the row's trimmed name, else its trimmed
  address (selected description, else query) truncated to 40 chars plus "…".
- `LocationsStep`: transport-mode segmented control + `LocationRows`; on
  Continue validates, creates locations one by one through the Java API,
  dispatches `upsertLocation`, marks synced, then warms travel times.
- `handleTransportChange` (inner): dispatches `setDefaultTransportMode` and
  fire-and-forgets `updateSchedulingPreferences` (errors swallowed).
- `warmTravelTimes` (inner): when at least two locations exist, calls
  `fetchMissingTravelTimes(transportMode)`, dispatches `setAllTravelTimes`
  and `markSynced("travelTimes", ...)`; errors swallowed.
- Inline (lines 113-120): error sentence joining labels with ", " (no "and")
  plus a hand-rolled verb pluralization (`needs` / `need` by count).
- Inline (line 66): truncate-with-ellipsis at 40 characters.
- Inline (lines 147-152): patch one row by key in an array (map by index).
- Inline (line 161): `err instanceof Error ? err.message : fallback` error
  message extraction.

### client/web/app/(protected)/onboarding/_steps/OnboardingAIStep.tsx
- Type `AssistantState` `{ hasChanges, isStreaming, save }` (what
  `AIDraftModal.onStateChange` reports).
- Constant (private) `noopClose`: a stable no-op function so the embedded
  modal's onClose dependency does not churn.
- `OnboardingAIStep`: wide StepFrame hosting `AssistantGate` (when AI access
  status is not "ready") or the embedded `AIDraftModal` (intent
  "onboarding"); owns Back-with-unsaved-changes confirm (`ConfirmModal`,
  clears the stored conversation id on discard) and Save & continue / Finish.
- `recordOptOut` (inner): sets AI mode to `AiMode.OFF` unless already off,
  fire-and-forget with errors swallowed.
- `handleOptOut`, `handleSkip`, `handleContinue`, `handleBack` (inner): small
  routing between opt-out, save, finish and back.

### client/web/app/(protected)/onboarding/_steps/RolesStep.tsx
- Type (private) `DragZone` "before" | "after".
- `roleColorVar` (private): hex to a style object setting the CSS custom
  property `--role-color`.
- Constant (private) `TRANSPARENT_DRAG_IMAGE`: a 1x1 transparent GIF
  `HTMLImageElement` built once at module load (null during SSR), used as the
  HTML5 drag image. The comment says it matches the categories rail.
- `RolesStep`: two columns, preset suggestions (click to add) and the picked
  roles (HTML5 drag to reorder, X to remove), plus a custom-role input.
- `hasName` (inner, line 84): whether a selection has the same
  `trim().toLowerCase()` name.
- `moveRelative` (inner, line 92): reorder an array by key: removes the
  source, finds the target in the remainder, inserts before or after it;
  no-op for same key or missing source/target.
- `endDrag`, `addPreset`, `removeSelection` (inner): drag state reset,
  append preset unless key or name already selected, filter by key.
- `addCustom` (inner, line 123): trims; a duplicate name just clears the
  input; else key `custom:<lowercased name>` and color
  `CUSTOM_ROLE_COLORS[selections.length % length]` (palette cycling by
  index).
- Inline (line 137): presets filtered to those not already selected by key
  or name.
- Inline (lines 234-238): drop zone from pointer Y against the row's bounding
  rect midpoint ("before" in the top half, else "after").
- Inline (lines 246-250): dragleave ignored while `relatedTarget` is inside
  the row.
- Inline (lines 211-223): HTML5 dragstart boilerplate (effectAllowed "move",
  Firefox `setData("text/plain")`, transparent drag image).
- Inline (line 282): "Enter submits" keydown handler (same as BrainDumpStep).
- Inline (lines 299-301): count caption "None selected yet" / "N selected".

### client/web/app/(protected)/onboarding/_steps/WeekStep.tsx
- Re-exports type `WeekUIState` from `_lib/weekTemplates`.
- `WeekStep`: five toggle sections (sleep, work, exercise, morning, evening)
  with time ranges, day toggles for work/exercise, a work-location Combobox,
  and a "This adds N weekly blocks" preview.
- Inline (lines 57-60): weekday buttons in the user's week order:
  `orderedWeekDays(weekStartDay)` mapped to `{ day, label:
  WEEKDAY_LETTER_LABELS[day] }` (shared weekdays; one-letter labels).
- `patch` (inner, line 61): shallow-merge a partial into the form value.
- `toggleDayIn` (inner, line 63): toggles a weekday in `workDays` or
  `exerciseDays` (filter out if present, else append; result unsorted).
- Type (inner) `TimeKey`: the ten "HH:MM" keys of `WeekUIState`.
- `timeRange` (inner, line 87): render helper for a start/end `TimePicker`
  pair joined by "to", aria labels "<label> start" / "<label> end".
- Inline (lines 103-134): preview block count, one `expandDailyRange(...)
  .length` per enabled section summed. Work is counted with overnight
  ALLOWED (one block per day) even though `buildWorkWindows` splits an
  overnight work range into two windows per day, so the preview can
  under-count work; work also becomes category windows, not templates.
- Inline (lines 183-195 and 243-255): the day-toggle button row rendered
  twice, identical except for the key (`workDays` / `exerciseDays`).
- Inline (lines 201-207): location options list `[{ value: null, label:
  "Anywhere" }, ...locations as { value: id, label: name }]`.
- Inline (line 287): pluralizes "block" / "blocks" by count.

## 2. Duplicates of existing helpers

- `onboarding/_steps/LocationsStep.tsx:38` `upsertIntoList` is a character-for-
  character copy of the inner `upsertIntoList` in
  `app/(protected)/locations/_hooks/useLocationsPageState.ts:88` (same
  signature over `SerializedLocation[]`, replace in place by id or append).
  Both mirror the `upsertLocation` reducer in
  `client/shared/src/state/slices/schedulingSettingsSlice.ts:197`, which
  mutates in place. Identical behavior. A generic `upsertById<T extends {id}>`
  in `client/shared` would serve all three.
- `onboarding/_steps/RolesStep.tsx:55` `TRANSPARENT_DRAG_IMAGE` is the same
  1x1 GIF IIFE as `app/(protected)/queues/_components/QueueRail/QueueRail.tsx:17`
  and `queues/_components/QueueMemberList/QueueMemberList.tsx:40` (identical
  data URI, identical SSR null guard). The comment's "categories rail" copy no
  longer exists (no `setDragImage` under `categories/`). Along with it, the
  whole HTML5 row-reorder kit is repeated: dragstart boilerplate
  (`RolesStep.tsx:211-223` vs `QueueRail.tsx:79-88`), midpoint drop zone
  `e.clientY - rect.top < rect.height / 2 ? "before" : "after"`
  (`RolesStep.tsx:234-238`, `QueueRail.tsx:98-100`,
  `QueueMemberList.tsx:210`), dragleave-inside guard (`RolesStep.tsx:246`,
  `QueueRail.tsx:105`, `QueueMemberList.tsx:216`), and insert index
  `zone === "before" ? targetIdx : targetIdx + 1` over the list without the
  source (`RolesStep.tsx:103`, `QueueRail.tsx:53-56`,
  `QueueMemberList.tsx:110`; `GraphCanvas.tsx:206,821` as well). Difference:
  RolesStep splices and emits the whole reordered array, the queue files emit
  `(sourceId, insertIdx)` to an `onReorder` callback; RolesStep keys by `key`,
  queues by `id`. Candidate: a `useHtml5RowReorder` hook plus the drag image
  constant in `client/web/hooks` or `client/web/components/draggable`.
- `onboarding/_lib/weekTemplates.ts:111` `expandDailyRange` computes the
  wrap-aware span of a "HH:MM" range (`end <= start` adds a day) that shared
  `rangeMinutes` / private `rangeBoundsMinutes`
  (`client/shared/src/domain/allowedTimes.ts:37,335`) and the private
  `windowWeekSpan` (`client/shared/src/calendar-core/timeWindow.ts:52`) also
  compute. Differences: those treat "23:59" as 1440 (end-of-day sentinel),
  onboarding treats it as 1439 (22:00-23:59 gives 119 here, 120 there); equal
  bounds give 1440 in all of them; onboarding adds the `allowOvernight` drop
  and the per-day expansion. Near-duplicate of the span math only.
- `onboarding/_lib/starterCategories.ts:63` `makeRoleCategory` and the two
  inline Category literals in `onboarding/_lib/workCategory.ts:87-102,114-129`
  repeat the "new Category row" literal also written in
  `app/(protected)/categories/page.tsx:306-321` and
  `client/shared/src/draft/draftWindowOps.ts:~292`. No shared factory exists.
  Field values differ only in the inputs (name, color, sortOrder,
  parentId, useTimeWindows, timeSlots, userId: the categories page stamps
  `userId: ""`).
- `onboarding/_lib/brainDumpRows.ts:29` `buildBrainDumpRow` repeats the
  "new root Planner row" literal also written in
  `app/(protected)/capture/page.tsx:240`,
  `components/ui/shell/CapturePalette/CapturePalette.tsx:55`,
  `library/_components/NewItemModal/NewItemModal.tsx` and
  `client/shared/src/domain/goalPageHandlers.ts:42` (subtask). Differences:
  onboarding is triaged (`isTriaged: true`, `isReady` from
  `defaultReadyForType`, duration from type, `PRIORITY_DEFAULT`); the two
  capture sites are untriaged (`isTriaged: false`, `isReady: true`,
  duration 0). A `newPlannerRow(overrides)` factory in `client/shared/domain`
  would remove all of them.
- `onboarding/_steps/LocationsStep.tsx:89` `handleTransportChange` vs
  `locations/_hooks/useLocationsPageState.ts:75` `changeTransportMode`: same
  dispatch + `updateSchedulingPreferences({ defaultTransportMode })`, but the
  Locations page rolls the Redux value back on failure and logs; onboarding
  fire-and-forgets with no rollback (Redux and server can disagree after a
  failure).
- `onboarding/_steps/LocationsStep.tsx:96` `warmTravelTimes` vs
  `useLocationsPageState.ts:209` `fetchMissingTravelTimes`: same "at least two
  locations, `fetchMissingTravelTimes(mode)`, `setAllTravelTimes`,
  `markSynced("travelTimes")`" sequence. Differences: the page shows an error
  and a success flash and goes through `useServerAction`; onboarding is
  silent and swallows errors.
- `onboarding/_steps/LocationsStep.tsx:139-146` location create sequence
  (`createLocation` -> `upsertLocation` -> `markSynced("locations", upsert)`)
  is the same as `useLocationsPageState.ts:104-117` `addLocation`, minus the
  success flash and rethrow.
- `onboarding/_steps/LocationsStep.tsx:161` and
  `useLocationsPageState.ts:120` show raw `err.message`; the existing
  `describeApiError` (`client/web/lib/api/errorMessage.ts:9`) maps
  `ApiError` status to user copy (network, 429, 5xx, field errors). Not a
  copy, but the onboarding error path bypasses the existing helper and can
  surface developer text.
- `onboarding/_lib/weekTemplates.ts:6` `ALL_WEEK_DAYS` `[0..6]` duplicates the
  private `ALL_DAYS` in
  `app/(protected)/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:32`
  (same values; onboarding's is typed `WeekDayIntegers[]`, the other
  `number[]`). Shared `orderedWeekDays(0)` (`client/shared/src/domain/weekdays.ts`)
  returns the same seven integers.
- `onboarding/_lib/weekTemplates.ts:7` `WEEKDAYS` (`[1..5]`) shares its name
  with `WEEKDAYS` in `client/shared/src/engine/constants.ts` (lowercase name
  -> integer map). Not a duplicate, a name clash; and `DEFAULT_WEEK.workDays`
  (line 47) repeats the literal instead of using it. Grep found no importer of
  the onboarding `WEEKDAYS` inside this chunk.
- `onboarding/_lib/workCategory.ts:15` `END_OF_DAY = "23:59"`: the sentinel is
  a bare literal in shared `timeWindow.ts:22,58`, `weekStructure.ts:37`,
  `allowedTimes.ts:42` and `draft/draftWindows.ts:205`. No shared constant to
  reuse; this is the only named one.
- `onboarding/_steps/WeekStep.tsx:57-60` weekday chips from
  `orderedWeekDays(weekStartDay)` + `WEEKDAY_LETTER_LABELS[day]` is the same
  chip-label source as `AllowedTimesSection.tsx:145`. Toggle semantics differ:
  `toggleDayIn` (WeekStep:63) allows an empty set and appends unsorted;
  `AllowedTimesSection` `toggleDay` (line 86) refuses to remove the last day
  and works through a Set.
- `onboarding/_lib/onboardingProgress.ts:47` `toStringArray` vs private
  `asArray` (`client/web/utils/inspection.ts:93`): `asArray` casts any array
  without element checks; `toStringArray` filters to strings. Related, not
  identical.

## 3. Duplicates within the chunk

- Normalized-name matching `x.name.trim().toLowerCase()` appears 14 times
  across `starterCategories.ts` (6), `workCategory.ts` (4),
  `OnboardingFlow.tsx` (3) and `RolesStep.tsx` (1). Used for role/category
  matching (starterCategories, workCategory, RolesStep `hasName`,
  OnboardingFlow candidate ids) and location lookup (OnboardingFlow lines 183
  and 262). Suggested home: a `normalizeName` helper, plus
  `findTopLevelCategoryByName(categories, name)` and
  `findChildCategoryByName(categories, parentId, name)`, in
  `onboarding/_lib/` (or `client/shared/src/domain/categoryTree.ts` if other
  routes match by name too). `workCategory.ts` alone writes each lookup twice
  (lines 81-85 / 153-157 and 107-111 / 159-163).
- Top-level Category literal: `makeRoleCategory`
  (`starterCategories.ts:63`) and the Professional row in
  `applyWorkCategory` (`workCategory.ts:87-102`) are identical apart from
  inputs; `applyWorkCategory` could call `makeRoleCategory`. The Work child
  literal (`workCategory.ts:114-129`) differs only in parentId,
  `useTimeWindows: true`, locationId and timeSlots. Home: a single category
  factory (see section 2).
- Professional color: `PROFESSIONAL_COLOR` (`workCategory.ts:14`) repeats the
  Professional preset color in `STARTER_ROLE_PRESETS`
  (`starterCategories.ts:19`), and `PROFESSIONAL_ROLE_NAME` repeats its
  name. Should read from the preset.
- Identical types `StarterRolePreset` and `RoleSelection`
  (`starterCategories.ts:6,31`).
- Dump-entry validation: `toDumpItems` (`onboardingProgress.ts:53`) and the
  inline loop for `dumpCommitted` (`onboardingProgress.ts:188-194`) run the
  same "object, non-empty id, string title, triage type" check. Home: one
  private `toDumpEntry` in the same file.
- Committed-dump snapshot `{ title: trimmed, type }`: built in
  `OnboardingFlow.tsx:333-335`, rebuilt from storage in
  `OnboardingFlow.tsx:114-119`, serialized in `OnboardingFlow.tsx:202-206`,
  and derived again in `onboardingProgress.ts:198-200` (v2 migration). Home:
  `snapshotDump(item)` plus `toCommittedMap` / `fromCommittedMap` in
  `_lib/brainDumpRows.ts`.
- LocationRow construction: `makeEmptyRow` (`LocationRows.tsx:36`) and the
  existing-location literal in `OnboardingFlow.tsx:164-172` (no
  sessionToken; `LocationRows` backfills it on the next effect, causing an
  extra onChange). Home: a `rowFromLocation(location)` next to
  `makeEmptyRow`.
- "Patch one row by key": `LocationRows.tsx:71` `patchRow` and
  `LocationsStep.tsx:147-152` (find index then map by index).
- "Enter submits" keydown: `BrainDumpStep.tsx:85` and `RolesStep.tsx:282`,
  identical; the "trim, ignore empty, append, clear input" add handlers
  (`BrainDumpStep.tsx:43` `addItem`, `RolesStep.tsx:123` `addCustom`) share
  the shape. Small; a shared `AddRow` component (Input + Add button + Enter)
  would remove both, since the markup (`customRow`, `input`, glass sm "Add")
  is identical too.
- Step footer: Back (glass) + Continue (glassInk) inside `footerActions` is
  written in `BrainDumpStep`, `RolesStep`, `WeekStep`, `LocationsStep` and
  `OnboardingAIStep` with small variations (busy label, disabled flags,
  icon). Could be a `StepFooter` in `_components/`.
- Week day-toggle row rendered twice in `WeekStep.tsx` (183-195, 243-255)
  differing only in the state key. Extract a small `DayToggles` render helper
  inside the file, like `timeRange`.
- `WeekUIState -> WeekFormInput` mapping (`OnboardingFlow.tsx:263-288`) and
  the preview count in `WeekStep.tsx:103-134` both walk the five sections and
  pick the same allowOvernight flags. Moving the mapping to
  `_lib/weekTemplates.ts` (`weekFormFromState(state, homeLocationId)`) would
  let the preview count `buildWeekTemplates(...)` plus the work windows
  instead of re-deriving, which would also fix the work under-count noted in
  the WeekStep entry.

## 4. Bloat marks

- `client/web/app/(protected)/onboarding/OnboardingFlow.tsx` (447 lines). The
  pure part of `commitWeek`, the `WeekUIState -> WeekFormInput` mapping
  (lines 263-288, plus the Home-location lookup at 261-262), should move to
  `_lib/weekTemplates.ts`. The committed-dump Map <-> array conversions
  (114-119, 202-206, 333-335) should move to `_lib/brainDumpRows.ts` or
  `_lib/onboardingProgress.ts`. The existing-location -> LocationRow mapping
  (164-172) belongs beside `makeEmptyRow` in `_components/LocationRows.tsx`.
  The rest (refs, effects, commit callbacks wired to `updateAll`) is
  orchestration and reads fine where it is.
- `client/web/app/(protected)/onboarding/_steps/RolesStep.tsx` (307 lines).
  The drag-and-drop reorder (`moveRelative`, `endDrag`, drag state, the four
  inline drag handlers, `TRANSPARENT_DRAG_IMAGE`) is about half the file and
  is the same kit as the queues rail and member list; move it to a shared
  hook (see section 2) rather than to a sibling `RolesStep.ts`.
- `client/web/app/(protected)/onboarding/_steps/LocationsStep.tsx` (209
  lines). Marginal. `upsertIntoList`, `isIncomplete`, `incompleteLabel` and
  the error-sentence builder (113-120) could go to a sibling
  `LocationsStep.ts`, but `upsertIntoList` should rather be deleted in favor
  of a shared upsert. Low gain on its own.
- `_lib/` files are already pure modules of reasonable size; nothing to move.

## 5. Compare index

```
id-generation | buildBrainDumpRow | onboarding/_lib/brainDumpRows.ts:29 | jot to full triaged root Planner row literal
planner-defaults | durationForType | onboarding/_lib/brainDumpRows.ts:20 | triage type to default minutes; goal 0
reconcile-list | applyBrainDump | onboarding/_lib/brainDumpRows.ts:77 | sync planner rows to jots; patch only user-changed fields
storage | progressKey | onboarding/_lib/onboardingProgress.ts:11 | per-user localStorage key for onboarding progress
validation | isTriageType | onboarding/_lib/onboardingProgress.ts:43 | guard: string is task, plan or goal
validation | toStringArray | onboarding/_lib/onboardingProgress.ts:47 | unknown to string[], dropping non-strings
validation | toDumpItems | onboarding/_lib/onboardingProgress.ts:53 | unknown to valid DumpItem[], skipping bad entries
validation | isTime | onboarding/_lib/onboardingProgress.ts:67 | guard: string matches two-digit HH:MM shape only
validation | toDays | onboarding/_lib/onboardingProgress.ts:71 | unknown to weekday ints 0-6, null if any invalid
validation | toWeekState | onboarding/_lib/onboardingProgress.ts:83 | strict parse of persisted Week form, null if malformed
storage | migrateProgress | onboarding/_lib/onboardingProgress.ts:156 | any stored progress version to v4 shape
storage | loadProgress | onboarding/_lib/onboardingProgress.ts:224 | read scoped progress, adopt legacy unscoped key once
storage | saveProgress | onboarding/_lib/onboardingProgress.ts:241 | write progress JSON, errors swallowed
storage | clearProgress | onboarding/_lib/onboardingProgress.ts:249 | remove scoped and legacy progress keys
color | STARTER_ROLE_PRESETS | onboarding/_lib/starterCategories.ts:15 | eight Covey roles with hex colors
color | CUSTOM_ROLE_COLORS | onboarding/_lib/starterCategories.ts:27 | preset colors list for cycling custom roles
category-lookup | prefillRoleSelections | onboarding/_lib/starterCategories.ts:41 | top-level categories by sortOrder to role selections
id-generation | makeRoleCategory | onboarding/_lib/starterCategories.ts:63 | selection to full top-level Category row literal
id-generation | buildRoleCategories | onboarding/_lib/starterCategories.ts:89 | selections to Category rows, sequential sortOrder
reconcile-list | reconcileRoleCategories | onboarding/_lib/starterCategories.ts:119 | sync owned role categories to selection by normalized name
search-match | inline | onboarding/_lib/starterCategories.ts:128 | name.trim().toLowerCase() normalization, repeated chunk-wide
category-tree | inline hasChild | onboarding/_lib/starterCategories.ts:130 | whether any category has given parentId
weekday-labels | ALL_WEEK_DAYS | onboarding/_lib/weekTemplates.ts:6 | weekday ints 0-6, Sunday first
weekday-labels | WEEKDAYS | onboarding/_lib/weekTemplates.ts:7 | Mon-Fri ints; name clashes engine WEEKDAYS
color | SLEEP_COLOR etc. | onboarding/_lib/weekTemplates.ts:10 | sleep/exercise/morning/evening template hex colors
onboarding-defaults | DEFAULT_WEEK | onboarding/_lib/weekTemplates.ts:40 | default Week form times, days and toggles
layout-math | expandDailyRange | onboarding/_lib/weekTemplates.ts:111 | daily HH:MM range to per-day blocks; overnight wrap optional
id-generation | buildWeekTemplates | onboarding/_lib/weekTemplates.ts:144 | Week form to Sleep/Exercise/routine EventTemplate rows
reconcile-list | reconcileWeekTemplateRows | onboarding/_lib/weekTemplates.ts:232 | reuse unchanged previous template rows, pool-consumed
time-sentinel | END_OF_DAY | onboarding/_lib/workCategory.ts:15 | "23:59" end-of-day sentinel constant
color | PROFESSIONAL_COLOR | onboarding/_lib/workCategory.ts:14 | Professional hex, duplicates preset color
layout-math | buildWorkWindows | onboarding/_lib/workCategory.ts:21 | work range to per-day windows, split at midnight
category-lookup | applyWorkCategory | onboarding/_lib/workCategory.ts:71 | ensure Professional > Work category with rebuilt windows
category-lookup | clearWorkCategoryWindows | onboarding/_lib/workCategory.ts:149 | clear Work category windows and useTimeWindows
id-generation | makeEmptyRow | onboarding/_components/LocationRows.tsx:36 | blank location row with fresh key and session token
validation | isRowFilled | onboarding/_components/LocationRows.tsx:47 | row has name and a selection or created id
list-edit | inline | onboarding/_components/LocationRows.tsx:59 | keep exactly one trailing empty row; backfill tokens
list-edit | inline patchRow | onboarding/_components/LocationRows.tsx:71 | shallow-merge patch into row with matching key
progress-steps | inline | onboarding/_components/StepFrame.tsx:49 | segmented step dots, filled up to current index
keyboard | SUPPRESSED_SHORTCUT_KEYS | onboarding/OnboardingOverlay.tsx:13 | mod+i/j/k blocked while overlay shows
keyboard | PROPAGATION_ONLY_KEYS | onboarding/OnboardingOverlay.tsx:17 | mod+z/y propagation stopped, default kept
keyboard | inline | onboarding/OnboardingOverlay.tsx:33 | capture-phase keydown swallowing shell shortcuts
clamp | inline | onboarding/OnboardingFlow.tsx:74 | clamp resumed step index to valid range
id-map | inline | onboarding/OnboardingFlow.tsx:114 | stored committed dumps array to Map by id
location-lookup | inline | onboarding/OnboardingFlow.tsx:164 | existing Locations to LocationRow literals plus blank row
location-lookup | inline | onboarding/OnboardingFlow.tsx:183 | find location named "work" (normalized)
id-map | inline | onboarding/OnboardingFlow.tsx:202 | committed dumps Map back to array for storage
location-lookup | inline | onboarding/OnboardingFlow.tsx:262 | find location named "home" (normalized), id or null
form-mapping | inline (commitWeek) | onboarding/OnboardingFlow.tsx:263 | WeekUIState to WeekFormInput with Home location
keyboard | inline | onboarding/_steps/BrainDumpStep.tsx:85 | Enter key submits the add input
list-edit | upsertIntoList | onboarding/_steps/LocationsStep.tsx:38 | replace-by-id or append; copy of locations page helper
validation | isIncomplete | onboarding/_steps/LocationsStep.tsx:52 | location row started but missing name or selection
truncate | incompleteLabel | onboarding/_steps/LocationsStep.tsx:62 | row name, else address cut to 40 chars plus ellipsis
travel-time | warmTravelTimes | onboarding/_steps/LocationsStep.tsx:96 | fetch missing travel times when two or more locations
pluralize | inline | onboarding/_steps/LocationsStep.tsx:118 | labels joined by comma; needs/need by count
list-edit | inline | onboarding/_steps/LocationsStep.tsx:147 | patch one row by key via index
error-message | inline | onboarding/_steps/LocationsStep.tsx:161 | Error message or fallback; bypasses describeApiError
color | roleColorVar | onboarding/_steps/RolesStep.tsx:48 | hex to style setting --role-color
drag | TRANSPARENT_DRAG_IMAGE | onboarding/_steps/RolesStep.tsx:55 | 1x1 transparent GIF drag image; copied in queues
search-match | inline hasName | onboarding/_steps/RolesStep.tsx:84 | selection with same normalized name exists
drag | inline moveRelative | onboarding/_steps/RolesStep.tsx:92 | reorder by key, insert before or after target
color | inline | onboarding/_steps/RolesStep.tsx:131 | custom role color cycles palette by selection count
drag | inline | onboarding/_steps/RolesStep.tsx:234 | drop zone from pointer Y vs row midpoint
drag | inline | onboarding/_steps/RolesStep.tsx:246 | ignore dragleave into a child element
keyboard | inline | onboarding/_steps/RolesStep.tsx:282 | Enter key submits the add input
pluralize | inline | onboarding/_steps/RolesStep.tsx:299 | "None selected yet" or "N selected"
weekday-labels | inline | onboarding/_steps/WeekStep.tsx:57 | week-ordered days with one-letter labels
list-edit | inline toggleDayIn | onboarding/_steps/WeekStep.tsx:63 | toggle weekday in array; empty allowed, unsorted
layout-math | inline | onboarding/_steps/WeekStep.tsx:103 | preview block count summing expandDailyRange lengths
location-lookup | inline | onboarding/_steps/WeekStep.tsx:201 | Anywhere plus locations as combobox options
pluralize | inline | onboarding/_steps/WeekStep.tsx:287 | "block" / "blocks" by count
form-patch | inline patch | onboarding/_steps/WeekStep.tsx:61 | shallow-merge partial into Week form value
time-range-input | inline timeRange | onboarding/_steps/WeekStep.tsx:87 | start/end TimePicker pair joined by "to"
list-edit | inline addItem | onboarding/_steps/BrainDumpStep.tsx:43 | trim jot, append as task with uuid, clear
list-edit | inline addCustom | onboarding/_steps/RolesStep.tsx:123 | trim, dedupe by name, append custom role
settings-write | inline handleTransportChange | onboarding/_steps/LocationsStep.tsx:89 | dispatch mode, persist fire-and-forget, no rollback
ai-access | inline recordOptOut | onboarding/_steps/OnboardingAIStep.tsx:63 | set AI mode OFF unless already, errors swallowed
stable-callback | noopClose | onboarding/_steps/OnboardingAIStep.tsx:22 | module-level no-op for a stable prop
onboarding-commit | inline commitRoles | onboarding/OnboardingFlow.tsx:232 | reconcile roles, push categories via updateAll
onboarding-commit | inline commitWeek | onboarding/OnboardingFlow.tsx:257 | build templates and Work windows in one updateAll
onboarding-commit | inline commitBrainDump | onboarding/OnboardingFlow.tsx:325 | apply jots to planner, snapshot committed titles
onboarding-commit | inline finish | onboarding/OnboardingFlow.tsx:338 | stamp onboarded, clear progress only on success
```
