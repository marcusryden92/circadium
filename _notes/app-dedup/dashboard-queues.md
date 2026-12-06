# dashboard-queues function inventory

Folders covered: `client/web/app/(protected)/dashboard` and `client/web/app/(protected)/queues`, both recursively (`*.css.ts` and tests skipped).

## 1. Inventory

### client/web/app/(protected)/dashboard/page.tsx
- `DashboardPage`: route entry; renders `DashboardClient`. No logic.

### client/web/app/(protected)/dashboard/DashboardClient.tsx
- `DashboardClient`: lays out `DashboardHeader`, `AgendaCard` and `PriorityGoalsCard` from `useDashboardData()`. No logic.

### client/web/app/(protected)/dashboard/_constants.ts
- Constant `TYPE_COLOR` (line 8): agenda kind to theme color (`goal` -> `vars.accent.done`, `plan` -> `vars.status.info`, `task` -> `vars.swatches.blue`, `template` -> `vars.swatches.violet`, `travel` -> `vars.muted`). Dashboard's own type palette for group-header dots.

### client/web/app/(protected)/dashboard/_data/types.ts
- Types only (`AgendaItem`, `AgendaGroupHeader`, `AgendaRow`, `DashboardGoal`, `DashboardSummary`, `UncompletedItem`). No functions.

### client/web/app/(protected)/dashboard/_data/agendaSummary.ts
- `summarizeAgenda`: AgendaItem[] to `{ itemCount, plannedMinutes, overdueCount, pastDeadlineCount }`; skips travel rows entirely, sums `durationMinutes`, counts `overdue` and `pastDeadline` flags.
- `pruneAgendaForRollover`: drops agenda items whose `end <= now` (ms compare) and items whose `plannerId` is in the uncompleted list (Set lookup). Keeps input order.

### client/web/app/(protected)/dashboard/_data/groupAgenda.ts
- `groupAgenda`: collapses CONSECUTIVE agenda items sharing `(kind, categoryId ?? null)` into `AgendaRow { header, items }`; header's categoryName/color come from the run's first item. Run-length grouping, not a global group-by (same key reappearing later starts a new row).
- `keyFor` (private, inside `groupAgenda`): `"${kind}|${categoryId ?? ""}"` composite key.

### client/web/app/(protected)/dashboard/_data/buildTodayAgenda.ts
- `withinToday` (private, line 22): `dayStart <= date <= dayEnd` inclusive range check on Date objects.
- `buildTodayAgenda`: builds today's agenda rows from three sources, then sorts by start ascending and flags NEXT.
  - Planner events: only `eventType === planner` whose start falls today (`dateTimeService.startOfDay/endOfDay`); planner resolved via `plannerIdFromEventId` (so occurrence / chunk ids resolve to the base row). Duration = `max(0, dateTimeService.getDuration(start, end))`. Category = `getEffectiveCategoryId(planners, id, queueCategoryByRootId)` then id-map lookup. Completed = for recurrence-occurrence ids (`isRecurrenceOccurrenceId`) `Boolean(event.extendedProps.completedEndTime)`, otherwise `Boolean(plannerCompletedEnd(planner))`. `pastDeadline` = not completed and start > deadline; `overdue` = not completed and deadline < start of today; `now` = start <= now < end; `warn` = not now, not completed, end <= now.
  - Travel events starting today: title `"<from> → <to>"` with each side "Anywhere" for a null location id, "Unknown" for an id not in the list; duration = `travel.travelMinutes`.
  - Templates whose `startDay === now.getDay()`: start = `dateTimeService.setTimeOnDate(now, startTime)` (skipped if NaN), end = start + duration * 60000; `where` = template location name.
  - NEXT: if no row is `now`, the first row with start > now gets `next = true` and `startsInMinutes = ceil((start - now) / 60000)`.
- Inline (line 51, 52, 57): `new Map(categories.map(c => [c.id, c]))`, same for locations and planners (id maps).
- Inline (line 100-103): location label: own `locationId` (when `!useParentLocation`) looked up by id, else `inheritedLocationMap.get(id)?.locationName`.
- Inline (line 130-135): location name with "Anywhere" for null / "Unknown" for missing id.
- Inline (line 158): end = start + minutes * 60000 (adds minutes to a Date by ms arithmetic, not `dateTimeService.shiftMinutes`).
- Inline (line 190): ceil minutes-until via `/ 60000` magic number.

### client/web/app/(protected)/dashboard/_data/buildPriorityGoals.ts
- `buildPriorityGoals`: top `limit` (default 3) root goals for the dashboard card. Candidates: `plannerType === goal`, no `parentId`, and no `completedEndTime` (raw field, NOT `plannerIsCompleted`). Sort: engine `plannerScores` descending when any score exists (missing = -Infinity), then `priority` descending, then deadline ascending (no deadline = Infinity). Each output: `pct` = `round(getGoalDurationProgress * 100)` (0 when null), `fraction` = `"done / total"` from `getGoalLeafCounts` or em dash when total is 0, category from the goal's OWN `categoryId` only (no `getEffectiveCategoryId`, no queue fallback), `next` = `"<title> · Mon 2:30 PM"` from `getNextScheduledForGoal` and date-fns `format(..., "EEE h:mm a")`, `deadline` = date-fns `format(..., "MMM d")` ("Jun 29").
- Inline (line 21): category id map.
- Inline (line 29-39): goal sort comparator (score desc, priority desc, deadline asc).
- Inline (line 51): date-fns "EEE h:mm a" format (e.g. "Mon 2:30 PM").
- Inline (line 63): date-fns "MMM d" deadline format ("Jun 29").

### client/web/app/(protected)/dashboard/_data/buildUncompletedItems.ts
- `buildUncompletedItems`: planner-type calendar events whose end <= now and whose planner (looked up by RAW `event.id`, not `plannerIdFromEventId`, so occurrence / chunk tiles never match) has no `completedEndTime` (raw field, not `plannerIsCompleted` / `plannerCompletedEnd`) and is a task or goal (plans excluded). `daysAgo` = whole local days between start of today and start of the event's end day (floor of ms / `TIME_CONSTANTS.MS_PER_DAY`, min 0). Category via `getEffectiveCategoryId` with queue fallback. Row id `"uncompleted-<eventId>"`. Sorted by `scheduledEnd` descending (most recently missed first).
- Inline (line 43-49): calendar-day difference between two dates via startOfDay and MS_PER_DAY (re-does `dateTimeService.getDaysDifference`-style logic; see section 2).
- Inline (line 22-23): category and planner id maps.

### client/web/app/(protected)/dashboard/_hooks/useDashboardData.ts
- `useDashboardData`: the dashboard's data hook. Reads planner, calendar, templates, categories, travel events, locations (`hooks/useCalendarData`), `inheritedLocationMap` + `queueCategoryByRootId` (`useCalendarLookups`), `engineOutput.plannerScores` (raw `useSelector`), and `useTickingNow()`; memoizes `buildTodayAgenda` -> `buildUncompletedItems` -> `pruneAgendaForRollover` -> `summarizeAgenda` / `groupAgenda`, and `buildPriorityGoals`. Greeting = `greetingForHour(now.getHours(), user.name)`, date = `formatLongDate(now)` (both `utils/timeFormatting`).
- `openItem` (inside hook): `router.push("/items/<plannerId>")`.
- `completeUncompleted` (inside hook): sets the planner's `completedStartTime` / `completedEndTime` to the row's scheduled window ISO strings and removes the calendar event by id, through `updateAll(plannerUpdater, calendarUpdater)`. Comment says it mirrors the past-window branch of shared `getPlannerAndCalendarForCompletedTask`; it is a hand copy, not a call.
- `postponeUncompleted` (inside hook): `updateAll(prev => prev, cal => cal.filter(e => e.id !== eventId))`; comment says it mirrors `handlePostponeTask`.

### client/web/app/(protected)/dashboard/_hooks/useFlashAction.ts
- `useFlashAction(durationMs = 500)`: returns `{ run(id, tone, action), toneFor(id) }`. `run` sets `{id, tone}` flash state, then after `durationMs` (window.setTimeout) clears it and calls `action`; re-running the same id while it flashes is a no-op. `toneFor` returns the tone for the flashing id, else null. No timeout cleanup on unmount. Type `FlashTone = "success" | "info"`.

### client/web/app/(protected)/dashboard/_hooks/useTickingNow.ts
- `useTickingNow(intervalMs = 30_000)`: returns a `Date` state that refreshes every `intervalMs`; the first refresh is delayed to the next wall-clock minute boundary (`60_000 - Date.now() % 60_000`), then `setInterval`. Cleans up both timers.

### client/web/app/(protected)/dashboard/_components/AgendaCard/AgendaCard.tsx
- `AgendaCard`: the "Agenda" card: loader / "Nothing scheduled for today." empty state, an "Uncompleted" section (UncompletedItemRow per item, Complete / Postpone wrapped in `useFlashAction().run` with tones success / info) and a "Today" section of grouped agenda rows with a `CategoryDot` header per group.
- Inline (line 83-84 and 118-119): pluralize "item" / "items" by `count === 1` (`"<n> item"` / `"<n> items"`).
- Inline (line 124-130): group header label: `[KIND.toUpperCase(), categoryName?, "<n> items" when > 1].join(" · ")` (e.g. "TASK · Work · 3 items").
- Inline (line 75-80 and 110-114): section header with an inline `borderBottom: 2px solid <color>` style (success for Uncompleted, info for Today); repeated twice in the same file.

### client/web/app/(protected)/dashboard/_components/AgendaItemRow/AgendaItemRow.tsx
- `AgendaItemRow`: one agenda row: optional NOW label, or NEXT label with "starts in <formatDurationCompact(startsInMinutes)>"; time column `formatTimeOfDay(start)` ("9:30 AM") + `formatDurationWithZero(max(0, durationMinutes))`; title; meta row with location, "· fixed" for plans, LATE / OVERDUE / PAST DEADLINE pills (PAST DEADLINE hidden when OVERDUE); chevron when clickable. Travel rows are not clickable.
- Inline (line 44-53): className join `[...].filter(Boolean).join(" ")` (hand-rolled `clsx`; the sibling DashboardHeader imports `clsx`).
- Inline (line 85-94): Enter / Space keydown activates a `role="button"` div (keyboard activation of a clickable non-button element).

### client/web/app/(protected)/dashboard/_components/DashboardHeader/DashboardHeader.tsx
- `DashboardHeader`: greeting heading and a summary line: date, "<n> thing(s) on today", "<duration> planned", optional "<n> overdue" and "<n> scheduled past deadline"; "Open calendar →" button (hidden on mobile).
- Inline (line 26-29): `plannedMinutes > 0 ? formatDurationCompact(m) : "0m"` (re-implements `formatDurationWithZero`, see section 2).
- Inline (line 40): pluralize "thing" / "things" by `count === 1`.

### client/web/app/(protected)/dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx
- `PriorityGoalsCard`: "Priority goals" glass card listing `DashboardGoal` rows: category dot, name, fraction, progress bar, "→ <next>" or "→ not yet scheduled", "by <deadline>". Loader / "No active goals yet." states.
- Inline (line 53-55): category color via `categoryColor({ color })` from `@/components/ui` (theme resolver, null -> fallback).
- Inline (line 63-68): Enter / Space keydown activates a `role="button"` div (same pattern as AgendaItemRow and UncompletedItemRow).
- Inline (line 80): progress fill gradient `linear-gradient(90deg, c, color-mix(in srgb, c 80%, transparent))`.

### client/web/app/(protected)/dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx
- `UncompletedItemRow`: a missed-item row: day column "today" / "<n>d" over "missed" / "late", title, meta "<kind> · <categoryName>", Complete and Postpone glass buttons (stopPropagation), flash-tone row classes; whole row opens the item.
- Inline (line 42-51): className join `[...].filter(Boolean).join(" ")` (hand-rolled `clsx`).
- Inline (line 61-66): Enter / Space keydown activation of a `role="button"` div.
- Inline (line 70): days-ago label: 0 -> "today", else "<n>d" (compact day count; nearest helper is `relativeDayLabel`, which says "Today" / "Yesterday" / "4d ago").

### client/web/app/(protected)/queues/page.tsx
- `sortQueues` (private, line 61): copy of Queue[] sorted by `sortOrder` asc, then `createdAt` string `localeCompare`, then `id` `localeCompare`.
- `QueuesPage`: the /queues page: rail of queues, selected queue's header (inline title input, color picker, category Combobox, delete), member list, "Add item" modal, delete confirm, cycle-error banner. Selection defaults to the first ordered queue.
- `handleAddMember` (inside component): shared `addQueueMember`; on refusal sets the banner to `describeCycle(cycle, planner, queues)` (no prefix); on success `updateQueueArray` with `historyMessages.queue.addMember(title)`.
- `handleReorderMember` (inside component): shared `reorderQueueMember`; refusal banner prefixed "That order would create a loop: ".
- `handleRemoveMember` (inside component): shared `removeQueueMember` through `updateQueueArray`.
- `handleCreate` (inside component): builds a new Queue row: `uuidv4()` id, title "New queue", `sortOrder = max(existing sortOrder, -1) + 1`, null color / category, empty members, createdAt = updatedAt = now ISO; appends and selects it.
- `handleRename`, `handleChangeCategory`, `handleChangeColor` (inside component): map-replace one field on the selected queue by id, each with its `historyMessages.queue.*` label.
- `handleReorderQueue` (inside component, line 219): array move (remove the item, `splice` it back at `clamp(toIndex, 0, without.length)`) then dense-int renumber: every queue whose new index differs from its `sortOrder` gets `sortOrder = index`. Comment cites the categories rail as precedent.
- `handleConfirmDelete` (inside component): if deleting the selected queue, selects the first remaining one; filters the queue out.
- Inline (line 61-67 / `sortQueues`): sortOrder-then-createdAt-then-id comparator.
- Inline (line 96-99): total member count `queues.reduce((s, q) => s + q.members.length, 0)`.
- Inline (line 101-107): category Combobox options `[{ value: null, label: "None" }, ...categories.map(c => ({ value: c.id, label: c.name }))]` (flat, unsorted, no tree indentation; `buildIndentedCategoryList` exists for indented pickers).
- Inline (line 130, 155, 165, 244): `planner.find(p => p.id === id)?.title` linear lookups, four times.
- Inline (line 173): `max sortOrder + 1` append key (dense ints).
- Inline (line 223): clamp `Math.max(0, Math.min(toIndex, len))`.
- Inline (line 260-261): pluralize by bare "s" suffix: "<n> queue(s) · <n> item(s) in line".
- Inline (line 339-349): queue accent color = `queue.color ?? categoryColor(category found by id, dark ? "dark" : "light")` (the same queue-color-falls-back-to-category rule the graph lanes use, per the brief's graph notes).
- Inline (line 273-292): inline style objects for the loading and empty rail states.

### client/web/app/(protected)/queues/_components/AddMemberModal/AddMemberModal.tsx
- `AddMemberModal`: search picker for adding a planner to a queue; a Radix Dialog on desktop, a `BottomSheet` on mobile (`useIsMobile`). Input autofocuses 30 ms after open; query and active index reset on close. Rows: `TypeBadge` (planner type), title or "Untitled", `formatDurationCompact(duration)` when duration > 0. Empty state: `No matches for "<q>"` or an eligibility explanation.
- Inline (line 71-103, `candidates` memo): eligible planners = `isValidPrecedenceEndpoint(p)` and `!plannerIsCompleted(p)` and not already in ANY queue (Set built from all members) and `!wouldCreateCycleAddingQueueMember(queues, dependencies, queueId, p.id, undefined, planner)`. With an empty query: sorted by title `localeCompare` ("" for missing), first 30. With a query: `matchScore(title, q)`, keep score > 0, sort by score desc, first 30.
- Inline (line 110-125, `onKeyDown`): list keyboard nav: ArrowDown / ArrowUp wrap modulo length, Enter picks the active row (hand-rolled; `hooks/useListKeyboardNav` exists, see section 2).
- Inline (line 58-65): delayed focus on open via `setTimeout(30)` plus reset on close.
- Inline (line 200): visually hidden Dialog.Title via `position: absolute; left: -10000`.

### client/web/app/(protected)/queues/_components/QueueRail/QueueRail.tsx
- Constant `TRANSPARENT_DRAG_IMAGE` (private, line 17): module-scope 1x1 transparent GIF `Image` (null during SSR) used as the HTML5 drag image; comment says it matches the categories rail and the onboarding Roles step (duplicated there).
- `QueueRail`: draggable list of queue rows (title or "Untitled" + member count); click / Enter / Space selects; HTML5 drag-and-drop reorder with a before / after drop zone per row.
- `endDrag` (inside component): clears dragged id and drag-over state.
- `handleDrop` (inside component, line 49): converts (target id, zone) to an insertion index in the list WITHOUT the source row (`targetIdx` or `targetIdx + 1`), then `onReorder(sourceId, toIndex)`.
- Inline (line 98-100): drop zone from pointer Y: `clientY - rect.top < rect.height / 2 ? "before" : "after"` (half-height split).
- Inline (line 105-108): dragleave ignores moves into a descendant (`currentTarget.contains(relatedTarget)`).
- Inline (line 79-88): dragstart boilerplate: `effectAllowed = "move"`, Firefox `setData("text/plain", id)`, transparent drag image.
- Inline (line 73-78): Enter / Space keydown activation of a `role="button"` div.

### client/web/app/(protected)/queues/_components/QueueMemberList/QueueMemberList.tsx
- Constant `TRANSPARENT_DRAG_IMAGE` (private, line 36): byte-identical copy of the one in `QueueRail.tsx` (1x1 transparent GIF data URI, null during SSR).
- `QueueMemberList`: the selected queue's members: numbered active rows (order number, `TypeBadge`, title link to `/items/<id>` or "Untitled", "not ready — passes through" hint for a goal with `isReady !== true`, `CategoryBadge`, compact duration, remove button) with HTML5 drag reorder; a "History · <n>" toggle opening a panel of completed members (title link, "MMM d" completion date, remove). Empty states for no members and all-completed.
- `endDrag`, `handleDrop` (inside component, line 98 and 103): same code as in `QueueRail` (insertion index computed in the list without the source row, `before` -> targetIdx, `after` -> targetIdx + 1); here the list is the FULL member order including hidden completed members.
- Inline (line 68-69): planner and category id maps (`new Map(arr.map(x => [x.id, x]))`), rebuilt every render (not memoized).
- Inline (line 77-79): ordered member rows = shared `sortQueueMembers(queue.members)` mapped to planners by id, missing dropped.
- Inline (line 81-90): split by `plannerIsCompleted`; completed rows sorted ascending by `plannerCompletedEnd(p) ?? p.updatedAt` (ISO string `localeCompare`).
- Inline (line 92-96): scroll a panel to its bottom when it opens or its row count changes.
- Inline (line 152): date-fns `format(new Date(iso), "MMM d")` ("Jun 29").
- Inline (line 174-175): unready-goal test `plannerType === "goal" && isReady !== true`.
- Inline (line 176-180): shown category = the item's OWN `categoryId` row, else the queue's category, with an `isInherited` flag (a hand-rolled root-only version of `getEffectiveCategoryId(..., queueCategoryByRootId)`).
- Inline (line 190-227): the same drag handler set as `QueueRail` (dragstart boilerplate, half-height before / after zone, descendant-safe dragleave, drop) copied verbatim except the id variable.
- Inline (line 159, 267): `aria-label` "Remove <title or 'item'> from queue", twice.

## 2. Duplicates of existing helpers

1. `client/web/app/(protected)/dashboard/_components/DashboardHeader/DashboardHeader.tsx:26-29`: `plannedMinutes > 0 ? formatDurationCompact(m) : "0m"` re-implements `formatDurationWithZero` (`client/web/utils/timeFormatting.ts`). Identical for any m >= 0 ("0m", "45m", "1h 30m"). Only a negative m differs ("0m" here, "-5m" from the helper); `plannedMinutes` is a sum of non-negative durations, so in practice identical. The sibling `AgendaItemRow.tsx:63` already writes the same intent as `formatDurationWithZero(Math.max(0, m))`.

2. `client/web/app/(protected)/dashboard/_data/buildTodayAgenda.ts:126-151` (travel rows): the "<from> → <to>" title and the name rule (null id -> "Anywhere", unknown id -> "Unknown") are the same as the private `nameFor` + title in shared `travelEventsToCalendarEvents` (`client/shared/src/calendar-core/model/travelEventsToCalendarEvents.ts:11-22`). The title format is identical, and so is the name rule, which also matches the private `locationLabel` in `client/web/utils/renderEngineMessage.ts:445`. The shared function also returns `start` / `end` as Dates and `travelMinutes`, which is everything this loop builds, so the dashboard could map over its output instead. That would leave only the today filter and the AgendaItem flags.

3. `client/web/app/(protected)/dashboard/_data/buildTodayAgenda.ts:91-95` (`overdue`): `deadline && !completed && deadline < startOfDay(now)` is shared `isItemOverdue(planner, now)` (`client/shared/src/domain/plannerStatus.ts:22`), which uses `plannerCompletedEnd` and `dateTimeService.startOfDay`. It is identical for non-occurrence tiles. For occurrence tiles the dashboard takes completion from the tile, but a recurring base row never carries a deadline (the two are mutually exclusive), so both give false. `pastDeadline` (start > deadline) has no shared helper.

4. `client/web/app/(protected)/dashboard/_data/buildUncompletedItems.ts:43-49` (`daysAgo`): `floor((startOfDay(now) - startOfDay(end)) / MS_PER_DAY)` is `dateTimeService.getDaysDifference(end, now)` (`client/shared/src/engine/utils/dateTimeService.ts:128`), which also uses local-midnight days and floors over `MS_PER_DAY`. Identical except for the dashboard's extra `Math.max(0, ...)` clamp.

5. `client/web/app/(protected)/dashboard/_data/buildTodayAgenda.ts:158`: `new Date(start.getTime() + duration * 60000)` does the job of `dateTimeService.addDuration` / `shiftMinutes` (engine `dateTimeService`). The helper uses `setMinutes` (wall-clock) and the inline code uses ms arithmetic, so they differ only when the template crosses a DST change.

6. `client/web/app/(protected)/dashboard/_hooks/useDashboardData.ts:145-164` (`completeUncompleted`) is a hand copy of the "after the tile" branch of shared `getPlannerAndCalendarForCompletedTask` (`client/shared/src/domain/goal-handlers/completeFromTile.ts`). Both stamp `completedStartTime` / `completedEndTime` to the scheduled window and drop the tile by id. Differences:
   - the shared helper toggles completion OFF for an item already completed (`plannerIsCompleted`);
   - it uses one id for both tile and planner (the dashboard keeps `eventId` and `plannerId` apart, but they are equal here because `buildUncompletedItems` matches raw ids);
   - it reads `new Date()` itself (when now equals end exactly it takes the in-progress branch, with the same result);
   - it takes and returns arrays, while the dashboard passes updater functions to `updateAll`.
   
   For an uncompleted row the result is the same.

7. `client/web/app/(protected)/dashboard/_hooks/useDashboardData.ts:168-176` (`postponeUncompleted`) behaves the same as `handlePostponeTask` (`client/web/utils/calendarEventHandlers.ts:223`): drop the calendar event by id and leave the planner untouched. The only difference is the call shape: the helper takes a `TileEvent` plus a calendar array and passes a computed array, while the dashboard passes an updater function.

8. `client/web/app/(protected)/queues/_components/AddMemberModal/AddMemberModal.tsx:56, 67-69, 110-125` (list keyboard nav) nearly duplicates `useListKeyboardNav` (`client/web/hooks/useListKeyboardNav.ts`). Differences:
   - the modal WRAPS at both ends (modulo), while the hook clamps;
   - the modal starts with row 0 highlighted, while the hook starts at null (but Enter still commits row 0);
   - the hook scrolls the active row into view (`data-knav-index`), and the modal does not, so a highlight can move off-screen;
   - the modal resets on query change, the hook on a new items reference.

9. `client/web/app/(protected)/queues/page.tsx:61-67` (`sortQueues`) uses the same comparator (sortOrder asc, then createdAt `localeCompare`, then id `localeCompare`) as shared `sortQueueMembers` (`client/shared/src/domain/queue-handlers/mutateQueueMembers.ts:24`) and `compareSiblings` (`client/shared/src/domain/goal-handlers/sortOrderKeys.ts:9`). Only the row type differs (Queue / QueueMember / Planner). `client/web/app/(protected)/graph/_lib/graphModel.ts:272` copies the same queue sort inline. Suggested home: one generic `compareBySortOrder<T extends { sortOrder; createdAt; id }>` beside `SortOrderedRow` in `client/shared/src/domain/queue-handlers/sortOrderKeys.ts`.

10. `client/web/app/(protected)/queues/page.tsx:173` and `:219-233` (queue create key and rail reorder) do the job of shared `appendKey` / `insertKeyAt` (`client/shared/src/domain/queue-handlers/sortOrderKeys.ts`, generic over `{ id, sortOrder }`, so Queue rows fit), but deliberately differ (the code comment cites the categories rail):
    - the page uses dense ints: append is `max(sortOrder, -1) + 1`, and a reorder renumbers every shifted row;
    - the shared helpers use fractional keys: append is `max(0, max) + 1024`, and an insert writes a one-row midpoint.
    
    This is not a behavioral duplicate. It is listed because a switch would give one-row diffs. The same `reduce(max sortOrder, -1) + 1` pattern appears at `client/web/app/(protected)/categories/page.tsx:194, 265, 305`.

11. `client/web/app/(protected)/queues/page.tsx:339-349` (queue accent color `queue.color ?? category color`) follows the same rule as `client/web/app/(protected)/graph/_components/GraphCanvas/GraphCanvas.tsx:362-375` (`laneColorByKey`). The difference is the final fallback: the queues page ends in the theme fallback of `categoryColor(category, dark ? "dark" : "light")` (never null), while the graph returns null. No helper exists yet. Suggested home: `queueAccentColor(queue, categoryById): string | null` in `client/shared/src/domain/queue-handlers/queueLookups.ts`, with web callers applying the theme fallback.

12. `client/web/app/(protected)/queues/_components/QueueMemberList/QueueMemberList.tsx:176-180` (shown category = own `categoryId`, else the queue's category) is the root-only case of shared `getEffectiveCategoryId(planners, id, queueCategoryByRootId)` (`client/shared/src/domain/goalPageHandlers.ts`). Queue members are always roots, so the result is identical. The list also needs the `isInherited` flag, which the helper does not report. `queueCategoryByRootId` is already available from `useCalendarLookups()` (the dashboard uses it).

13. `client/web/app/(protected)/dashboard/_data/buildTodayAgenda.ts:75-82` and `buildUncompletedItems.ts:51-58` (`getEffectiveCategoryId(...)` then `categoryById.get(...)`) re-implement the private `effectiveCategoryFor` in `client/web/utils/renderEngineMessage.ts:532`. The result is identical (category row or none); the only difference is where the inputs come from: `renderEngineMessage` rebuilds the planner list and `queueCategoryByRootId` from its lookups, while the dashboard receives them as arguments. Exporting a `(plannerId, planners, categoryById, queueCategoryByRootId) -> Category | undefined` helper would serve all three.

14. `client/web/app/(protected)/dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:80` (progress gradient `linear-gradient(90deg, c, color-mix(in srgb, c 80%, transparent))`) nearly duplicates `categoryGradient(color)` (`client/web/lib/theme/categoryColor.ts:18`, `linear-gradient(90deg, c, c + "cc")`). The visual result is about the same (cc is 80% alpha), but the helper's hex suffix only works for 6-digit hex colors, while color-mix works for any CSS color. Also, line 53 calls `categoryColor({ color })` without a theme argument, so it always takes the LIGHT fallback; the queues page passes the dark flag.

15. `client/web/app/(protected)/dashboard/_data/buildPriorityGoals.ts:63` and `client/web/app/(protected)/queues/_components/QueueMemberList/QueueMemberList.tsx:152` (date-fns `"MMM d"`) duplicate the private `formatDateLabel` in `client/web/utils/renderEngineMessage.ts:683` (null for an invalid date) and `formatDeadline` in `client/web/components/draft/JsonTreeView/JsonTreeView.tsx` (raw string if invalid). The two copies here have no invalid-date guard: date-fns `format` throws a RangeError on an Invalid Date. Suggested home: an exported `formatShortDate` in `client/web/utils/timeFormatting.ts`.

16. Completion checks that bypass the shared helpers, so they differ in behavior:
    - `buildUncompletedItems.ts:33` and `buildPriorityGoals.ts:25` test the raw `completedEndTime` field. Shared `plannerIsCompleted` / `plannerCompletedEnd` (`client/shared/src/domain/plannerCompletion.ts`) also apply the "never for plans or recurring items" gate and split-task auto-completion.
    - Concrete gap in `buildPriorityGoals`: a root goal that got a repeat rule after being completed (stale `completedEndTime`) is hidden from Priority goals. `plannerIsCompleted` would treat it as not completed and show it.
    - `buildTodayAgenda.ts:89` uses `plannerCompletedEnd`, so the three dashboard builders disagree.

17. `client/web/app/(protected)/dashboard/_data/buildUncompletedItems.ts:31` looks up the planner by RAW `event.id`, while `buildTodayAgenda.ts:65` uses `plannerIdFromEventId` (`client/shared/src/domain/planRecurrence.ts`). As a result, split-task chunk tiles and recurring occurrence tiles never appear in the Uncompleted list. This may be intended (an uncompleted past chunk vanishes and reschedules), but it is undocumented and inconsistent with the sibling builder.

18. `client/web/app/(protected)/dashboard/_hooks/useFlashAction.ts` is related to, but not a duplicate of, `useFlashValue` / `useFlashBoolean` (`client/web/hooks/useFlashAnimation.ts`). Differences:
    - `useFlashAction` delays an ACTION until the flash ends and keys the flash by row id;
    - it ignores a same-id retrigger, but a different id overwrites the state while the first timer is still running, so the first timer clears the second row's flash early;
    - it has no unmount cleanup;
    - `useFlashValue` resets its timer on retrigger and clears on unmount.

19. `client/web/app/(protected)/dashboard/_hooks/useTickingNow.ts` has an inline twin in `client/web/app/(protected)/calendar/_components/own/OwnCalendar.tsx:549-553` (`useState(new Date())` + `setInterval(NOW_TICK_MS = 60_000)`). The differences: the calendar copy has no minute alignment and uses a 60 s rather than a 30 s period. Suggested home: move `useTickingNow` to `client/web/hooks/`.

20. Patterns repeated outside the chunk that have no helper yet:
    - Ranked search, `items.map(score: matchScore(...)).filter(score > 0).sort(desc).slice(N)`:
      - `AddMemberModal.tsx:97-102`, limit 30, title only;
      - `client/web/components/ui/shell/SearchPalette/SearchPalette.tsx:114-166`, three times, `MAX_PER_GROUP`, location address scored at 0.7;
      - `client/web/app/(protected)/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx:170-181`, limit 40, breadcrumbs scored at -10.
      
      Suggested home: `rankByMatch(items, textOf, query, limit)` in `client/web/utils/matchScore.ts`.
    - The transparent drag image and the HTML5 half-height before / after drag handlers have a third copy in `client/web/app/(protected)/onboarding/_steps/RolesStep.tsx:59, 217-236` (see section 3, item 1).
    - Enter / Space activation of a `role="button"` div also appears at `client/web/app/(protected)/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:68`.

Checked and NOT duplicates:
- `UncompletedItemRow.tsx:70` ("today" / "<n>d") is not `relativeDayLabel` ("Today" / "Yesterday" / "4d ago") or `ageLabel` (age from now, not calendar days).
- `buildPriorityGoals.ts:51` "EEE h:mm a" is used nowhere else.
- `greetingForHour`, `formatLongDate`, `formatTimeOfDay`, `formatDurationCompact`, `matchScore`, `getGoalDurationProgress`, `getGoalLeafCounts`, `getNextScheduledForGoal` and `sortQueueMembers` are CALLED correctly, not re-implemented.

## 3. Duplicates within the chunk

1. HTML5 drag-reorder row handlers, copied verbatim between `queues/_components/QueueRail/QueueRail.tsx` (state 38-42, `endDrag` 44, `handleDrop` 49-57, row handlers 79-117) and `queues/_components/QueueMemberList/QueueMemberList.tsx` (state 60-64, `endDrag` 98, `handleDrop` 103-111, row handlers 190-227). Both copies include:
   - the `draggedId` / `dragOver {id, zone}` state;
   - dragstart (`effectAllowed = "move"`, Firefox `setData`, transparent drag image);
   - dragover with a half-height before / after zone;
   - a dragleave that ignores descendants;
   - drop with an insertion index computed in the list without the source row.
   
   The only difference is the id variable and the list the index addresses: the queue rail, or the FULL member order including hidden completed members. The `TRANSPARENT_DRAG_IMAGE` constant (QueueRail.tsx:17, QueueMemberList.tsx:36) is byte-identical, and `onboarding/_steps/RolesStep.tsx` has a third copy. Suggested home: a `useRowDragReorder(orderedIds, onReorder)` hook returning `{ draggedId, dropZoneFor(id), rowDragProps(id) }` plus the constant, in `client/web/hooks/` (or `client/web/components/draggable/`, since RolesStep is outside the route). Use `queues/_hooks/` only if RolesStep keeps its own copy.

2. Enter / Space keydown activation of a `role="button"` div (`if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }`): `dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:85-94`, `dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:63-68`, `dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:61-66`, `queues/_components/QueueRail/QueueRail.tsx:73-78`. All four are identical. Suggested home: `client/web/utils/keyboard.ts` `activateOnEnterOrSpace(fn)` returning a keydown handler (or render real `<button>`s).

3. Effective category row for a planner (`getEffectiveCategoryId(planners, id, queueCategoryByRootId)` then `categoryById.get`): the copies at `dashboard/_data/buildTodayAgenda.ts:75-82` and `dashboard/_data/buildUncompletedItems.ts:51-58` are identical. The other places in the chunk differ:
   - `dashboard/_data/buildPriorityGoals.ts:45-47` uses the goal's OWN `categoryId` only, with no queue fallback. A root goal that sits in a categorized queue shows its category on the agenda but not on the Priority goals card.
   - `queues/_components/QueueMemberList/QueueMemberList.tsx:176-180` uses own then the queue's category, plus an `isInherited` flag.
   
   Suggested home: export a helper from `client/web/utils/renderEngineMessage.ts`'s private `effectiveCategoryFor`, or better, from `client/shared/src/domain/goalPageHandlers.ts` beside `getEffectiveCategoryId` (see section 2, item 13).

4. Completion test: the copies use three different rules.
   - `buildTodayAgenda.ts:87-89`: `plannerCompletedEnd`, plus the occurrence-tile rule.
   - `buildUncompletedItems.ts:33`: raw `completedEndTime`.
   - `buildPriorityGoals.ts:25`: raw `completedEndTime`.
   - `queues/_components/QueueMemberList/QueueMemberList.tsx:81-90` and `queues/_components/AddMemberModal/AddMemberModal.tsx:78`: `plannerIsCompleted` / `plannerCompletedEnd`.
   
   Suggested fix: use the shared `client/shared/src/domain/plannerCompletion.ts` helpers everywhere (see section 2, item 16).

5. Id maps `new Map(rows.map(r => [r.id, r]))`, eight times:
   - `buildTodayAgenda.ts:51, 52, 57`;
   - `buildPriorityGoals.ts:21`;
   - `buildUncompletedItems.ts:22, 23`;
   - `QueueMemberList.tsx:68, 69`, rebuilt on every render without `useMemo`.
   
   All are identical. Suggested home: `indexById<T extends { id: string }>(rows): Map<string, T>` in `client/shared/src/domain/generalUtils.ts`. The gain is low; list it only if other chunks show the same.

6. Pluralization by `count === 1`:
   - `dashboard/_components/AgendaCard/AgendaCard.tsx:83-84, 118-119`: "item" / "items", twice in one file;
   - `dashboard/_components/DashboardHeader/DashboardHeader.tsx:40`: "thing" / "things";
   - `queues/page.tsx:260-261`: "queue" / "queues" and "item" / "items" through a bare `"s"` suffix.
   
   All are regular plurals. Suggested home: `client/web/utils/pluralize.ts` `pluralize(n, "item")` returning "1 item" / "3 items" (with an optional irregular plural argument).

7. Short date "MMM d" via date-fns `format(new Date(iso), "MMM d")`: `dashboard/_data/buildPriorityGoals.ts:63` and `queues/_components/QueueMemberList/QueueMemberList.tsx:152`. Identical, and neither guards against an invalid date. Suggested home: `formatShortDate` in `client/web/utils/timeFormatting.ts` (see section 2, item 15).

8. className join with `[...].filter(Boolean).join(" ")`: `dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:44-53` and `dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:42-51`. Identical. Replace with `clsx`, which is already a dependency and is used by the sibling `DashboardHeader.tsx`.

9. Section header with an inline `borderBottom: 2px solid <color>` plus the "<n> item(s)" count: `dashboard/_components/AgendaCard/AgendaCard.tsx:75-86` and `:110-121`, the same markup twice with a different color and label. Suggested home: a local `AgendaSectionHeader` component (or a `.css.ts` recipe variant) inside `AgendaCard/_components/`.

10. "Remove <title or 'item'> from queue" aria-label and the X remove button: `QueueMemberList.tsx:155-162` and `:263-270`. Identical. A small local `RemoveMemberButton` would do. The gain is low.

11. Planner title lookup `planner.find(p => p.id === id)?.title`: `queues/page.tsx:130, 155, 165, 244` (the last is a queue lookup). Identical, all in one file. A memoized `plannerById` map or a local `titleOf(id)` would do.

## 4. Bloat marks

The dashboard is already well factored. Pure builders live in `dashboard/_data/`, hooks in `dashboard/_hooks/`, and the components are presentational (98-164 lines, little logic). No dashboard file qualifies. A small optional move: the AgendaCard group-header label (AgendaCard.tsx:124-130) could become a `label` field computed in `groupAgenda`. That is a small gain, not a mark.

1. `client/web/app/(protected)/queues/page.tsx` (429 lines). The page carries:
   - `sortQueues`;
   - nine mutation handlers (`handleAddMember`, `handleReorderMember`, `handleRemoveMember`, `handleCreate`, `handleRename`, `handleChangeCategory`, `handleChangeColor`, `handleReorderQueue`, `handleConfirmDelete`), all thin `updateQueueArray` wrappers;
   - the Queue row builder;
   - the dense-renumber array move;
   - the category-options and accent-color derivations.
   
   Moves:
   - (a) `sortQueues`, the new-queue row builder (from `handleCreate`) and the move-and-renumber step of `handleReorderQueue` are pure: move them to `queues/_utils/queueRows.ts`, or replace them with the shared helpers (section 2, items 9 and 10).
   - (b) the nine handlers plus the `cycleError` / `selectedId` state: move them into `queues/_hooks/useQueueActions.ts`, mirroring `dashboard/_hooks/useDashboardData.ts`.
   - Also replace the inline loading / empty style objects (lines 273-292) with `.css.ts` classes.
   
   The page would drop to about 200 lines of layout. This is a real gain.

2. `client/web/app/(protected)/queues/_components/QueueMemberList/QueueMemberList.tsx` (277 lines). About 60 lines are the drag handler block shared with QueueRail; move it into the shared drag hook (section 3, item 1). The member split and sort (lines 68-90: id maps, `sortQueueMembers`, the active / completed split, the completed-date sort) can move to a sibling `QueueMemberList.ts` (`splitQueueRows(queue, planner) -> { rows, activeRows, completedRows }`), and the own-or-queue category resolution (lines 176-180) with it. This is a real gain, mostly from the drag hook.

3. `client/web/app/(protected)/queues/_components/AddMemberModal/AddMemberModal.tsx` (208 lines). Borderline, no mark. The `candidates` filter-and-rank memo (lines 71-103) could move to a sibling `AddMemberModal.ts` (`eligibleQueueCandidates(...)` + the ranking), and the keyboard handler could be replaced by `useListKeyboardNav`. That is a modest gain.

`QueueRail.tsx` (126 lines) needs nothing beyond adopting the shared drag hook.

## 5. Compare index

Paths are relative to `client/web/app/(protected)/`.

topic | name | file:line | behavior
--- | --- | --- | ---
color | `TYPE_COLOR` | dashboard/_constants.ts:8 | agenda kind (goal/plan/task/template/travel) to theme color
agenda-summary | `summarizeAgenda` | dashboard/_data/agendaSummary.ts:3 | non-travel item count, minutes sum, overdue / past-deadline counts
filter-events | `pruneAgendaForRollover` | dashboard/_data/agendaSummary.ts:21 | drop rows ended by now or present in uncompleted list
group-by | `groupAgenda` | dashboard/_data/groupAgenda.ts:6 | run-length groups CONSECUTIVE rows sharing kind and categoryId
composite-key | `keyFor` | dashboard/_data/groupAgenda.ts:16 | "kind|categoryId" string key, empty for null category
date-range | `withinToday` | dashboard/_data/buildTodayAgenda.ts:22 | inclusive dayStart <= date <= dayEnd
agenda-build | `buildTodayAgenda` | dashboard/_data/buildTodayAgenda.ts:26 | today's planner, travel, template rows; sorted; NOW / NEXT flags
id-map | inline | dashboard/_data/buildTodayAgenda.ts:51 | Map by id for categories, locations, planners
category-lookup | inline | dashboard/_data/buildTodayAgenda.ts:75 | getEffectiveCategoryId with queue fallback, then category row
planner-status | inline | dashboard/_data/buildTodayAgenda.ts:87 | completed: occurrence tile completedEndTime, else plannerCompletedEnd
planner-status | inline | dashboard/_data/buildTodayAgenda.ts:91 | overdue = deadline before today; pastDeadline = start after deadline
location-lookup | inline | dashboard/_data/buildTodayAgenda.ts:100 | own location unless useParentLocation, else inherited map name
location-lookup | inline | dashboard/_data/buildTodayAgenda.ts:130 | null "Anywhere", missing "Unknown"; title "A → B"
date-math | inline | dashboard/_data/buildTodayAgenda.ts:158 | end = start + minutes * 60000 (ms arithmetic)
relative-time | inline | dashboard/_data/buildTodayAgenda.ts:190 | ceil minutes until start for the NEXT row
goal-progress | `buildPriorityGoals` | dashboard/_data/buildPriorityGoals.ts:11 | top 3 root goals: percent, "done / total", next, deadline
planner-status | inline | dashboard/_data/buildPriorityGoals.ts:25 | open root goals by raw completedEndTime, not plannerIsCompleted
sort-planners | inline | dashboard/_data/buildPriorityGoals.ts:29 | engine score desc, priority desc, deadline asc (none last)
format-date | inline | dashboard/_data/buildPriorityGoals.ts:51 | date-fns "EEE h:mm a" ("Mon 2:30 PM")
format-date | inline | dashboard/_data/buildPriorityGoals.ts:63 | date-fns "MMM d" ("Jun 29"), no invalid guard
planner-status | `buildUncompletedItems` | dashboard/_data/buildUncompletedItems.ts:12 | ended task/goal tiles, raw id, not completed; newest first
id-map | inline | dashboard/_data/buildUncompletedItems.ts:22 | Map by id for categories, planners
relative-time | inline | dashboard/_data/buildUncompletedItems.ts:43 | whole local calendar days from end day to today, min 0
category-lookup | inline | dashboard/_data/buildUncompletedItems.ts:51 | getEffectiveCategoryId with queue fallback, then category row
page-data | `useDashboardData` | dashboard/_hooks/useDashboardData.ts:54 | memoized agenda, uncompleted, summary, groups, goals, greeting
navigation | `openItem` | dashboard/_hooks/useDashboardData.ts:136 | router.push("/items/<id>")
planner-completion | `completeUncompleted` | dashboard/_hooks/useDashboardData.ts:145 | stamp scheduled window as completion; drop tile
planner-completion | `postponeUncompleted` | dashboard/_hooks/useDashboardData.ts:168 | drop tile from calendar; planner unchanged
flash-feedback | `useFlashAction` | dashboard/_hooks/useFlashAction.ts:12 | per-id tone flash, action runs after 500 ms
now-tick | `useTickingNow` | dashboard/_hooks/useTickingNow.ts:9 | Date state, minute-aligned then every 30 s
pluralize | inline | dashboard/_components/AgendaCard/AgendaCard.tsx:83 | "1 item" / "n items", twice
join-list | inline | dashboard/_components/AgendaCard/AgendaCard.tsx:124 | "KIND · category · n items" joined with middle dot
format-duration | inline | dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:63 | formatDurationWithZero(max(0, minutes))
classnames | inline | dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:44 | filter(Boolean).join(" ") instead of clsx
keyboard | inline | dashboard/_components/AgendaItemRow/AgendaItemRow.tsx:85 | Enter / Space activates role=button div
format-duration | inline | dashboard/_components/DashboardHeader/DashboardHeader.tsx:26 | >0 formatDurationCompact else "0m" (= formatDurationWithZero)
pluralize | inline | dashboard/_components/DashboardHeader/DashboardHeader.tsx:40 | "thing" / "things on today"
color | inline | dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:53 | categoryColor resolver, light fallback only
keyboard | inline | dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:63 | Enter / Space activates role=button div
color | inline | dashboard/_components/PriorityGoalsCard/PriorityGoalsCard.tsx:80 | gradient color to color-mix 80% transparent
classnames | inline | dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:42 | filter(Boolean).join(" ") instead of clsx
keyboard | inline | dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:61 | Enter / Space activates role=button div
relative-time | inline | dashboard/_components/UncompletedItemRow/UncompletedItemRow.tsx:70 | 0 days "today", else "<n>d"
sort-queues | `sortQueues` | queues/page.tsx:61 | sortOrder asc, createdAt, id (same as sortQueueMembers)
queue-mutation | `handleAddMember` | queues/page.tsx:112 | shared addQueueMember; refusal shows describeCycle banner
queue-mutation | `handleReorderMember` | queues/page.tsx:135 | shared reorderQueueMember; "That order would create a loop:" banner
queue-mutation | `handleRemoveMember` | queues/page.tsx:160 | shared removeQueueMember via updateQueueArray
queue-mutation | `handleCreate` | queues/page.tsx:170 | uuid Queue row "New queue", sortOrder max+1, selects it
queue-mutation | `handleRename` / `handleChangeCategory` / `handleChangeColor` | queues/page.tsx:192 | replace one field on selected queue by id
sort-order-keys | `handleReorderQueue` | queues/page.tsx:219 | array move then dense-int renumber of changed rows
queue-mutation | `handleConfirmDelete` | queues/page.tsx:235 | delete queue, reselect first remaining
count | inline | queues/page.tsx:96 | total members across all queues
category-options | inline | queues/page.tsx:101 | flat Combobox options, "None" first, unsorted, no tree
sort-order-keys | inline | queues/page.tsx:173 | append key = max(sortOrder, -1) + 1
clamp | inline | queues/page.tsx:223 | clamp insertion index to 0..length
pluralize | inline | queues/page.tsx:260 | bare "s" suffix for queue(s), item(s)
color | inline | queues/page.tsx:339 | queue.color ?? category color ?? theme fallback (dark-aware)
filter-planners | inline | queues/_components/AddMemberModal/AddMemberModal.tsx:71 | valid endpoint, not completed, unqueued, no cycle on append
search-match | inline | queues/_components/AddMemberModal/AddMemberModal.tsx:91 | empty: title sort; else matchScore rank; max 30
keyboard | inline | queues/_components/AddMemberModal/AddMemberModal.tsx:110 | arrow keys wrap, Enter picks active row
focus | inline | queues/_components/AddMemberModal/AddMemberModal.tsx:58 | focus input 30 ms after open, reset on close
drag | `TRANSPARENT_DRAG_IMAGE` | queues/_components/QueueRail/QueueRail.tsx:17 | 1x1 transparent GIF drag image, null on server
drag | `handleDrop` | queues/_components/QueueRail/QueueRail.tsx:49 | before/after zone to index in list without source
drag | inline | queues/_components/QueueRail/QueueRail.tsx:98 | pointer Y above half height = "before", else "after"
keyboard | inline | queues/_components/QueueRail/QueueRail.tsx:73 | Enter / Space activates role=button div
drag | `TRANSPARENT_DRAG_IMAGE` | queues/_components/QueueMemberList/QueueMemberList.tsx:36 | byte-identical copy of QueueRail constant
drag | `handleDrop` | queues/_components/QueueMemberList/QueueMemberList.tsx:103 | same as QueueRail, over full member order
drag | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:190 | dragstart/over/leave/drop handlers copied from QueueRail
id-map | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:68 | Map by id for planners, categories, per render
sort-planners | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:77 | sortQueueMembers then map to planners, drop missing
planner-status | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:81 | split active / completed; completed by completion end asc
dom-geometry | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:92 | scroll history panel to bottom on open
format-date | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:152 | date-fns "MMM d", no invalid guard
planner-status | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:174 | unready goal = goal with isReady !== true
category-lookup | inline | queues/_components/QueueMemberList/QueueMemberList.tsx:176 | own category else queue category, with inherited flag
