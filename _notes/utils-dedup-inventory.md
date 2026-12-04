# Function inventory for the duplicate sweep of client/web

One line per function, saying what it does. Paths are relative to the repo
root. "(private)" means not exported.

---

## client/web/utils

### calendarUtils.ts
- `bucketEventsByDay`: groups events by local day, keeping input order.
- Constant `CALENDAR_LONG_PRESS_DELAY_MS`.

### timeFormatting.ts
- `ageLabel`: compact age since a timestamp ("12s", "5m", "3h", "2d").
- `formatDurationWithZero`: minutes to "45m" / "1h" / "1h 30m", and "0m" for
  zero.
- `formatDurationCompact`: the same label, but an em dash for zero or less.
- `formatTimeOfDay`: Date to 12h "9:30 AM".
- `formatLongDate`: Date to "Monday, June 29".
- `relativeDayLabel`: "Today", "Tomorrow", "Yesterday", "In 3d", "4d ago",
  or null beyond a week.
- `greetingForHour`: time-of-day greeting with optional first name.
- `formatLastRun`: ISO to "just now" / "5m ago" / "3h ago" / "2d ago"; em
  dash for null.
- `formatShortDate`: date-like value to "Jan 5"; option `withYear`
  "always" appends ", 2026", "notCurrent" only when the year differs from
  `now`; an unparseable value gives the caller's `fallback`.
- `formatShortDateTime`: "Jan 5, 14:30" (24h); `fallback` when
  unparseable.
- `formatPickerDateTime`: "Mon 5 Jan 2026 · 14:30", or without the time
  with `dateOnly`; `fallback` when unparseable.
- `formatDateRange`: two date-like values to "Jan 5 – Jan 11" (en dash);
  `fallback` when either is unparseable.
- `parseValidDate` (private): a Date, or null when invalid.

### categoryUtils.ts
- `buildIndentedCategoryList`: flat list in tree order, siblings by name, with depth and
  box-drawing connector prefixes; a category whose parent is missing is
  listed at top level.

### colorUtils.ts
- `perceivedBrightness` (private): hex to YIQ brightness 0-255.
- `computeTemplateBorder`: template tile border color, lightened or darkened
  from the fill.

### matchScore.ts
- `matchScore`: search ranking of a needle in a haystack. Used by the search
  palette, the queue add-member modal and the dependency picker.

### renderEngineMessage.ts
- `buildEngineMessageLookups`: id maps for planners, locations, queues,
  categories, templates.
- `renderEngineMessage`: engine message row to console card (tag, tone,
  title, body, goToDate).
- `plannerIdFromPayload`: the first planner id a payload references.
- `plannerSubjectIdsFromPayload`: every planner id a payload references.
- `locationOverlapPlannerIds` (private): planner ids from a LOCATION_OVERLAP
  payload.
- `locationLabel` (private): location name, "Anywhere" or "Unknown".
- `describeDayList` (private): weekday numbers to "Mon-Fri, Sun", several
  runs supported, Sunday-first order.
- `describeAllowedSettings` (private): days plus time ranges as text, "any
  time" when empty.
- `collectAllowedSources` (private): own and inherited allowed-times rows,
  leaf first.
- `allowedTimesPhrase` (private): prose naming those rows.
- `effectiveCategoryFor` (private): the category row for shared
  `getEffectiveCategoryId` with the queue lookup.
- `eligibleWindowCategoriesFor` (private): window-bearing categories an item
  may use.
- `largestWindowCategoryName` (private): category owning the longest window,
  measured with shared `rangeMinutes`.
- `capitalize`: uppercases the first letter; exported, used by `SnapshotInspector.tsx`.
- `tooLargeBody`, `impossibleConstraintsBody`, `unschedulableBody` (private):
  message body prose.
- `formatDateLabel` (private): ISO to "Jun 29" through `formatShortDate`;
  null for an invalid date.
- `weekdayLabel` (private): 0-6 to "Sun".."Sat" from shared
  `WEEKDAY_SHORT_LABELS`.

### calendarEventHandlers.ts
- `handleEventCopy`: duplicates a calendar item.
- `handleUpdateTitle`: renames from a tile.
- `handleClickCompleteTask`: completes or un-completes from a tile.
- `handlePostponeTask`: postpones a task.
- `handleClickDelete`: deletes from a tile.
- `handleDoubleClick`: opens the item on double click.

### template-handlers/templateEventHandlers.ts
- `handleTemplateEventCopy`: duplicates a template from a tile.
- `handleTemplateEventDelete`: deletes a template.
- `handleTemplateEventEdit`: renames a template.

### calendar-rendering/tileEvent.ts
- `tileColors` (private): theme colors for an event kind.
- `tileExtendedProps` (private): per-kind props bag for tiles.
- `tileEventFromCalendarEvent`: CalendarEvent to the tile prop shape.

### locations/
- `travelRefreshPolicy.ts`: constant `MAX_LOCATIONS`.

### Single-purpose files
- `engineTones.ts` `worstUnresolved`: the most severe fail or warn tone in a
  list. `TONE_SEVERITY` is private.
- `badgeTone.ts` `plannerTypeBadgeTone`: planner type to badge tone.
- `inspection.ts` `readInspectionTarget`, `startInspection`,
  `exitInspection`: session-storage impersonation target.
  `snapshotToInspectionData`: export blob to Redux shapes. `asArray`,
  `asString` (private): coercions.
- `joinList.ts` `joinWithAnd`: "a", "a and b", "a, b and c". `joinQuoted`:
  the same with each name in double quotes.
- `analytics.ts` `captureEvent`: sends an analytics event.
- `assert/assert.ts` `assert`: throws if the condition is falsy.
- `download.ts` `downloadJson`: saves a value as a pretty-printed JSON
  file through a temporary anchor click.
- `keyboard.ts` `activateOnEnterOrSpace`: keydown handler for a
  role="button" element; Enter and Space activate it, Space does not scroll.
- `logScale.ts` `logSliderToValue`: a 0-100 slider position to a value
  logarithmically between min and max. `valueToLogSlider`: the inverse,
  clamping the value first. `logRange`: ln(max / min), the span pinch
  deltas are expressed against. Used by the graph and mindmap zoom.
- `retryThrottle.ts` `shouldRetryOnce`: true at most once per time window
  for a session-storage key, recording the attempt when it answers yes.
- `draft/assistantEngine/anthropicClient.ts` `createBrowserAnthropicClient`:
  builds the browser Anthropic client.

---

## client/web, outside utils

### components/draggable/autoScroll.ts
- `getScrollParent`: nearest ancestor that scrolls vertically, else the
  document's scrolling element.
- `speedForDistance`: auto-scroll step in pixels for a pointer's distance
  from the container edge; larger the closer to the edge.
- Constant `AUTO_SCROLL_EDGE_PX`.

### components/draggable/usePointerGripDrag.ts
- `usePointerGripDrag`: grip-initiated pointer drag. Tracks the pointer
  through window listeners, auto-scrolls near the scroll parent's edges,
  re-resolves the drop target on every move and scroll step; the caller
  supplies pointer acceptance, hit-test, target equality and drop. Returns
  `onGripPointerDown` and `consumeDragClick` (true once after a drag, to
  swallow the trailing click).

### components/draggable/useRowDragReorder.ts
- `useRowDragReorder`: HTML5 drag-reorder for a list of rows; returns
  `draggedId`, `dropZoneFor` and `rowDragProps(id)`, and reports a drop as
  (sourceId, targetId, "before" | "after").
- `rowInsertIndex`: the index at which the source row lands before or after
  the target, counted with the source removed; null when either is missing.
- Constant `TRANSPARENT_DRAG_IMAGE`: 1x1 transparent drag image.

### components/draggable/FloatingDragPill.tsx
- `FloatingDragPill`: title pill that follows the pointer; keeps its last
  text through the fade-out after a drop.

### components/ui/RangeSlider/RangeSlider.tsx
- `RangeSlider`: styled range input with a filled track; the zoom slider of
  the graph and mindmap.

### components/ui/srOnly.ts
- Constant `srOnly`: style object that hides an element visually but keeps
  it in the accessibility tree.

### hooks/
- `useFocusOnOpen`: focuses a field shortly after a dialog opens.
- `usePersistedFlag`: a boolean persisted to localStorage as "1" / "0",
  read after mount; returns the value, its setter and a transitions-ready
  flag.
- `useTickingNow`: a Date refreshed every 30 s, first tick on the minute
  boundary.
- `useCanvasGestures.ts` `wheelZoomDelta`: the additive 0-100 slider delta
  of one wheel event; line-mode wheels count 16px per line.

### lib/session/isAdminSession.ts
- `isAdminSession`: whether a session is an ADMIN that also signed in with
  the emailed code.

### app/(protected)/calendar
- `_components/editRouting.ts` `routeTemplateEdit`: applies a template edit
  decision at once (reject, or a customized occurrence as "just this one") or
  raises the scope prompt; false when it handles neither.
- `_components/editRouting.ts` `applyCompletedLeafRetime`: re-times a
  completed whole-item leaf to the dropped span; false when the event is not
  one.
- `_components/own/_hooks/useCalendarEdits.ts` `useCalendarEdits`: the
  main calendar's move and resize drop handlers plus the scope-prompt and
  held-tile state.
- `_components/own/ownCalendarGeometry.ts` `anchorForView`: the date a view
  is anchored on (week start for the week view, the date itself for 3-day).
  `viewDayCount`: 7 for the week view, 3 for the 3-day view.
- `_hooks/useHoverWindowLabel.ts` `useHoverWindowLabel`: the header chip's
  category window or travel label under the cursor, by DOM hit-test.
- `_components/EngineCogButton/EngineCogButton.tsx` `EngineCogButton`: the
  engine console toggle with an alert dot.

### components/calendar/timeGrid/timeGridGeometry.ts
- `layoutEventsByDay`: laid-out event tiles bucketed into the range's day
  columns.
- `mirrorSpanFor`: where the drag mirror sits: the live move or resize span,
  else the dragged event's own span.

### app/(protected)/onboarding/_lib/weekTemplates.ts
- Constant `ALL_WEEK_DAYS`: the seven weekday integers, Sunday first.

### components/draft/diffLabels.ts
- `statusLabel`: diff status to the badge word ("new", "edit", "gone").
- `formatChangedFields`: changed field names to a comma list of labels; a
  field with no label keeps its raw name.

### components/draft/DiffStatusBadge/DiffStatusBadge.tsx
- `DiffStatusBadge`: the review pane's badge for a diff status; renders
  nothing for unchanged.

### components/draft/JsonTreeView/JsonTreeView.tsx
- `formatDeadline` (private): ISO to "Jun 29" through `formatShortDate`;
  the raw string if invalid.
- `formatStarts` (private): ISO to "Jun 29, 14:05" through
  `formatShortDateTime`; the raw string if invalid.

### components/draft/ChatHistoryPopover/ChatHistoryPopover.tsx
- `formatUpdatedAt` (private): ISO to "5 minutes ago" with date-fns
  `formatDistanceToNow`; empty string if invalid.

### components/ui/TimePicker/TimePicker.tsx
- `pad` (private): number to two digits.

### app/(protected)/items/[id]/_components/IdentityCard/AllowedTimesSection/AllowedTimesSection.tsx
- `daysSummary` (private): weekday numbers to one contiguous run
  ("Mon-Fri") in the user's week order, else a list.
- `allowedSummary` (private): days plus time ranges joined with a middle
  dot; "Any time" when empty.

### app/(protected)/admin/feedback/page.tsx
- `formatDateTime` (private): ISO to "Dec 3, 2026, 14:05"; empty string if
  invalid.

### app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx
- `formatMinutes` (private): minutes to a duration label through
  `formatDurationWithZero`; null for zero or missing.
- `formatDate` (private): ISO to "Dec 3, 2026" through `formatShortDate`;
  null for missing or invalid.
- Constant `TEMPLATE_DAY_ORDER`: lowercase weekday names, Monday first,
  built from shared `orderedWeekDays` and `WEEKDAY_NAMES`.

### components/ui/shell/SearchPalette/SearchPalette.tsx
- Capitalizes a first letter inline (the planner type label).

### app/(protected)/graph/_lib/graphModel.ts
- Builds a category children-by-parent map inline: siblings by `sortOrder`
  then name, a category whose parent is missing at top level. Queue order
  uses shared `compareBySortOrder`.

---

## client/shared/src, as used from web

### domain/weekdays.ts
- Constants `WEEKDAY_SHORT_LABELS` ("Sun".."Sat"), `WEEKDAY_LONG_LABELS`
  ("Sunday".."Saturday"), `WEEKDAY_LETTER_LABELS` ("S", "M", ..), all
  indexed with 0 = Sunday.
- `normalizeWeekStartDay`: any number to a valid weekday integer, Monday
  when out of range.
- `orderedWeekDays`: the seven weekday integers starting from a week start
  day.
- Constant `WEEKDAY_TWO_LETTER_LABELS` ("Su".."Sa"), same indexing; used by
  the date picker.

### domain/generalUtils.ts
- `toggleSetMember`: a copy of a set with a value removed when present,
  added otherwise.

### domain/plannerFactory.ts
- `newPlannerRow`: a new Planner row from the columns a creation path
  decides; everything else starts empty or null.
- `buildCaptureJot`: an untriaged top-level task with no duration or color,
  ready by default.
- Constants `DEFAULT_ITEM_DURATION_MINUTES` (30),
  `MIN_ITEM_DURATION_MINUTES` (15).

### domain/precedence/dependencyEdges.ts
- `appendDependencyEdge`: adds a predecessor-to-successor edge unless that
  pair exists; cycle and same-goal checks are the caller's.
- `removeDependencyEdge`: the edges without one id.
- `dependencyEdgeLabel`: title of an edge's predecessor, for the removal
  history entry.

### domain/precedence/describeCycle.ts
- `describeCycleRefusal`: refusal copy for a blocked write, "link" for a new
  dependency or "order" for a queue reorder, followed by the cycle text.

### domain/queue-handlers/
- `sortOrderKeys.ts` `compareBySortOrder`: sibling order by `sortOrder`,
  then `createdAt`, then id.
- `queueLookups.ts` `queueAccentColor`: a queue's own color, else its
  category's, else the caller's fallback.

### domain/goalPageHandlers.ts
- `getSubtasksById`: the direct children of an item.
- `getTreeBottomLayer`: the leaves under an item, depth-first with siblings
  in `sortOrder`; a childless item is its own bottom layer.
- `getDescendantLeaves`: the same leaves without the item itself, so a
  childless item has none. Used by the goal rollups, habit stats and the
  recurring-instance list.
- `getTaskTreeIds`: every id in an item's subtree, the item included.
- `getGoalTree`: every row in an item's subtree, depth-first with siblings
  in `sortOrder`.
- `getCompleteTaskTreeIds`: every id in the whole tree an item belongs to.
- `getRootParentId`: the id of an item's top-level ancestor.
- `getEffectiveCategoryId`: an item's category by parent chain, then by
  queue.

### domain/plannerStatus.ts (moved from web)
- `isUnprocessed`: top-level, not completed, not yet triaged.
- `isItemOverdue`: deadline before today and not completed.
- `isInSmartView`: whether an item belongs to a library smart view (today,
  this week, inbox, overdue, all goals, all plans, done in 7 days); the
  overdue view is `isItemOverdue`.
- `getLeafDurationTotals`: total and completed leaf duration under an item,
  as `{ total, completed }`; a childless item counts as its own leaf.
- `getGoalDurationProgress`: completed over total leaf duration for a goal,
  0..1; null for non-goals; falls back to the goal's own completion when the
  total is zero.
- `getRolledUpRemainingDuration`: sum of uncompleted leaf durations; null
  when childless.
- `getGoalLeafCounts`: done and total leaf counts, the goal itself excluded.
- `getNextScheduledForGoal`: earliest upcoming planner event belonging to a
  goal's subtree.

### domain/plannerBulkActions.ts (moved from web)
- `collectTreeIds` (private): all ids under several roots (multi-root
  wrapper over `getTaskTreeIds`).
- `deleteSubtrees`: removes several subtrees.
- `assignCategoryToSubtrees`: sets the category on roots, clears it on
  descendants, fixes location inheritance.
- `setColorOnSubtrees`: sets a color across subtrees.
- `setPriorityOnRoots`: sets priority on roots.

### domain/recurringInstances.ts (moved from web)
- `leavesOf` (private): a goal's descendant leaves, or the task itself.
- `buildRecurringInstances`: a recurring item's periods with completion
  status, upcoming first then history.
- `isLeafLoggedForPeriod`: the completion row for a leaf and period, or null.
- `manualCompletionWindow`: start and end to record for a completion logged
  from item detail.
- Constants `INSTANCE_HORIZON_DAYS`, `INSTANCE_MAX_ROWS`.

### domain/categoryTree.ts and domain/groupByParent.ts (moved from web)
- `compareCategoryNames`: natural-order name sort with createdAt tiebreak.
- `buildCategoryTree`: nested category tree; a category whose parent is
  missing is left out.
- `getCategoryAndDescendants`: a category's id plus all descendant ids.
- `countRootItemsByCategory`: top-level items filed under each category,
  counting its whole subtree, as a map keyed by category id.
- `nextDenseSortOrder`: one past the highest `sortOrder` of the rows, 0 when
  none (dense integer keys for categories and queues).
- `nextCategorySortOrder`: the key that appends a category under a parent,
  optionally leaving out a category being moved.
- `makeCategoryRow`: a new Category row from the columns a creation path
  decides; no icon, timestamps from `nowIso`.
- `groupByParent`: rows grouped into sibling lists keyed by parent id (null
  for top-level), optionally sorted. Generic over the row type.

### domain/travelTime.ts (moved from web)
- `getEffectiveTravelTime`: custom minutes if set, else Google's, for a
  period. `deriveTravelTimeMatrix` uses it.
- `hasCustomOverride`: whether any custom minutes are set.
- `isTimeVarying`: whether a transport mode varies by time of day.

### domain/external-calendar/ (location exceptions and busy blocks moved from web)
- `parseModeExceptions` / `serializeModeExceptions` /
  `toggleModeException`: JSON to and from the list of flipped event uids.
- `externalEventIsBusy`: the busy rule over an already-parsed exception set.
  `isExternalEventBusy`: the same for one event, parsing the source.
- `parseLocationExceptions` / `serializeLocationExceptions`: JSON to and
  from a uid-to-location map.
- `setLocationException` / `clearLocationException`: add or remove one
  override.
- `locationFromExceptions`: the override if present, else the default, over
  an already-parsed map. `resolveExternalEventLocation`: the same for one
  event, parsing the source.
- `hasLocationException`: whether a uid has an override.
- `deriveExternalBusyEvents`: imported events that block scheduling, as
  engine busy blocks.

### domain/goal-handlers/completeFromTile.ts (moved from web)
- `getPlannerAndCalendarForCompletedTask`: toggles a task's completion
  window from its calendar tile and drops the tile from the calendar array.

### state/slices/occurrenceCompletionsSlice.ts
- `deriveOccurrenceCompletions`: completion rows to the engine input shape
  (moved from web).

### calendar-core/windowOccurrences.ts (moved from web)
- `upcomingWindowOccurrences`: the next N dates of a weekly window, skipping
  excepted ones.

### domain/plannerCompletion.ts
- `plannerIsCompleted`: whether an item is completed; never true for plans
  or repeating items; true for a split task whose chunks cover its duration.
- `plannerCompletedEnd`: the completion end time under the same rules, or
  null.

### calendar-core/timeWindow.ts
- `timeFromDate`: Date to 24h "HH:mm".
- `endTimeFromDate`: the same, but midnight gives "23:59".
- `dateToWeekDay`: Date to weekday integer, 0 = Sunday.
- `durationMinutes`: rounded minutes between two dates.
- `timeToMinutes`: "HH:MM" to minutes since midnight.
- `addMinutesToHHMM`: "HH:MM" plus minutes, wrapping at 24h.

### calendar-core/dateTimeService.ts (object `dateTimeService`)
- `getDuration`: rounded minutes between a start and an end.
- `shiftDays`: a date moved by a number of days.
- `setTimeOnDate`: a date with its time set from "HH:MM".

### engine/utils/dateTimeService.ts (object `dateTimeService`)
- `areOnSameDay`, `isToday`, `isPast`, `isFuture`: date comparisons.
- `getWeekFirstDate`, `getWeekLastDate`, `getWeekBoundary`: the week
  around a date for a week start day.
- `shiftDays`, `shiftMinutes`, `addDuration`: a date moved by days or
  minutes.
- `setTimeOnDate`: a date with its time set from "HH:MM".
- `formatTime`: Date to "HH:MM".
- `getMinutesDifference`, `getDaysDifference`, `getDuration`: differences
  between two dates.
- `getWeekdayFromDate`: Date to lowercase weekday name.
- `getWeekdayInteger`: lowercase weekday name to integer.
- `startOfDay` / `endOfDay`: local midnight and 23:59:59.999.
- `isTimeInRange`, `doRangesOverlap`: range checks.
- `getDayKey`: Date to a "YYYY-MM-DD" key.
- `toISO` / `fromISO`, `floorToSeconds`, `now`: conversions.
- `hhmmToMinutes` (module function): "HH:MM" to minutes since midnight.

### engine/constants.ts
- Constant `TIME_CONSTANTS`: milliseconds per second, minute, hour, day and
  week; minutes per hour, day and week.
- Constant `WEEKDAY_NAMES`: lowercase weekday names, 0 = Sunday.
- Constant `WEEKDAYS`: lowercase weekday name to integer.
