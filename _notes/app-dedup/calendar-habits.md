# calendar-habits function inventory

Folders covered: `client/web/app/(protected)/calendar` and `client/web/app/(protected)/habits`, recursively (`*.css.ts` and tests skipped).

## 1. Inventory

### client/web/app/(protected)/calendar/page.tsx
(480 lines) `CalendarPage`: the week view with header nav, hover chip, engine console column (docked on desktop, bottom sheet on mobile) and the week structure modal.
- Constant `CONSOLE_COLLAPSE_KEY` (private): localStorage key `"circadium.engine.collapsed"`, value `"1"` / `"0"`.
- `renderDayHeader` (private): `{ date, isToday }` to a two-line day header: weekday short label via date-fns `format(date, "EEE")` ("Mon") over the day-of-month number; "today" classes on both when `isToday`. Module-level so OwnCalendar's memo keeps a stable prop.
- Inline (line 130): placed count = `calendarEvents.filter(e => e.extendedProps?.eventType === "planner").length`.
- Inline (line 148-149): fail / warn counts by filtering rendered messages on `tone === "fail"` / `"warn"`.
- Inline `handleGoToDate` (line 162): ISO string to Date, ignores an invalid date (`Number.isNaN(getTime())`); anchors on the date itself on mobile, else `dateTimeService.getWeekFirstDate(target, weekStartDay)`; closes the mobile console sheet.
- Inline `applyHoverLabel` (line 210): dedupes hover-label state updates by a serialized key `name + "\u0000" + color` held in a ref, so unchanged labels never re-render.
- Inline `handleCalendarPointerMove` (line 219): DOM hit-test with `document.elementsFromPoint`, topmost first; the first element with `data-hover-travel` gives `{ name: hoverName ?? "Travel", color: null }`, the first with `data-hover-window` gives `{ name: hoverName ?? "", color: hoverColor || null }`, else null.
- Inline (line 246-268): reads and writes the collapsed flag in localStorage wrapped in try/catch, plus a hydrated flag and a one-frame `requestAnimationFrame` gate that suppresses the column-width transition on mount. A generic "persisted boolean in localStorage" hook could do this.
- Inline (line 274-276): window length 3 days on mobile, 7 on desktop; range title `"MMM d – MMM d"` (en dash) via date-fns `format` from `initialDate` and `dateTimeService.shiftDays(initialDate, windowDays - 1)` ("Jun 29 – Jul 5").
- Inline (line 278-287): prev / next shift by `windowDays` days with `dateTimeService.shiftDays`; today is `new Date()` on mobile, week first date on desktop (same anchoring rule as `handleGoToDate` and the breakpoint effect at line 178).
- Inline (line 296-321 and 381-406): the engine cog button (aria label / title "Open engine console" vs "Collapse engine console", alert dot colored by `toneColor(worstUnresolved(...))`) is written out twice, once per breakpoint guard.

### client/web/app/(protected)/calendar/_components/EngineConsole.tsx
`EngineConsole`: header ("last run · <formatLastRun>", "N fail · N warn · N placed"), message cards, a "Show dismissed (N)" / "Hide dismissed" toggle, then `EngineControls`. Container-agnostic (docked column or bottom sheet).
- Type `ConsoleMessage`: `RenderedEngineMessage` plus `drillHref: string | null`.
- `toneColor`: `EngineTone` to a theme color: fail -> `vars.status.error`, warn -> `vars.status.warning`, done -> `vars.status.success`, info and anything else -> `vars.status.info`. Exported; page.tsx uses it for the cog alert dot.
- `renderCard` (private, inside component body): one message card; border `color-mix(in srgb, <toneColor> 60%, transparent)`; drill link when `drillHref`, go-to-date button when `goToDate`, restore or dismiss button by the `dismissed` flag; body renders as a bullet list when it has more than one entry, else a single line from `body[0]`.

### client/web/app/(protected)/calendar/_components/editRouting.ts
- `buildEditContext`: `(templates, planner)` to the shared `EditContext` that `decideEdit` consumes: passes through shared `hasMovedException` and `planIsRecurring`; `resolveTemplateOccurrence` wraps shared `resolveTemplateOccurrence` and adds the template's `recurrenceExceptions` (null when missing); `resolvePlanOccurrence` parses the occurrence key and planner id from the composite event id (shared `occurrenceKeyFromEventId` / `plannerIdFromEventId`) and returns `{ planId, planTitle, occurrenceKey, recurrenceExceptions, recurrence }`, null when the id has no key or the plan is missing.
- `completedLeafRow`: `(eventId, completedEndTime, planner)` to the planner row when the tile is a completed whole-item leaf (event id equals planner id, so not a split segment or recurrence occurrence; `completedEndTime` truthy; row exists, is not a plan, and has no children), else null.

### client/web/app/(protected)/calendar/_components/EngineControls.tsx
`EngineControls`: the "Tuning" block of four range sliders (buffer minutes, location grouping weight, fit tightness weight, travel sensitivity multiplier); writes to the scheduling settings slice and refreshes the calendar.
- Constants (private): `BUFFER_MIN = 0`, `BUFFER_MAX = 30`, `BUFFER_STEP = 1`, `REFRESH_DEBOUNCE_MS = 200`, `SLIDER_DEBOUNCE_MS = 200`, `PERSIST_DEBOUNCE_MS = 400`.
- Inline (line 48): travel sensitivity = stored `singleTravelPenaltyScale` divided by the shared `DEFAULT_LOCATION_GROUPING_PENALTIES.singleTravelPenaltyScale`; the setter (line 100) multiplies both single and double scales by the slider value.
- `scheduleRefresh` (inside component): hand-rolled trailing debounce with a `setTimeout` ref, calls `manuallyRefreshCalendar` 200 ms after the last call. No cleanup on unmount.
- `handleBufferCommit` (inside component): `parseInt(raw, 10)`; NaN resets the draft to the Redux value; else clamps to 0..30 with `Math.max(min, Math.min(max, v))`, writes the draft, returns if unchanged, dispatches `setBufferTimeMinutes`, then a second hand-rolled 400 ms debounce persists via `updateSchedulingPreferences({ bufferTimeMinutes })` (errors logged).
- `handleBufferSlide` (inside component): parses, updates the draft immediately, and a third hand-rolled 200 ms debounce calls `handleBufferCommit`.
- `handleWeightChange`, `handleTravelSensitivityChange` (inside component): dispatch then `scheduleRefresh`.
- Inline (line 134, 142): `parseInt(bufferDraft, 10) || 0` repeated for the readout and the slider value; readouts use `toFixed(2)` and a trailing "x" for the multiplier.

### client/web/app/(protected)/calendar/_components/ScopeModals.tsx
`ScopeModals`: two `RecurrenceScopeModal`s ("this occurrence" vs "every occurrence") for a recurring plan move and a template move / resize / delete; dispatches to the shared `apply*` handlers in `calendar-core/eventHandlers` and web `handleTemplateEventDelete`; cancel calls the pending `revert` (move / resize only).
- Types `PendingOccurrenceMove`, `PendingTemplateScope` (discriminated on `mode`: move, resize, delete).
- Inline (line 150-155): series resize duration converted from elapsed to wall-clock minutes with shared `wallDuration(newStart, addMinutes(newStart, newDurationMinutes))` (date-fns `addMinutes`) so a DST-night resize does not leak into every week.

### client/web/app/(protected)/calendar/_components/TileContent.tsx
`TileContent`: picks the per-kind tile body by `extendedProps.eventType` (category wrapper, template, travel, external, else planner `EventContent`); template popover delete and time edits are routed through shared `decideEdit` to the single-occurrence apply functions or a scope prompt.
- `templateEditStub`: `(id, start, end)` to a minimal template `CalendarEvent` (kind template, `editable: true`, empty title / templateId / occurrenceKey / color, `moved: false`) for `decideEdit`, which only reads kind, id, start and editable.
- Inline (line 75-90): unpacks category wrapper props with fallbacks (`categoryId || ""`, `!!isStrict`, `wrapperId || ""`, `categoryName ?? event.title`, `categoryColor ?? null`); start / end fall back to `new Date()`.
- Inline (line 114-135 and 138-168): two near-identical `decideEdit` routings (stub, decide, reject returns, apply+single calls the apply function, askScope opens the scope modal) differing only in action and payload; resize derives minutes with `dateTimeService.getDuration(newStart, newEnd)`.

### client/web/app/(protected)/calendar/_components/own/ownCalendarGeometry.ts
- Constants `HOUR_HEIGHT_DESKTOP` (2 * 2.4 * 16 = 76.8 px), `HOUR_HEIGHT_MOBILE` (2 * 2.8 * 16 = 89.6 px), `SNAP_MINUTES = 5`, `SCROLL_TIME_MINUTES = 300` (opens scrolled to 05:00).
- Type `OwnViewType`: `"week" | "threeDay"`.
- `selectViewType`: `isMobile` to `"threeDay"` or `"week"`.
- `viewDayCount`: `"week"` to 7, anything else to 3.
- `viewRange`: `(view, anchor, weekStartDay)` to a `CalendarRange`; week uses shared `computeVisibleRange({ anchor, firstDay, dayCount: 7 })` (snaps to the week containing the anchor); three-day is `startOfDay(anchor)` to `addDays(start, 3)` (date-fns), end exclusive.
- `rangeDays`: thin alias for shared `enumerateDays(range)`.
- `dayIndexForDate`: column index of a date in the range by comparing `startOfDay(date).getTime()` against `enumerateDays(range)`, -1 when outside.
- `hourHeightFor`: `isMobile` to the mobile or desktop hour height.
- `nowLinePosition`: `(now, range, hourHeight)` to `{ dayIndex, top }` with top from shared `minutesToPx(dateToMinutes(now), hourHeight)`; null when now is outside the range.

### client/web/app/(protected)/calendar/_components/own/OwnCalendar.tsx
(713 lines) `OwnCalendar` (memo default export): the custom time-grid calendar (week on desktop, 3-day on mobile) built on `TimeGridShell` and `useDragInteraction` from `components/calendar/timeGrid`; renders tiles, background category windows, drag / resize / select-to-create, scope prompts and the new-plan modal.
- Type `DayHeaderArg` (exported): `{ date, isToday }`. Interface `HeldEdit` (private): a pending edit plus the dropped `start` / `end`.
- Constant `NOW_TICK_MS = 60_000` (private): now-line refresh interval.
- `OwnTile` (private, memo): absolutely positioned tile harness from a `box` (`top`, `height` px; `left`, `right` percent; `zIndex`), `visibility: hidden` when hidden, `data-tile-selected`, `TILE_ID_ATTR` marker, `TileContent`, plus start / end resize handles when editable, handles shown, and the segment is the event's start / end.
- Inline (line 207-216): "latest value in a ref" pattern for planner and template (effect copies props into refs) so `getEditContext` (calls `buildEditContext(templateRef.current, plannerRef.current)`) keeps a stable identity.
- Inline (line 218-226): view, day count, range (memo on `anchorTime`), days, hour height from `ownCalendarGeometry`.
- Inline (line 228-252): `buildCalendarEvents` (shared `calendar-core/model`) over the nine data sources and range.
- Inline (line 255-265): held-edit overlay: maps events, replacing the held event's start / end with the dropped span.
- Inline (line 266-274): two id maps built inline: `eventsById` (`new Map(events.map(e => [e.id, e]))`) and `tileEvents` (id to `tileEventFromCalendarEvent(e)`).
- Inline (line 278-285): partitions events into background (kind category) and foreground (everything else).
- Inline (line 287-300): buckets shared `layoutEvents(...)` tile geometry into per-day arrays by matching `tile.day.getTime()` against `days` (`findIndex`), dropping tiles outside the range.
- Inline (line 302-311): buckets background events' `spanSegments(event, range, hourHeight)` per day by `segment.dayIndex`, dropping negative indexes.
- Inline `resolveOccurrenceMove`, `resolveTemplateScope` (line 322-335): set the pending scope state and release the held tile when it resolves to null.
- Inline `hold` (line 338-360): builds a shared `PendingEdit` (`previewDay: startOfDay(span.start)`, `previewStartMinute` / `previewEndMinute` via shared `dateToMinutes`, `revert: release`) plus the raw span.
- `commitMove` (inside component, line 364-441): routes a drag-move through `decideEdit`: template askScope holds and opens the template scope prompt; template apply+single calls `applyTemplateOccurrenceMove`; template reject drops; plan askScope holds and opens the occurrence prompt with `deltaMs = span.start - event.start`; plan apply+single calls `applyOccurrenceMove`; else a completed leaf (`completedLeafRow`) re-times its completion window with `applyCompletedWindowEdit`; else `applyEventStartEdit`.
- `commitResize` (inside component, line 443-500): templates go through `decideEdit` the same way (apply+single `applyTemplateOccurrenceResize`, askScope holds and prompts); minutes via `dateTimeService.getDuration(span.start, span.end)` (computed twice); else completed leaf as above; else `applyEventResize(updateAll, ...)`. The completed-leaf block (line 422-436 and 481-495) is written out twice, identically.
- `onCommit` (inside component, line 502-521): shared `commitIntent(state, SNAP_MINUTES)`; no intent plus a non-mouse long-press move selects the tile; `create` opens the new-plan modal with the span; `move` / `resize` dispatch to the two committers.
- Inline (line 544-547): every range change scrolls to 05:00 via `minutesToPx(SCROLL_TIME_MINUTES, hourHeight)`.
- Inline (line 549-553): a "current time ticking every minute" state (`setInterval(() => setNow(new Date()), 60_000)`); a generic `useNow(intervalMs)` hook could own this.
- Inline (line 558-581): live drag preview: mirror span is the drag intent's span (unless a create), else the dragged event's own span; highlight span is a create intent's span or the pending plan; both cut into per-day segments with `spanSegments`; mirror tile event re-derived with `tileEventFromCalendarEvent`.
- Inline (line 583-674): per-day `TimeGridColumn` build: `isToday` via date-fns `isSameDay(date, now)`, background tiles, create highlight, foreground `OwnTile`s (box from `tileBox`, edges from `sliceEdges`, handles hidden on coarse pointers unless selected), mirror layer (height clamped to at least `EVENT_MIN_HEIGHT` with `Math.max`), now line.
- Inline (line 696-707): new-plan modal create calls shared `createPlanFromSelection(userId, updatePlannerArray, start, end, title)`.

### client/web/app/(protected)/habits/page.tsx
`HabitsPage`: renders `HabitsClient`; nothing else.

### client/web/app/(protected)/habits/HabitsClient.tsx
(239 lines) `HabitsClient`: the habits surface: header with "New bucket" / "New habit", loader, empty state, one section per bucket plus a trailing "Unsorted" section, each listing `HabitCard`s, and the three habit modals.
- Inline (line 57): `normalizeWeekStartDay(useWeekStartDay())` (shared).
- Inline (line 69-72): id map `new Map(buckets.map(b => [b.id, b]))`.
- Inline (line 76-95): groups habits by bucket id into a `Map<string | null, Habit[]>` (a habit whose bucket is missing or null goes to the null key), keeping input order; then lists every bucket in bucket order (empty buckets included) and appends the null group as `{ bucket: null }` when non-empty. Hand-rolled group-by; shared `groupByParent` is the generic equivalent for parent ids.
- Inline (line 145-147): bucket dot color via `categoryColor({ color: bucket?.color ?? null })` from `@/components/ui` (a bucket is treated as a category-shaped color source); name falls back to "Unsorted".
- Inline (line 192-199): `computeHabitTrackerStats` (shared `domain/habits/habitStats`) called per card during render, not memoized.
- Inline (line 221): bucket modal close keeps the bucket only while open (`open ? prev.bucket : null`).

### client/web/app/(protected)/habits/_components/HabitCard/HabitCard.tsx
(265 lines) `HabitCard`: one habit tracker card: color dot, name, delete (with `ConfirmModal`), tracked-item chips (click opens `/items/<id>`, x stops tracking), "Track an item" / "Add item" chip, a 30-day grid in week rows, completion-rate meter and streak / completed / missed chips (or "N in the last 30 days" with no period).
- Constant `WEEKDAY_NARROW` (private): `Record<WeekDayIntegers, string>`, two-letter labels "Su", "Mo", "Tu", "We", "Th", "Fr", "Sa", 0 = Sunday.
- Inline (line 90-92): color resolution `categoryColor({ color: habit.color ?? bucket?.color ?? null })` (habit color, then bucket color, then the theme default).
- Inline (line 94-100): tracked rows: builds a planner id map inline (`new Map(planners.map(p => [p.id, p]))`), filters habit items to this habit, maps to planner rows and drops missing ones, keeping habit-item order. Same join as `AddHabitItemModal` builds its "already linked" set from.
- Inline (line 102): today key via `dateTimeService.getDayKey(new Date())`.
- Inline (line 103): weekday header order from shared `orderedWeekDays(weekStartDay)`.
- Inline (line 104-107): week rows from shared `habitGridWeeks(stats.days, weekStartDay)`; null cells are padding.
- Inline (line 108-110): completion-rate percent `Math.round(completionRate * 100)`, null with no period.
- `onRemoveItem`, `onDeleteHabit` (inside component): call the `lib/api/habits` endpoint, then dispatch the matching habits slice removal; errors swallowed (`.catch(() => {})`).
- Inline (line 152-154): Enter-key activation for a `role="button"` span (`if (e.key === "Enter") router.push(...)`); Space is not handled.
- Inline (line 197-203): day-cell tooltip: date-fns `format(date, "MMM d")` ("Jun 29") plus " — N completed", nothing when expected, else " — nothing to track"; the cell shows the count only when above 1.
- Inline (line 227): meter fill gradient `linear-gradient(90deg, color, color-mix(in srgb, color 80%, transparent))`.

### client/web/app/(protected)/habits/_components/AddHabitItemModal/AddHabitItemModal.tsx
`AddHabitItemModal`: Radix dialog (open while `habit` is non-null) with a search input and a list of repeating items to link; empty states "No matching items." or "Nothing repeats yet." plus guidance.
- Inline (line 40-46): on open, resets the query and focuses the input after a 30 ms `setTimeout` (cleared on cleanup); Radix auto-focus is suppressed with `onOpenAutoFocus={e => e.preventDefault()}`. Same open-reset-and-focus pattern as `BucketModal` and `NewHabitModal`.
- Inline (line 48-67): eligibility filter: top-level (`!parentId`), triaged (`isTriaged`), recurrence parses with shared `parsePlanRecurrence(p.recurrence) !== null`, and not already tracked by this habit (a `Set` of planner ids from habit items filtered by `habitId`); then a case-insensitive trimmed substring title match (empty query matches all), capped at 40 rows, planner array order; `anyTrackable` reports whether any candidate exists before the search filter. Plain `includes`, not the web `matchScore` ranking.
- `assign` (inside component): `addHabitItem` API then `upsertHabitItem` dispatch, errors swallowed; closes immediately without waiting.
- Inline (line 91): visually hidden dialog title via inline `style={{ position: "absolute", left: -10000 }}` (same in `BucketModal` and `NewHabitModal`).

### client/web/app/(protected)/habits/_components/BucketModal/BucketModal.tsx
`BucketModal`: Radix dialog to create (bucket null) or edit a habit bucket: name input (Enter submits), color via `PopoverColorPicker`, delete with `ConfirmModal`, Cancel / Save or Create.
- Inline (line 55-64): on open, resets name / color / saving / confirm state from the bucket and focuses the input after 30 ms (same pattern as the other two habit modals).
- Inline (line 66): `canSubmit = name.trim().length > 0 && !saving`.
- `save` (inside component, async): trims the name, guards empty or saving, calls `updateHabitBucket` or `createHabitBucket`, dispatches `upsertHabitBucket`, closes; on error just clears `saving` (no message).
- `onDelete` (inside component): `deleteHabitBucket` then `removeHabitBucket` dispatch and close; errors swallowed.
- Inline (line 117-122): Enter key submits when `canSubmit` (preventDefault first).
- Inline (line 128): picker swatch color `categoryColor({ color })` from `@/components/ui`, so a null color shows the theme default.

### client/web/app/(protected)/habits/_components/NewHabitModal/NewHabitModal.tsx
`NewHabitModal`: Radix dialog to create a habit: name input (Enter submits) and a bucket `Combobox`, Cancel / Create.
- Inline (line 40-48): on open, resets name, bucket (`defaultBucketId ?? ""`) and saving, focuses the input after 30 ms (same pattern as `BucketModal`, `AddHabitItemModal`).
- Inline (line 50): `canSubmit = name.trim().length > 0 && !saving` (identical to `BucketModal`).
- `create` (inside component, async): trims, guards empty or saving, `createHabit({ name, bucketId: bucketId || null })`, dispatches `upsertHabit`, closes; on error clears `saving` only. Same shape as `BucketModal.save`.
- Inline (line 68-71): combobox options: a leading `{ value: "", label: "No bucket" }` sentinel, then buckets as `{ value: id, label: name }` in bucket order (empty string stands for null).
- Inline (line 94-99): Enter key submits when `canSubmit` (identical to `BucketModal`).

## 2. Duplicates of existing helpers

Paths below are relative to `client/web/` unless they start with `client/shared/` or `app/`.

1. `app/(protected)/habits/_components/HabitCard/HabitCard.tsx:94-100` (tracked rows) re-implements the join at the top of shared `computeHabitTrackerStats` (`client/shared/src/domain/habits/habitStats.ts:276-280`). Identical: planner id map, habit items filtered by `habitId`, mapped by `plannerId`, missing rows dropped, habit-item order kept. Shared does not export it; export it from `habitStats.ts` (for example `trackedPlannersForHabit(habit, habitItems, planners)`) and call it from both.
2. `HabitCard.tsx:59` `WEEKDAY_NARROW` duplicates `WEEKDAY_LABELS_BY_INT` (private, `components/ui/DateTimePicker/DateTimePicker.tsx:38`). Same labels "Su".."Sa", 0 = Sunday; only the shape differs (a `Record<WeekDayIntegers, string>` vs an array). Shared `domain/weekdays.ts` has short, long and letter sets but no two-letter one; add `WEEKDAY_TWO_LETTER_LABELS` there.
3. `app/(protected)/calendar/page.tsx:246-268` (collapsed console flag in localStorage) is a near copy of `components/ui/shell/Sidebar/Sidebar.tsx:54-71`: same `"1"` / `"0"` encoding, same try/catch with the same two comments, same `hydrated` gate before writing. Differences: the calendar uses `useLayoutEffect` (Sidebar `useEffect`), adds a one-frame `requestAnimationFrame` `transitionsReady` flag, and uses its own key. No hook exists in `hooks/`; a `usePersistedFlag(key)` in `hooks/` would serve both.
4. `app/(protected)/calendar/_components/own/OwnCalendar.tsx:287-300` (tiles bucketed per day) is identical to `components/calendar/WeekStructureModal/WeekGrid/WeekGrid.tsx:179-192` (`tilesByDay`): `days.map(() => [])`, `layoutEvents(events, range, hourHeight, compareSegments, EVENT_MIN_HEIGHT)`, `findIndex` on `getTime()`, tiles outside dropped. Only difference: WeekGrid feeds `events.flatMap(ringCopies)`. Natural home: `components/calendar/timeGrid/timeGridGeometry.ts` (`layoutEventsByDay`).
5. `OwnCalendar.tsx` time-grid wiring repeats `WeekGrid.tsx` nearly line for line:
   - `onCommit` (502-521) vs WeekGrid 196-216: same skeleton (no intent plus a non-mouse long-press move selects the tile; create opens the create flow; otherwise edit). WeekGrid uses `weekGridIntent({ ...state, currentHit: state.endHit })` and also calls `onSelect(gridKind, sourceId)`; OwnCalendar uses `commitIntent` and splits move from resize.
   - `useDragInteraction` setup with `scrollerRef`, `columnsRef`, `resolveEvent` from an id map, `onTouchEmpty` clearing the selection (523-541 vs 222-242). WeekGrid adds `allowHook`.
   - Scroll-to-time layout effect on range or hour-height change (544-547 vs 244-250): identical apart from the target (05:00 vs WeekGrid's `WEEK_GRID_SCROLL_MINUTES` 06:00).
   - Mirror span derivation (558-565 vs WeekGrid 253-259): identical ternary.
   A `useTimeGridDrag` hook or a `mirrorSpanFor(dragging, liveIntent)` helper in `components/calendar/timeGrid/` would cover both.
6. `ownCalendarGeometry.ts` `SNAP_MINUTES = 5` duplicates `DEFAULT_SNAP_MINUTES = 5` in `components/calendar/timeGrid/timeGridGeometry.ts:25`; same value, OwnCalendar passes its own explicitly.
7. `ownCalendarGeometry.ts` `rangeDays` is a pure alias of shared `enumerateDays` (`client/shared/src/calendar-core/layout/visibleRange.ts:35`). `viewRange`'s 3-day branch (`startOfDay(anchor)` to `+3 days`) equals shared `computeVisibleRange({ anchor, firstDay: anchor.getDay(), dayCount: 3 })`. `dayIndexForDate` repeats the `days.findIndex(d => d.getTime() === day.getTime())` lookup inside `spanSegments` (`timeGridGeometry.ts:193`); it differs by flooring an arbitrary Date with `startOfDay` first.
8. All three habit modals (`AddHabitItemModal.tsx:40-46`, `BucketModal.tsx:55-64`, `NewHabitModal.tsx:40-48`) repeat the "on open, reset state and `setTimeout(() => inputRef.current?.focus(), 30)`" effect found verbatim in `components/events/NewPlanModal/NewPlanModal.tsx:36`, `components/GoalPickerList/GoalPickerList.tsx:68`, `components/ui/shell/CapturePalette/CapturePalette.tsx:45` and `components/ui/shell/SearchPalette/SearchPalette.tsx:100`. No hook exists; `useFocusOnOpen(open, ref)` in `hooks/` would serve all of them (the per-modal resets stay local).
9. All three habit modals hide `Dialog.Title` with `style={{ position: "absolute", left: -10000 }}`, as do `NewPlanModal`, `CapturePalette` and `SearchPalette`. `components/ui/BottomSheet/BottomSheet.tsx:43` (`srOnly`) and `components/events/CalendarPopover/CalendarPopover.tsx:31` (`srOnlyStyle`) carry the standard 1 px clip version instead, each private. Same job, different technique; one exported `srOnly` style (or a `VisuallyHidden` component) in `components/ui` would replace all.
10. `page.tsx:94` `format(arg.date, "EEE")` gives the same "Mon" as shared `WEEKDAY_SHORT_LABELS[date.getDay()]` under date-fns' default en-US locale; `WeekGrid.tsx:271` uses the same `format(date, "EEE")`. Minor.
11. `HabitCard.tsx:197` `format(cell.date, "MMM d")` produces the same "Jun 29" as private `formatDateLabel` (`utils/renderEngineMessage.ts:685`) and `JsonTreeView`'s `formatDeadline`, but those take an ISO string and handle invalid input (null / raw string); HabitCard takes a valid Date. Not a drop-in.

Related but not duplicates:
- `EngineConsole.tsx:38` `toneColor` vs the private `toneColor` record in `components/ui/StatusTag.tsx:7`: both map tones to `vars.status.*`, but the vocabularies differ (engine: fail / warn / done / info; StatusTag: late / overdue / fail / ok / info). Overlap only on fail (error) and info.
- `HabitsClient.tsx:76-95` hand-rolls a group-by. Shared `groupByParent` (`client/shared/src/domain/groupByParent.ts`) has the same Map-of-arrays body but is hard-wired to `parentId`, and HabitsClient also folds a missing bucket into the null key, so it is not a drop-in. A generic `groupBy(rows, keyOf)` in shared would cover both.
- `AddHabitItemModal.tsx:60-64` filters titles with a trimmed, lowercased `includes` in planner order; `utils/matchScore.ts` `matchScore` ranks matches (used by the queue add-member modal and dependency picker). Different behavior; adopting `matchScore` would align the pickers.
- `EngineControls.tsx` hand-rolls three `setTimeout`-ref debounces; no debounce helper exists in `utils/`, `hooks/`, `lib/` or `client/shared/src`, so nothing to reuse yet.

## 3. Duplicates within the chunk

1. Engine cog button in `calendar/page.tsx`, written twice (296-321 and 381-406). Identical JSX except the breakpoint guard class (`mobileGuard` vs `desktopGuard`): same click rule, aria-pressed, aria-label / title pair, icon size and alert dot. Home: a small `EngineCogButton` in `calendar/_components/`.
2. Mobile / desktop anchoring in `calendar/page.tsx`: `isMobile ? date : dateTimeService.getWeekFirstDate(date, weekStartDay)` appears three times (166-170 `handleGoToDate`, 182-186 breakpoint effect, 283-287 `goToday`), and `windowDays = isMobile ? 3 : 7` (274) restates `viewDayCount(selectViewType(isMobile))` from `ownCalendarGeometry.ts`, whose `viewRange` encodes the same anchoring rule. Home: an `anchorForView(view, date, weekStartDay)` in `calendar/_components/own/ownCalendarGeometry.ts`, with page.tsx using `viewDayCount`.
3. Template edit routing through `decideEdit`: `TileContent.tsx:114-135` (delete) and `138-168` (resize), and `OwnCalendar.tsx` `commitMove` (366-394) and `commitResize` (445-479). Same shape each time: reject returns; apply + single calls `applyTemplateOccurrence{Delete,Resize,Move}`; askScope builds a `PendingTemplateScope`. Differences: OwnCalendar holds the tile and passes `revert: release`; TileContent passes `revert: () => {}` and holds nothing; OwnCalendar's move also gates on `entityType === "template"` because plans share the path. Home: one `routeTemplateEdit` in `calendar/_components/editRouting.ts`.
4. Completed-leaf re-time block, written twice identically in `OwnCalendar.tsx` (422-436 in `commitMove`, 481-495 in `commitResize`): `completedLeafRow(event.id, planner ? props.completedEndTime : null, plannerRef.current)` then `applyCompletedWindowEdit`. Home: a helper next to `completedLeafRow` in `calendar/_components/editRouting.ts`.
5. `dateTimeService.getDuration(span.start, span.end)` computed twice in `commitResize` (459 and 471-474), once more in `TileContent.tsx:143`. Trivial; fold into item 3.
6. Habit modal form plumbing across `BucketModal.tsx` and `NewHabitModal.tsx`: identical `canSubmit = name.trim().length > 0 && !saving`, identical Enter-to-submit `onKeyDown`, and the same async submit shape (trim, guard, `setSaving(true)`, API call, dispatch upsert, close, on error only clear `saving`). The open-reset-and-focus effect and the hidden `Dialog.Title` repeat in all three modals (see section 2, items 8 and 9). Home: `habits/_hooks/useNameDialog` for the submit plumbing if it stays habit-only; the focus and hidden-title parts belong in `hooks/` and `components/ui`.
7. Habit-item filtering by habit: `HabitCard.tsx:94-100` maps the habit's items to planner rows, `AddHabitItemModal.tsx:50-52` builds a `Set` of the same items' planner ids. Same filter (`i.habitId === habit.id`), different output. Home: the shared export suggested in section 2 item 1, with the modal taking ids from it.
8. Habit color resolution through `categoryColor({ color })` in `HabitsClient.tsx:145-147` (bucket color only), `HabitCard.tsx:90-92` (habit color, then bucket color) and `BucketModal.tsx:128` (draft color). The list header and the card use different fallback chains, so a habit with its own color shows a bucket-colored section dot. Home: `habitColor(habit, bucket)` in `habits/_utils/` if the rule should be named. Minor.
9. API-then-dispatch with swallowed errors (`.catch(() => {})`): `HabitCard.tsx` `onRemoveItem` and `onDeleteHabit`, `AddHabitItemModal.tsx` `assign`, `BucketModal.tsx` `onDelete`. Pattern only; no helper suggested.

Cross-chunk hints (outside this chunk; found by grep, not read in full):
- `app/(protected)/items/[id]/alerts/page.tsx` imports `toneColor` and `ConsoleMessage` from `calendar/_components/EngineConsole` (a cross-route import), re-renders a near copy of `EngineConsole`'s message card (same `color-mix(in srgb, <tone> 60%, transparent)` border at line 109, the bullet list at 151, a dismissed toggle at 180), and repeats `page.tsx:148`'s fail-count filter at line 86. Suggests moving `toneColor`, `ConsoleMessage` and the card into `components/` (for example `components/engine/`).
- `app/(protected)/items/[id]/_components/RecurringCompletion/periodLabel.ts:15` and `app/(protected)/_mock/calendar.ts:186` build the same `"MMM d – MMM d"` range label as `calendar/page.tsx:276`. Suggests `formatDateRange(start, end)` in `utils/timeFormatting.ts`.

## 4. Bloat marks

1. `calendar/_components/own/OwnCalendar.tsx` (713 lines). The edit routing (`hold`, `commitMove`, `commitResize`; lines 338-500, about 160 lines) is pure decision logic over `decideEdit` plus apply calls. Move it into the existing `calendar/_components/editRouting.ts` (shared with `TileContent`, which needs the same template routing) as functions taking the update actions and a hold callback, or into `own/_hooks/useCalendarEdits.ts`. The per-day bucketing memos (278-311) can go to `own/ownCalendarGeometry.ts` (or `timeGridGeometry.ts`, per section 2 item 4). The component would then be data wiring plus JSX.
2. `calendar/page.tsx` (480 lines). The hover hit-test (`applyHoverLabel`, `handleCalendarPointerMove`, 209-244) belongs in a sibling `page.ts` or `calendar/_hooks/useHoverWindowLabel.ts`; the persisted-collapse effects (246-268) in a `usePersistedFlag` hook (section 2 item 3); the duplicated cog button in a component (section 3 item 1). Moderate gain: the page would lose about 100 lines of non-render logic.

Nothing else qualifies: `EngineControls.tsx` (209 lines) would shrink with a debounce hook but its logic is short; `HabitCard.tsx` (265 lines) and the habit modals carry little non-component logic beyond the patterns already listed.

## 5. Compare index

```
storage | CONSOLE_COLLAPSE_KEY | calendar/page.tsx:83 | localStorage key for engine console collapsed flag
weekday-labels | renderDayHeader | calendar/page.tsx:88 | day header: date-fns "EEE" label over day number
engine-summary | inline | calendar/page.tsx:130 | placed count: calendar events with eventType planner
engine-summary | inline | calendar/page.tsx:148 | fail and warn counts by filtering messages on tone
calendar-anchor | inline handleGoToDate | calendar/page.tsx:162 | ISO to anchor: raw date mobile, week start desktop
dom-geometry | inline applyHoverLabel | calendar/page.tsx:210 | dedupe hover-label state by serialized name+color key
dom-geometry | inline handleCalendarPointerMove | calendar/page.tsx:219 | elementsFromPoint hit-test for data-hover travel/window markers
storage | inline | calendar/page.tsx:246 | persisted boolean in localStorage, hydrated gate, try/catch
format-date | inline | calendar/page.tsx:276 | range title "MMM d – MMM d" over visible window
calendar-anchor | inline goPrev/goNext/goToday | calendar/page.tsx:278 | shift by window days; today anchored by breakpoint
color | toneColor | calendar/_components/EngineConsole.tsx:38 | engine tone to vars.status color, info default
color | inline | calendar/_components/EngineConsole.tsx:88 | card border color-mix of tone at 60%
recurrence | buildEditContext | calendar/_components/editRouting.ts:13 | EditContext for decideEdit from templates and planner
planner-status | completedLeafRow | calendar/_components/editRouting.ts:51 | row if tile is completed whole-item non-plan leaf
engine-tuning | BUFFER_MIN/MAX/STEP, *_DEBOUNCE_MS | calendar/_components/EngineControls.tsx:24 | buffer 0..30 step 1; debounces 200/200/400 ms
engine-tuning | inline | calendar/_components/EngineControls.tsx:48 | travel sensitivity: stored penalty scale over default
debounce | inline scheduleRefresh | calendar/_components/EngineControls.tsx:60 | trailing 200 ms setTimeout-ref debounce of refresh
clamp | inline handleBufferCommit | calendar/_components/EngineControls.tsx:69 | parse int, clamp 0..30, dispatch, debounced persist
debounce | inline handleBufferSlide | calendar/_components/EngineControls.tsx:116 | trailing 200 ms debounce from slider to commit
format-duration | inline | calendar/_components/ScopeModals.tsx:155 | elapsed resize minutes to wall-clock via wallDuration
recurrence | templateEditStub | calendar/_components/TileContent.tsx:33 | minimal template CalendarEvent for decideEdit
recurrence | inline | calendar/_components/TileContent.tsx:114 | decideEdit routing for template delete and resize
layout-math | HOUR_HEIGHT_DESKTOP/MOBILE | calendar/_components/own/ownCalendarGeometry.ts:14 | 76.8 / 89.6 px per hour
layout-math | SNAP_MINUTES, SCROLL_TIME_MINUTES | calendar/_components/own/ownCalendarGeometry.ts:16 | 5-minute snap; opens scrolled to 05:00
layout-math | selectViewType | calendar/_components/own/ownCalendarGeometry.ts:23 | isMobile to "threeDay" or "week"
layout-math | viewDayCount | calendar/_components/own/ownCalendarGeometry.ts:27 | week 7, otherwise 3
layout-math | viewRange | calendar/_components/own/ownCalendarGeometry.ts:33 | week via computeVisibleRange; 3-day from anchor midnight
layout-math | rangeDays | calendar/_components/own/ownCalendarGeometry.ts:49 | alias of shared enumerateDays
layout-math | dayIndexForDate | calendar/_components/own/ownCalendarGeometry.ts:54 | column index of a date, -1 outside range
layout-math | hourHeightFor | calendar/_components/own/ownCalendarGeometry.ts:60 | isMobile to hour height px
layout-math | nowLinePosition | calendar/_components/own/ownCalendarGeometry.ts:69 | now to { dayIndex, top px }, null outside
now-tick | NOW_TICK_MS | calendar/_components/own/OwnCalendar.tsx:127 | 60 s now-line refresh interval
latest-ref | inline | calendar/_components/own/OwnCalendar.tsx:207 | planner/template mirrored into refs for stable callback
id-map | inline | calendar/_components/own/OwnCalendar.tsx:266 | events by id; id to tile event
group-by | inline | calendar/_components/own/OwnCalendar.tsx:278 | partition: category events background, rest foreground
group-by | inline | calendar/_components/own/OwnCalendar.tsx:287 | layoutEvents tiles bucketed per visible day
group-by | inline | calendar/_components/own/OwnCalendar.tsx:302 | background spanSegments bucketed per day index
drag | inline hold | calendar/_components/own/OwnCalendar.tsx:338 | PendingEdit from event, decision and dropped span
drag | commitMove | calendar/_components/own/OwnCalendar.tsx:364 | move routing: template, plan, completed leaf, start edit
drag | commitResize | calendar/_components/own/OwnCalendar.tsx:443 | resize routing: template, completed leaf, event resize
drag | onCommit | calendar/_components/own/OwnCalendar.tsx:502 | commit intent to select, create, move or resize
dom-geometry | inline | calendar/_components/own/OwnCalendar.tsx:544 | scroll grid to 05:00 on range change
now-tick | inline | calendar/_components/own/OwnCalendar.tsx:549 | current Date state ticking every 60 s
drag | inline | calendar/_components/own/OwnCalendar.tsx:558 | live mirror and create-highlight spans and segments
clamp | inline | calendar/_components/own/OwnCalendar.tsx:652 | mirror tile height at least EVENT_MIN_HEIGHT
weekday-labels | inline | habits/HabitsClient.tsx:57 | normalizeWeekStartDay over raw store value
id-map | inline | habits/HabitsClient.tsx:69 | buckets by id
group-by | inline | habits/HabitsClient.tsx:76 | habits by bucket; all buckets listed; unsorted last
color | inline | habits/HabitsClient.tsx:145 | bucket dot via categoryColor, name fallback "Unsorted"
weekday-labels | WEEKDAY_NARROW | habits/_components/HabitCard/HabitCard.tsx:59 | two-letter "Su".."Sa", 0 = Sunday
color | inline | habits/_components/HabitCard/HabitCard.tsx:90 | habit color, then bucket color, then theme default
id-map | inline trackedRows | habits/_components/HabitCard/HabitCard.tsx:94 | habit items joined to planner rows, missing dropped
percent | inline | habits/_components/HabitCard/HabitCard.tsx:108 | completion rate to rounded percent, null without period
keyboard | inline | habits/_components/HabitCard/HabitCard.tsx:152 | Enter activates role=button chip (no Space)
format-date | inline | habits/_components/HabitCard/HabitCard.tsx:197 | day tooltip "MMM d" plus completed / nothing-to-track suffix
color | inline | habits/_components/HabitCard/HabitCard.tsx:227 | meter gradient color to color-mix 80%
focus-on-open | inline | habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:40 | reset query, focus input 30 ms after open
filter-planners | inline | habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:48 | top-level triaged recurring untracked items, max 40
search-match | inline | habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:60 | trimmed lowercase title substring, planner order
visually-hidden | inline | habits/_components/AddHabitItemModal/AddHabitItemModal.tsx:91 | Dialog.Title hidden at left -10000
focus-on-open | inline | habits/_components/BucketModal/BucketModal.tsx:55 | reset form, focus input 30 ms after open
validation | inline canSubmit | habits/_components/BucketModal/BucketModal.tsx:66 | trimmed name non-empty and not saving
keyboard | inline | habits/_components/BucketModal/BucketModal.tsx:117 | Enter submits when canSubmit
visually-hidden | inline | habits/_components/BucketModal/BucketModal.tsx:103 | Dialog.Title hidden at left -10000
focus-on-open | inline | habits/_components/NewHabitModal/NewHabitModal.tsx:40 | reset form, focus input 30 ms after open
validation | inline canSubmit | habits/_components/NewHabitModal/NewHabitModal.tsx:50 | trimmed name non-empty and not saving
id-map | inline | habits/_components/NewHabitModal/NewHabitModal.tsx:68 | buckets to combobox options with "No bucket" sentinel
keyboard | inline | habits/_components/NewHabitModal/NewHabitModal.tsx:94 | Enter submits when canSubmit
visually-hidden | inline | habits/_components/NewHabitModal/NewHabitModal.tsx:82 | Dialog.Title hidden at left -10000
```

Paths in the index are relative to `client/web/app/(protected)/`.
