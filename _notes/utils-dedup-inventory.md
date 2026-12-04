# Function inventory for the duplicate sweep of client/web

One line per function, saying what it does. Paths are relative to the repo
root. "(private)" means not exported.

---

## client/web/utils

### calendarUtils.ts
- `bucketEventsByDay`: groups events by local day, keeping input order.
- `eventsForItem`: an item's calendar events, plus its whole subtree's for a
  goal (matched by planner id or the engine-stamped `parentId`), sorted by
  start; option `startsAtOrAfter` drops earlier ones.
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
- `padTwo`: number to two digits ("05").
- `parseValidDate` (private): a Date, or null when invalid.

### categoryUtils.ts
- `buildIndentedCategoryList`: flat list in tree order, siblings by name, with depth and
  box-drawing connector prefixes; a category whose parent is missing is
  listed at top level.
- `categoryOptions`: the rows of a category picker, a leading "none" row
  (`id` null) then every category in tree order with its depth; `filter`
  drops some. Type `CategoryOptionRow`.

### colorUtils.ts
- `perceivedBrightness` (private): hex to YIQ brightness 0-255.
- `computeTemplateBorder`: template tile border color, lightened or darkened
  from the fill.

### matchScore.ts
- `matchScore`: search ranking of a needle in a haystack. Used by the search
  the search palette, the queue add-member modal and the dependency picker.
- `rankByMatch`: the rows matching a query, best first, zero scores dropped,
  ties in input order, capped at `limit`; the caller handles an empty query.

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
- `describeAllowedInSentence` (private): shared `describeAllowedTimes`, with
  the no-restriction phrase in lower case for mid-sentence use.
- `collectAllowedSources` (private): own and inherited allowed-times rows,
  leaf first.
- `allowedTimesPhrase` (private): prose naming those rows.
- `eligibleWindowCategoriesFor` (private): window-bearing categories an item
  may use.
- `largestWindowCategoryName` (private): category owning the longest window,
  measured with shared `rangeMinutes`.
- `capitalize`: uppercases the first letter; exported, used by
  `SnapshotInspector.tsx` and `SearchPalette.tsx`.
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
- `travelRefreshPolicy.ts`: constants `MAX_LOCATIONS`,
  `MIN_LOCATIONS_FOR_TRAVEL` (2). `hasEnoughLocationsForTravel`: whether a
  location count is enough for any travel surface.
- `transportModes.tsx`: constant `TRANSPORT_MODES` (mode, label, icon for
  driving, transit, cycling, walking); constant `TRANSPORT_MODE_OPTIONS`, the
  same table as segmented-control options with a compact icon label.
  `transportModeLabel`: a mode's display label.

### Single-purpose files
- `engineTones.ts` `worstUnresolved`: the most severe fail or warn tone in a
  list. `TONE_SEVERITY` is private. `toneColor`: engine tone to its status
  color. `engineSummaryCounts`: fail, warn and placed counts for a console
  header; the placed count is read from live calendar events, optionally
  limited to a subtree's planner ids.
- `badgeTone.ts` `plannerTypeBadgeTone`: planner type to badge tone.
- `inspection.ts` `readInspectionTarget`, `startInspection`,
  `exitInspection`: session-storage impersonation target.
  `snapshotToInspectionData`: export blob to Redux shapes. `asArray`,
  `asString` (private): coercions.
- `clamp.ts` `clamp`: a value limited to [min, max]; min when min exceeds max.
- `isEditableTarget.ts` `isEditableTarget`: whether a keyboard event's target
  is a text-entry surface (a field, an element inside one, or contentEditable
  content).
- `normalizeEmail.ts` `normalizeEmail`: trimmed, lower-case email address.
- `pluralize.ts` `pluralize`: "item" for exactly 1, otherwise the plural
  (the singular plus "s" unless one is given).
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

### components/ui/StatusLine/StatusLine.tsx
- `StatusLine`: the status sentence of a `useServerAction` run, in error or
  success tone; `placement` "footer" or "inline"; nothing when null.

### components/ui/useResolvedCategoryColor.ts
- `useCategoryColorResolver`: a function resolving a category's color for
  the current theme, for components that resolve many per render.

### components/ui/shell/nav.ts
- `isPathWithin`: whether a pathname is a route or anything beneath it.

### components/ui/srOnly.ts
- Constant `srOnly`: style object that hides an element visually but keeps
  it in the accessibility tree.

### hooks/
- `useOccurrenceCompletion`: logs or unlogs one occurrence completion; the
  slice updates and regens at once, the write is serialized, and a failed
  write reverts the slice. Used by item detail and the dashboard.
- `useFocusOnOpen`: focuses a field shortly after a dialog opens.
- `usePersistedFlag`: a boolean persisted to localStorage as "1" / "0",
  read after mount; returns the value, its setter and a transitions-ready
  flag.
- `useTickingNow`: a Date refreshed every 30 s, first tick on the minute
  boundary.
- `useServerAction`: runs an async mutation in a transition; returns `run`
  (resolves with the result, undefined when it threw), a `status` (error
  text from `describeApiError`, or the success message) and `isPending`.
- `useListKeyboardNav`: ArrowUp/Down/Enter highlight over a list; option
  `wrap` walks circularly, `initialIndex` 0 highlights the first row, null
  waits for the first arrow key.
- `useInlineEdit`: click-to-edit text with a draft, commit (trimmed, only on
  a change) and cancel; resets when the record changes.
- `usePlaceSearch`: debounced Google Places autocomplete for an address;
  returns `predictions`, `searching` and `clear`; `skip` suppresses a search.
- `useCreateLocation`: creates a location through the API first, puts the
  row in the store and advances the sync baseline; throws on failure.
- `useFetchMissingTravelTimes`: fetches the travel times the user lacks for a
  transport mode, stores them and advances the baseline; returns
  `fetchMissing`, `status`, `isPending`.
- `useTransportModeSetting`: the default transport mode and its setter; the
  store updates at once, a failed save restores the previous mode and sets
  an error `status`. Built on `useOptimisticSetting`.
- `useOptimisticSetting`: a setting applied to the store at once and then
  saved; a failed save puts the previous value back and leaves its error in
  `status`. Returns `change`, `status`, `isPending`. Also behind the week
  start setting.
- `useCanvasGestures.ts` `wheelZoomDelta`: the additive 0-100 slider delta
  of one wheel event; line-mode wheels count 16px per line.

### lib/
- `api/errorMessage.ts` `describeApiError`: any thrown value to a sentence
  for the user; Java's 4xx detail text passes through, network, rate-limit
  and server failures get fixed wording.
- `theme/categoryColor.ts` constant `NEUTRAL_FALLBACK_COLOR` ("#9ca3af"): the
  grey of anything without a color of its own.
- `theme/effects.ts` `windowPinstripe`: the 45-degree pinstripe background of
  a category time window over a fill.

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

### components/engine/EngineMessageCard/EngineMessageCard.tsx
- `EngineMessageCard`: one engine message as a card (tag, title, body,
  bullets, dismiss and restore, optional go-to-date and item link); shared by
  the calendar console and the item Alerts tab. Type `ConsoleMessage`: a
  rendered message plus its `drillHref`.

### components/locations/
- `PlaceSearchField`: the address box of the location modals: input with a
  search icon and spinner, plus the suggestion dropdown; the parent owns the
  text and the picked suggestion.
- `PredictionsList.tsx` `usePredictionsList`: the address suggestion overlay
  with ArrowUp/Down/Enter handling; returns the node, an input key handler
  and a container ref for click-outside.

### components/events/PopoverLocationPicker/locationComboboxOptions.tsx
- `locationComboboxOptions`: location dropdown rows, a captioned "none" entry
  first, then each location with a pin.

### components/GoalPickerList/GoalPickerList.tsx
- `GoalPickerList`: searchable, keyboard-navigable list of nest targets; a
  completed goal is dimmed and tagged "Completed".

### components/landing/Copyright/Copyright.tsx
- `Copyright`: the copyright line with the current year.

### app/_lib/landingCopy.ts
- Constants `SHOTS`, `FEATURES`, `EXTRAS`, `SECTIONS`: the landing page's
  screenshot, feature, extras and section copy.

### app/(protected)/capture
- `_utils/triageDraft.ts` `seedTriageDraft`: the local edits of one jot,
  seeded from its row. `applyTriageDraft`: stamps a draft's triage fields
  onto a row; a date-only deadline is stored as local midnight; the nest
  path can override readiness and type. Constant `DEFAULT_TRIAGE_DRAFT`.
- `_utils/triageQueue.ts` `buildTriageQueue`: the untriaged jots, oldest
  first.
- `_components/TriageCard`: the triage handler contents shared by the
  desktop card and the mobile sheet. `_components/NestUnderGoalBody`: the
  body of the "File under existing goal" confirm.

### app/(protected)/categories/_utils/categoryNouns.ts
- `categoryNoun` / `categoryNounTitle`: "role" / "Role" for a top-level
  category or none, else "category" / "Category".
- `childCategoryNoun`: what a category's children are called, by count.

### app/(protected)/graph
- `_lib/graphViewState.ts`: `clampZoom`, `zoomToPxPerDay` (slider to pixels
  per day through `logSliderToValue`), `fitWeekZoom` (the slider position
  that fits the default horizon into a width), `parseGraphViewState` (the
  well-typed fields of a saved blob); constants `DEFAULT_ZOOM`,
  `DEFAULT_MARKERS`; type `SavedGraphViewState`.
- `_components/GraphCanvas/_utils/graphCanvasHelpers.ts`: `toContentPoint`,
  `localToContentPoint` (client or scroller point to content point),
  `orderEndpoints` (link direction to predecessor and successor),
  `evaluateLinkTarget` (live link validity with the closing cycle),
  `unscheduledLabel`, `itemHref`, `hoverMeta` (badge line: window and
  duration), `edgeStroke` / `arrowFill` (connector styling),
  `badgeLeft` (hover badge x, clamped to the scroller),
  `buildLaneColorByKey` (lane accents), `buildAccentById` (node accent: own
  color, else effective category); types `ReorderState`, `LinkDragState`,
  `LinkDirection`, `HoverTarget`.
- `_components/GraphCanvas/_hooks/`: `useLinkDrag` (edge handle drag that
  adds a dependency), `useLaneReorder` (sideways queue member drag),
  `useTimelineZoomScroll` (zoom anchoring, wheel remap, pinch),
  `useScrollWindow` (the scroller's visible height and hour-tick range).
- `_components/GraphCanvas/_components/GraphPill`: `GraphPill`, one node pill.
- `_components/GraphViewControls`: `GraphViewControls`, the view toggles and
  zoom slider shared by the header and the mobile sheet; types
  `GraphViewToggleKey`, `GraphViewToggles`.
- `_components/GraphLegend`: `GraphLegend`; `GraphTouchHint`: the touch
  gestures line.

### app/(protected)/habits
- `_hooks/useNameDialog.ts` `useNameDialog`: trimmed non-empty name field,
  submit guard against double submission, Enter-key handler; a failed
  submit stays open.
- `_utils/habitColor.ts` `habitColor`: the habit's own color, else its
  bucket's; a bucket heading passes null habit.

### app/(protected)/items/[id]
- `_hooks/useItemRollups.ts` `useItemRollups`: direct subtasks, duration and
  leaf-count progress, effective category, recurring-history count.
- `_hooks/useReadinessGate.ts` `useReadinessGate`: what blocks readying or
  un-readying an item, the hint, and the shortcut and disconnect actions.
- `_components/RecurringCompletion/useRecurringInstances.ts`
  `useRecurringInstances`: the recurring item's instances and completions.
  `recurringCompletion.ts`: `STATUS_LABEL`, `periodPillText`.
- `_components/CompletionCheckbox`: the round completion toggle.
  `ConnectionsCard`: queue membership, dependencies and detour hosts on one
  card. `NestIntoGoalCard`: the demote entry. `NextOnCalendarCard`: the next
  upcoming event of the item or its subtree, through `eventsForItem`.
- `subtasks/_components/EditDrawer/_hooks/useSubtaskEditor.ts`
  `useSubtaskEditor`: the drawer's state and handlers; type
  `SubtaskEditor`. `_utils/buildLinkTargets.ts` `buildLinkTargets`: the
  detour targets, cycle-forming ones annotated. `_components/` holds the
  drawer's sections: scheduling, completion, connections, linked item,
  notes and the footer.

### app/(protected)/library
- `_lib/libraryFilters.ts` `filterAndSortItems`: filter, sort and
  null-last rules of the item list; `DEFAULT_SORT_DIR`, `SORT_OPTIONS`,
  types `TypeFilter`, `SortKey`, `SortDir`, `Readiness`,
  `LibraryFilterState`.
- `_lib/libraryCounts.ts` `countSmartViews`: item count per smart view.
- `_lib/categoryTrail.ts` `categoryTrail`: the chain from the root category
  to one id; a parent cycle ends the walk.
- `_lib/commonValue.ts` `commonValue`: the value every item shares, else
  null.
- `_lib/bulkNest.ts` `buildNestManifest`: counts of what a bulk nest drops.
  `nestRootsUnder`: demotes each id under a goal, skipping and reporting
  refusals.
- `_hooks/useLibrarySelection.ts` `useLibrarySelection`: the selected ids
  with toggle, select-all and Escape clear; drops ids that vanish.
- `_components/LibraryRail` (collapsible rail of smart views and the
  category tree), `SmartViewList` (the smart view rows), `SortHeader` (a
  sortable column header), `ItemRow/_components/StatusCell` (progress percent
  or status label).
  `ItemRow/_utils/itemLabels.ts`: `itemStatusLabel`, `itemDurationLabel`,
  `itemDeadlineLabel`.

### app/(protected)/locations
- `_constants.ts`: `SUCCESS_MESSAGE_MS`, `TRAVEL_PERIODS` (rush, regular,
  night with labels), `MAX_LOCATIONS` re-exported.
- `_components/EditTravelTimeModal/_utils/travelTimeDrafts.ts`:
  `googleMinutes`, `hasCustomMinutes`, `parseMinutes`,
  `draftsFromTravelTime`, `overridesFromDrafts` (the modal's input drafts
  and the overrides they produce); types `TravelTimeOverrides`,
  `PeriodDrafts`.
- `_components/TravelMatrixControls`: the transport-mode switch and
  "Fetch missing" button above the matrix.

### app/(protected)/mindmap
- `_components/MindmapCanvas/mindmapDraw.ts`: `screenToWorld`,
  `worldToScreen`, `panToCenter`, `panForScaleChange` (viewport
  transform), `pointSegDist2`, `hitTestNode`, `hitTestEdge`,
  `computeFocus`, `resolveColors`, `ellipsize`, `buildDrawList`,
  `paintMindmap`; types `Colors`, `DrawNode`, `DrawEdge`, `DrawList`,
  `CanvasPoint`, `CanvasView`.
- `_hooks/useMindmapViewSettings.ts` `useMindmapViewSettings`: zoom, view
  toggles and layout options, persisted through the view state.
- `_components/MindmapViewToggles`: the view toggles component.

### app/(protected)/onboarding
- `_lib/nameMatching.ts`: `normalizeName`, `sameName`, `findByName`,
  `findTopLevelCategoryIndex`, `findChildCategoryIndex`.
- `_lib/locationRowRules.ts`: `isIncomplete`, `incompleteLabel`,
  `incompleteRowsMessage` (the message blocking Continue on a started row).
- `_components/AddRow.tsx` `AddRow`: input with an Add button.
  `StepFooter.tsx` `StepFooter`: the step's footer.

### app/(protected)/queues
- `_hooks/useQueueActions.ts` `useQueueActions`: selection and every queue
  write (create, rename, color, category, reorder, delete, member add,
  reorder, remove) with the cycle error.
- `_utils/queueRows.ts`: `plannerTitle`, `buildNewQueueRow`,
  `reorderedQueues`, `renumberQueuesDense`, `selectionAfterDelete`;
  constant `NEW_QUEUE_TITLE`.
- `_components/AddMemberModal/_utils/memberCandidates.ts`
  `findMemberCandidates`: queue member candidates, ranked by query, cycles
  excluded.
- `_components/QueueMemberList/_utils/splitQueueRows.ts` `splitQueueRows`:
  full, active and completed member rows. `resolveMemberCategory`: own or
  queue-inherited category.

### app/(protected)/settings
- `_components/ModalErrorText`: `ModalErrorText`, a failed confirm-modal
  action's error line.
- `IntegrationsSection/_utils/providers.tsx`: `GOOGLE_PROVIDER`,
  `MICROSOFT_PROVIDER` (per-provider config); types `ProviderConfig`,
  `ProviderCopy`, `CalendarPickerEntry`.
- `IntegrationsSection/_hooks/useProviderConnection.ts`
  `useProviderConnection`: connect, picker, add-calendar and disconnect
  state for one provider config. `useExternalSourceActions.ts`: source add,
  refresh, patch and remove with busy state.
- `IntegrationsSection/_utils/integrationsDisplay.ts`: `readOAuthNotice`,
  `sourceSubtitle`, `sourceMetaLine`, `googleCalendarRoleLabel`,
  `countBySourceId`.
- `IntegrationsSection/_components`: `ProviderAccountRow`,
  `CalendarPickerList`, `ProviderDisconnectModal`, `SourceRow`.

### app/(protected)/tutorials/_components/ArticleRow
- `ArticleRow`: one article entry, as a rail row or a sheet row
  (`variant`).

### app/(protected)/onboarding/_lib/weekTemplates.ts
- Constant `ALL_WEEK_DAYS`: the seven weekday integers, Sunday first.

### app/(protected)/onboarding/_lib/workCategory.ts
- `workWindowSpans`: the day and time spans work hours are saved as, one
  per picked day, an overnight shift split at midnight with its tail on the
  following day. Feeds the saved windows and the Week step's block count.

### components/draft/diffLabels.ts
- `statusLabel`: diff status to the badge word ("new", "edit", "gone").
- `formatChangedFields`: changed field names to a comma list through a
  caller-supplied label table; a field with no label keeps its raw name.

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

### app/(protected)/admin/feedback/page.tsx
- `formatDateTime` (private): ISO to "Dec 3, 2026, 14:05"; empty string if
  invalid.

### app/(protected)/admin/feedback/_components/SnapshotInspector/snapshotIndex.ts
- `buildSnapshotIndex`: the lookups the inspector reads, built once per
  snapshot: planners, categories and locations with id and name maps,
  planner and category children by parent, triaged roots, untriaged jots,
  templates by day and habits by bucket.
- `formatMinutes`: minutes to a duration label through
  `formatDurationWithZero`; null for zero or missing.
- `formatDate`: ISO to "Dec 3, 2026" through `formatShortDate`; null for
  missing or invalid.
- Constant `TEMPLATE_DAY_ORDER`: lowercase weekday names, Monday first,
  built from shared `orderedWeekDays` and `WEEKDAY_NAMES`.
- Types `Snapshot`, `SnapshotPlanner`.

### app/(protected)/graph/_lib/graphModel.ts
- Builds its category children-by-parent map with shared `groupByParent`
  sorted by `compareCategoryNames`; queue order uses shared
  `compareBySortOrder`.
- `timeToX` / `xToTime`: a time to its content x and back, for a given
  pixels-per-day.
- `buildGraphEdges`: the connectors to draw: dependency edges between
  nodes (bottom leaves in leaf view) and queue pairs only when out of
  order.
- `edgePath`, `arrowPath`, constant `ERROR_DASH`: connector path, a
  right-pointing arrowhead, and the dash of an out-of-order connector.
- `hitTestLayout`: the node under a content point, with the leaf pill hit
  (null for the root pill).
- `findQueueLane`, `findReorderTarget`: a queue's lane, and the lane member
  under a content x.
- `previewedOrder`, `buildReorderPreview`: the member order while a reorder
  drag is live, and the pills laid out in that order.
- `reorderDropIndex`: insert index for a reorder drop in the lane's full
  member order; null when the visible order is unchanged.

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
- `compareWindowsInWeekOrder`: a comparator ordering rows with a `day` by the
  user's week; an out-of-range day sorts last, ties are the caller's.

### domain/generalUtils.ts
- `toggleSetMember`: a copy of a set with a value removed when present,
  added otherwise.
- `upsertById`: a copy of a list with the row of the same id replaced, or
  appended when absent.

### domain/groupBy.ts
- `groupBy`: rows bucketed by a derived key into a map in first-seen order;
  an optional comparator sorts each group.

### domain/plannerPatch.ts
- `patchPlanner`: patches one planner row and stamps `updatedAt`; `nowIso`
  shares one timestamp across writes.
- `setPlannerLocation`: sets a row's location and turns off
  `useParentLocation`.

### domain/plannerFieldLabels.ts
- Constant `PLANNER_FIELD_LABELS`: plain-language names of planner fields,
  used by undo toasts and the assistant's change summaries.

### domain/plannerFactory.ts
- `newPlannerRow`: a new Planner row from the columns a creation path
  decides; everything else starts empty or null.
- `buildCaptureJot`: an untriaged top-level task with no duration or color,
  ready by default.
- Constants `DEFAULT_ITEM_DURATION_MINUTES` (30),
  `MIN_ITEM_DURATION_MINUTES` (15).
- Type `TriageType`: the kinds a captured or brain-dumped jot can be triaged
  into ("task", "plan", "goal").

### domain/precedence/dependencyEdges.ts
- `appendDependencyEdge`: adds a predecessor-to-successor edge unless that
  pair exists; cycle and same-goal checks are the caller's.
- `removeDependencyEdge`: the edges without one id.
- `dependencyEdgeLabel`: title of an edge's predecessor, for the removal
  history entry.

### domain/precedence/buildDependencyCandidates.ts
- `buildDependencyCandidates`: the dependency picker's candidates for an
  anchor item, linked ids hidden, each with a breadcrumb and a blocked
  reason ("same-goal" or "loop") found with one reverse-reachability pass.
  Types `DependencyCandidate`, `DependencyBlockedReason`.

### domain/precedence/describeCycle.ts
- `describeCycleRefusal`: refusal copy for a blocked write, "link" for a new
  dependency or "order" for a queue reorder, followed by the cycle text.

### domain/queue-handlers/
- `sortOrderKeys.ts` `compareBySortOrder`: sibling order by `sortOrder`,
  then `createdAt`, then id.
- `queueLookups.ts` `queueAccentColor`: a queue's own color, else its
  category's, else the caller's fallback.

### domain/goalPageHandlers.ts
- `getRootItem`: the top-level ancestor row of an item.
- `isSubtaskCompletionLocked`: whether the item's root is not ready, which
  blocks checking off its work.
- `getEffectiveCategory`: the category row behind `getEffectiveCategoryId`,
  or null.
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
- `subtreeHasCompletedWork`: whether an item or anything beneath it has
  completed work; un-readying is refused while it does.
- `percentOf`: rounded whole-number percentage, 0 when the total is 0.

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
  from item detail; an optional `endOverride` replaces the derived end.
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
- `canReparentCategory`: whether a category may move under a new parent (or
  to the top level): not under itself or a descendant, and the parent must
  exist; a cycle already in the data cannot loop it.
- `makeCategoryRow`: a new Category row from the columns a creation path
  decides; no icon, timestamps from `nowIso`.
- `groupByParent`: rows grouped into sibling lists keyed by parent id (null
  for top-level), optionally sorted; `groupBy` with the parent id as key.
  Generic over the row type.

### domain/travelTime.ts (moved from web)
- `getEffectiveTravelTime`: custom minutes if set, else Google's, for a
  period. `deriveTravelTimeMatrix` uses it.
- `hasCustomOverride`: whether any custom minutes are set.
- `isTimeVarying`: whether a transport mode varies by time of day.
- `travelPairKey`: the key of a directed location pair in the engine's
  travel-time matrix.
- `hasUsableMinutes`: whether a stored pair can feed the engine: routable, or
  carrying custom minutes.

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

### domain/goal-handlers/demoteTargetGoals.ts
- `demoteTargetGoals`: the triaged top-level goals an item can be nested
  under, by title, as `{ goal, completed }`; the excluded ids (the items
  being nested) are never offered. Type `NestTarget`.

### domain/goal-handlers/completeFromTile.ts (moved from web)
- `getPlannerAndCalendarForCompletedTask`: toggles a task's completion
  window from its calendar tile and drops the tile from the calendar array.

### state/slices/occurrenceCompletionsSlice.ts
- `deriveOccurrenceCompletions`: completion rows to the engine input shape
  (moved from web).

### calendar-core/windowOccurrences.ts (moved from web)
- `upcomingWindowOccurrences`: the next N dates of a weekly window, skipping
  excepted ones.

### domain/plannerReadiness.ts
- `goalReadinessBlockers`: phrases for what a goal lacks before it can be
  ready (a subtask, a deadline or repeat rule); empty when it passes.

### domain/habits/habitStats.ts
- `trackedPlannersForHabit`: the planner rows a habit tracks, in habit-item
  order; links to missing planners are dropped.

### domain/allowedTimes.ts
- `describeWeekdays`: weekdays in the user's week order with each contiguous
  run collapsed ("Mon–Fri, Sun"); empty for no days.
- `describeAllowedTimes`: days then time ranges joined with " · ";
  `ANY_TIME_LABEL` ("Any time") when nothing restricts.

### domain/plannerCompletion.ts
- `plannerIsCompleted`: whether an item is completed; never true for plans
  or repeating items; true for a split task whose chunks cover its duration.
- `plannerCompletedEnd`: the completion end time under the same rules, or
  null.

### calendar-core/timeWindow.ts
- Constant `END_OF_DAY` ("23:59"): the end-of-day sentinel of a window that
  ends at midnight.
- `windowSpanMinutes`: minutes a window occupies; an overnight window wraps
  past midnight and `END_OF_DAY` counts as 24:00.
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
