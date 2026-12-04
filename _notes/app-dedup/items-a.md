# items-a function inventory

Folders covered, all under `client/web/app/(protected)/items/[id]/_components/`: IdentityCard, ItemDetailLayout, ItemDetailPage, ItemTabs, ItemContext, DeleteRow, NotesCard, RecurrenceExceptionsCard.

## 1. Inventory

In sections 2 to 5, `C/` abbreviates `client/web/app/(protected)/items/[id]/_components/`.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx
- `AllowedTimesSection`: "Allowed times" RuleRow; returns null for plans. Edits `item.allowedTimes` via shared `parseAllowedTimes` / `serializeAllowedTimes` (`@circadium/shared/domain/allowedTimes`).
- Constant `ALL_DAYS` (private, line 32): `[0,1,2,3,4,5,6]`, the "every day" fallback when `settings.days` is null.
- Constant `DEFAULT_RANGE` (private, line 33): `{ startTime: "09:00", endTime: "17:00" }`, the span added on enable and by "+ Add time span".
- `daysSummary` (private, line 35): weekday ints (0 = Sunday) plus `weekStartDay` to text. Walks `orderedWeekDays(weekStartDay)`; if 2+ selected days are contiguous in that order, gives "Mon–Fri" (en dash, `WEEKDAY_SHORT_LABELS`); otherwise a comma list in week order ("Mon, Wed, Fri"). One day gives "Mon"; an empty array gives "". Only ONE run is supported (Mon-Tue + Thu-Fri falls back to a full comma list). No wrap-around past the week end beyond what the week-start ordering gives.
- `allowedSummary` (private, line 51): settings to "Mon–Fri · 09:00–17:00, 18:00–20:00" (days part, middle dot, ranges as raw 24h HH:MM joined with ", " and en dash); either part alone when the other is empty; "Any time" when both empty (null days, null/empty ranges). Caller shows "Off" when settings is null.
- Inline `toggleDay` (line 86): toggles a weekday in a Set; refuses to remove the last selected day; result sorted ascending; 7 days normalizes to `days: null`.
- Inline `setRange` (line 101): patches range at index; refuses a change that makes start == end.
- Inline `addRange` / `removeRange` (lines 110, 115): append a copy of DEFAULT_RANGE / filter by index, empty list normalizes to `ranges: null`.
- Inline (line 134): day-chip row over `orderedWeekDays(weekStartDay)`, button text `WEEKDAY_LETTER_LABELS[day]` ("M"), `aria-label` is the LOWERCASE engine name from `WEEKDAY_NAMES` ("monday").
- Inline (line 59): range label `${startTime}–${endTime}` with an en dash, no 12h formatting.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/CategorySection/CategorySection.tsx
- `CategorySection`: category picker for root items (Combobox); for subitems shows the inherited category read-only.
- Inline (lines 12-43, useMemo): builds Combobox options: a `null` "No category" option (Caption) first, then `buildIndentedCategoryList(categories)` mapped to `{ value: id, label }` where the label is an inline-flex span indented `depth * space["3"]` px, a 9x9 pill color dot (`radii.pill`, only when `color` set), then the name. Candidate for a shared "category combobox options" builder.
- Inline (lines 51, 71): `<CategoryBadge color={category.color ?? "#888"}>` else `<Caption>No category</Caption>`; the same badge-or-"No category" fragment is written twice in this file. Magic fallback gray `"#888"`.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/ColorSection/ColorSection.tsx
- `ColorSection`: PopoverColorPicker over `item.color`. Inline (line 14): color fallback `item.color || calendarColors[0]` (the palette's first, red, as default).

### client/web/app/(protected)/items/[id]/_components/IdentityCard/DailyLimitSection/DailyLimitSection.tsx
- `DailyLimitSection`: "Daily limit" RuleRow for goal roots only (null for non-goals and children); DurationField with `minMinutes={5}`.
- Constant `DEFAULT_DAILY_LIMIT_MINUTES` (private, line 8): 120, set on enable.
- Inline (line 18): enabled = `typeof limit === "number" && limit > 0`.
- Inline (line 24): summary `${formatDurationWithZero(limit)} per day` ("2h per day", "1h 30m per day"), "Off" when disabled.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/DateSection/DateSection.tsx
- `DateSection`: "Deadline" (tasks, goals) or "Scheduled" (plans) DateTimePicker; null for flexibly recurring items (`plannerHasFlexibleRecurrence`).
- Inline (line 18): picks `item.starts` for plans, `item.deadline` otherwise, then shared `formatDatetimeLocal` (`@circadium/shared/domain/datetime`) to the picker's local string.
- Inline (line 33): picker string back to `Date` with `new Date(v)`, `undefined` when cleared; passes to `changeDate`.
- Inline style (lines 23-29): column flex wrapper, `maxWidth: "220px"`, identical to EarliestStartSection.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/DeleteRow/DeleteRow.tsx
- `DeleteRow`: ghost "Delete item" button with Trash2 icon above a top rule, calls `requestDelete` from ItemContext. Near-identical copy of `client/web/app/(protected)/items/[id]/_components/DeleteRow/DeleteRow.tsx`; nothing imports it (dead code, see section 3).

### client/web/app/(protected)/items/[id]/_components/IdentityCard/DurationSection/DurationSection.tsx
- `DurationSection`: goals show read-only "Total duration" `formatDurationWithZero(totalDuration)` ("0m", "1h 30m"); tasks and plans edit `duration` with DurationField, `minMinutes={1}`.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/EarliestStartSection/EarliestStartSection.tsx
- `EarliestStartSection`: "Earliest start" DateTimePicker, disabled (ghosted) for plans.
- Inline (lines 24-29): ISO to picker via `formatDatetimeLocal`; picker back to ISO with `new Date(v).toISOString()`, null when cleared. Same picker wiring as DateSection, except DateSection hands a `Date` to `changeDate` and this writes an ISO string through `updateField`.
- Inline style (lines 15-21): same 220px column wrapper as DateSection.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/IdentityCard.tsx
- `IdentityCard`: layout-only card composing the twelve sections in a field grid. No logic.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/LocationSection/LocationSection.tsx
- `LocationSection`: location Combobox plus, when the category carries a location, an Inherited / Override SegmentedControl with a "from <category name>" hint; goals get a ghost "Reset sub-goal places" button (`requestResetSubgoalLocations`).
- Type `OverrideKey` (private, line 22): `"inherited" | "override"`.
- Inline (lines 39-59, useMemo): location Combobox options: `{ value: null, label: <Caption>Anywhere</Caption> }` then each location as `MapPin` (12px, stroke 2) + name in an inline-flex span with `gap: space["2"]`. Same builder as `PopoverLocationPicker` (section 2) and the subtasks EditDrawer.
- Inline (line 61): `locations.find((l) => l.id === item.locationId)` current-location lookup.
- Inline (line 63): dropdown disabled when the category has a location and no override is on.
- Inline (lines 103-120): `renderValue`: MapPin + current location name (gap `space["1.5"]`), else the option label, else "Anywhere".
- Inline (lines 72-77): maps the segmented key back to a boolean and calls `toggleLocationOverride` only on a real change.
- Note: user-facing copy "Reset sub-goal places" says "places" (the brief's naming rule prefers "Locations").

### client/web/app/(protected)/items/[id]/_components/IdentityCard/PrioritySection/PrioritySection.tsx
- `PrioritySection`: row of pill buttons, one per shared `PRIORITY_LEVELS` (1-7), `aria-pressed` on the current priority, `aria-label` "Priority N"; ghosted (disabled) for plans.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/RecurrenceSection/RecurrenceSection.tsx
- `RecurrenceSection`: "Repeats" RuleRow for plans and non-plan roots (null for non-plan children). Preset Combobox plus an optional "Until" DateTimePicker. Enabling writes a daily rule; disabling clears `recurrence` and `recurrenceExceptions`; enabling on a task/goal also clears `deadline`.
- Type `RecurrencePreset` (private, line 15): `"none" | "daily" | "weekly" | "biweekly" | "monthly"`.
- Constant `PRESET_LABELS` (private, line 17): preset to label: "Does not repeat", "Daily", "Weekly", "Every 2 weeks", "Monthly". Shareable recurrence label map; no equivalent found in web or shared.
- `presetFromRule` (private, line 25): shared `PlanRecurrenceRule | null` to preset: null to "none"; weekly with interval 2 to "biweekly", any other weekly interval to "weekly"; daily/monthly map to their freq IGNORING interval (an interval-3 daily rule reads "Daily"). Lossy for intervals other than 1 (and 2 for weekly).
- `ruleFromPreset` (private, line 33): inverse: preset plus `until` to `{ freq, interval, until }` (biweekly = weekly interval 2), null for "none".
- `recurrenceSummary` (private, line 51): "Does not repeat" for null; else the preset label, plus " · until Jun 29, 2026" when `until` is set (date-fns `format(new Date(until), "MMM d, yyyy")`; no invalid-date guard).
- Inline `applyRule` (line 77): serializes via shared `serializePlanRecurrence`, clears exceptions on disable, clears deadline on enabling flexible recurrence.
- Inline (line 101): options from `Object.keys(PRESET_LABELS)`.
- Inline (line 114-116): until via shared `formatDatetimeLocal` / `parseDatetimeLocal(v) || null`.

### client/web/app/(protected)/items/[id]/_components/IdentityCard/RuleRow/RuleRow.tsx
- `RuleRow`: generic one-line rule row for the identity card. Props: `label`, `summary` (string readout), `enabled`, optional `onToggle(checked)` (renders a Switch when present), `children` (editor). Clicking the row opens an anchored Radix Popover with the label as title and the children; clicking a disabled row first calls `onToggle(true)`; switching off closes the popover. Ignores pointer-down inside nested Radix popper wrappers (`[data-radix-popper-content-wrapper]`) and all focus-outside events so nested pickers do not dismiss it. Plausibly reusable outside item detail (settings rows).
- Inline (lines 79-84): "ignore outside clicks that land in another Radix popper" guard; a candidate shared helper if other popovers nest pickers (grep `data-radix-popper-content-wrapper` across the app to compare).

### client/web/app/(protected)/items/[id]/_components/IdentityCard/SplittingSection/SplittingSection.tsx
- `SplittingSection`: "Split into chunks" RuleRow for task-typed rows only; editor is `components/tasks/SplittingFields`; enable writes `DEFAULT_SPLITTING_SETTINGS`, disable writes null (keeps `completedSegments`). Uses shared `parseTaskSplitting` / `serializeTaskSplitting` / `splitCompletedMinutes`.
- `splittingSummary` (private, line 18): settings to "30m–2h · ≤ 3h/day · 15m gap": min–max with en dash, max "∞" when shared `splitMaxIsUnlimited`; optional "≤ X/day" when `maxMinutesPerDay !== null`; optional "X gap" when `minSpacingMinutes != null`; parts joined with " · ". All durations via `formatDurationWithZero` (so a 0 gap reads "0m gap").

### client/web/app/(protected)/items/[id]/_components/IdentityCard/TypePickerSection/TypePickerSection.tsx
- `TypePickerSection`: three-button plan / task / goal segmented picker with a sliding thumb; calls `setPlannerType`.
- Inline (lines 19-25): planner type to thumb position "0" (plan), "1" (task), "2" (goal) via nested ternary; the button order array `["plan", "task", "goal"]` (line 28) is a second copy of the same order. Button text is the raw lowercase type.

### client/web/app/(protected)/items/[id]/_components/ItemDetailLayout/DependencyGatePopover.tsx
- Type `GateEntry` (exported, line 10): `{ edgeId, goal: Planner (always a root), viaNode?: Planner (interior endpoint) }`.
- `DependencyGatePopover`: three-dot ghost button opening a Radix popover titled "Awaiting" (mode "ready") or "Required by" (mode "unready"); one row per entry with a "Ready" / "Un-ready" shortcut (withheld when `viaNode` is set) and a "Disconnect" button. Keeps a per-edge warning message map: `onApply` returns null on success or a message shown under the row. Returns null for no entries.
- Inline (lines 42-50) `handleApply`: sets or deletes the edge's message in a record keyed by `edgeId`.
- Inline (lines 112-114): row label `${viaNode.title || "Untitled"} — part of "${goal.title || "Untitled"}"`, else `goal.title || "Untitled"`. The `title || "Untitled"` fallback has no shared helper; it appears 43 times across 20 web/shared files (9 in ItemDetailLayout alone).
- Inline styles (lines 73-80): uppercase micro label (muted, letter-spacing 0.05em, weight 600) and (lines 103-110) single-line ellipsis span; both are generic styles written inline.

### client/web/app/(protected)/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx (628 lines)
- `ItemDetailLayout` (default export): the item-detail route shell. Resolves the item from `params.id`, derives everything ItemContext carries, renders back link, inline-rename title, Ready button with dependency-gate popovers, ItemTabs, the tab body, DeleteRow, and two ConfirmModals (delete; reset sub-goal locations). Loading state (Loader) and "Item not found." state.
- Inline `backTarget` (lines 103-114, useMemo): previous pathname (from `usePreviousPathname`) to `{ href, label }`: when it is not under `/items` and equals or is under a `NAV_ITEMS` href, returns that path with the nav label; else `{ href: "/library", label: "Library" }`. Matching is "exact or prefix + '/'". Candidate shared "nav item for pathname" helper next to `components/ui/shell/nav.ts` (no existing equivalent found; `isCanvasRoute` there is a different predicate).
- Inline (lines 116-119): `planner.find((p) => p.id === itemId)` item lookup.
- Inline (lines 121-124): subtasks = shared `getSubtasksById(planner, item.id)` for goals, else [].
- Inline (lines 126-136): `{ totalDuration, completedDuration }`: goals via shared `getLeafDurationTotals` (total, completed); non-goals `duration` and (`plannerCompletedEnd(item) ? duration : 0`).
- Inline (lines 142-151): effective category row: shared `getEffectiveCategoryId(planner, item.id, queueCategoryByRootId)` then `categories.find`, null when none. Same job as private `effectiveCategoryFor` in `client/web/utils/renderEngineMessage.ts` (section 2).
- Inline (line 152): `categoryHasLocation = !!category?.locationId`.
- Inline (lines 180-184) `handleDelete`: runs the hook's delete then `router.push("/library")`.
- Inline (lines 188-194): leaf counts via shared `getGoalLeafCounts` for goals, `{ done: 0, total: 0 }` otherwise.
- Inline (lines 195-198) `pct`: `Math.round(completed / total * 100)`, 0 when total is 0. Near-duplicate of shared `getGoalDurationProgress` (section 2).
- Inline (lines 206-210) `loggedHistoryCount`: for flexibly recurring items, counts occurrence-completion rows whose `plannerId` is in `getTaskTreeIds(planner, item.id)`; 0 otherwise.
- Inline `beginEditTitle` / `commitTitle` / `onTitleKey` (lines 262-276): inline rename: trims, saves only when non-empty and changed, Enter commits, Escape cancels, blur commits. Compare with `hooks/useTitleEditor` (section 2).
- Inline (line 285) `showReadyToggle`: root items that are goals or tasks.
- Inline (lines 286-295) `readyBlockers` / `canMarkReady`: goal readiness gate: needs "at least one subtask" (`subtasks.length === 0`) and "a deadline or a repeat rule" (`!deadline && !plannerHasFlexibleRecurrence`). Same rule re-implemented in shared draft code and again at line 379 here (sections 2 and 3).
- Inline `toGateEntry` (lines 303-311): `{ edgeId, endpoint, root }` from shared `dependencyReadyBlockers` / `readyDependents` to `GateEntry`; `viaNode` set when endpoint id differs from root id.
- Inline `hasCompletedActivity` (lines 326-336, IIFE): true when the item itself has `plannerCompletedEnd`, or (goals only) any OTHER row in `getTaskTreeIds` does. Duplicated at lines 406-412.
- Inline `onReadyClick` (lines 338-375): builds flash messages: "Needs a and b." (via `joinWithAnd`), "Awaiting "X"." / "Awaiting "Step" (part of "Goal")."; "Has completed work — cannot un-ready."; "Required by "A", "B"." (comma join, not `joinWithAnd`); otherwise toggles.
- Inline `applyReadyShortcut` (lines 379-403): readiness gate for ANOTHER goal: "at least one subtask" via `planner.some(p => p.parentId === goal.id)` and "a deadline" via `!goal.deadline` (does NOT accept a repeat rule, unlike lines 286-295), plus that goal's own `dependencyReadyBlockers`; message `"Goal" needs a and b; awaiting "X", "Y".`; on pass calls shared `setGoalIsReady(..., true, historyMessages.item.ready(title, true))`.
- Inline `applyUnreadyShortcut` (lines 405-429): "has completed work" check (copy of lines 326-336 but always walking the subtree), then `readyDependents`; messages `"Goal" has completed work — cannot un-ready.` / `"Goal" is required by "A", "B".`; else `setGoalIsReady(..., false, ...)`.
- Inline `disconnectDependency` (lines 431-442): removes the dependency row by id; history label uses the predecessor title, found by two nested `find`s (edge by id, then planner by `predecessorId`).
- Inline (lines 594-595, 601-602): pluralizing "subtask"/"subtasks" and "instance"/"instances" with `n !== 1 ? "s" : ""`.
- Inline (throughout, 9 times): `title || "Untitled"` wrapped in double quotes for messages.
- Inline (lines 528-543): Ready button success styling (status.success background, `textOnAccent`), `minWidth: 124`.
- Copy note: ConfirmModal title "Reset sub-goal places" and body "Reset all sub-goal places to inherited?" (lines 617-618) use "places".

### client/web/app/(protected)/items/[id]/_components/ItemDetailPage/ItemDetailPage.tsx (270 lines)
- `ItemOverviewPage` (default export): the Overview tab. Top progress block that varies by type (goal subtask progress, split-task completed-minutes progress, plan "Scheduled" line, recurring-task note, or the task completion checkbox with a "Completed at" picker), then a two-column grid of IdentityCard, RecurrenceExceptionsCard, the SideCards, and NotesCard.
- Inline (line 70) `areaColor`: `category?.color ?? vars.accent.primary`.
- Inline (line 75) `isSplitTask`: shared `taskIsSplittable(item)` and not showing goal progress.
- Inline (lines 77-80) `splitPct`: `Math.min(100, Math.round(splitCompleted / duration * 100))`, 0 when not split or duration 0. Same percent shape as ItemDetailLayout `pct` but clamped at 100.
- Inline (line 95) `completionLocked = !item.isReady`; blocked clicks call `useFlashBoolean(SHAKE_DURATION_MS)` shake.
- Inline `toggleCompletion` (lines 98-109): shared `toggleSubtaskCompletion` with `historyMessages.item.complete` / `.uncomplete`.
- Inline `onCompletedAtChange` (lines 111-121): picker string via shared `parseDatetimeLocal(v) || null` to shared `setSubtaskCompletedAt`.
- Inline `onSplitCompletedCommit` (lines 123-137): maps the planner array replacing one row's `completedSegments` with shared `setSplitCompletedMinutes(p, minutes, now)`.
- Inline (lines 146-155): goal progress text "3 of 5 subtasks  ·  1h 30m out of 4h  ·  38%" (durations via `formatDurationWithZero`, double-space middle-dot separators).
- Inline (lines 156-164, 189-197): progress track + fill written by hand twice, fill background `linear-gradient(90deg, C, color-mix(in srgb, C 80%, transparent))`. Near-duplicate of `components/ui/ProgressBar` + `lib/theme/categoryColor.ts` `categoryGradient` (section 2); the same gradient string also appears in dashboard PriorityGoalsCard and habits HabitCard.
- Inline (lines 183-187): split text "of 4h completed  ·  50%".
- Inline (lines 204-206): plan start as date-fns `format(new Date(starts), "EEE d MMM yyyy · HH:mm")` ("Wed 3 Dec 2026 · 14:05"), "No date set" when null. Same format string as `components/ui/DateTimePicker` display (line 137 there).

### client/web/app/(protected)/items/[id]/_components/ItemTabs/ItemTabs.tsx
- `ItemTabs`: generic link-tab strip. Props `itemId`, `subtaskCount`, `subtasksEnabled`. Builds four tabs (Overview `/items/{id}`, Subtasks `/subtasks` with a count and disabled unless enabled, Schedule `/schedule`, Alerts `/alerts`); disabled tabs render as a non-link span with `aria-disabled`; optional count badge.
- Interface `Tab` (private, line 13): `{ key, label, href, count?, disabled? }`.
- Inline (lines 51-54): active-tab test: the base tab is active on exact `base` or `base/`; others on exact href or `pathname.startsWith(href + "/")`. The "exact or under" path predicate is repeated in `components/ui/shell/nav.ts` (`isCanvasRoute`), Sidebar, MobileTabs (twice) and ItemDetailLayout's `backTarget` (section 2).

### client/web/app/(protected)/items/[id]/_components/ItemContext/ItemContext.tsx
- Interface `ItemContextValue` (exported): the item, its effective category, all categories, subtasks, duration and leaf-count rollups, `pct`, location-override flags, and mutation callbacks (`saveTitle`, `updateField`, `changeColor`, `setPlannerType`, `changeCategory`, `changeLocation`, `toggleLocationOverride`, `changeDate`, `toggleReady`, `requestDelete`, `requestResetSubgoalLocations`).
- `ItemProvider`: plain context provider over a value prop.
- `useItem` (hook): reads the context; throws "useItem must be used inside ItemProvider" outside it. Standard "required context" pattern.

### client/web/app/(protected)/items/[id]/_components/ItemContext/index.ts
- Barrel: re-exports `ItemProvider`, `useItem`, type `ItemContextValue`.

### client/web/app/(protected)/items/[id]/_components/DeleteRow/DeleteRow.tsx
- `DeleteRow`: ghost "Delete item" button (Trash2 12px, stroke 2.2, `marginLeft: -space["3.5"]`, `minHeight: 37`) calling `requestDelete`; the host's dock owns the border. Used by ItemDetailLayout. Near-identical to `IdentityCard/DeleteRow` (section 3).

### client/web/app/(protected)/items/[id]/_components/NotesCard/NotesCard.tsx
- `NotesCard`: "Notes" card with a textarea; commit on blur only.
- Inline (lines 11-21): draft-on-type pattern: `draft` is null until the user types (textarea shows `draft ?? item.notes ?? ""`); blur commits `draft.trim() ? draft : null` (stores the UNtrimmed text, whitespace-only becomes null) and resets the draft; `useEffect` resets the draft when `item.id` changes. A generic "commit-on-blur text field" hook candidate.

### client/web/app/(protected)/items/[id]/_components/RecurrenceExceptionsCard/RecurrenceExceptionsCard.tsx
- `RecurrenceExceptionsCard`: "Exceptions" card for recurring plans only (shared `planIsRecurring`), hidden when no exceptions; lists them via `components/events/RecurrenceExceptionList` with Restore.
- Inline `restore` (lines 21-26): shared `removeException(exceptions, key)` then `serializeRecurrenceExceptions` into `updateField("recurrenceExceptions", ...)`.

### index.ts barrels
- `IdentityCard/index.ts` and each IdentityCard section `index.ts`, `ItemDetailLayout/index.ts`, `ItemDetailPage/index.ts`, `ItemTabs/index.ts`, `DeleteRow/index.ts`, `NotesCard/index.ts`, `RecurrenceExceptionsCard/index.ts`: one-line re-exports, nothing to list.

## 2. Duplicates of existing helpers

1. `C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:35` `daysSummary` vs private `describeDayList` in `client/web/utils/renderEngineMessage.ts:459`. Same job (weekday ints to short-label text with en-dash runs, both on shared `WEEKDAY_SHORT_LABELS`), different behavior: daysSummary orders by the user's `weekStartDay` (`orderedWeekDays`), collapses only when ALL selected days form ONE run, renders a two-day run as "Mon–Tue", and returns "" for an empty list; describeDayList is Sunday-first numeric order, collapses EVERY run separately ("Mon–Wed, Fri"), renders a two-day run as "Mon, Tue", and returns null for null, empty or all seven days. A shared `describeWeekdays(days, weekStartDay)` in `client/shared/src/domain/weekdays.ts` could cover both.
2. `C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:51` `allowedSummary` vs private `describeAllowedSettings` in `client/web/utils/renderEngineMessage.ts:484`. Same composition (days part + ranges `${start}–${end}` joined ", "). Differences: separator " · " vs a plain space; empty fallback "Any time" vs "any time"; allowedSummary treats an empty ranges array as absent, while describeAllowedSettings returns "" (not "any time") for `days: null, ranges: []` because `"" ?? ...` does not fall through. Plus the day-part differences of item 1.
3. `C/ItemDetailLayout/ItemDetailLayout.tsx:142-151` effective category row vs private `effectiveCategoryFor` in `client/web/utils/renderEngineMessage.ts:532`. Identical result (shared `getEffectiveCategoryId` with the queue-category lookup, then the category row or null); inputs differ (planner array + `categories.find` + the provider's prebuilt `queueCategoryByRootId`, vs lookup maps with the queue lookup rebuilt per call). Suggest a shared `getEffectiveCategory(planner, id, categoryById | categories, queueCategoryByRootId)` next to `getEffectiveCategoryId` in `client/shared/src/domain/goalPageHandlers.ts`. (The subtasks EditDrawer does the same lookup without the queue map; that is another worker's chunk.)
4. `C/ItemDetailLayout/ItemDetailLayout.tsx:195-198` `pct` (and the totals at 126-136) vs shared `getGoalDurationProgress` in `client/shared/src/domain/plannerStatus.ts:101`. Both divide completed by total leaf duration from `getLeafDurationTotals`. Differences: pct is a rounded 0-100 integer, the shared one a 0..1 fraction; with total 0 pct is 0 while the shared one falls back to the goal's own completion (1 or 0); pct also covers non-goals (100 when the task is completed), the shared one returns null for non-goals. `C/ItemDetailPage/ItemDetailPage.tsx:77-80` `splitPct` is a third percent formula (clamped to 100).
5. `C/ItemDetailLayout/ItemDetailLayout.tsx:286-295` goal readiness gate vs `client/shared/src/draft/draftForestOps.ts:607-612` (inline, update_items) and private `resolveAppliedReady` in `client/shared/src/draft/applyDraftForestToPlanner.ts:170`. Same rule ("has a child, and a deadline or a repeat rule"), but the draft copies work on `DraftNode` (`children.length`, `deadline !== null`, `recurrence !== null`) while the UI works on `Planner` (`getSubtasksById`, `!deadline`, `plannerHasFlexibleRecurrence`, which also requires a parseable rule on a task/goal). The UI copy also produces the user-facing blocker phrases. `ItemDetailLayout.tsx:379-384` is a fourth copy that DIVERGES: it only accepts a deadline, not a repeat rule. Suggest `goalReadinessBlockers(goal, planner)` in `client/shared/src/domain/plannerReadiness.ts` (which already holds `defaultReadyForType`).
6. `C/ItemDetailLayout/ItemDetailLayout.tsx:262-276` inline title rename vs `client/web/hooks/useTitleEditor.ts` (default export). Same state machine (Enter saves, Escape cancels, blur saves, trims, refuses empty). Differences: the hook is bound to a calendar `TileEvent` and `handleUpdateTitle`, saves even when the title is unchanged, focuses AND selects the input, and resets the text on cancel; the layout seeds the draft on begin, skips unchanged titles, and relies on `autoFocus` without select. A generic `useInlineEdit(initial, onCommit)` would serve both.
7. `C/ItemDetailPage/ItemDetailPage.tsx:156-164` and `:189-197` hand-built progress track + fill vs `client/web/components/ui/ProgressBar.tsx` and `categoryGradient` in `client/web/lib/theme/categoryColor.ts:18`. ProgressBar renders the same track/fill with `role="progressbar"`, clamps 0-100, and fills with `categoryGradient(color)` = `linear-gradient(90deg, C, Ccc)`. The inline fill uses `color-mix(in srgb, C 80%, transparent)` instead, which also works when C is a CSS variable (the `vars.accent.primary` fallback here), whereas the `cc` hex-alpha suffix only works on 6-digit hex. Not drop-in: switching needs `categoryGradient` to use color-mix, or ProgressBar to accept the local track class. The same inline gradient string is in dashboard PriorityGoalsCard and habits HabitCard (other chunks).
8. `C/IdentityCard/LocationSection/LocationSection.tsx:39-59` location Combobox options vs `client/web/components/events/PopoverLocationPicker/PopoverLocationPicker.tsx:46-60`. Identical option list (`null` "Anywhere" Caption, then MapPin 12px stroke 2 + name per location, same order); only the label styling differs (inline `gap: space["2"]` vs the `optionLabel` class). Suggest exporting a `useLocationOptions()` from PopoverLocationPicker (or `components/ui`). The subtasks EditDrawer (`EditDrawer.tsx:417`, other chunk) starts the same list.
9. `C/IdentityCard/RuleRow/RuleRow.tsx:79-84` "ignore pointer-down inside another Radix popper" vs private `isInsideRadixPortal` in `client/web/hooks/useClickOutside.ts:14`. Partial overlap: RuleRow only tests `closest("[data-radix-popper-content-wrapper]")`; isInsideRadixPortal walks ancestors and also accepts select/menu/dialog content, `role="listbox"` and any `data-state="open"` ancestor. Exporting `isInsideRadixPortal` would let RuleRow reuse it (behavior would widen).
10. `C/ItemTabs/ItemTabs.tsx:51-54` and `C/ItemDetailLayout/ItemDetailLayout.tsx:105-110` "pathname equals href or is under href/" vs the same inline predicate in `client/web/components/ui/shell/nav.ts:120` (`isCanvasRoute`), `Sidebar.tsx:87`, `MobileTabs.tsx:110` and `:145`. Identical except ItemTabs' Overview tab, which matches only exact `base` or `base/` (deliberately not deeper paths). No exported helper exists; suggest `isPathWithin(pathname, href)` in `nav.ts`.
11. `C/ItemDetailPage/ItemDetailPage.tsx:205` date-fns `"EEE d MMM yyyy · HH:mm"` ("Wed 3 Dec 2026 · 14:05") vs the same format string in `client/web/components/ui/DateTimePicker/DateTimePicker.tsx:137` (picker display). Identical format; no named helper; a `formatPickerDateTime` in `client/web/utils/timeFormatting.ts` would serve both.
12. `C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:58` until date `format(new Date(until), "MMM d, yyyy")` vs private `formatDate` in `client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:147` (listed in the utils inventory). Same output ("Dec 3, 2026"); SnapshotInspector returns null for missing or invalid input, this inline call has no guard (an invalid ISO would make date-fns throw).

## 3. Duplicates within the chunk

1. `C/IdentityCard/DeleteRow/DeleteRow.tsx` vs `C/DeleteRow/DeleteRow.tsx`: the same ghost "Delete item" button (Trash2 12px stroke 2.2, `marginLeft: -space["3.5"]`, `requestDelete`). Differences: the IdentityCard copy draws its own top rule (`marginTop: space["5"]`, `paddingTop: space["4"]`, `borderTop: 1px solid vars.rule`); the root copy adds `minHeight: 37` and leaves the border to the host dock. `IdentityCard.tsx` does not render its copy (only `C/DeleteRow` is imported, by ItemDetailLayout), and a grep of `client/web` finds no importer of `IdentityCard/DeleteRow` besides its own `index.ts`, so that copy is dead code. Single home: `C/DeleteRow`.
2. `C/ItemDetailLayout/ItemDetailLayout.tsx:326-336` `hasCompletedActivity` vs `:406-412` inside `applyUnreadyShortcut`: "the item or any descendant has `plannerCompletedEnd`". Difference: the first walks the subtree only for goals; the second always walks. Single home: `subtreeHasCompletedWork(planner, rootId)` in `client/shared/src/domain/plannerStatus.ts`.
3. `C/ItemDetailLayout/ItemDetailLayout.tsx:286-295` vs `:379-384`: the goal readiness gate written twice in one file, the second without the repeat-rule alternative (see section 2 item 5).
4. `C/ItemDetailLayout/ItemDetailLayout.tsx:348-351`, `:364-367`, `:391`, `:394`, `:414`, `:418-419` and `C/ItemDetailLayout/DependencyGatePopover.tsx:112-114`: quoted `title || "Untitled"` labels, with the `"Step" (part of "Goal")` form built three times (two quoting styles: `"X" (part of "Y")` in messages, `X — part of "Y"` in the popover row). Single home: a small `gateEntryLabel(entry)` next to `GateEntry` in `DependencyGatePopover.tsx`, plus a shared `displayTitle(title)` (43 `"Untitled"` fallbacks across 20 files app-wide).
5. `C/IdentityCard/DateSection/DateSection.tsx:18-33` vs `C/IdentityCard/EarliestStartSection/EarliestStartSection.tsx:15-33`: identical 220px column wrapper around a `DateTimePicker` fed by `formatDatetimeLocal` with `weekStartsOn`. Difference: DateSection passes a `Date | undefined` to `changeDate`; EarliestStart writes `toISOString()` or null via `updateField`. A small `ItemDateField` component in `C/IdentityCard/` would remove the duplicated wrapper.
6. Percent formulas: `C/ItemDetailLayout/ItemDetailLayout.tsx:195-198` (rounded, unclamped) and `C/ItemDetailPage/ItemDetailPage.tsx:77-80` (rounded, clamped to 100), both 0 for a zero total. Single home: a `percentOf(part, total)` in `client/web/utils/` (or reuse ProgressBar's clamp).
7. `C/ItemDetailPage/ItemDetailPage.tsx:156-164` vs `:189-197`: the same progress track + gradient fill twice (see section 2 item 7).
8. `C/IdentityCard/CategorySection/CategorySection.tsx:51-56` vs `:70-76`: the same "CategoryBadge with `?? "#888"` else Caption 'No category'" fragment twice; a local `renderCategoryValue()` in the same file.

## 4. Bloat marks

1. `C/ItemDetailLayout/ItemDetailLayout.tsx` (628 lines). About 230 lines of non-render logic sit in the component body: `backTarget` (103-114), totals and `pct` (126-136, 195-198), effective category (142-151), `loggedHistoryCount` (206-210), `readyBlockers` (286-295), `toGateEntry` (303-311), `hasCompletedActivity` (326-336), `onReadyClick` message building (338-375), `applyReadyShortcut` / `applyUnreadyShortcut` (379-429), `disconnectDependency` (431-442). Move:
   - the readiness gate and the subtree-completed check to `client/shared` (section 2 item 5, section 3 item 2);
   - the gate message builders (`onReadyClick` parts, both shortcut message strings, `toGateEntry`) and the ready/unready shortcut logic into a `useReadinessGate(item, planner, dependencies, updatePlannerArray, updateDependencyArray)` hook in `client/web/app/(protected)/items/[id]/_hooks/` (the route already has `_hooks/useItemHandlers`);
   - the derived rollups (totals, pct, leaf counts, category, `loggedHistoryCount`) into a sibling `ItemDetailLayout.ts` (or into that same `_hooks` folder as `useItemRollups`);
   - `backTarget` into `nav.ts` as a "nav item for pathname" helper.
   This would leave the file at roughly 350 lines of mostly JSX.
2. `C/ItemDetailPage/ItemDetailPage.tsx` (270 lines): borderline. The three handlers (98-137) are thin wrappers over shared functions and read fine in place; the real gain is replacing the two hand-built progress bars with `ProgressBar` (section 2 item 7), not a file move. No move recommended.
3. `C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx` (187 lines) and `C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx` (126 lines): the private summarizers (`daysSummary`, `allowedSummary`; `PRESET_LABELS`, `presetFromRule`, `ruleFromPreset`, `recurrenceSummary`) are pure and testable. They would sit better in sibling `AllowedTimesSection.ts` / `RecurrenceSection.ts`, or in shared next to `allowedTimes.ts` / `planRecurrence.ts` once merged with the renderEngineMessage copies (section 2 items 1-2). A modest gain; move only together with that dedup.

Nothing else qualifies: the remaining files are small components with little or no logic.

## 5. Compare index

topic | name | file:line | behavior
--- | --- | --- | ---
weekday-labels | daysSummary | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:35 | days to "Mon–Fri" if one run in week order, else comma list
allowed-times | allowedSummary | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:51 | "Mon–Fri · 09:00–17:00"; "Any time" when unconstrained
weekday-labels | ALL_DAYS | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:32 | constant [0..6] all weekdays
allowed-times | DEFAULT_RANGE | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:33 | default span 09:00–17:00
allowed-times | inline toggleDay | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:86 | toggle weekday, keep one, sort, 7 days to null
allowed-times | inline setRange/addRange/removeRange | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:101 | edit span list; refuse equal bounds; empty list to null
weekday-labels | inline | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:134 | letter chips in week order, lowercase aria names
format-time | inline | C/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:59 | range label raw "HH:MM–HH:MM" with en dash
category-tree | inline categoryOptions | C/IdentityCard/CategorySection/CategorySection.tsx:12 | indented category Combobox options with color dot, "No category" first
color | inline | C/IdentityCard/CategorySection/CategorySection.tsx:51 | category badge color fallback "#888"
color | inline | C/IdentityCard/ColorSection/ColorSection.tsx:14 | item color fallback calendarColors[0]
format-duration | inline | C/IdentityCard/DailyLimitSection/DailyLimitSection.tsx:24 | "2h per day" via formatDurationWithZero, else "Off"
validation | DEFAULT_DAILY_LIMIT_MINUTES | C/IdentityCard/DailyLimitSection/DailyLimitSection.tsx:8 | default goal daily cap 120 minutes
format-date | inline | C/IdentityCard/DateSection/DateSection.tsx:18 | starts (plan) or deadline to picker string, back to Date
format-date | inline | C/IdentityCard/EarliestStartSection/EarliestStartSection.tsx:24 | ISO to picker string and back to ISO or null
location-lookup | inline locationOptions | C/IdentityCard/LocationSection/LocationSection.tsx:39 | "Anywhere" plus MapPin-labeled location Combobox options
location-lookup | inline | C/IdentityCard/LocationSection/LocationSection.tsx:61 | current location by id via find
recurrence | PRESET_LABELS | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:17 | preset to "Daily", "Every 2 weeks", "Does not repeat"
recurrence | presetFromRule | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:25 | rule to preset; ignores intervals except weekly 2
recurrence | ruleFromPreset | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:33 | preset plus until to {freq, interval, until}
recurrence | recurrenceSummary | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:51 | "Weekly · until Dec 3, 2026" or "Does not repeat"
format-date | inline | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:58 | ISO to "MMM d, yyyy" with date-fns, no invalid guard
recurrence | inline applyRule | C/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:77 | write rule; clear exceptions on off, deadline on flexible on
keyboard | inline | C/IdentityCard/RuleRow/RuleRow.tsx:79 | ignore outside pointer-down inside Radix popper wrapper
format-duration | splittingSummary | C/IdentityCard/SplittingSection/SplittingSection.tsx:18 | "30m–∞ · ≤ 3h/day · 15m gap" split settings text
planner-type | inline | C/IdentityCard/TypePickerSection/TypePickerSection.tsx:19 | plan/task/goal to thumb index 0/1/2
display-title | inline | C/ItemDetailLayout/DependencyGatePopover.tsx:112 | "Step — part of "Goal"" with "Untitled" fallback
dependency-gate | inline handleApply | C/ItemDetailLayout/DependencyGatePopover.tsx:42 | per-edge message map set or cleared from onApply
url-params | inline backTarget | C/ItemDetailLayout/ItemDetailLayout.tsx:103 | previous path to nav label, else Library
id-map | inline | C/ItemDetailLayout/ItemDetailLayout.tsx:116 | item by id from route param via find
planner-status | inline | C/ItemDetailLayout/ItemDetailLayout.tsx:126 | total/completed duration: goal leaf totals or own duration
category-lookup | inline | C/ItemDetailLayout/ItemDetailLayout.tsx:142 | effective category row via getEffectiveCategoryId plus queue map
planner-status | inline pct | C/ItemDetailLayout/ItemDetailLayout.tsx:195 | rounded completed/total percent, 0 when total 0
recurrence | inline loggedHistoryCount | C/ItemDetailLayout/ItemDetailLayout.tsx:206 | count completion log rows inside the item's subtree
validation | inline title rename | C/ItemDetailLayout/ItemDetailLayout.tsx:262 | trim, save if changed, Enter commit, Escape cancel
planner-status | inline readyBlockers | C/ItemDetailLayout/ItemDetailLayout.tsx:286 | goal needs subtask and deadline or repeat rule
dependency-gate | inline toGateEntry | C/ItemDetailLayout/ItemDetailLayout.tsx:303 | blocker {endpoint, root} to GateEntry with viaNode
planner-status | inline hasCompletedActivity | C/ItemDetailLayout/ItemDetailLayout.tsx:326 | item or (goal) any descendant has completion end
dependency-gate | inline onReadyClick | C/ItemDetailLayout/ItemDetailLayout.tsx:338 | builds "Needs...", "Awaiting...", "Required by..." flash messages
planner-status | inline applyReadyShortcut | C/ItemDetailLayout/ItemDetailLayout.tsx:379 | ready another goal; needs subtask and deadline only
planner-status | inline applyUnreadyShortcut | C/ItemDetailLayout/ItemDetailLayout.tsx:405 | unready goal unless completed work or ready dependents
dependency-gate | inline disconnectDependency | C/ItemDetailLayout/ItemDetailLayout.tsx:431 | remove dependency by id, label from predecessor title
pluralize | inline | C/ItemDetailLayout/ItemDetailLayout.tsx:594 | "subtask(s)" and "instance(s)" via n !== 1
color | inline areaColor | C/ItemDetailPage/ItemDetailPage.tsx:70 | category color else vars.accent.primary
planner-status | inline splitPct | C/ItemDetailPage/ItemDetailPage.tsx:77 | split completed minutes percent, clamped to 100
planner-status | inline onSplitCompletedCommit | C/ItemDetailPage/ItemDetailPage.tsx:123 | replace row completedSegments via setSplitCompletedMinutes
color | inline progress fill | C/ItemDetailPage/ItemDetailPage.tsx:161 | gradient C to color-mix(C 80%, transparent)
format-duration | inline | C/ItemDetailPage/ItemDetailPage.tsx:146 | "3 of 5 subtasks · 1h out of 4h · 25%"
format-date | inline | C/ItemDetailPage/ItemDetailPage.tsx:205 | ISO to "EEE d MMM yyyy · HH:mm", "No date set"
url-params | inline isActive | C/ItemTabs/ItemTabs.tsx:51 | tab active on exact or nested path; base exact only
context | useItem | C/ItemContext/ItemContext.tsx:50 | required-context hook, throws outside provider
validation | inline commit | C/NotesCard/NotesCard.tsx:17 | commit draft on blur; whitespace-only to null
recurrence | inline restore | C/RecurrenceExceptionsCard/RecurrenceExceptionsCard.tsx:21 | remove exception by key and reserialize
