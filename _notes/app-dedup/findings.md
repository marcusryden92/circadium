# client/web/app duplicate sweep: findings

A: 56 existing helpers re-implemented at 141 app sites. B1: 23 cross-route groups (8 identical, 14 near, 1 unverified) plus 4 rejected; B2: 57 within-route entries (2 rejected); B3: 19 small repeats.
C: 31 bloat marks. D: 31 likely bugs and 14 naming or convention slips. E: 30 work packages (8 mechanical, 10 in the decision section, 12 per-route splits); 19 DECISION NEEDED questions.

Path shorthand used throughout: `P/` = `client/web/app/(protected)/`, `W/` =
`client/web/`, `S/` = `client/shared/src/`. Every path is relative to the repo
root once the prefix is expanded. Verdict words: `identical` (drop-in merge),
`near` (same job, differences listed), `rejected` (not the same job).

## A. Re-implementations of existing helpers

Grouped by the existing helper. Sites were verified by the chunk workers;
groups marked "re-checked" were also opened in pass 3.

### A1. Private short-date formatters: `formatDateLabel` (`W/utils/renderEngineMessage.ts:683`, "MMM d", null if invalid), `formatDeadline` / `formatStarts` (`W/components/draft/JsonTreeView/JsonTreeView.tsx:288`, `:294`, raw string if invalid), the DateTimePicker display format (`W/components/ui/DateTimePicker/DateTimePicker.tsx:137`) - 13 sites

No formatter is exported; every site calls date-fns `format` by hand.
- "MMM d": `P/dashboard/_data/buildPriorityGoals.ts:63` and `P/queues/_components/QueueMemberList/QueueMemberList.tsx:152` (no invalid guard, `format` throws RangeError); `P/feedback/_components/SuggestionWall/SuggestionWall.tsx:54` (guarded, "" if invalid); `P/habits/_components/HabitCard/HabitCard.tsx:197` (takes a valid Date); `P/library/_components/ItemRow/ItemRow.tsx:132` (adds ", yyyy" outside the current year, unguarded).
- "MMM d, yyyy": `P/library/_components/ItemRow/ItemRow.tsx:239` (unguarded, "—" when missing); `P/items/[id]/_components/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:58` (unguarded); `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:147` `formatDate` (private, null if missing or invalid).
- "MMM d, HH:mm": `P/settings/_components/IntegrationsSection/IntegrationsSection.tsx:715` (unguarded); `P/graph/_components/GraphCanvas/GraphCanvas.tsx:1025` (epoch ms, always valid).
- "EEE d MMM yyyy · HH:mm": `P/items/[id]/_components/ItemDetailPage/ItemDetailPage.tsx:205`, same string as DateTimePicker.tsx:137.
- Range "MMM d – MMM d": `P/calendar/page.tsx:276` and `P/items/[id]/_components/RecurringCompletion/periodLabel.ts:15` (identical; a third copy in the dead `P/_mock/calendar.ts:186`).
- Action: extend. Export `formatShortDate(value, { withYear?: "always" | "notCurrent", fallback })`, `formatShortDateTime`, `formatPickerDateTime` and `formatDateRange(start, end)` from `W/utils/timeFormatting.ts`, each accepting ISO or Date with an invalid guard; make the private helpers call them. Each site passes its current fallback, so output is unchanged except that the six unguarded sites stop throwing on a bad ISO.

### A2. Private `effectiveCategoryFor` (`W/utils/renderEngineMessage.ts:532`) over shared `getEffectiveCategoryId` (`S/domain/goalPageHandlers.ts`) - 7 sites (re-checked)

- Identical (`getEffectiveCategoryId(planners, id, queueCategoryByRootId)` then the row): `P/dashboard/_data/buildTodayAgenda.ts:75-82`, `P/dashboard/_data/buildUncompletedItems.ts:51-58`, `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:142-151`, `P/graph/_components/GraphCanvas/GraphCanvas.tsx:383-389` (inside `accentById`).
- Near: `P/queues/_components/QueueMemberList/QueueMemberList.tsx:176-180` is the root-only case and also needs an `isInherited` flag.
- Diverging: `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:226-228` omits `queueCategoryByRootId` (a subtask whose root inherits a queue category gets no progress color); `P/dashboard/_data/buildPriorityGoals.ts:45-47` reads the goal's own `categoryId` only (a queue-categorized goal shows no category on Priority goals).
- Action: extend. Add `getEffectiveCategory(planners, id, categoryById, queueCategoryByRootId): { category, inherited } | null` beside `getEffectiveCategoryId` in `S/domain/goalPageHandlers.ts`; renderEngineMessage and all seven sites call it. The two diverging sites change behavior (both are fixes; see D).

### A3. `clientToCanvasPoint` (`W/hooks/useCanvasGestures.ts:91`) - 6 sites

- Identical `clientX - rect.left` (and `clientY - rect.top`): `P/graph/_components/GraphCanvas/GraphCanvas.tsx:291`, `:848`, `:854`; `P/mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:643-647`, `:788-790`, `:866-867`. Both files already import from that module.
- Action: replace.

### A4. Shared weekday constants (`S/domain/weekdays.ts`: `WEEKDAY_SHORT_LABELS`, `WEEKDAY_LONG_LABELS`, `orderedWeekDays`; `S/engine/constants.ts` `WEEKDAY_NAMES`) and the private two-letter set in DateTimePicker - 6 sites

- `P/habits/_components/HabitCard/HabitCard.tsx:59` `WEEKDAY_NARROW` = private `WEEKDAY_LABELS_BY_INT` (`W/components/ui/DateTimePicker/DateTimePicker.tsx:38`); same labels, Record vs array.
- `P/calendar/page.tsx:94` `format(date, "EEE")` = `WEEKDAY_SHORT_LABELS[date.getDay()]` (also `W/components/calendar/WeekStructureModal/WeekGrid/WeekGrid.tsx:271`).
- `P/settings/_components/SchedulingSection/SchedulingSection.tsx:58-62` hard-coded "Monday" / "Saturday" / "Sunday" = `WEEKDAY_LONG_LABELS[1]`, `[6]`, `[0]`.
- `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:132` `TEMPLATE_DAY_ORDER` = `orderedWeekDays(1)` mapped through `WEEKDAY_NAMES`.
- `P/onboarding/_lib/weekTemplates.ts:6` `ALL_WEEK_DAYS` and `P/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:32` `ALL_DAYS` = `orderedWeekDays(0)`.
- Action: add `WEEKDAY_TWO_LETTER_LABELS` to `S/domain/weekdays.ts` (DateTimePicker and HabitCard use it); replace the rest. Identical output.

### A5. Visually hidden dialog title: private `srOnly` (`W/components/ui/BottomSheet/BottomSheet.tsx:43`) and `srOnlyStyle` (`W/components/events/CalendarPopover/CalendarPopover.tsx:31`) - 6 app sites (re-checked)

- Identical `<Dialog.Title style={{ position: "absolute", left: -10000 }}>`: `P/habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:91`, `P/habits/_components/BucketModal/BucketModal.tsx:103`, `P/habits/_components/NewHabitModal/NewHabitModal.tsx:82`, `P/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx:310`, `P/library/_components/NewItemModal/NewItemModal.tsx:211`, `P/queues/_components/AddMemberModal/AddMemberModal.tsx:200`. Three more in components: `NewPlanModal.tsx:78`, `CapturePalette.tsx:194`, `SearchPalette.tsx:319`.
- Action: extend. Export one `srOnly` style (the 1 px clip version) or a `VisuallyHidden` component from `W/components/ui`; all nine sites use it.

### A6. `useServerAction` (`W/hooks/useServerAction.ts`) - 5 sites

- `P/settings/_components/EmailCard/EmailCard.tsx:12-24`, `P/settings/_components/PasswordCard/usePasswordChange.ts:11-21`, `P/settings/_components/TwoFactorCard/TwoFactorCard.tsx:24-38`, `P/settings/_components/DangerSection/DangerSection.tsx:13-25`: each wraps a throwing call and returns `{ error: describeApiError(e) }`, re-implementing the hook's catch with a different message mapper (the hook uses `err.message` or "Something went wrong").
- `P/settings/_components/AISection/AISection.tsx:39-55`, `:70-82`: hand-rolled busy flag, status and try/catch with a fixed "Couldn't update — try again." (`handleSaveKey` never calls our server, so skipping `ensureFreshSession` is fine there).
- Action: extend. Map throws through `describeApiError` inside the hook; the four adapters reduce to "call, return success text". Every hook caller (Locations included) gets the friendlier copy. DECISION NEEDED: adopt `describeApiError` copy in `useServerAction` for all callers? Recommended: yes.

### A7. `describeApiError` (`W/lib/api/errorMessage.ts:9`) - 5 sites

- `err instanceof Error ? err.message : "<fallback>"`: `P/locations/_components/AddLocationModal/AddLocationModal.tsx:86`, `P/locations/_components/EditLocationModal/EditLocationModal.tsx:122`, `P/locations/_hooks/useLocationsPageState.ts:120`, `:175`, `P/onboarding/_steps/LocationsStep.tsx:161`. Not identical: the inline form shows raw messages (5xx bodies, fetch TypeErrors) with a different fallback per site.
- Action: replace. User-visible copy changes for the better.

### A8. `Switch` (`W/components/ui/Switch/Switch.tsx`, Radix) - 5 sites

- Hand-rolled `aria-pressed` pill toggles: `P/categories/_components/CategoryEditor/CategoryEditor.tsx:302-316`, `:330-343`, `:392-406`; `P/settings/_components/TwoFactorCard/TwoFactorCard.tsx:91-103`; `P/settings/_components/SchedulingSection/SchedulingSection.tsx:197-207`. `IntegrationsSection.tsx:680` and `P/feedback/_components/SupportCard/SupportCard.tsx:66` already use `Switch`, so settings shows two switch looks.
- Differences: `role="switch"` + `aria-checked` instead of `aria-pressed`; styling from `Switch.css.ts`. TwoFactorCard stays controlled and opens its confirm modal from `onCheckedChange`.
- Action: replace. DECISION NEEDED: accept the Radix Switch look for these five toggles (recommended), or restyle `Switch`?

### A9. Neutral fallback colors: `UNASSIGNED_COLOR = "#9ca3af"` (`W/components/calendar/WeekStructureModal/constants.ts:4`), `FALLBACK_ACCENT = "#8b8b8b"` (`W/components/events/ExternalEventPopover/ExternalEventPopover.tsx:54`) - 5 sites (re-checked)

- "#9ca3af": `P/categories/_components/CategoryEditor/CategoryEditor.tsx:71`, `P/categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:36` (identical value; a category without color).
- "#8b8b8b": `P/settings/_components/IntegrationsSection/IntegrationsSection.tsx:84` (identical value and job: an external source without color).
- "#888": `P/items/[id]/_components/IdentityCard/CategorySection/CategorySection.tsx:51`, `:71`.
- Action: exported constants in `W/lib/theme/categoryColor.ts` (or `W/utils/colorUtils.ts`). DECISION NEEDED: one grey for every "no color" case, or a category grey ("#9ca3af") and an external-source grey ("#8b8b8b")? Recommended: two constants, and CategorySection moves from "#888" to the category grey.

### A10. `formatDurationWithZero` / `formatDurationCompact` (`W/utils/timeFormatting.ts`) - 4 sites

- `P/dashboard/_components/DashboardHeader/DashboardHeader.tsx:26-29` `m > 0 ? formatDurationCompact(m) : "0m"` = `formatDurationWithZero` (differs only for negative input, which cannot occur).
- `P/library/_components/ItemRow/ItemRow.tsx:231` `> 0 ? formatDurationCompact : "—"` = `formatDurationCompact` (already returns "—"). `:123` differs on purpose (null hides the chip).
- `P/items/[id]/_components/SideCards/SideCards.tsx:111` raw minutes + "m" ("90m"); the sibling `P/items/[id]/schedule/page.tsx:104` uses `formatDurationCompact` ("1h 30m"), so the two tabs disagree.
- `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:142` `formatMinutes` = `formatDurationCompact` except null for zero (callers hide the chip). Leave as a thin wrapper.
- Action: replace the first three. SideCards output changes to match the Schedule tab.

### A11. `categoryGradient` (`W/lib/theme/categoryColor.ts:18`) and `ProgressBar` (`W/components/ui/ProgressBar.tsx`) - 4 sites (re-checked)

- Identical `linear-gradient(90deg, C, color-mix(in srgb, C 80%, transparent))`: `P/dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:80`, `P/habits/_components/HabitCard/HabitCard.tsx:227`, `P/items/[id]/_components/ItemDetailPage/ItemDetailPage.tsx:161`, `:194` (the last two inside hand-built tracks at 156-164 and 189-197).
- `categoryGradient` appends `"cc"` to the color: same look for 6-digit hex, broken for CSS variables (ItemDetailPage falls back to `vars.accent.primary`).
- Action: extend `categoryGradient` to use `color-mix`; the four sites call it and ItemDetailPage uses `ProgressBar`. Visually identical for hex colors.

### A12. Location options of `PopoverLocationPicker` (`W/components/events/PopoverLocationPicker/PopoverLocationPicker.tsx:46-60`) - 4 sites (re-checked)

- Identical list (null "Anywhere" Caption, then MapPin 12 + name): `P/items/[id]/_components/IdentityCard/LocationSection/LocationSection.tsx:39-59`, `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:416-430` (label styling only).
- Near: `P/categories/_components/CategoryEditor/CategoryEditor.tsx:176-187` ("No default" instead of "Anywhere"); `P/onboarding/_steps/WeekStep.tsx:201-215` (string labels, MapPin only in `renderValue`).
- Action: extend. Export `locationComboboxOptions(locations, { noneLabel = "Anywhere" })` from the picker's folder (or `W/components/ui`); drop-in at all four.

### A13. `useListKeyboardNav` (`W/hooks/useListKeyboardNav.ts`) - 3 sites (re-checked)

- Identical wrap-around handlers: `P/queues/_components/AddMemberModal/AddMemberModal.tsx:110-125`, `P/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx:193-208` (also `W/components/ui/shell/SearchPalette/SearchPalette.tsx:203`). The wrap step alone: `P/capture/_hooks/useCaptureKeyboard.ts:68`, `:74` (and `W/components/GoalPickerList/GoalPickerList.tsx:81`).
- The hook clamps instead of wrapping, starts at null (Enter still takes row 0), scrolls the active row into view (`data-knav-index`) and resets on a new items reference. The modals start at 0 and never scroll, so a highlight can leave the visible list.
- Action: extend the hook with `{ wrap?: boolean; initialIndex?: 0 | null }`; the two modals adopt it and gain scroll-into-view. DECISION NEEDED: should picker lists wrap at the ends or clamp? Recommended: wrap, since SearchPalette and both modals already do.

### A14. `plannerIsCompleted` / `plannerCompletedEnd` (`S/domain/plannerCompletion.ts`) - 3 sites

- Raw `completedEndTime` instead of the type-aware rule: `P/dashboard/_data/buildUncompletedItems.ts:33`, `P/dashboard/_data/buildPriorityGoals.ts:25`, `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:414` (`isCompleted = !!task.completedEndTime`). `buildTodayAgenda.ts:89`, QueueMemberList and AddMemberModal already use the shared rule, so the three dashboard builders disagree.
- Action: replace. Behavior changes only where the raw field is stale (a goal that gained a repeat rule after completion reappears in Priority goals; a split subtask completed by segments reads as completed in the drawer).

### A15. `useTitleEditor` (`W/hooks/useTitleEditor.ts:11`) - 3 sites

- `P/categories/_components/CategoryEditor/useInlineEdit.ts:11` (generic, skips unchanged, resets on `resetKey`), `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:262-276` (inline rename state machine), `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:258` `commitTitle` + `:287` `onTitleKey`.
- `useTitleEditor` is bound to calendar tiles, saves even an unchanged title, selects on focus and never resets when the source title changes.
- Action: move `useInlineEdit` to `W/hooks/`, add an optional `onKeyDown` (Enter commits, Escape cancels), make `useTitleEditor` a thin wrapper, use it at the two item sites. Only change: tile renames stop writing a no-op save.

### A16. Shared travel-time helpers (`S/domain/travelTime.ts`) - 3 sites, plus 2 for new helpers

- `P/locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:30` `Period` = `TravelPeriod` (`:15`); `:65-80` `custom ?? google` x3 = `getEffectiveTravelTime` (`:18`); `:189-192` = `hasCustomOverride` (`:34`). Replace.
- New helpers: `P/locations/_components/TravelMatrix/TravelMatrix.tsx:55`, `:131` build `` `${from}->${to}` `` (also `S/state/slices/schedulingSettingsSlice.ts:134`, `S/engine/helpers/TravelManager/getTravelTime.ts:46`, `S/engine/strategies/LocationGroupingStrategy.ts:161`, `:188`) -> `travelPairKey(from, to)`; `TravelMatrix.tsx:159` is the negation of the `deriveTravelTimeMatrix` filter -> `hasUsableMinutes(tt)`. Both in `S/domain/travelTime.ts`.

### A17. Root-item lock in `TaskItem` (`W/components/tasks/TaskItem.tsx:59-67`) - 3 sites

- `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:124` `completionLocked`, `:135` `rootIsRecurring` (identical; the comment says it mirrors TaskItem); root lookups again at `:126`, `:137`, `:152` and `P/items/[id]/_components/SideCards/SideCards.tsx:148`.
- Action: add `getRootItem(planner, id)` and `isSubtaskCompletionLocked(planner, id)` to `S/domain/goalPageHandlers.ts`; TaskItem and EditDrawer call them. Identical.

### A18. Window span math: `timeToMinutes` + private `windowWeekSpan` (`S/calendar-core/timeWindow.ts:52-62`), `rangeMinutes` / `rangeBoundsMinutes` (`S/domain/allowedTimes.ts:37`, `:335`) - 2 sites

- `P/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:41` `parseTime`: same parse and "23:59" sentinel, in hours, without the overnight wrap, which is why the mini grid cannot draw overnight windows (D).
- `P/onboarding/_lib/weekTemplates.ts:111` `expandDailyRange`: wrap-aware, but treats "23:59" as 1439 (22:00-23:59 gives 119 minutes, 120 in shared).
- `P/onboarding/_lib/workCategory.ts:15` `END_OF_DAY = "23:59"` is the only named copy; bare literals in `S/calendar-core/timeWindow.ts:22`, `:58`, `S/calendar-core/weekStructure.ts:37`, `S/domain/allowedTimes.ts:42`, `S/draft/draftWindows.ts:205`.
- Action: export `windowSpanMinutes(startTime, endTime)` and `END_OF_DAY` from `timeWindow.ts`. WindowsMiniGrid then draws overnight windows (a fix). DECISION NEEDED: should onboarding blocks treat "23:59" as end of day (1440) like the engine? Recommended: yes.

### A19. Private describers in `W/utils/renderEngineMessage.ts` (`describeDayList` :459, `describeAllowedSettings` :484) - 2 sites

- `P/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:35` `daysSummary`: user week order vs Sunday-first; collapses only when all days form one run vs every run ("Mon–Wed, Fri"); a two-day run is "Mon–Tue" vs "Mon, Tue"; "" vs null for empty.
- `AllowedTimesSection.tsx:51` `allowedSummary`: " · " separator vs a space; "Any time" vs "any time"; treats empty ranges as absent (shared returns "" for days null + ranges [], see D).
- Action: one `describeWeekdays(days, weekStartDay)` and `describeAllowedTimes(settings, weekStartDay)` in `S/domain/allowedTimes.ts` (or `weekdays.ts`). DECISION NEEDED: one day-list style for the item editor and the engine console (recommended: week order, every run collapsed), and one empty wording.

### A20. Time-grid wiring in `WeekGrid` (`W/components/calendar/WeekStructureModal/WeekGrid/WeekGrid.tsx`) and `timeGridGeometry` (`W/components/calendar/timeGrid/timeGridGeometry.ts`), shared `enumerateDays` / `computeVisibleRange` (`S/calendar-core/layout/visibleRange.ts`) - 2 files

- `P/calendar/_components/own/OwnCalendar.tsx:287-300` per-day tile bucketing = WeekGrid `tilesByDay` 179-192 (WeekGrid adds `ringCopies`); `onCommit` 502-521 vs 196-216; `useDragInteraction` setup 523-541 vs 222-242; scroll-to-time 544-547 vs 244-250 (05:00 vs 06:00); mirror span 558-565 vs 253-259.
- `P/calendar/_components/own/ownCalendarGeometry.ts`: `SNAP_MINUTES` = `DEFAULT_SNAP_MINUTES` (timeGridGeometry.ts:25); `rangeDays` is an alias of `enumerateDays`; `viewRange`'s 3-day branch = `computeVisibleRange({ anchor, firstDay: anchor.getDay(), dayCount: 3 })`.
- Action: `layoutEventsByDay` and `mirrorSpanFor` (or a `useTimeGridDrag` hook) in `W/components/calendar/timeGrid/`; drop the aliases. Identical apart from parameters.

### A21. Drag primitives in `W/components/draggable/` (`useTouchDragReorder.ts:32`, `DragBox.tsx:5`) - 2 sites

- `P/categories/_components/CategoryTreeNode/useCategoryDrag.ts:21`: the same skeleton line for line (threshold 8, refs, `autoScrollStep` 102-126 = 128-153); accepts mouse and pen, different hit test and drop callback, no `consumeDragClick`.
- `P/categories/_components/CategoryDragBox/CategoryDragBox.tsx:10` = `DragBox` with the label from a prop.
- Action: extract `usePointerGripDrag({ resolveTarget, sameTarget, onStart, onDrop, acceptPointer })` and `FloatingDragPill({ label, visible })` in `W/components/draggable/`; both old users wrap them. Behavior unchanged.

### A22. Shared sibling comparators `sortQueueMembers` (`S/domain/queue-handlers/mutateQueueMembers.ts:24`) and `compareSiblings` (`S/domain/goal-handlers/sortOrderKeys.ts:9`) - 2 sites (re-checked)

- Identical comparator (sortOrder, createdAt, id) on Queue rows: `P/queues/page.tsx:61-67` `sortQueues`, `P/graph/_lib/graphModel.ts:272-277`. Private copies also in `S/domain/precedence/findCycle.ts:210`, `S/domain/precedence/validationEdges.ts:50`, `S/engine/helpers/Scheduler/precedenceEdges.ts:37`.
- Action: one generic `compareBySortOrder<T extends { sortOrder; createdAt; id }>` in `S/domain/queue-handlers/sortOrderKeys.ts`; identical.

### A23. Other helpers with two sites

- `manualCompletionWindow` (`S/domain/recurringInstances.ts:149`): `P/items/[id]/_components/RecurringCompletion/RecurringInstances.tsx:78` `editTaskTime`, `RecurringCompletionModal.tsx:150` `editLeafTime`. Same arithmetic with a user-picked end. Extend with an optional explicit end.
- `getGoalDurationProgress` (`S/domain/plannerStatus.ts:101`): `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:195-198` `pct` (0-100 integer; 0 when total is 0; covers non-goals) and `ItemDetailPage.tsx:77-80` `splitPct` (clamped). Not drop-in; add a shared `percentOf(part, total)` and keep the inputs.
- Goal readiness rule in `S/draft/draftForestOps.ts:607-612` and private `resolveAppliedReady` (`S/draft/applyDraftForestToPlanner.ts:170`): `ItemDetailLayout.tsx:286-295` (same rule on Planner rows, with blocker phrases) and `:379-384` (diverges: deadline only, D). Extend: `goalReadinessBlockers(goal, planner)` in `S/domain/plannerReadiness.ts`.
- Path-within predicate of `W/components/ui/shell/nav.ts:120` (`isCanvasRoute`; also `Sidebar.tsx:87`, `MobileTabs.tsx:110`, `:145`): `P/items/[id]/_components/ItemTabs/ItemTabs.tsx:51-54` (Overview tab exact on purpose) and `ItemDetailLayout.tsx:105-110`. Extend: export `isPathWithin(pathname, href)` from nav.ts.
- `useResolvedCategoryColor` (`W/components/ui/useResolvedCategoryColor.ts`): `P/graph/_components/GraphCanvas/GraphCanvas.tsx:390`, `:1506` repeat its body inside loops. Extend: `useCategoryColorResolver()` returning `(category) => string`.
- `computeHabitTrackerStats` join (`S/domain/habits/habitStats.ts:276-280`, not exported): `P/habits/_components/HabitCard/HabitCard.tsx:94-100` identical; `AddHabitItemModal.tsx:50-52` the same filter as an id Set. Extend: export `trackedPlannersForHabit(habit, habitItems, planners)`.
- `getPlannerAndCalendarForCompletedTask` (`S/domain/goal-handlers/completeFromTile.ts`) and `handlePostponeTask` (`W/utils/calendarEventHandlers.ts:223`): `P/dashboard/_hooks/useDashboardData.ts:145-164` `completeUncompleted` (same result for an uncompleted row) and `:168-176` `postponeUncompleted` (call shape only). Replace.
- `dateTimeService` (`S/engine/utils/dateTimeService.ts`): `P/dashboard/_data/buildUncompletedItems.ts:43-49` = `getDaysDifference` plus `max(0)`; `P/dashboard/_data/buildTodayAgenda.ts:158` ms arithmetic vs `addDuration` (differs only across a DST change). Replace both (wall-clock minutes are what a template means).
- "A → before → B" copy of `W/components/draft/PrecedenceView/PrecedenceView.tsx:139`: `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:499`, `P/graph/_components/GraphCanvas/GraphCanvas.tsx:1665`. Extend: one label constant.
- Light-theme swatches (`W/lib/theme/themes.css.ts:62-71`): `client/web/app/(dev)/test-tokens/page.tsx:26` `SWATCHES` (exact copy) and the "#6366f1" literal in test-tokens and `client/web/app/(dev)/test-shell/TestShellContent.tsx`. Replace with `vars.swatches`.

### A24. Helpers with one site each

- `getDescendantLeaves` (`S/domain/goalPageHandlers.ts:431`): `P/mindmap/_lib/mindmapModel.ts:103-110` `goalLeaves`, identical plus a completion filter. Replace.
- `isItemOverdue` (`S/domain/plannerStatus.ts:22`): `P/dashboard/_data/buildTodayAgenda.ts:91-95`, identical in practice. Replace.
- `travelEventsToCalendarEvents` (`S/calendar-core/model/travelEventsToCalendarEvents.ts:11-22`) and private `locationLabel` (`W/utils/renderEngineMessage.ts:445`): `P/dashboard/_data/buildTodayAgenda.ts:126-151` travel rows. Replace by mapping over the shared output.
- `getRootParentId` (`S/domain/goalPageHandlers.ts:343`): `P/graph/_lib/graphModel.ts:62` `makeRootResolver` is the better version (cached, cycle-safe; shared recurses without a guard). Extend shared with a memoized cycle-safe resolver on `getTreeIndex` (line 374); graph and `GraphCanvas.tsx:462` use it.
- `groupByParent` + `compareCategoryNames` (`S/domain/groupByParent.ts`, `S/domain/categoryTree.ts`): `P/graph/_lib/graphModel.ts:390` builds its own children map sorted by sortOrder, name, id with orphans at top level; every other category list sorts by natural name and createdAt. DECISION NEEDED: should graph category lanes follow the name order used everywhere else (recommended), or keep sortOrder?
- `TIME_CONSTANTS.MS_PER_HOUR` (`S/engine/constants.ts:40`): `P/graph/_lib/graphModel.ts:754` `HOUR_MS`. Replace.
- Week-order window sort in `S/draft/diffDraftWindows.ts:123-135`: `P/categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:59-68` (rank fallback `?? a.day` vs `?? 7`). Extend: `compareWindowsInWeekOrder(weekStartDay)` in `S/domain/weekdays.ts`.
- Pinstripe in `W/components/calendar/WeekStructureModal/EventTile/EventTile.tsx:28-33`: `P/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:93` (stripe 5/6.5 vs 6/7.5 px). Extend: `windowPinstripe(color, scale)` in `W/lib/theme/effects.ts`.
- `calendarColors` / `FALLBACK_COLORS` (`S/domain/calendarColors.ts`): `P/categories/_components/CategoryEditor/CategoryEditor.tsx:50` `SWATCH_PALETTE` (18 hexes, 9 not offered by the color picker) with the round-robin at `P/categories/page.tsx:296`. DECISION NEEDED: should new categories pick from the shared calendar palette (recommended, so the picker can reselect the color)?
- `setColorOnSubtrees` (`S/domain/plannerBulkActions.ts:57`): `P/items/[id]/_hooks/useItemHandlers.ts:105` (shared skips unchanged rows and reads `prev`). Replace.
- Private `FIELD_LABELS` in `W/components/draft/JsonTreeView/JsonTreeView.tsx:273`: `P/items/[id]/_hooks/useItemHandlers.ts:20` (disjoint keys; "splitting" vs "chunking"). Merge into one planner-field label map. DECISION NEEDED: "splitting" or "chunking"?
- `getNextScheduledForGoal` (`S/domain/plannerStatus.ts:151`): `P/items/[id]/_components/SideCards/SideCards.tsx:77` (direct children only). See B2 items, "events belonging to an item".
- Private `isInsideRadixPortal` (`W/hooks/useClickOutside.ts:14`): `P/items/[id]/_components/IdentityCard/RuleRow/RuleRow.tsx:79-84` (narrower test). Export and reuse; widens which poppers are ignored.
- `joinQuoted` (`W/utils/joinList.ts:8`): `P/library/page.tsx:1113` (", " only, no "and"). Replace; copy moves to the house style.
- 15-minute duration floor: bare 15 in shared `addSubtask` (`S/domain/goalPageHandlers.ts:49`) and `MIN_DURATION_MINUTES` in `P/library/_components/NewItemModal/NewItemModal.tsx:79`. One shared constant (B1.1).
- `useKeyboardShortcuts` (`W/hooks/useKeyboardShortcuts.ts`): `P/library/page.tsx:465` Escape-clears-selection skips `defaultPrevented` events; the hook does not. Leave, or add the guard to the hook first.
- `isAdminSession` (`W/lib/auth.ts:20`): `P/admin/feedback/page.tsx:61`. Replace (the page still reads `role` for its refusal message).
- `PRIORITY_DEFAULT` (`S/domain/plannerPriority.ts:9`): `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:176` literal 4. Replace.
- `EngineTone` (`W/utils/engineTones.ts:1`): `P/_mock/calendar.ts:191`; the file has no importers. Delete the file.
- `groupTemplatesByDay` (`S/draft/diffDraftTemplates.ts:68`): `SnapshotInspector.tsx:231-243` (string days, no tiebreak, Monday fixed). Not drop-in; leave unless the snapshot rows are normalized through `startDayAsInt`.
- Private `capitalize` (`W/utils/renderEngineMessage.ts:574`; inline in `SearchPalette.tsx:76`): `SnapshotInspector.tsx:432`. Export from `W/utils/` and replace.
- `formatDatetimeLocal` / `parseDatetimeLocal` (`S/domain/datetime/formatDatetimeLocal.ts`): `P/capture/page.tsx:199-200`, `:292-298` hand-rolled with UTC slicing (D). Replace; every other picker in the app already uses the shared pair (re-checked by grep).
- Typing guard of `W/hooks/useCalendarUndoRedoShortcut.ts:47-52`: `P/capture/_hooks/useCaptureKeyboard.ts:39-45` checks only the target's own tag. Extend: `isEditableTarget(target)` in `W/utils/`.
- Private `clamp01` (`S/engine/strategies/LocationGroupingStrategy.ts:69`): `P/mindmap/_lib/mindmapModel.ts:300`. No general clamp exists; see B3.

Related but not duplicates (leave): `EngineConsole` `toneColor` vs `StatusTag`; `useFlashAction` vs `useFlashAnimation`; `UncompletedItemRow.tsx:70` vs `relativeDayLabel`; `P/capture/page.tsx:431` strict distance vs `ageLabel`; `MindmapCanvas.tsx:528-582` vs `W/components/landing/VectorField/useCanvas.ts:23-36`; `P/onboarding/_lib/onboardingProgress.ts:47` `toStringArray` vs `W/utils/inspection.ts:93` `asArray`; `usePredictionsList` (already reuses the hooks).

## B. Duplicates across the app

### B1. Across routes

Every group below was opened in pass 3 unless marked otherwise. Ordered by
value (sites times size), real divergence risk first.

#### B1.1 New Planner row literal - near
- Sites: `P/library/_components/NewItemModal/NewItemModal.tsx:82-116` (create), `P/capture/page.tsx:240-271` (handleQuickAdd), `P/onboarding/_lib/brainDumpRows.ts:29-76` (buildBrainDumpRow); also `W/components/ui/shell/CapturePalette/CapturePalette.tsx:51-93` (saveNote) and `S/domain/goalPageHandlers.ts:42-72` (addSubtask).
- Verified: the four web literals carry the same 27 fields; defaults differ on purpose (NewItemModal and onboarding are triaged; the capture page and the palette are untriaged and field-for-field identical, except only the palette fires `captureEvent("item_captured")`). Risk: a new Planner column has to be added in five places.
- Constants: default 30 minutes at `NewItemModal.tsx:38` and `P/capture/_constants.ts:3` (`DEFAULT_DRAFT_DURATION_MIN`, imported across routes by `brainDumpRows.ts:5-8`); 15-minute floor at `NewItemModal.tsx:79` and shared addSubtask.
- Home: `S/domain/plannerFactory.ts` with `newPlannerRow({ id, title, userId, nowIso, ...overrides })`, `buildCaptureJot({ title, userId, nowIso })` and the duration constants.
- Merge: drop-in (each site passes its current overrides). The analytics gap is a separate fix (D).

#### B1.2 Engine console summary and message card - near
- Sites: `P/calendar/page.tsx:130-135` (placedCount), `:148-149` (fail / warn counts), `P/calendar/_components/EngineConsole.tsx:38` (toneColor), `:79-88` (renderCard), `:157` (header); `P/items/[id]/alerts/page.tsx:86-87`, `:93-98`, `:100-109`, `:169`.
- Verified: counts are the same code, comment included; the card has the same `color-mix(<tone> 60%, transparent)` border; alerts lacks the go-to-date button and always shows the dismissed list. Alerts imports `toneColor` and `ConsoleMessage` from `@/app/(protected)/calendar/_components/EngineConsole` (line 25), a cross-route import.
- Home: `W/components/engine/EngineMessageCard/` (with `toneColor` and `ConsoleMessage`), and `engineSummaryCounts(messages, calendarEvents, rootId?)` in `W/utils/engineTones.ts`.
- Merge: drop-in for the card and the fail / warn counts. DECISION NEEDED: the Alerts tab filters messages to the item (`useRenderEngineMessages(..., item.id)`, line 74) but its "placed" count covers every placed event in the calendar. Should it count only the item's subtree? Recommended: yes.

#### B1.3 Dependency edge add / remove and the loop refusal copy - identical
- Append: `P/graph/page.tsx:308-329` (handleAddDependency), `P/items/[id]/_components/SideCards/SideCards.tsx:231-252` (handleAdd). Remove: `P/graph/page.tsx:332-344` (handleRemoveDependency), `SideCards.tsx:256-267` (handleRemove), `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:431-442` (disconnectDependency).
- Refusal copy: "That link would create a loop: " at `P/graph/page.tsx:303`, `P/graph/_components/GraphCanvas/GraphCanvas.tsx:696`, `SideCards.tsx:226`; "That order would create a loop: " at `P/graph/page.tsx:362`, `P/queues/page.tsx:147`.
- Verified identical. The cycle pre-checks differ on purpose (graph `wouldCreateCycleAddingDependency`; SideCards `wouldCreateCycleAddingNodeDependency` plus a "same-root" refusal) and stay at the call sites.
- Home: `S/domain/precedence/dependencyEdges.ts` with `appendDependencyEdge(prev, pred, succ, userId, nowIso)`, `removeDependencyEdge(prev, edgeId)`, `dependencyEdgeLabel(edgeId, dependencies, planner)`; `describeCycleRefusal(kind: "link" | "order", cycle, planner, queues)` beside `describeCycle` (`S/domain/precedence/describeCycle.ts`).
- Merge: drop-in.

#### B1.4 Nest-target goals - near
- Sites: `P/items/[id]/_components/SideCards/SideCards.tsx:448-460` (targetGoals), `P/capture/page.tsx:205-218` (targetGoals), `P/library/page.tsx:407-419` (nestTargets).
- Verified: SideCards and capture are identical (top-level, triaged, goal, not self, title sort). Library works over root items, drops goals with `plannerCompletedEnd`, and excludes the selected id set.
- Home: `demoteTargetGoals(planner, excludeIds, { includeCompleted })` beside `demoteRootIntoGoal` in `S/domain/goal-handlers/`.
- DECISION NEEDED: may a completed goal be a nest target? Capture and item detail offer completed goals today; the library does not. Recommended: exclude them everywhere.

#### B1.5 New Category row literal - near
- Sites: `P/categories/page.tsx:306-321` (handleCreate), `P/onboarding/_lib/starterCategories.ts:63-86` (makeRoleCategory), `P/onboarding/_lib/workCategory.ts:87-102`, `:114-129` (Professional and Work rows); also `S/draft/draftWindowOps.ts` around line 292 (not re-read).
- Verified (page vs makeRoleCategory): same 14 fields; the page also builds nested rows, does not trim the name, and writes `userId: ""`.
- Home: `makeCategoryRow({ id, name, color, parentId, sortOrder, userId, nowIso, ...flags })` in `S/domain/categoryTree.ts` (or a new `categoryFactory.ts`).
- Merge: drop-in when the page passes its current values; passing the real user id is a separate fix (D).

#### B1.6 Dense sibling append key - identical
- Sites: `P/categories/page.tsx:190-196`, `:263-265`, `:303-305` (sibling max by parentId, optionally excluding self), `P/queues/page.tsx:173` (`reduce(max, -1) + 1` over queues); also `S/draft/applyDraftWindows.ts:207-220`.
- This is not the shared fractional `appendKey` (`max(0, ...) + 1024`); categories and queues use dense integers on purpose (the queues comment cites the categories rail). The queue rail reorder (`P/queues/page.tsx:219-233`) also renumbers densely; leave it.
- Home: `nextDenseSortOrder(rows)` and `nextCategorySortOrder(categories, parentId, excludeId?)` in `S/domain/categoryTree.ts`.
- Merge: drop-in.

#### B1.7 Root-item counts per category subtree - identical
- Sites: `P/categories/page.tsx:104-116` (itemCounts), `P/library/page.tsx:274-285` (categoryCounts).
- Verified: same predicate (library prefilters `!parentId`); both O(C^2) through repeated `getCategoryAndDescendants`. The mindmap rollup (`P/mindmap/_lib/mindmapModel.ts:146`) counts a different tree and stays.
- Home: `countRootItemsByCategory(categories, planner)` in `S/domain/categoryTree.ts`, one bottom-up pass.
- Merge: drop-in.

#### B1.8 HTML5 row drag-reorder kit - identical
- Sites: `P/queues/_components/QueueRail/QueueRail.tsx:17` (TRANSPARENT_DRAG_IMAGE), `:38-57` (state, endDrag, handleDrop), `:79-117` (row handlers); `P/queues/_components/QueueMemberList/QueueMemberList.tsx:36`, `:60-64`, `:98-111`, `:190-227`; `P/onboarding/_steps/RolesStep.tsx:55`, `:92-107` (moveRelative), `:211-247`. The insert-index rule also appears at `P/graph/_components/GraphCanvas/GraphCanvas.tsx:206`, `:821`.
- Verified: drag image byte-identical; midpoint zone, dragleave guard and insert index identical. RolesStep keys by `key` and splices the array itself; the queue files emit `(sourceId, insertIdx)`.
- Home: `W/components/draggable/useRowDragReorder.ts` returning `{ draggedId, dropZoneFor, rowDragProps, insertIndex }`, plus the constant.
- Merge: drop-in (RolesStep keeps its splice on top of the returned index).

#### B1.9 Persisted collapse flag in localStorage - identical
- Sites: `P/calendar/page.tsx:83`, `:192-195`, `:246-268` (engine console); `P/library/page.tsx:126`, `:221-247` (rail); `P/tutorials/page.tsx:58`, `:78-102` (rail). Near copy: `W/components/ui/shell/Sidebar/Sidebar.tsx:52-71` (useEffect, no transitions flag).
- Verified: the three app copies are the same two `useLayoutEffect`s with the same comments, "1" / "0" encoding and rAF transitions-ready flag.
- Home: `W/hooks/usePersistedFlag.ts`: `usePersistedFlag(key, { suppressFirstTransition })` returning `[value, setValue, transitionsReady]`. This settles the library worker's `library/_hooks/useRailCollapsed.ts` proposal in favor of the shared hook.
- Merge: drop-in.

#### B1.10 Focus the input 30 ms after a modal opens - identical
- Sites: `P/habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:40-46`, `P/habits/_components/BucketModal/BucketModal.tsx:55-64`, `P/habits/_components/NewHabitModal/NewHabitModal.tsx:40-48`, `P/queues/_components/AddMemberModal/AddMemberModal.tsx:58-64`, `P/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx:77-84`, `P/library/_components/NewItemModal/NewItemModal.tsx:60-68`; components `NewPlanModal.tsx:36`, `GoalPickerList.tsx:68`, `CapturePalette.tsx:45`, `SearchPalette.tsx:100`.
- Verified: the focus step is identical; the resets differ (habits and NewItemModal reset on open, AddMemberModal and DependencyPickerModal on close) and stay local.
- Home: `W/hooks/useFocusOnOpen.ts` `useFocusOnOpen(open, inputRef)`.
- Merge: drop-in.

#### B1.11 Locations plumbing shared by locations, onboarding and settings - near
- `upsertIntoList`: `P/locations/_hooks/useLocationsPageState.ts:88-97` and `P/onboarding/_steps/LocationsStep.tsx:38-47`, identical. Home: generic `upsertById<T extends { id }>` in `S/domain/generalUtils.ts`. Drop-in.
- Location create sequence: `LocationsStep.tsx:139-146` = `useLocationsPageState.ts:104-117` `addLocation` minus the flash and rethrow (worker-verified). Drop-in through the hook below.
- Fetch missing travel times: `LocationsStep.tsx:96` `warmTravelTimes` (silent, swallows errors) vs `useLocationsPageState.ts:209` `fetchMissingTravelTimes` (useServerAction, flash). Near.
- Transport mode change: `useLocationsPageState.ts:75-85` (optimistic, rollback, console.error), `LocationsStep.tsx:89-94` (optimistic, errors swallowed, no rollback), `P/settings/_components/SchedulingSection/SchedulingSection.tsx:87-97` (skips unchanged, no rollback, visible "Failed to save transport mode."). Home: `W/hooks/useTransportModeSetting.ts`. DECISION NEEDED: one error policy for saving the transport mode. Recommended: optimistic dispatch, roll back on failure, show the error.
- Transport mode labels: `P/locations/_constants.tsx:8` `TRANSPORT_MODE_OPTIONS` ("Driving / Transit / Bike / Walk", icons 11 / 2.4, prebuilt JSX) vs `SchedulingSection.tsx:49-54` `MODES` ("Driving / Transit / Cycling / Walking", icons 16 / 2, data); enum order also in `S/draft/draftSettings.ts:8` (worker-verified). Home: a `TransportMode -> { label, Icon }` table in `W/utils/locations/transportModes.tsx`. DECISION NEEDED: "Bike / Walk" or "Cycling / Walking"?
- Cross-route private imports to move out of underscore folders: `P/onboarding/_components/LocationRows.tsx:6-10` imports `usePlaceSearch`, `Prediction` from `locations/_hooks/usePlaceSearch` and `usePredictionsList` from `locations/_components/PredictionsList`; `LocationsStep.tsx:18` imports `TRANSPORT_MODE_OPTIONS` from `locations/_constants`. Homes: `W/hooks/usePlaceSearch.ts`, `W/components/locations/PredictionsList/`, `W/utils/locations/transportModes.tsx`. Session tokens (per modal open in `useLocationModalState`, per row in `LocationRows.tsx:43`, `:62`) serve different UIs; keep both.

#### B1.12 Category option lists - near
- Sites: `P/items/[id]/_components/IdentityCard/CategorySection/CategorySection.tsx:12-40` (Combobox, null none, 9 px swatch, indent `depth * space["3"]`), `P/capture/_components/CategoryPicker/CategoryPicker.tsx:37-70` (own dropdown, "" none, 10 px dot), `P/library/_components/BulkActionBar/BulkActionBar.tsx:71-72`, `:119`, `:126` (menu, "No category" row in JSX, indent 8 + 14), `P/categories/_components/CategoryEditor/CategoryEditor.tsx:156-158` (parent options minus self and direct children), `P/queues/page.tsx:101-107` (flat `categories.map`, unsorted, "None"); components `WindowEditor.tsx:89` (indent 12).
- Verified: all but queues build on `buildIndentedCategoryList` with "No category" first; presentation differs. Queues has no hierarchy and a different none label.
- Home: `categoryOptions(categories, { noneLabel = "No category" })` data rows in `W/utils/categoryUtils.ts`; a `CategorySelect` in `W/components/ui` is optional (capture could then drop its own dropdown).
- DECISION NEEDED: should the queue category picker become hierarchical with "No category" like every other picker? Recommended: yes.

#### B1.13 Ranked picker search - near
- Ranked: `P/queues/_components/AddMemberModal/AddMemberModal.tsx:91-102` (title, cap 30; empty query: title sort, cap 30), `P/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx:168-181` (max of title and crumbs - 10, cap 40; empty: first 40), `W/components/ui/shell/SearchPalette/SearchPalette.tsx:114-166` (three groups, address x0.7).
- Plain substring: `P/habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:60-64` (trimmed), `P/library/page.tsx:319` (needle not trimmed), `W/components/GoalPickerList/GoalPickerList.tsx:47-50` (trimmed, searches "Untitled").
- Home: `rankByMatch(rows, query, scorers, limit)` in `W/utils/matchScore.ts`; drop-in for the three ranked sites.
- DECISION NEEDED: should the habit picker and the library search rank with `matchScore` too? Recommended: yes for the habit picker; for the library at least trim the needle (D).

#### B1.14 Enter / Space activation of a role="button" element - identical
- Sites: `P/dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:88`, `P/dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:64`, `P/dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:62`, `P/queues/_components/QueueRail/QueueRail.tsx:74`, `P/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:68` (identical); `P/habits/_components/HabitCard/HabitCard.tsx:152-154` near (Enter only, no Space, no preventDefault).
- Home: `activateOnEnterOrSpace(fn)` in `W/utils/keyboard.ts`.
- Merge: drop-in; HabitCard chips gain Space activation (standard for role="button").

#### B1.15 Queue accent color - near
- Sites: `P/queues/page.tsx:339-349` (`selected.color ?? categoryColor(category, theme)`), `P/graph/_components/GraphCanvas/GraphCanvas.tsx:362-375` (`queue.color ?? category?.color ?? null`).
- Verified: only the last fallback differs (`categoryColor` substitutes a theme blue for a missing color, `W/lib/theme/categoryColor.ts:6-12`).
- Home: `queueAccentColor(queue, categoryById): string | null` in `S/domain/queue-handlers/queueLookups.ts`; the queues page applies its theme fallback. Drop-in.

#### B1.16 Status text colored by tone - near
- Sites: `P/settings/_components/StatusLine/StatusLine.tsx:10-21` (classes), `P/feedback/_components/SupportCard/SupportCard.tsx:86-98` and `P/feedback/_components/SuggestionWall/SuggestionWall.tsx:160-172` (inline `vars.status` colors).
- Same job and input (`useServerAction` status); presentation differs.
- Home: move `StatusLine` to `W/components/ui/StatusLine/`; feedback adopts it (small visual change in feedback, no decision needed beyond accepting the settings look).

#### B1.17 JSON file download - near
- Sites: `P/admin/feedback/page.tsx:97-110` (handleDownload), `P/settings/_components/DataSection/DataSection.tsx:46-56` (handleExport).
- Verified: same steps; DataSection appends the anchor to `document.body` before clicking and removes it (the Firefox-safe form); admin clicks a detached anchor.
- Home: `downloadJson(data, filename)` in `W/utils/download.ts` using the body-append form. Drop-in.

#### B1.18 Log zoom slider, thumb-compensated fill and wheel zoom - near
- Mapping: `P/graph/page.tsx:82-98` (`zoomToPxPerDay` rounds; `pxPerDayToZoom`), `P/mindmap/_lib/mindmapModel.ts:1036-1052` (no rounding); `ln(max / min)` again at `P/graph/_lib/graphModel.ts:35`, `P/graph/_components/GraphCanvas/GraphCanvas.tsx:169`, `P/mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:48`, and in `W/__tests__/hooks/useCanvasGestures.test.ts:23`.
- Fill: `calc(${v}% + ${(SLIDER_THUMB_PX * (50 - v)) / 100}px)` identical at `P/graph/page.tsx:450`, `:585`, `P/mindmap/page.tsx:285`, `:418`, `P/mindmap/_components/MindmapControls/MindmapControls.tsx:89`; `SLIDER_THUMB_PX = 13` at `P/graph/page.tsx:115`, `P/mindmap/page.tsx:74`, `MindmapControls.tsx:27`.
- Wheel: `-deltaY * (deltaMode === 1 ? 16 : 1) * 0.06` identical at `GraphCanvas.tsx:288-292` and `MindmapCanvas.tsx:640-648`; the pan branches differ (native scroller vs transform) and stay.
- Home: `logSliderToValue(t, min, max)` / `valueToLogSlider(v, min, max)` in `W/utils/logScale.ts` (graph rounds at its call site); a `RangeSlider` (track, fill, thumb constant) in `W/components/ui/`; `wheelZoomDelta(e)` in `W/hooks/useCanvasGestures.ts`.
- Merge: drop-in.

#### B1.19 Ticking "now" - near
- Sites: `P/dashboard/_hooks/useTickingNow.ts:9-27` (minute-aligned, 30 s default), `P/calendar/_components/own/OwnCalendar.tsx:127`, `:549-553` (plain 60 s interval).
- Home: move `useTickingNow` to `W/hooks/`; OwnCalendar calls `useTickingNow(60_000)`. The now line then updates on the minute boundary (an improvement).

#### B1.20 Category tree row and indent - near
- Indent `8 + depth * 14` identical at `P/library/_components/CategoryTreeNode/CategoryTreeNode.tsx:16-17` (named), `P/library/_components/BulkActionBar/BulkActionBar.tsx:126`, `P/categories/_components/CategoryTreeNode/CategoryTreeNode.tsx:78`. `P/library/_components/ScopeSheet/ScopeSheet.tsx:23` uses 16 + 16 for the sheet on purpose.
- Rows: library `CategoryTreeNode` (96 lines) vs categories `CategoryTreeNode` (160 lines; adds the drag grip and add button); same 11 px chevrons.
- Home: `categoryIndentPx(depth)` in `W/utils/categoryUtils.ts` (drop-in). A shared base row in `W/components/` is optional and lower value.

#### B1.21 Immutable Set toggle - identical
- Sites: `P/categories/page.tsx:334-341` (toggleExpand), `P/library/page.tsx:443-450` (toggleExpand), `:475-482` (toggleSelect).
- Home: `toggleSetMember<T>(set, value)` in `S/domain/generalUtils.ts`. Drop-in.

#### B1.22 Retry-once throttle - near
- Sites: `P/error.tsx:19-27` (key `circadium.protectedRetryAt`, 15 s, `reset()`), `client/web/app/global-error.tsx:23-34` (key `circadium.autoReloadedAt`, 20 s, reload plus a flag).
- Home: `shouldRetryOnce(key, windowMs)` in `W/utils/retryThrottle.ts`, dependency-free so `global-error.tsx` stays self-contained. Drop-in.

#### B1.23 Generic group-by - unverified (not re-read in pass 3; low value)
- Sites: `P/habits/HabitsClient.tsx:76-95` (habits by bucket, missing bucket folded to null), `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:231-243`, `:245-254`, `:256-265`.
- `groupByParent` is hard-wired to `parentId`.
- Home: `groupBy(rows, keyOf)` in `S/domain/groupBy.ts`, with `groupByParent` built on it.

#### Rejected
- Weekday toggle: `P/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx:86-99` keeps at least one day and maps seven days to null (allowed-times semantics); `P/onboarding/_steps/WeekStep.tsx:63-70` allows an empty set and keeps insertion order. Different rules by domain; the chip label source is already shared.
- Session read: `client/web/app/layout.tsx:26-31` (null on throw) vs `P/layout.tsx:20-25` (undefined on throw, to tell "unknown" from "signed out"). Deliberate.
- Neighbor selection: `P/tutorials/page.tsx:119-123` (pager) vs `P/capture/page.tsx:225-231` (advance after removal). Different jobs.
- Back target: `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:100-115` (labeled nav match, Library fallback) vs the canvas `goBack` (identical between graph and mindmap; listed in B3).

### B2. Within one route

Verdicts from the chunk workers, who read both sides of each pair; not
re-opened in pass 3. Ordered by value within each route, routes ordered by
total value.

#### items (`P/items/[id]/`)
- B2.1 Planner row patch with an `updatedAt` stamp, ten copies: `_hooks/useItemHandlers.ts:59`, `:94`, `:172`; `subtasks/_components/EditDrawer/EditDrawer.tsx:240`, `:263`, `:278`, `:301`, `:313`, `:347`, `:368` (no-stamp variant `:381`). Identical. Home: `patchPlanner(prev, id, patch, nowIso?)` in `S/domain/`; EditDrawer adopts one generic `patch(field, value, label)` like `useItemHandlers.handleUpdateField`. Drop-in.
- B2.2 Location change: `useItemHandlers.ts:167` sets `useParentLocation: false` and stamps; `EditDrawer.tsx:379` does neither, so the engine ignores the pick. Near. Home: `setPlannerLocation(prev, id, locationId)` in `S/domain/`. DECISION NEEDED: confirm a subtask location pick should switch inheritance off, as item detail does (recommended).
- B2.3 Events belonging to an item: `_components/SideCards/SideCards.tsx:77-90` (item plus direct children, start >= now) vs `schedule/page.tsx:38-56` (whole subtree, end >= now). Near. Home: `eventsForItem(calendar, planner, item)` in `W/utils/calendarUtils.ts`. DECISION NEEDED: should "Next on calendar" cover the whole subtree like the Schedule tab and `getNextScheduledForGoal`? Recommended: yes.
- B2.4 Goal readiness gate written twice: `_components/ItemDetailLayout/ItemDetailLayout.tsx:286-295` and `:379-384` (deadline only). Near. Merge into the shared `goalReadinessBlockers` (A23); the change at 379 is a fix (D).
- B2.5 `hasCompletedActivity`: `ItemDetailLayout.tsx:326-336` vs `:406-412` (the first walks the subtree only for goals). Near. Home: `subtreeHasCompletedWork(planner, rootId)` in `S/domain/plannerStatus.ts`.
- B2.6 RecurringCompletion pair (`_components/RecurringCompletion/RecurringInstances.tsx` vs `RecurringCompletionModal.tsx`): `STATUS_LABEL` identical (`:33` / `:51`); `buildRecurringInstances` call identical (`:53` / `:107`); edit time identical (`:78` / `:150`); toggle near (`:66` / `:136`, different "already logged" test); goal pill text identical (`:110` / `:218`). Home: `RecurringCompletion/recurringCompletion.ts` (labels, `periodPillText`) and a `useRecurringInstances(item)` hook in the same folder. Drop-in.
- B2.7 "Mark complete" checkbox x3: `RecurringInstances.tsx:134`, `RecurringCompletionModal.tsx:258`, `EditDrawer.tsx:570` (12 px there). Near. Home: `items/[id]/_components/CompletionCheckbox`.
- B2.8 Rename: `useItemHandlers.ts:54` vs `EditDrawer.tsx:258` (drawer skips unchanged). Covered by A15.
- B2.9 Root item lookup x4: `EditDrawer.tsx:126`, `:137`, `:152`; `SideCards.tsx:148`. Covered by A17.
- B2.10 Gate labels with "Untitled": `ItemDetailLayout.tsx:348-351`, `:364-367`, `:391`, `:394`, `:414`, `:418-419`; `_components/ItemDetailLayout/DependencyGatePopover.tsx:112-114` (two quoting styles). Near. Home: `gateEntryLabel(entry)` beside `GateEntry` in DependencyGatePopover.tsx.
- B2.11 Duplicate `DeleteRow`: `_components/IdentityCard/DeleteRow/DeleteRow.tsx` (no importer) vs `_components/DeleteRow/DeleteRow.tsx`. Keep the second, delete the dead copy.
- B2.12 Date field wrapper: `_components/IdentityCard/DateSection/DateSection.tsx:18-33` vs `EarliestStartSection/EarliestStartSection.tsx:15-33`. Near. Home: `_components/IdentityCard/ItemDateField`.
- B2.13 Small: percent formulas (`ItemDetailLayout.tsx:195-198` vs `_components/ItemDetailPage/ItemDetailPage.tsx:77-80`); progress track twice (`ItemDetailPage.tsx:156-164`, `:189-197`; A11); CategorySection fragment twice (`CategorySection.tsx:51-56`, `:70-76`); id map twice (`SideCards.tsx:138`, `DependencyPickerModal.tsx:96`).
- Rejected: candidate lists sorted by title, `DependencyPickerModal.tsx:139` vs `EditDrawer.tsx:154` (different eligibility rules); delete wrappers `useItemHandlers.ts:74` vs `EditDrawer.tsx:437` (thin, different follow-up).

#### settings (`P/settings/_components/`)
- B2.14 Google / Microsoft twins inside `IntegrationsSection/IntegrationsSection.tsx`: status and notice (100-126), source filter (158-180), `openPicker` / `openMsPicker`, `handleAddGoogle` / `handleAddMicrosoft`, `handleDisconnect` / `handleDisconnectMicrosoft`, account rows (444-494 / 540-590), picker lists (496-538 / 592-629), disconnect modals (758-795). Near (API functions, entry field names, copy). Home: `IntegrationsSection/_hooks/useProviderConnection.ts` with a per-provider adapter normalizing entries to `{ id, name, color, roleLabel }`, plus `IntegrationsSection/_components/ProviderAccountRow` and `CalendarPickerList`.
- B2.15 Throw-to-result adapters x4 (`EmailCard/EmailCard.tsx:12`, `PasswordCard/usePasswordChange.ts:11`, `TwoFactorCard/TwoFactorCard.tsx:24`, `DangerSection/DangerSection.tsx:13`). Identical shape. Covered by A6.
- B2.16 Result-to-status dispatch x5: `ProfileSection/ProfileSection.tsx:22-28`, `EmailCard.tsx:44-62`, `usePasswordChange.ts:41-68`, `TwoFactorCard.tsx:64-77`, `DangerSection.tsx:56-74`. Near (each has its own success side effect). Home: `runReporting(args, { onSuccess })` returned by `W/hooks/useServerAction.ts` (with A6), else `settings/_hooks/useResultAction.ts`.
- B2.17 Optimistic flows with different rollback: `SchedulingSection/SchedulingSection.tsx` `setMode` / `setWeekStart` (none) vs `IntegrationsSection.tsx` `handlePatch` / `handleRemove` (restore snapshot). Settle the rule with the B1.11 decision; the code need not merge.
- B2.18 Password-confirm modal body x2: `TwoFactorCard.tsx:120-142`, `DangerSection.tsx:109-146`. Near. Home: `settings/_components/ModalErrorText` (or a `StatusLine` variant) plus a `page.css.ts` class for the column.
- B2.19 Small: zod first-issue message x2 (`EmailCard.tsx:51`, `usePasswordChange.ts:49-54`; also `W/components/auth/LoginForm.tsx:147`) -> `firstIssueMessage(error, fallback)` in `W/schemas/` (marginal); email normalization x3 (`DangerSection.tsx:20`, `:41`, `:44`; `EmailCard.tsx:41`, asymmetric, D) -> `normalizeEmail` in `W/utils/`; close-and-reset x2 (`TwoFactorCard.tsx:58-62`, `DangerSection.tsx:48-54`), leave.

#### library (`P/library/`)
- B2.20 Category rail row: `_components/CategoryTreeNode/CategoryTreeNode.tsx` vs private `SheetCategoryRow` (`_components/ScopeSheet/ScopeSheet.tsx:26`). Near (classes, chevron 11 vs 15, indent 8 + 14 vs 16 + 16, pick-and-close). Home: one row component with `variant: "rail" | "sheet"` in `_components/CategoryTreeNode`.
- B2.21 Smart views list: `page.tsx:710-747` vs `ScopeSheet.tsx:135-173`. Near (classes, icon size, click). Home: `_components/SmartViewList`.
- B2.22 ItemRow labels computed twice: duration `_components/ItemRow/ItemRow.tsx:123` / `:231`, deadline `:132` / `:239`, status cell `:185-191` / `:262-268`. Near (mobile vs desktop rules). Home: sibling `ItemRow.ts` with `itemDurationLabel`, `itemDeadlineLabel`, `itemStatusLabel` and a `StatusCell`.
- B2.23 Common value across a selection: `sharedColor` (`page.tsx:426`) and `sharedPriority` (`:431`). Identical shape. Home: `commonValue(items, get)` in `library/_lib/`.
- B2.24 Small: sort-key change (`page.tsx:253-254` vs `:907-908`); root filter (`:258` vs `:457-458`); planner title find x5 (`:577`, `:586`, `:589`, `:602`, `:616`, mixed fallbacks) -> a memoized id map and `titleOf(id, fallback)`.

#### locations (`P/locations/`)
- B2.25 Address search field: `_components/AddLocationModal/AddLocationModal.tsx` vs `_components/EditLocationModal/EditLocationModal.tsx` (search block, `handleSelect`, hook wiring, reset on open, submit, name check, dialog shell). Near (icon, placeholder, Add prefills the name, Edit skips search on the original address and compares placeId). Home: `W/components/locations/PlaceSearchField/` (not route-local, because onboarding `LocationRows.tsx` wires the same hooks; see B1.11).
- B2.26 "At least 2 locations" gate x6 with three messages: `page.tsx:151`, `:167`, `:168`, `:176`; `_components/TravelMatrixModal/TravelMatrixModal.tsx:103`; `_components/TravelMatrixPane/TravelMatrixPane.tsx:83`; `_hooks/useLocationsPageState.ts:210`. Near. Home: `MIN_LOCATIONS_FOR_MATRIX` in `_constants.tsx` plus one message.
- B2.27 Transport control plus "Fetch missing": `page.tsx:141-155` vs `TravelMatrixModal.tsx:93-107`. Identical. Home: `_components/TravelMatrixControls`.
- B2.28 Period order: `_components/TravelMatrix/TravelMatrix.tsx` and `TravelMatrixPane` use regular, rush, night; `_components/EditTravelTimeModal/EditTravelTimeModal.tsx` uses rush, regular, night. Home: `TRAVEL_PERIODS` with labels in `_constants.tsx`. DECISION NEEDED: which order? Recommended: rush, regular, night (the order of the day).
- B2.29 Small: `MatrixLocation` (`TravelMatrix.tsx:35`) = `EndpointLocation` (`EditTravelTimeModal.tsx:28`); `TravelTimeOverrides` re-declared at `EditTravelTimeModal.tsx:41-45`; `overrideFor` (`:93`) vs the single-mode branch of `handleSave` (`:123-125`); location find x4 (`page.tsx:108`, `:111`, `:270`, `useLocationsPageState.ts:183`); mode display name via `toLowerCase` x2 (D); Radix close adapter in four dialogs (B3).

#### onboarding (`P/onboarding/`)
- B2.30 Week form mapping `OnboardingFlow.tsx:263-288` vs preview count `_steps/WeekStep.tsx:103-134`. Near (the preview re-derives and under-counts overnight work, D). Home: `weekFormFromState(state, homeLocationId)` in `_lib/weekTemplates.ts`; the preview then counts `buildWeekTemplates` plus the work windows.
- B2.31 Normalized name `trim().toLowerCase()` x14: `_lib/starterCategories.ts` 6, `_lib/workCategory.ts` 4 (each lookup written twice, 81-85 / 153-157 and 107-111 / 159-163), `OnboardingFlow.tsx` 3, `_steps/RolesStep.tsx` 1. Identical. Home: `normalizeName`, `findTopLevelCategoryByName`, `findChildCategoryByName` in `_lib/`.
- B2.32 Committed-dump snapshot x4: `OnboardingFlow.tsx:114-119`, `:202-206`, `:333-335`; `_lib/onboardingProgress.ts:198-200`. Identical shape. Home: `snapshotDump`, `toCommittedMap`, `fromCommittedMap` in `_lib/brainDumpRows.ts`.
- B2.33 Category literals: the Professional row in `_lib/workCategory.ts:87-102` = `makeRoleCategory`; the Work child literal (`:114-129`) differs only in parentId, flags, location and slots. Covered by B1.5. `PROFESSIONAL_COLOR` / `PROFESSIONAL_ROLE_NAME` (`workCategory.ts:14`) repeat the preset in `starterCategories.ts:19`: read from the preset.
- B2.34 LocationRow construction: `_components/LocationRows.tsx:36` `makeEmptyRow` vs `OnboardingFlow.tsx:164-172` (no sessionToken, D). Home: `rowFromLocation(location)` beside `makeEmptyRow`.
- B2.35 UI repeats: add-row input with Enter submit and the trim / dedupe / append handler (`_steps/BrainDumpStep.tsx:43`, `:85` vs `RolesStep.tsx:123`, `:282`) -> `_components/AddRow`; step footer (Back + Continue) in five steps -> `_components/StepFooter`; day-toggle row twice in `WeekStep.tsx` (183-195, 243-255) -> a local `DayToggles` helper.
- B2.36 Small: `StarterRolePreset` = `RoleSelection` (`starterCategories.ts:6`, `:31`); dump validation `onboardingProgress.ts:53` vs `:188-194` -> private `toDumpEntry`; patch row by key `LocationRows.tsx:71` vs `LocationsStep.tsx:147-152`.

#### graph (`P/graph/`)
- B2.37 Desktop vs mobile copies in `page.tsx`: five view controls (411-463 / 546-598), legend (474-486 / 616-628), touch hint (490 / 631), slider fill (450 / 585, B1.18). Identical apart from wrappers. Home: route `_components/GraphViewControls` (config array of toggles), `ZoomSlider`, `GraphLegend` with `LegendSwatch`.
- B2.38 `_lib/graphModel.ts`: `toX` twice (529, 712; inverse inline at 762, 769) -> exported `timeToX` / `xToTime`; span widen twice (125-131, 190-196) -> private `widenSpan`; sort by span start twice (237, 293) -> `compareBySpanStart`. Identical each.
- B2.39 `_components/GraphCanvas/GraphCanvas.tsx`: `hitTestNode` (513) and `hitTestNodeLeaf` (539) are one scan -> `hitTestLayout(layout, nodeH, x, y)` in graphModel.ts. Small: arrowhead and error dash (`page.tsx:144`, `GraphCanvas.tsx:1559`, `:1042`, `:1054`) -> `arrowPath` and `ERROR_DASH`; status hint (1027, 1184), item href (1162, 1643), click-suppress reset (886, 990); clamp to 0..100 (`page.tsx:97`, `:183`, `:211`).

#### mindmap (`P/mindmap/`)
- B2.40 `page.tsx:185-195` `itemsCount` repeats the admission predicate of `_lib/mindmapModel.ts:71-73` and always equals `tree.itemCount`. Use `tree.itemCount` (or export `isMindmapItem`).
- B2.41 Desktop vs sheet: view toggles (`page.tsx:254-277` / `:387-410`) -> `_components/MindmapViewToggles`; zoom slider block (B1.18).
- B2.42 `_lib/mindmapModel.ts`: `leafNode` (83) / `itemNode` (112) -> `plannerNode(p, kind, branchColor, children)`; AABB overlap x3 (655, 678, 963-967) -> `rectsOverlap(a, b, margin)`; tidy pass x2 (467, 815) -> `tidyOffsets(root, footprintOf)` (modest); edge record header x2 (505-509, 1013-1017); `MINDMAP_LOG_RANGE` (`MindmapCanvas.tsx:48`) vs `mindmapModel.ts:1050`; `TAU` x2 (`mindmapModel.ts:294`, `MindmapCanvas.tsx:46`); `estimateSize` (308) vs canvas `KIND` (`MindmapCanvas.tsx:94`) -> one `MINDMAP_KIND_SPEC`.
- B2.43 `_components/MindmapCanvas/MindmapCanvas.tsx`: screen / world conversions (691, 718, 614, 370) -> `screenToWorld` / `worldToScreen` in a sibling `.ts`; recenter-plus-fit x2 (550-555, 595-596).

#### calendar (`P/calendar/`)
- B2.44 Template edit routing through `decideEdit` x4: `_components/TileContent.tsx:114-135` (delete), `:138-168` (resize), `_components/own/OwnCalendar.tsx:366-394` (commitMove), `:445-479` (commitResize). Near (OwnCalendar holds the tile and passes `revert: release`; move also gates on template type). Home: `routeTemplateEdit` in `_components/editRouting.ts`.
- B2.45 Completed-leaf re-time x2: `OwnCalendar.tsx:422-436`, `:481-495`. Identical. Home: a helper beside `completedLeafRow` in `editRouting.ts`.
- B2.46 Mobile / desktop anchoring x3 (`page.tsx:166-170`, `:182-186`, `:283-287`) and `windowDays` (`:274`) restating `viewDayCount`. Identical. Home: `anchorForView(view, date, weekStartDay)` in `_components/own/ownCalendarGeometry.ts`.
- B2.47 Engine cog button x2: `page.tsx:296-321`, `:381-406` (only the breakpoint class differs). Home: `_components/EngineCogButton`.

#### habits (`P/habits/`)
- B2.48 Name dialog plumbing in `_components/BucketModal/BucketModal.tsx` and `_components/NewHabitModal/NewHabitModal.tsx` (identical `canSubmit`, Enter submit, async submit shape). Home: `habits/_hooks/useNameDialog`.
- B2.49 Habit color chain: `HabitsClient.tsx:145-147` (bucket only), `_components/HabitCard/HabitCard.tsx:90-92` (habit, then bucket), `BucketModal.tsx:128` (draft). Near (D). Home: `habitColor(habit, bucket)` in `habits/_utils/`.
- B2.50 Habit item filter: `HabitCard.tsx:94-100` (rows) vs `_components/AddHabitItemModal/AddHabitItemModal.tsx:50-52` (id Set). Covered by A23.

#### categories and feedback (`P/categories/`, `P/feedback/`)
- B2.51 Role / category wording from `!parentId`: `page.tsx` (343-347, 476-478, 513), `_components/CategoryEditor/CategoryEditor.tsx` (145-154, 223, 238, 252, 418), `_components/CategoryTreeNode/CategoryTreeNode.tsx` (124-128). Home: `categories/_utils/categoryNouns.ts` (`categoryNoun`, `childCategoryNoun`).
- B2.52 Small: window label x2 (`_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:135`, `:148-149`) -> local `windowLabel`; exception count (`CategoryEditor.tsx:130-138` vs `CategoryExceptionsModal.tsx:122-124`) -> `countWindowExceptions` beside `parseRecurrenceExceptions` in `S/domain/planRecurrence.ts`; category find x6 (`page.tsx:99`, `:211`, `:248`, `:344`, `:499`, `CategoryEditor.tsx:191`) -> one memoized map. Fallback color x2 and append key x3 are covered by A9 and B1.6; feedback's status line pair by B1.16.

#### dashboard and queues (`P/dashboard/`, `P/queues/`)
- B2.53 Completion rule three ways across the dashboard builders (A14) and effective category (A2); QueueRail vs QueueMemberList drag handlers (B1.8); Enter / Space x4 (B1.14).
- B2.54 Small: AgendaCard section header x2 (`_components/AgendaCard/AgendaCard.tsx:75-86`, `:110-121`) -> local `AgendaSectionHeader`; remove-member button x2 (`QueueMemberList.tsx:155-162`, `:263-270`); planner title find x4 (`queues/page.tsx:130`, `:155`, `:165`, `:244`); "MMM d" x2 (A1); class joining x2 (B3).

#### capture and tutorials (`P/capture/`, `P/tutorials/`)
- B2.55 Article rows rail vs sheet: `tutorials/page.tsx:177-191`, `:275-290`. Near (classes, chevron). Home: `tutorials/_components/ArticleRow`.
- B2.56 Small: type keys hard-coded in `capture/_hooks/useCaptureKeyboard.ts:46-51` while `capture/_constants.ts` `TYPE_OPTIONS[].hint` carries them (two sources of truth); "No category" literal twice (`capture/_components/CategoryPicker/CategoryPicker.tsx:39`, `:98`); `findIndex` x3 (`page.tsx:227`, `:424`, `useCaptureKeyboard.ts:65`) and `find` x4 (`page.tsx:146`, `:360`, `:412`, `:416`); two age formats for one timestamp (`page.tsx:431` vs `:642`, deliberate density difference).

#### misc (admin, landing, error boundaries)
- B2.57 Small: group-into-Map x3 in SnapshotInspector (B1.23); two-digit pad x3 in `client/web/app/page.tsx` (288, 396, 463) plus private `pad` in `W/components/ui/TimePicker/TimePicker.tsx`; copyright footer `client/web/app/page.tsx:541` and `client/web/app/privacy/page.tsx:330` (a shared public footer component would remove it).

### B3. Small repeats

Site counts only (approximate where marked "about"); a one-line helper each if
anyone wants them.
- Pluralize by count (`n === 1 ? "" : "s"` and kin): about 33 sites in 12 routes; no helper exists anywhere in `client/`; two sites get it wrong (D). Home if wanted: `pluralize(n, singular, plural?)` in `W/utils/pluralize.ts`.
- Title fallback `title || "Untitled"`: 43 sites in 20 files (items-a count), plus 4 in GraphCanvas and `"Untitled queue"` in graphModel.
- Find by id via `.find((x) => x.id === id)`: about 26 sites (categories 6, capture 7, library 5, queues 4, locations 4).
- Id map `new Map(rows.map((r) => [r.id, r]))`: about 14 sites (dashboard 8, SideCards, DependencyPickerModal, library `categoryIndex`, GraphCanvas, MindmapCanvas `parentById`).
- Clamp to a range: about 11 sites (graph page 4, graphModel 1, mindmap 4, EngineControls 1, queues page 1, OnboardingFlow 1); shared has only `clampPriority`.
- Class joining without `clsx` (`filter(Boolean).join(" ")` or template literals): 10 sites (AgendaItemRow, UncompletedItemRow, settings 8); `clsx` is already a dependency.
- Radix close adapter `onOpenChange={(next) => { if (!next) onClose(); }}`: 8 files.
- Enter submits an input: 6 sites (BucketModal, NewHabitModal, NewItemModal, BrainDumpStep, RolesStep, IntegrationsSection).
- `name.trim().toLowerCase()` outside onboarding (onboarding's 14 are B2.31): 3 sites in settings.
- Title sort by `localeCompare`: about 6 sites.
- Percent rounding `Math.round(p * 100)`: 5 sites.
- User display-name fallbacks: 5 sites with different orders and words (admin/feedback 2, ProtectedProviders, SettingsView, SnapshotInspector).
- Initial letter uppercased with a "?" fallback: 4 sites (CategoryEditor:141, GraphCanvas:1179, ProtectedProviders:67, ProvidersCard:29).
- Two-digit pad: 4 sites.
- `canSubmit = name.trim().length > 0 && !saving`: 2 sites (habits; B2.48).
- Window label "Mon 09:00–17:00" / time range with an en dash: 3 sites.
- Wrap-around index step: 3 sites (capture 2, GoalPickerList 1).
- Canvas back button `router.push(previousPathname ?? "/dashboard")`: 2 sites (graph, mindmap), identical.
- Copyright footer: 2 sites.

## C. Bloat marks

Chunk workers' judgment kept. The one overlap (library and tutorials both
proposing a home for the rail-collapse block) is settled by B1.9.

| file | lines | what should move | destination | note |
|---|---|---|---|---|
| `P/graph/_components/GraphCanvas/GraphCanvas.tsx` | 1685 | edges builder (420) with `edgeAnchors` / `resolveEndpoint`, merged hit tests, `findReorderTarget`, reorder preview (760), drop index (804-821); `orderEndpoints`, `evaluateLinkTarget`, `hoverMeta`, `edgeStroke` / `arrowFill`, `badgeLeft`, lane / accent color builders; zoom anchor + wheel, tick window, lane reorder, link drag; `renderPill` (1064, about 170 lines) | pure layout to `P/graph/_lib/graphModel.ts`; component helpers to sibling `GraphCanvas.ts`; stateful parts to `_components/GraphCanvas/_hooks/` (`useTimelineZoomScroll`, `useScrollWindow`, `useLaneReorder`, `useLinkDrag`); new `_components/GraphCanvas/_components/GraphPill/` | largest gain in the app |
| `P/library/page.tsx` | 1180 | filter / sort pipeline (305-400) with its types, `DEFAULT_SORT_DIR`, `SORT_OPTIONS`; `categoryCounts`, `smartViewCounts`; `nestManifest` (530) and the nest fold (562); selection state, prune effect, Escape, select-all; collapse effects (221-247); `breadcrumbPath` (638); `SortHeader` and rail JSX (693-776) | route `_utils`: `library/_lib/libraryFilters.ts`, `library/_lib/libraryCounts.ts` (or shared B1.7), `library/_lib/bulkNest.ts`; `_hooks`: `library/_hooks/useLibrarySelection.ts`, `W/hooks/usePersistedFlag.ts` (B1.9); `S/domain/categoryTree.ts` `getCategoryAncestors` with a cycle guard; new `_components/LibraryRail` | real gain |
| `P/mindmap/_lib/mindmapModel.ts` | 1053 | nothing required (already a pure `_lib`) | optional split into `mindmapTree.ts`, `mindmapLayout.ts`, `mindmapRadial.ts`, `mindmapZoom.ts` | tidiness only |
| `P/mindmap/_components/MindmapCanvas/MindmapCanvas.tsx` | 968 | module-scope types, `KIND`, `EDGE_WIDTH`, `pointSegDist2`, `resolveColors`, `ellipsize`, `buildDrawList`, `pillPath`; paint body of `draw`, `hitTest`, `edgeHitTest`, `computeFocus` | sibling `MindmapCanvas.ts` | about 300 lines out |
| `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx` | 821 | `linkTargets` (145), `completionLocked` / `rootIsRecurring` (124, 135), 13 patch handlers (collapse into one generic patch) | sibling `EditDrawer.ts` or `P/items/[id]/_hooks/useSubtaskEditor.ts`; JSX sections into new `_components` (completion, scheduling, connections, notes, footer) | pairs with B2.1 |
| `P/settings/_components/IntegrationsSection/IntegrationsSection.tsx` | 798 | provider state and handlers; ICS add / refresh / patch / remove; `readOAuthNotices` (136-156), `sourceSubtitle` (646-650), `sourceMetaLine` (713-722), `googleCalendarRoleLabel` (519-523), `countBySourceId` (182) | `IntegrationsSection/_hooks/useProviderConnection.ts` and `_hooks/useExternalSourceActions.ts`; sibling `IntegrationsSection.ts`; new `IntegrationsSection/_components/ProviderAccountRow`, `CalendarPickerList`, `SourceRow` | half the file is the B2.14 twins |
| `P/graph/_lib/graphModel.ts` | 791 | nothing (pure `_lib`) | optional split (`graphSpans`, `graphLanes`, `graphLayout`, `graphTicks`) | not bloat |
| `P/capture/page.tsx` | 765 | planner literal; draft seed (190-202), `applyTriage`, `Draft` type and default; queue selector (115-124), nest targets (206-218); `triageInner` and the nest confirm body | `S/domain/plannerFactory.ts` (B1.1); route `_utils`: `capture/_utils/triageDraft.ts` (where the date fix lands); shared `demoteTargetGoals` (B1.4); new `capture/_components/TriageCard` | real gain |
| `P/calendar/_components/own/OwnCalendar.tsx` | 713 | `hold`, `commitMove`, `commitResize` (338-500); per-day bucketing memos (278-311) | `P/calendar/_components/editRouting.ts` (shared with TileContent) or `own/_hooks/useCalendarEdits.ts`; `own/ownCalendarGeometry.ts` / `timeGridGeometry.ts` (A20) | pairs with B2.44 |
| `P/graph/page.tsx` | 644 | zoom mapping; desktop and mobile controls and legend; view-state parse (207) and `DEFAULT_*` constants | `_lib/graphModel.ts` or `W/utils/logScale.ts` (B1.18); new route `_components` (`GraphViewControls`, `ZoomSlider`, `GraphLegend`); sibling `page.ts` or `_lib/graphViewState.ts` | about 120 lines of duplicated JSX |
| `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx` | 628 | readiness gate and subtree-completed check; gate messages and ready / unready shortcuts; rollups (totals, pct, category, `loggedHistoryCount`); `backTarget` | `S/domain/plannerReadiness.ts`, `plannerStatus.ts`; `P/items/[id]/_hooks/useReadinessGate.ts`; sibling `ItemDetailLayout.ts` or `_hooks/useItemRollups.ts`; `W/components/ui/shell/nav.ts` | leaves about 350 lines |
| `P/items/[id]/_components/SideCards/SideCards.tsx` | 582 | three unrelated exported cards; connections memos and add / remove | new `_components/NextOnCalendarCard/`, `ConnectionsCard/`, `NestIntoGoalCard/`; `ConnectionsCard.ts` `useItemConnections` (with B1.3) | split, not just a move |
| `client/web/app/page.tsx` | 556 | landing copy (`SHOTS`, `FEATURES`, `EXTRAS`, `SECTIONS`, about 200 lines) | sibling `page.content.ts` or `_lib/landingCopy.ts` | optional, marginal |
| `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx` | 535 | `Snapshot*` interfaces (34-130), `TEMPLATE_DAY_ORDER`, `formatMinutes`, `formatDate`, six memoized derivations | sibling `SnapshotInspector.ts` with `buildSnapshotIndex(snapshot)`; section renderers optionally to `_components` | real gain |
| `P/categories/page.tsx` | 530 | item counts (104-116), append key x3, row builder (306-321), drop-legality checks (248-261) | `S/domain/categoryTree.ts` (`countRootItemsByCategory`, `nextCategorySortOrder`, `makeCategoryRow`, `canReparentCategory`) | `canReparentCategory` also fixes the missing cycle guard (D) |
| `P/calendar/page.tsx` | 480 | hover hit-test (209-244); collapse effects (246-268); cog button | `P/calendar/_hooks/useHoverWindowLabel.ts`; `W/hooks/usePersistedFlag.ts`; new `_components/EngineCogButton` | about 100 lines |
| `P/categories/_components/CategoryEditor/CategoryEditor.tsx` | 459 | no function move; three hand-rolled toggle rows | `Switch` (A8) or a local `ToggleRow` | size is JSX |
| `P/mindmap/page.tsx` | 454 | view settings state and persistence (about 70 lines); duplicated toggles and slider | `P/mindmap/_hooks/useMindmapViewSettings.ts`; new `_components/MindmapViewToggles`, `RangeSlider` (B1.18) | moderate |
| `P/onboarding/OnboardingFlow.tsx` | 447 | week mapping (261-288); committed-dump conversions (114-119, 202-206, 333-335); existing-location row (164-172) | `_lib/weekTemplates.ts`; `_lib/brainDumpRows.ts`; `_components/LocationRows.tsx` | the rest is orchestration |
| `P/queues/page.tsx` | 429 | `sortQueues`, row builder, dense renumber; nine handlers with `cycleError` / `selectedId`; inline styles (273-292) | route `_utils`: `queues/_utils/queueRows.ts` (or shared A22 / B1.6); `queues/_hooks/useQueueActions.ts`; `.css.ts` | to about 200 lines |
| `P/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx` | 318 | `candidates` memo (94-166: adjacency, DFS reachability, crumbs, eligibility, sort) | sibling `DependencyPickerModal.ts` `buildDependencyCandidates`, or `S/domain/precedence/` | mobile will need it |
| `P/onboarding/_steps/RolesStep.tsx` | 307 | drag-reorder kit (about half the file) | `W/components/draggable/useRowDragReorder.ts` (B1.8) | shared hook, not a sibling |
| `P/items/[id]/_components/RecurringCompletion/RecurringCompletionModal.tsx` (and `RecurringInstances.tsx`, 164) | 286 | the parts shared with RecurringInstances | `RecurringCompletion/recurringCompletion.ts` (B2.6) | do with the dedup |
| `P/queues/_components/QueueMemberList/QueueMemberList.tsx` | 277 | drag block (about 60 lines); member split and sort (68-90) with category resolution (176-180) | drag hook (B1.8); sibling `QueueMemberList.ts` `splitQueueRows` | real gain |
| `P/library/_components/ItemRow/ItemRow.tsx` | 276 | status, duration, deadline labels (71-81, 123-139, 231-239) | sibling `ItemRow.ts` (B2.22) | minor |
| `P/locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx` | 270 | `parse`, `overrideFor`, save payload, per-period seeding | sibling `EditTravelTimeModal.ts` built on `getEffectiveTravelTime` (A16) | the only clear move in locations |
| `P/items/[id]/_components/ItemDetailPage/ItemDetailPage.tsx` | 270 | none; replace the hand-built progress bars | `ProgressBar` (A11) | borderline, no move |
| `P/_mock/calendar.ts` | 233 | whole file | delete (no importers) | dead |
| `P/onboarding/_steps/LocationsStep.tsx` | 209 | `isIncomplete`, `incompleteLabel`, error sentence (113-120); `upsertIntoList` | sibling `LocationsStep.ts`; `upsertIntoList` deleted for shared `upsertById` (B1.11) | marginal |
| `P/queues/_components/AddMemberModal/AddMemberModal.tsx` | 208 | candidates filter and rank (71-103); keyboard handler | sibling `AddMemberModal.ts`; `useListKeyboardNav` (A13) | borderline |
| `P/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx` (and `RecurrenceSection.tsx`, 126) | 187 | `daysSummary`, `allowedSummary`; `PRESET_LABELS`, `presetFromRule`, `ruleFromPreset`, `recurrenceSummary` | sibling `.ts` files, or shared with A19 | only together with A19 |

## D. Likely bugs and rule slips noticed in passing

### Likely bugs
- `P/capture/page.tsx:199-200`, `:292-298`: dates seeded with `iso.slice` (UTC wall clock) and saved with `new Date(value).toISOString()`; a set plan start shows shifted by the UTC offset and moves on re-save, and a deadline is stored as UTC midnight (the previous local evening west of UTC). Every other picker uses the shared local conversion.
- `P/categories/page.tsx:190-196`: `handleChangeParent` has no cycle guard, and the parent options (`P/categories/_components/CategoryEditor/CategoryEditor.tsx:156`) exclude only self and direct children, so picking a grandchild as parent creates a cycle.
- `P/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:41`, `:144`: overnight windows are not drawn (no wrap).
- `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:379`: a location pick leaves `useParentLocation` true (the engine ignores it) and does not stamp `updatedAt`.
- `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:226-228`: the effective category ignores the queue category (verified).
- `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:379-384`: the ready shortcut accepts a deadline only, not a repeat rule.
- `P/items/[id]/alerts/page.tsx:93-98`: the "placed" count is global while the messages are filtered to the item (verified).
- `P/items/[id]/_components/SideCards/SideCards.tsx:77`: "Next on calendar" misses blocks of a goal's grandchildren that the Schedule tab lists.
- `P/dashboard/_data/buildPriorityGoals.ts:25`: raw `completedEndTime` hides a root goal that gained a repeat rule after completion.
- `P/dashboard/_data/buildPriorityGoals.ts:45-47`: a goal categorized through its queue shows no category.
- `P/dashboard/_data/buildUncompletedItems.ts:31`: lookup by raw `event.id` (the agenda uses `plannerIdFromEventId`), so chunk and occurrence tiles never appear in Uncompleted; may be intended, undocumented.
- `P/dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:53`: `categoryColor({ color })` without a theme always takes the light fallback.
- `P/dashboard/_hooks/useFlashAction.ts`: a retrigger on a different id lets the first timer clear the second row's flash early; no unmount cleanup.
- date-fns `format` on an unchecked ISO throws RangeError on bad input: `P/dashboard/_data/buildPriorityGoals.ts:63`, `P/queues/_components/QueueMemberList/QueueMemberList.tsx:152`, `P/library/_components/ItemRow/ItemRow.tsx:132`, `:239`, `P/items/[id]/_components/IdentityCard/RecurrenceSection/RecurrenceSection.tsx:58`, `P/settings/_components/IntegrationsSection/IntegrationsSection.tsx:715`.
- Raw `err.message` shown to users (server bodies, fetch TypeErrors): `P/locations/_components/AddLocationModal/AddLocationModal.tsx:86`, `P/locations/_components/EditLocationModal/EditLocationModal.tsx:122`, `P/locations/_hooks/useLocationsPageState.ts:120`, `:175`, `P/onboarding/_steps/LocationsStep.tsx:161`.
- Transport mode or week start saved with no rollback, so Redux and the server can disagree after a failure: `P/onboarding/_steps/LocationsStep.tsx:89-94`, `P/settings/_components/SchedulingSection/SchedulingSection.tsx:87-97` (and `setWeekStart`).
- `P/onboarding/_steps/WeekStep.tsx:103-134`: the preview counts overnight work as one block per day; `buildWorkWindows` splits it in two, so the preview under-counts.
- `P/onboarding/OnboardingFlow.tsx:164-172`: rows for existing locations lack a `sessionToken`; `LocationRows` backfills it and fires an extra `onChange`.
- `P/capture/page.tsx:234-271`: quick add fires no `captureEvent("item_captured")` (the palette does), so jots added on the page are not counted.
- `P/capture/_hooks/useCaptureKeyboard.ts:39-45`: the typing guard checks only the target's own tag, so shortcuts fire inside contentEditable or nested inputs.
- `P/library/page.tsx:319`: the search needle is not trimmed ("plan " with a trailing space matches differently).
- No cycle guard on parent walks: `P/library/page.tsx:638` `breadcrumbPath`; shared `getRootParentId` (`S/domain/goalPageHandlers.ts:343`) recurses and would overflow the stack on a parentId cycle.
- `P/items/[id]/_hooks/useItemHandlers.ts:105`: the color cascade uses the render-time planner instead of `prev` and bumps `updatedAt` on rows already at that color.
- `W/utils/renderEngineMessage.ts:484`: `describeAllowedSettings` returns "" instead of "any time" for days null plus ranges [] (`"" ??` does not fall through).
- `P/graph/_lib/graphModel.ts:35`: `nodeHeightForZoom` skips the clamp-to-range step of `pxPerDayToZoom`.
- `P/categories/_components/CategoryEditor/CategoryEditor.tsx:50`: nine `SWATCH_PALETTE` colors cannot be reselected in `PopoverColorPicker`.
- `P/habits/HabitsClient.tsx:145-147` vs `P/habits/_components/HabitCard/HabitCard.tsx:90-92`: a habit with its own color shows a bucket-colored section dot.
- `P/queues/_components/AddMemberModal/AddMemberModal.tsx:110-125`: the keyboard highlight can move off-screen (no scroll into view).
- `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx:414`: `isCompleted = !!task.completedEndTime` ignores split-task auto-completion (impact unverified).
- Missing singular: `P/settings/_components/IntegrationsSection/IntegrationsSection.tsx:211`, `:713` ("1 events"); `P/library/page.tsx:673` ("items" never singular).
- Dead code: `P/_mock/calendar.ts` (no importers); `P/items/[id]/_components/IdentityCard/DeleteRow/DeleteRow.tsx` (no importer besides its own index).

### Naming and convention slips
- `P/library/page.tsx:276-282`: loop variable `cat` (`for (const cat of categories)`); the rule is to spell out "category".
- UI copy says "places" for locations: `P/items/[id]/_components/IdentityCard/LocationSection/LocationSection.tsx:143` "Reset sub-goal places"; `P/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:617` title "Reset sub-goal places" and `:618` body "Reset all sub-goal places to inherited? This will remove any custom location overrides on descendant items."
- Borderline (refers to the Google search result rather than the surface): `P/locations/_components/AddLocationModal/AddLocationModal.tsx:74` "Pick a place from the search results." and `:154` "Place selected".
- Raw enum in UI copy: `P/locations/page.tsx:169` and `P/locations/_components/TravelMatrixPane/TravelMatrixPane.tsx:93` print `transportMode.toLowerCase()` ("bicycling", "walking") while the control says "Bike" / "Walk" and settings says "Cycling" / "Walking" (B1.11).
- Cross-route imports of route-private folders: `P/items/[id]/alerts/page.tsx:25` from `calendar/_components/EngineConsole`; `P/onboarding/_components/LocationRows.tsx:6-10` from `locations/_hooks` and `locations/_components`; `P/onboarding/_steps/LocationsStep.tsx:18` from `locations/_constants`; `P/onboarding/_lib/brainDumpRows.ts:5-8` and `P/onboarding/_lib/onboardingProgress.ts:1` from `capture/_constants`.
- `P/onboarding/_lib/weekTemplates.ts:7`: `WEEKDAYS` ([1..5]) clashes with the engine's `WEEKDAYS` name map; `DEFAULT_WEEK.workDays` (line 47) repeats the literal, and no importer of the constant was found.
- `P/categories/page.tsx:306-321`: new categories are written with `userId: ""`.
- `P/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:176`: literal 4 instead of `PRIORITY_DEFAULT`.
- `P/admin/feedback/page.tsx:173` (`userName ?? userEmail ?? "Unknown user"`) vs `:211-214` (`userEmail ?? userName ?? "user"`): reversed fallback order on one page.
- `P/settings/_components/EmailCard/EmailCard.tsx:41`: the dirty check trims and lowercases the draft but only lowercases the stored email.
- Settings renders two switch looks (hand-rolled `aria-pressed` toggles next to the Radix `Switch`, A8).
- `P/onboarding/_steps/RolesStep.tsx:55`: the comment cites a categories-rail copy of the drag image that no longer exists.
- Planner field labels disagree: `P/items/[id]/_hooks/useItemHandlers.ts:20` "splitting" vs `W/components/draft/JsonTreeView/JsonTreeView.tsx:273` "chunking".
- Travel period order differs between the matrix (regular, rush, night) and the edit modal (rush, regular, night) (B2.28).

## E. Suggested work packages

Drop-in mechanical packages first, then packages that need a DECISION NEEDED
answer, then the per-route bloat splits (which touch the same files as the
earlier packages and should run after them). "Shares files with" lists the
packages that cannot run in parallel with this one.

### Mechanical (drop-in)

#### E1. Shared UI hooks
- Covers: B1.9 (`usePersistedFlag`), B1.10 (`useFocusOnOpen`), A5 (exported `srOnly` / `VisuallyHidden`), B1.19 (move `useTickingNow` to `W/hooks/`).
- Files: new `W/hooks/usePersistedFlag.ts`, `W/hooks/useFocusOnOpen.ts`, `W/hooks/useTickingNow.ts` (moved from `P/dashboard/_hooks/`); `W/components/ui/BottomSheet/BottomSheet.tsx`, `W/components/events/CalendarPopover/CalendarPopover.tsx`, `W/components/ui/shell/Sidebar/Sidebar.tsx`, `NewPlanModal.tsx`, `GoalPickerList.tsx`, `CapturePalette.tsx`, `SearchPalette.tsx`; `P/calendar/page.tsx`, `P/library/page.tsx`, `P/tutorials/page.tsx`, `P/calendar/_components/own/OwnCalendar.tsx`, `P/dashboard/_hooks/useDashboardData.ts`, the three habit modals, `AddMemberModal.tsx`, `DependencyPickerModal.tsx`, `NewItemModal.tsx`.
- Shares files with: E2, E6, E9, E10, E14, E16b, E16g, E16k.

#### E2. Small pure utils and one-line replacements
- Covers: B1.14 (`activateOnEnterOrSpace`), B1.21 (`toggleSetMember`), B1.17 (`downloadJson`), B1.22 (`shouldRetryOnce`); A10 (DashboardHeader, ItemRow:231); A24 one-liners (`isAdminSession`, `PRIORITY_DEFAULT`, `HOUR_MS`, exported `capitalize`, `joinQuoted`, `getDescendantLeaves`); A23 test-page swatches; delete `P/_mock/calendar.ts` and `P/items/[id]/_components/IdentityCard/DeleteRow/` (B2.11).
- Files: new `W/utils/keyboard.ts`, `W/utils/download.ts`, `W/utils/retryThrottle.ts`; `S/domain/generalUtils.ts`, `W/utils/renderEngineMessage.ts`; `AgendaItemRow.tsx`, `PriorityGoalsCard.tsx`, `UncompletedItemRow.tsx`, `DashboardHeader.tsx`, `QueueRail.tsx`, `WindowsMiniGrid.tsx`, `HabitCard.tsx`, `P/categories/page.tsx`, `P/library/page.tsx`, `ItemRow.tsx`, `P/admin/feedback/page.tsx`, `DataSection.tsx`, `P/error.tsx`, `client/web/app/global-error.tsx`, `SnapshotInspector.tsx`, `graphModel.ts`, `mindmapModel.ts`, the two `(dev)` pages.
- Shares files with: E1, E3, E4, E5b, E7, E11, E15, E16a-c, E16f, E16h.

#### E3. Drag primitives
- Covers: B1.8 (`useRowDragReorder` + drag image), A21 (`usePointerGripDrag`, `FloatingDragPill`).
- Files: `W/components/draggable/` (new hook files, `useTouchDragReorder.ts`, `DragBox.tsx`); `QueueRail.tsx`, `QueueMemberList.tsx`, `P/onboarding/_steps/RolesStep.tsx`, `P/categories/_components/CategoryTreeNode/useCategoryDrag.ts`, `P/categories/_components/CategoryDragBox/CategoryDragBox.tsx`.
- Shares files with: E2 (QueueRail), E4 and E11 (QueueMemberList), E16g, E16i.

#### E4. Date and weekday formatting
- Covers: A1, A4.
- Files: `W/utils/timeFormatting.ts`, `W/utils/renderEngineMessage.ts`, `W/components/draft/JsonTreeView/JsonTreeView.tsx`, `W/components/ui/DateTimePicker/DateTimePicker.tsx`, `S/domain/weekdays.ts`; `buildPriorityGoals.ts`, `QueueMemberList.tsx`, `SuggestionWall.tsx`, `HabitCard.tsx`, `ItemRow.tsx`, `RecurrenceSection.tsx`, `SnapshotInspector.tsx`, `IntegrationsSection.tsx`, `GraphCanvas.tsx`, `ItemDetailPage.tsx`, `P/calendar/page.tsx`, `periodLabel.ts`, `SchedulingSection.tsx`, `weekTemplates.ts`, `AllowedTimesSection.tsx`.
- Note: each site keeps its current fallback; the six unguarded sites stop throwing.
- Shares files with: E2, E3, E7, E8, E11, E14, E15, E16a, E16d, E16h.

#### E5a. Precedence and queue domain helpers
- Covers: B1.3 (dependency edges, refusal copy), A22 (`compareBySortOrder`), B1.15 (`queueAccentColor`).
- Files: new `S/domain/precedence/dependencyEdges.ts`, `S/domain/precedence/describeCycle.ts`, `S/domain/queue-handlers/sortOrderKeys.ts`, `S/domain/queue-handlers/queueLookups.ts` (plus the private comparator copies in `findCycle.ts`, `validationEdges.ts`, `precedenceEdges.ts` if desired); `P/graph/page.tsx`, `GraphCanvas.tsx`, `graphModel.ts`, `SideCards.tsx`, `ItemDetailLayout.tsx`, `P/queues/page.tsx`.
- Shares files with: E2, E4, E6, E10, E11, E13b, E13c, E16a, E16g.

#### E5b. Row factories and category tree helpers
- Covers: B1.1 (`newPlannerRow`, `buildCaptureJot`, duration constants), B1.5 (`makeCategoryRow`), B1.6 (`nextDenseSortOrder`, `nextCategorySortOrder`), B1.7 (`countRootItemsByCategory`).
- Files: new `S/domain/plannerFactory.ts`; `S/domain/categoryTree.ts`, `S/domain/goalPageHandlers.ts` (addSubtask), `S/draft/draftWindowOps.ts`, `S/draft/applyDraftWindows.ts`; `NewItemModal.tsx`, `P/capture/page.tsx`, `P/capture/_constants.ts`, `brainDumpRows.ts`, `starterCategories.ts`, `workCategory.ts`, `CapturePalette.tsx`, `P/categories/page.tsx`, `P/queues/page.tsx`, `P/library/page.tsx`.
- Shares files with: E1, E2, E5a, E10, E16b, E16e, E16f, E16g, E16i.

#### E6. Canvas zoom kit
- Covers: B1.18 (log mapping, `RangeSlider`, `wheelZoomDelta`), A3 (`clientToCanvasPoint`).
- Files: new `W/utils/logScale.ts`, `W/components/ui/RangeSlider/`; `W/hooks/useCanvasGestures.ts`, `W/__tests__/hooks/useCanvasGestures.test.ts`; `P/graph/page.tsx`, `GraphCanvas.tsx`, `graphModel.ts`, `P/mindmap/page.tsx`, `MindmapControls.tsx`, `mindmapModel.ts`, `MindmapCanvas.tsx`.
- Shares files with: E2, E4, E5a, E11, E16a, E16c.

#### E14. Calendar time-grid and edit routing
- Covers: A20, B2.44-B2.47.
- Files: `P/calendar/_components/own/OwnCalendar.tsx`, `ownCalendarGeometry.ts`, `P/calendar/_components/TileContent.tsx`, `P/calendar/_components/editRouting.ts`, `P/calendar/page.tsx`, `W/components/calendar/WeekStructureModal/WeekGrid/WeekGrid.tsx`, `W/components/calendar/timeGrid/timeGridGeometry.ts`.
- Mechanical; it also carries the OwnCalendar and calendar/page bloat moves in C.
- Shares files with: E1, E4, E9.

### Needs a DECISION NEEDED answer first

#### E7. Theme constants and form primitives
- Covers: A8 (Switch), A9 (fallback greys), A11 (`categoryGradient` via color-mix, ProgressBar), A12 (`locationComboboxOptions`), B1.16 (`StatusLine` to `W/components/ui`), A24 palette and pinstripe.
- Decisions: A8 Switch look, A9 grey constants, A24 category palette.
- Files: `W/lib/theme/categoryColor.ts`, `W/lib/theme/effects.ts`, `W/components/ui/Switch/`, `W/components/events/PopoverLocationPicker/PopoverLocationPicker.tsx`, new `W/components/ui/StatusLine/`; `CategoryEditor.tsx`, `CategoryExceptionsModal.tsx`, `WindowsMiniGrid.tsx`, `P/categories/page.tsx`, `IntegrationsSection.tsx`, `CategorySection.tsx`, `TwoFactorCard.tsx`, `SchedulingSection.tsx`, `P/settings/_components/StatusLine/StatusLine.tsx`, `SupportCard.tsx`, `SuggestionWall.tsx`, `PriorityGoalsCard.tsx`, `HabitCard.tsx`, `ItemDetailPage.tsx`, `LocationSection.tsx`, `EditDrawer.tsx`, `WeekStep.tsx`.
- Shares files with: E2, E4, E8, E10, E12, E13a, E15, E16d, E16f.

#### E8. Locations plumbing
- Covers: B1.11, A7, A16, B2.25-B2.29, C row for EditTravelTimeModal.
- Decisions: B1.11 transport-mode save policy and labels; B2.28 period order.
- Files: `P/locations/**` (page, `_constants.tsx`, `_hooks/`, `_components/`), `P/onboarding/_steps/LocationsStep.tsx`, `P/onboarding/_components/LocationRows.tsx`, `SchedulingSection.tsx`; new `W/hooks/usePlaceSearch.ts`, `W/hooks/useTransportModeSetting.ts`, `W/components/locations/PredictionsList/`, `W/components/locations/PlaceSearchField/`, `W/utils/locations/transportModes.tsx`; `S/domain/travelTime.ts`, `S/domain/generalUtils.ts` (`upsertById`).
- Shares files with: E4, E7, E12, E16i.

#### E9. Engine console component
- Covers: B1.2.
- Decision: B1.2 item-scoped placed count.
- Files: `P/calendar/_components/EngineConsole.tsx`, `P/calendar/page.tsx`, `P/items/[id]/alerts/page.tsx`, new `W/components/engine/EngineMessageCard/`, `W/utils/engineTones.ts`.
- Shares files with: E1, E14.

#### E10. Pickers, search and nest targets
- Covers: A13 (`useListKeyboardNav` wrap), B1.13 (`rankByMatch`), B1.12 (`categoryOptions`), B1.4 (`demoteTargetGoals`).
- Decisions: A13 wrap vs clamp; B1.13 ranking in the habit picker and library; B1.12 queue category picker; B1.4 completed goals as nest targets.
- Files: `W/hooks/useListKeyboardNav.ts`, `W/utils/matchScore.ts`, `W/utils/categoryUtils.ts`, `S/domain/goal-handlers/`; `AddMemberModal.tsx`, `DependencyPickerModal.tsx`, `SearchPalette.tsx`, `GoalPickerList.tsx`, `useCaptureKeyboard.ts`, `AddHabitItemModal.tsx`, `P/library/page.tsx`, `CategorySection.tsx`, `CategoryPicker.tsx`, `BulkActionBar.tsx`, `CategoryEditor.tsx`, `P/queues/page.tsx`, `SideCards.tsx`, `P/capture/page.tsx`.
- Shares files with: E1, E5a, E5b, E7, E13c, E16b, E16e, E16g, E16k.

#### E11. Effective category and completion rules
- Covers: A2, A14, A23 (`completeFromTile`, `handlePostponeTask`, `dateTimeService`), A24 (`isItemOverdue`, travel rows via `travelEventsToCalendarEvents`).
- Behavior changes are fixes (EditDrawer and Priority goals category; stale completion). DECISION NEEDED is only the D note on `buildUncompletedItems.ts:31`: should chunk and occurrence tiles appear in Uncompleted? Leave the raw-id lookup until answered.
- Files: `S/domain/goalPageHandlers.ts`, `W/utils/renderEngineMessage.ts`, `buildTodayAgenda.ts`, `buildUncompletedItems.ts`, `buildPriorityGoals.ts`, `useDashboardData.ts`, `ItemDetailLayout.tsx`, `EditDrawer.tsx`, `QueueMemberList.tsx`, `GraphCanvas.tsx`.
- Shares files with: E2, E3, E4, E5a, E6, E13a, E13b, E16a, E16g.

#### E12. Settings server actions
- Covers: A6, B2.15-B2.19.
- Decision: A6 `describeApiError` copy inside `useServerAction`.
- Files: `W/hooks/useServerAction.ts`, `EmailCard.tsx`, `usePasswordChange.ts`, `TwoFactorCard.tsx`, `DangerSection.tsx`, `ProfileSection.tsx`, `AISection.tsx`.
- Shares files with: E7, E8.

#### E13a. Subtask editor (EditDrawer and useItemHandlers)
- Covers: B2.1 (`patchPlanner`), B2.2 (`setPlannerLocation`), A15 (move `useInlineEdit` to `W/hooks/`, `useTitleEditor` wraps it), A17 (`getRootItem`, `isSubtaskCompletionLocked`), A24 (`setColorOnSubtrees`, merged `FIELD_LABELS`), C row for EditDrawer.
- Decisions: B2.2 subtask location inheritance; A24 "splitting" vs "chunking".
- Files: `P/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx`, `P/items/[id]/_hooks/useItemHandlers.ts`, `W/hooks/useTitleEditor.ts`, `P/categories/_components/CategoryEditor/useInlineEdit.ts`, `W/components/tasks/TaskItem.tsx`, `W/components/draft/JsonTreeView/JsonTreeView.tsx`, `S/domain/goalPageHandlers.ts`.
- Shares files with: E4, E7, E11, E13b, E13c.

#### E13b. Item readiness and layout
- Covers: B2.4, B2.5, B2.10, A23 (`goalReadinessBlockers`, `isPathWithin`, `percentOf`), C row for ItemDetailLayout.
- Mechanical apart from the deadline-only shortcut fix (no decision needed; the shared rule already accepts a repeat rule).
- Files: `ItemDetailLayout.tsx`, `DependencyGatePopover.tsx`, `ItemTabs.tsx`, `ItemDetailPage.tsx`, `W/components/ui/shell/nav.ts`, `S/domain/plannerReadiness.ts`, `S/domain/plannerStatus.ts`, new `P/items/[id]/_hooks/useReadinessGate.ts`.
- Shares files with: E5a, E11, E13a.

#### E13c. SideCards and recurring completion
- Covers: B2.3 (`eventsForItem`), B2.6, B2.7, A23 (`manualCompletionWindow` explicit end), A10 (SideCards duration), C rows for SideCards and RecurringCompletionModal.
- Decision: B2.3 next-on-calendar scope.
- Files: `SideCards.tsx` (split into three card folders), `P/items/[id]/schedule/page.tsx`, `RecurringInstances.tsx`, `RecurringCompletionModal.tsx`, `periodLabel.ts`, `W/utils/calendarUtils.ts`, `S/domain/recurringInstances.ts`.
- Shares files with: E4, E5a, E10, E13a.

#### E15. Window spans and weekday wording
- Covers: A18 (`windowSpanMinutes`, `END_OF_DAY`), A19 (`describeWeekdays`, `describeAllowedTimes`), A24 (`compareWindowsInWeekOrder`).
- Decisions: A18 onboarding end-of-day; A19 day-list style.
- Files: `S/calendar-core/timeWindow.ts`, `S/domain/allowedTimes.ts`, `S/domain/weekdays.ts`, `S/draft/diffDraftWindows.ts`, `W/utils/renderEngineMessage.ts`, `WindowsMiniGrid.tsx`, `weekTemplates.ts`, `workCategory.ts`, `AllowedTimesSection.tsx`, `CategoryExceptionsModal.tsx`.
- Shares files with: E2, E4, E7.

### Per-route bloat splits (run after the packages they list)

Each covers the C row(s) and the remaining B2 items of its route; all are
mechanical once their prerequisites have landed.
- E16a graph: `GraphCanvas.tsx`, `P/graph/page.tsx`, B2.37-B2.39, A23 resolver hook, A24 graph category order (DECISION). After E4, E5a, E6, E11.
- E16b library: `P/library/page.tsx`, `ItemRow.tsx`, B2.20-B2.24, breadcrumb cycle guard. After E1, E2, E5b, E10.
- E16c mindmap: `MindmapCanvas.tsx`, `P/mindmap/page.tsx`, B2.40-B2.43. After E2, E6.
- E16d settings integrations: `IntegrationsSection.tsx`, B2.14. After E4, E7, E12.
- E16e capture: `P/capture/page.tsx` (`triageDraft.ts` with the shared date conversion fix, `TriageCard`), B2.56, capture analytics and typing-guard fixes (D). After E5b, E10.
- E16f categories: `P/categories/page.tsx` (`canReparentCategory` with the cycle-guard fix), `CategoryEditor.tsx`, B2.51-B2.52. After E2, E5b, E7.
- E16g queues: `P/queues/page.tsx`, `QueueMemberList.tsx`, `AddMemberModal.tsx`, B2.54. After E1, E3, E5a, E5b, E10, E11.
- E16h admin inspector: `SnapshotInspector.tsx`, B1.23 (`groupBy`). After E2, E4.
- E16i onboarding: `OnboardingFlow.tsx`, `RolesStep.tsx`, `LocationsStep.tsx`, B2.30-B2.36. After E3, E5b, E8.
- E16j habits: B2.48-B2.50 and the color-chain fix. After E1, E4.
- E16k dependency picker: `DependencyPickerModal.tsx` candidates to a sibling or `S/domain/precedence/`. After E1, E10.
- E16l small leftovers: B2.55 (tutorials ArticleRow), B2.57 (landing pad / footer, landing copy file), B3 helpers if wanted (`pluralize`, `clsx` sweep, `clamp`). Run last; touches many files.

