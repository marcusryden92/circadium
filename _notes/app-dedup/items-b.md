# items-b function inventory

Covers `client/web/app/(protected)/items/[id]/`: `_components/RecurringCompletion`, `_components/SideCards`, `_components/DependencyPickerModal`, `subtasks`, `alerts`, `schedule`, `_hooks`, and the files directly in `items/[id]` (`_constants.ts`, `layout.tsx`, `page.tsx`).

## 1. Inventory

### client/web/app/(protected)/items/[id]/_constants.ts
- Constant `READY_MESSAGE_MS` = 3500: how long a "ready" status message stays visible.
- Constant `SHAKE_DURATION_MS` = 420: length of the shake animation on a rejected action.

### client/web/app/(protected)/items/[id]/layout.tsx, page.tsx
- Re-exports only (`ItemDetailLayout`, `ItemDetailPage`). Nothing to list.

### client/web/app/(protected)/items/[id]/_components/RecurringCompletion/periodLabel.ts
- `formatPeriodLabel`: a `RecurringInstance` period to a label with date-fns `format`. Span is `round((end - start) / MS_PER_DAY)` from shared `TIME_CONSTANTS`; span <= 1 day gives "Mon, Jan 5" (`EEE, MMM d`), longer gives "Jan 5 – Jan 11" (`MMM d`, en dash with spaces) where the end shown is `end - 1 day` because the period end is exclusive. No invalid-date guard.

### client/web/app/(protected)/items/[id]/_components/RecurringCompletion/useOccurrenceCompletion.ts
- `useOccurrenceCompletion(regen)`: hook returning `(plannerId, occurrenceKey, window | null) => void`. Looks up the prior row in `state.occurrenceCompletions.rows`; with a window it dispatches an optimistic `upsertOccurrenceCompletion` (temp id `optimistic-<plannerId>-<occurrenceKey>`, keeps prior id/userId/createdAt), with null it dispatches `removeOccurrenceCompletion`; calls `regen()` immediately. Then persists via `logOccurrenceCompletion` / `unlogOccurrenceCompletion` (`@/lib/api/occurrenceCompletions`) serialized through a `useRef` promise chain (errors of earlier links swallowed), upserts the server row on success, and on failure reverts to the prior row (or removes) and regens again.

### client/web/app/(protected)/items/[id]/_components/RecurringCompletion/RecurringGoalCompletionBar.tsx
- `RecurringGoalCompletionBar`: banner "This goal repeats" with a "Manage completion" button that opens `RecurringCompletionModal` with `initialPeriodKey = null`. Local `open` state only.

### client/web/app/(protected)/items/[id]/_components/RecurringCompletion/RecurringInstances.tsx
- Constant `STATUS_LABEL` (private): `RecurringInstance["status"]` to pill word: completed "Done", missed "Missed", pending "Open", upcoming "Upcoming". Identical copy in `RecurringCompletionModal.tsx:51`.
- `RecurringInstances`: per-period list for a recurring task or goal; tasks toggle and edit completion time inline, goal rows open `RecurringCompletionModal` on that period.
- Inline (line 53): `useMemo` calling shared `buildRecurringInstances({ item, planners, completions, now: new Date(), horizonDays: INSTANCE_HORIZON_DAYS, limit: INSTANCE_MAX_ROWS })`. Identical block in `RecurringCompletionModal.tsx:107`.
- `toggleTask` (in body, line 66): completed instance -> `setCompleted(id, key, null)`; otherwise logs shared `manualCompletionWindow(inst, item.duration, new Date())`.
- `editTaskTime` (in body, line 78): datetime-local string to a completion window: `parseDatetimeLocal` (shared `domain/datetime`) gives the end ISO; empty/invalid un-completes; start = end - `max(1, duration)` minutes (`60_000` literal). Same arithmetic as shared `manualCompletionWindow` minus its clamp of the end to `min(now, period.end)`. Near-identical copy as `editLeafTime` in `RecurringCompletionModal.tsx:150`.
- Inline (line 110): goal status pill text: "Done" when completed, else `"<doneLeaves>/<totalLeaves>"`. Same inline in `RecurringCompletionModal.tsx:218`.

### client/web/app/(protected)/items/[id]/_components/RecurringCompletion/RecurringCompletionModal.tsx
- Constant `STATUS_LABEL` (private): identical to the one in `RecurringInstances.tsx:33` (only `.completed` is read here).
- `buildSubtreeRows` (private): `(planner, rootId)` to `{ node, depth, isLeaf }[]` for a goal's subtree, root excluded. Walks shared `getGoalTree` (depth-first, siblings by `sortOrder`), depth from a parent-id map seeded with root = -1 so the root's children are depth 0; `isLeaf` = next row in the list is not this node's child. Rows without `parentId` are skipped.
- `RecurringCompletionModal`: Radix `Dialog` with periods on the left and the goal tree on the right; leaves toggle / edit logged time for the selected period, parents show a rollup.
- Inline (line 107): the same `buildRecurringInstances` `useMemo` as `RecurringInstances.tsx:53`.
- Inline (line 121): resets `selectedKey` to `initialPeriodKey` whenever `open` becomes true; `effectiveKey` falls back to the first instance.
- `loggedFor` (in body, line 133): shared `isLeafLoggedForPeriod(rows, leafId, selected.key)` or null with no selection.
- `toggleLeaf` (in body, line 136): un-logs if logged, else logs shared `manualCompletionWindow(selected, leaf.duration, new Date())`. Same shape as `toggleTask` in `RecurringInstances.tsx:66` but keyed by leaf.
- `editLeafTime` (in body, line 150): same datetime-local to window arithmetic as `editTaskTime` (`RecurringInstances.tsx:78`), keyed by leaf and selected period.
- `rollupFor` (in body, line 166): `"<done>/<total>"` over shared `getTreeBottomLayer(planner, nodeId)` leaves counted by `loggedFor`; empty string with no selection.
- Inline (line 240): tree indent `depth * 18` px.
- Inline (line 243): `node.title || "Untitled"` fallback title.

### client/web/app/(protected)/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx
- `DependencyPickerModal`: searchable picker for a prerequisite of `anchor`; Radix `Dialog` on desktop, `BottomSheet` on mobile (`useIsMobile`), same `content` in both. Rows show `TypeBadge`, title, ancestor crumbs and a blocked reason.
- Inline (line 78): on open, focuses the input after `setTimeout(..., 30)`; on close resets query and active index. Same 30 ms focus pattern in `queues/_components/AddMemberModal/AddMemberModal.tsx:60` and `components/ui/shell/SearchPalette/SearchPalette.tsx:100`.
- Inline (line 94, `candidates` memo): cycle and same-goal analysis. Builds `byId`; anchor root via shared `getRootParentId` (falls back to the anchor id); contracts shared `collectValidationEdges(queues, dependencies, planner)` with `detourComponentMap` / `contractPrecedenceEdges`; builds an adjacency `Map<fromId, toId[]>` (inline, line 105) and does an iterative DFS reachability set (inline, line 114) from the contracted `subtreeBoundaryLeaves(anchor).firstLeafId`. Candidates = all planners except the anchor, ids in `linkedIds`, completed ones (`plannerIsCompleted`) and invalid endpoints (`isValidDependencyEndpoint`). Each gets `blockedReason`: "same-goal" when its root equals the anchor's root, else "loop" when its contracted `lastLeafId` is reachable, else null. Sorted unblocked first, then by title `localeCompare` ("" for missing).
- `crumbsFor` (in body, line 125): planner to its ancestor titles root-first joined with " › " (titles fall back to "Untitled"), excluding the planner itself; "" for a root. Cycle-guarded with a seen set; stops at a missing parent.
- Inline (line 168, `visible` memo): search ranking with `@/utils/matchScore`: empty query gives the first 40 candidates in candidate order; otherwise score = `max(matchScore(title), matchScore(crumbs) - 10)`, keep score > 0, sort score descending, cap 40. Same map-score-filter-sort-slice shape as `SearchPalette.tsx:116` (cap `MAX_PER_GROUP`) and `AddMemberModal.tsx:98` (cap 30), neither of which scores a secondary field with a penalty.
- `pick` (in body, line 187): ignores blocked rows, else `onPick(id)` then `onClose()`.
- `onKeyDown` (in body, line 193): ArrowDown / ArrowUp move `activeIndex` with wrap-around over pickable rows (no-op when empty, `preventDefault`), Enter picks the active row. Same wrap formula `(i + 1) % n` / `(i - 1 + n) % n` as `SearchPalette.tsx:203` and `AddMemberModal.tsx:111`.
- `reasonText` (in body, line 210): "same-goal" -> "same goal — order is set by the list", "loop" -> "would create a loop".
- Inline (line 256): hover maps a row to its index among pickable rows and sets it active; blocked rows ignored.
- Inline (line 268): `row.planner.title || "Untitled"`.
- Inline (line 311): visually hidden `Dialog.Title` via inline `position: absolute; left: -10000`.

### client/web/app/(protected)/items/[id]/_components/SideCards/SideCards.tsx
- `NextOnCalendarCard`: card "Next on calendar" with a "View calendar →" link; shows the next calendar event for the item or "Not scheduled yet.".
- Inline (line 77, `next` memo): next upcoming event: calendar events whose `plannerIdFromEventId(e.id)` (shared `domain/planRecurrence`) equals the item id, or, for a goal, whose `extendedProps.parentId` equals the item id (direct children only, not the whole subtree); start >= `Date.now()`; sorted by start ascending; first. Near-duplicate of shared `getNextScheduledForGoal` (see section 2).
- Inline (line 106): event start to "Mon · 14:05" with two date-fns `format` calls (`EEE`, `HH:mm`).
- Inline (line 111): event duration label as raw minutes plus "m" ("90m", never "1h 30m") from engine `dateTimeService.getDuration(start, end)`.
- `ConnectionsCard`: card row "Connections" with a count that opens a dialog (Radix `Dialog` desktop, `BottomSheet` mobile) listing queue membership, "Depends on" (with add picker and remove buttons), "Required by", and "Linked into" hosts. Returns null when the item cannot have dependencies, is in no queue and has no hosts.
- Inline (line 138): `plannerById` id map `new Map(planner.map(p => [p.id, p]))`.
- Inline (line 143, `hosts` memo): detour hosts for a top-level item: planners with `linkedItemId === item.id` (placeholders), each mapped to its root via shared `getRootParentId` and then `planner.find`; drops ones with no host; [] when the item has a parent.
- Inline (line 162, `dependsOn` memo): dependency edges with `successorId === item.id` joined to the predecessor planner through `plannerById`, dropping edges whose planner is missing.
- Inline (line 181, `requiredBy` memo): the mirror: edges with `predecessorId === item.id` joined to the successor.
- Inline (line 198, `linkedIds` memo): set of ids linked to the item in either direction.
- `handleAdd` (in body, line 209): null id is a no-op. Commit-time check with shared `wouldCreateCycleAddingNodeDependency(planner, queues, dependencies, predecessorId, item.id)`: "same-root" sets error "Same goal — order is set by the list."; any other refusal sets "That link would create a loop: <describeCycle(...)>". Else appends a new `PlannerDependency` (`uuidv4()` id, userId, createdAt = updatedAt = now ISO) through `updateDependencyArray` unless the same predecessor/successor pair already exists, with history label `historyMessages.dependency.add(<predecessor title>)`. Same append block as `graph/page.tsx:309` (see section 2).
- `handleRemove` (in body, line 256): clears error; filters the edge out by id via `updateDependencyArray` with `historyMessages.dependency.remove(<predecessor title>)`, the title found by two nested `find`s. Identical to `graph/page.tsx:333` `handleRemoveDependency` and `ItemDetailLayout.tsx:431` `disconnectDependency`.
- Inline (line 272): `canHaveDependencies` from shared `isValidDependencyEndpoint(plannerById, item.id)`.
- Inline (line 279): connections count = queue (0/1) + dependsOn + requiredBy + hosts.
- Inline (lines 289, 318, 343, 362): title fallbacks "Untitled queue" / "Untitled"; aria label uses `title || "item"`.
- `NestIntoGoalCard`: "Nest under a goal…" row opening a `ConfirmModal` with `GoalPickerList` and the loss manifest from shared `buildDemoteLossManifest`; confirming runs shared `demoteRootIntoGoal`, shows its error or commits via `updatePlannerArray` with `historyMessages.item.demote(itemTitle, targetTitle ?? "goal")` and routes to `/items/<target>/subtasks`. Renders nothing unless the item is top-level, triaged and not a plan, and at least one target exists.
- Inline (line 448, `targetGoals` memo): top-level (`parentId == null`), triaged goals except the item itself, sorted by title `localeCompare` (missing title as ""). Identical to `capture/page.tsx:206` `targetGoals`.
- Inline (line 472): `dropsAnything` = manifest has a queue title or inbound host titles.
- Inline (line 541-560): manifest prose with `@/utils/joinList` `joinQuoted`; inline pluralization `wait` + "s" when `requiredByTitles.length === 1`.

### client/web/app/(protected)/items/[id]/_hooks/useItemHandlers.ts
- Constant `FIELD_LABELS` (private): `keyof Planner` to plain words for undo labels: starts "start time", deadline, duration, priority, plannerType "type", recurrence "repeat rule", recurrenceExceptions "occurrence exceptions", allowedTimes "allowed times", earliestStartDate "earliest start", maxMinutesPerDay "daily limit", splitting "splitting", notes, useParentLocation "location inheritance", completedStartTime / completedEndTime "completion time". Overlaps `FIELD_LABELS` in `components/draft/JsonTreeView/JsonTreeView.tsx:273` (see section 2).
- Type `UpdatePlannerArrayFn`: `(planner[] | updater, label) => void`.
- `useItemHandlers(item, planner, updatePlannerArray, updateAll, categoryHasLocation = false, categories = [])`: hook bundling the item-detail field edits. Holds `showDeleteConfirm`, `showResetLocationsConfirm` and `locationOverrideEnabled` (initial `!categoryHasLocation || !item.useParentLocation`). Every handler is a no-op with no item.
  - `handleSaveTitle`: trims; empty title is a no-op; patches `title` + `updatedAt` on the item row; label `historyMessages.item.rename`.
  - `handleDelete`: shared `deleteGoal({ updateAll, taskId, title })` then `router.push("/items")`.
  - `handleToggleReady`: shared `toggleGoalIsReady` with `historyMessages.item.ready(title, !isReady)`.
  - `handleUpdateField(field, value)`: patches one field + `updatedAt` on the item row; label `historyMessages.item.field(FIELD_LABELS[field] ?? field, title)`.
  - `handleColorChange(color)`: sets `color` + `updatedAt` on every id in shared `getTaskTreeIds(planner, item.id)`. Near-duplicate of shared `setColorOnSubtrees` (see section 2).
  - `handleDateChange(date)`: plans write `starts`, others write `deadline`, as ISO or null, through `handleUpdateField`.
  - `handleCategoryChange(categoryId)`: whether the new category has a location by `categories.find(...).locationId`; shared `assignCategoryToSubtrees(prev, [item.id], categoryId, hasLocation)`; then `updateAll()`.
  - `handleLocationChange(locationId)`: sets `locationId`, `useParentLocation: false`, `updatedAt` on the item row.
  - `handleToggleLocationOverride`: no-op unless the category has a location; flips the override flag and writes `useParentLocation = !override`.
  - `confirmResetSubgoalLocations`: sets `useParentLocation: true` on every id in shared `getGoalTree(planner, item.id)` (uses `Array.includes` on an id array; does not touch `updatedAt`); closes the confirm and turns the override off.
- Inline (lines 59, 94, 113, 172, 203): the "map the planner array, patch the row(s) whose id matches, stamp `updatedAt: new Date().toISOString()`" pattern, repeated five times here and again in `subtasks/_components/EditDrawer/EditDrawer.tsx` (see section 3).

### client/web/app/(protected)/items/[id]/alerts/page.tsx
- `ItemAlertsPage`: the item's engine messages as console cards (active, then a static "Dismissed (n)" label and the dismissed cards, always shown), with a "last run · <formatLastRun>" header and "<fail> fail · <warn> warn · <placed> placed" summary. Messages come from `@/hooks/useRenderEngineMessage` filtered by `item.id`; dismiss / restore dispatch `dismissEngineMessage` / `undismissEngineMessage`.
- Inline (line 86): `failCount` / `warnCount` = rendered messages with tone "fail" / "warn". Identical to `calendar/page.tsx:148`.
- Inline (line 93, `placedCount` memo): count of calendar events with `extendedProps.eventType === "planner"`. Identical to `calendar/page.tsx:130`, including that it counts every placed item in the calendar, not just this item's.
- `renderCard` (in body, line 100): `ConsoleMessage` to a card: border `color-mix(in srgb, <toneColor> 60%, transparent)`, optional drill link, dismiss or restore button, tag pill colored with `toneColor`, title, body as a bullet list when it has more than one line else one div. Copy of `renderCard` in `calendar/_components/EngineConsole.tsx:79` minus the go-to-date button; the header block (line 169) copies `EngineConsole.tsx:157`; the dismissed list differs (always shown here, a toggle there). Even the class names are the same, from a separate `page.css` (see section 2).

### client/web/app/(protected)/items/[id]/schedule/page.tsx
- `ItemSchedulePage`: the item's calendar blocks split into "Upcoming" and a collapsed "Past" section, grouped by day; a flexibly recurring item (`plannerHasFlexibleRecurrence`) shows `RecurringInstances` instead.
- Inline (line 38, `treeIds` memo): a goal's ids from shared `getTaskTreeIds`, else just the item id.
- Inline (line 43, `itemEvents` memo): calendar events whose `plannerIdFromEventId(e.id)` is in the tree, or whose `extendedProps.parentId` is in the tree; sorted by start ascending. Same predicate shape as `SideCards.tsx:80` `NextOnCalendarCard` but over the whole subtree (see section 3).
- Inline (line 56): split into upcoming (end >= now) and past (end < now), keeping order.
- Inline (line 67): day buckets via `@/utils/calendarUtils` `bucketEventsByDay`; past buckets from the reversed past list (most recent day first).
- Inline (line 76): `isGoalWithSubtasks` = goal with tree size > 1 (row shows the event title, else the item title).
- `renderBucket` (in body, line 84): day header "Mon, Jan 5" (date-fns `EEE, MMM d`) plus `relativeDayLabel` ("Today", "In 3d", or nothing); each row "14:05 — 15:00" (two date-fns `HH:mm` with an em dash) and a duration from `formatDurationCompact(dateTimeService.getDuration(start, end))` ("1h 30m", em dash for zero).
- Inline (line 147): pluralizes "Show <n> past event(s)" with `n === 1 ? "" : "s"`.

### client/web/app/(protected)/items/[id]/subtasks/page.tsx
- `ItemSubtasksPage`: a goal's subtask tree (`TaskList` inside `RootTaskListWrapper`, plus `AddSubtask`) with the subtask `EditDrawer` in a side slot on desktop or a `BottomSheet` on mobile; shows `RecurringGoalCompletionBar` for a flexibly recurring goal; non-goals get an empty disabled card.
- Inline (line 43): `?focus=<id>` deep link: once the calendar is loaded, focuses that subtask if it is not the item and its root (`getRootParentId`) is the item, then strips the query with `router.replace(pathname, { scroll: false })`.

### client/web/app/(protected)/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx
- `EditDrawer`: side drawer (or sheet content) editing the focused subtask from `useDraggableContext().focusedTask`: title, duration, splitting, earliest start / deadline, location, detour link, notes, completion (with split-chunk progress), and footer actions (duplicate, promote, delete). Returns null with no focused task. About 750 lines, almost all handlers in the body.
- Inline (line 113): `task` = `planner.find(p => p.id === focusedTask)`.
- Inline (line 118): `isLeaf` = shared `getSubtasksById(planner, task.id).length === 0`.
- Inline (line 124, `completionLocked` memo): root via shared `getRootParentId`, then `planner.find`; locked when the root is not `isReady`; false with no root. Comment says it mirrors `TaskItem.tsx`.
- Inline (line 135, `rootIsRecurring` memo): same root lookup, then shared `plannerHasFlexibleRecurrence(root)`. Lines 126-128 and 137-138 repeat the "root planner row of an item" lookup (see section 3).
- Inline (line 145, `linkTargets` memo): detour-link Combobox options: planners passing shared `isValidPrecedenceEndpoint`, not the task's own root, not `plannerIsCompleted`; sorted by title `localeCompare`; each checked with shared `canLinkAsDetour(planner, taskId, targetId, queues, dependencies).ok`; blocked ones go in a `Set` and get the label "<title> — would create a loop"; titles fall back to "Untitled"; `searchLabel` = raw title.
- Inline (line 188, 192): resets the title draft when the task id or title changes; clears the notes draft on task change.
- Inline (line 199): window `keydown` listener: Escape closes the drawer unless `e.defaultPrevented` (yields to an open Radix dialog).
- Inline (line 210): focuses and selects the title input when the title equals `NEW_SUBTASK_TITLE` (`components/tasks/task-item-subcomponents/TaskHeader`).
- Inline (line 217): `useFlashBoolean(SHAKE_DURATION_MS)` from `@/hooks/useFlashAnimation` for the locked-completion shake.
- Inline (line 226): effective category = `categories.find(c => c.id === getEffectiveCategoryId(planner, task.id))`; progress color = its color or `vars.accent.primary`.
- Inline (line 231): `linkedTarget` = `planner.find` by `task.linkedItemId`.
- `setLinkedItem` (in body, line 236): refuses a blocked target; patches `linkedItemId` + `updatedAt`; label `historyMessages.item.link(title, targetTitle ?? "item")` or `historyMessages.item.unlink(title)`.
- `commitTitle` (in body, line 258): trims; empty or unchanged is a no-op; patches `title` + `updatedAt`; label `historyMessages.item.rename`. Same as `useItemHandlers.handleSaveTitle` (`_hooks/useItemHandlers.ts:54`) plus the unchanged-title guard.
- `commitNotes` (in body, line 272): no-op while the draft is null; whitespace-only notes become null (the untrimmed draft is stored otherwise); patches `notes` + `updatedAt`; label `historyMessages.item.field("notes", title)`; clears the draft.
- `onTitleKey` (in body, line 287): Enter blurs (commits on blur); Escape restores the title and blurs.
- `setDuration` (in body, line 297): patches `duration` + `updatedAt`; label `historyMessages.item.duration(title, minutes)`.
- `applySplitting` (in body, line 309): patches `splitting` with shared `serializeTaskSplitting(next)` or null, + `updatedAt`; label `historyMessages.item.field("splitting", title)`.
- `commitSplitCompleted` (in body, line 325): per-row shared `setSplitCompletedMinutes(p, minutes, now)`; skips the row when the returned segments equal the current ones; else patches `completedSegments` + `updatedAt`; label `historyMessages.item.field("completed minutes", title)`.
- `setDeadline` (in body, line 343) and `onDateInput` (line 359): datetime-local string through shared `parseDatetimeLocal(value) || null`, patches `deadline` + `updatedAt`; label `field("deadline")`.
- `onEarliestStartInput` (in body, line 362): same for `earliestStartDate`; label `field("earliest start")`.
- `onLocationChange` (in body, line 379): patches `locationId` only: no `updatedAt` stamp and no `useParentLocation: false`, unlike `useItemHandlers.handleLocationChange` (`_hooks/useItemHandlers.ts:167`), which clears inheritance so the engine honors the pick (see section 3).
- Inline (line 386-387): deadline and completed end to datetime-local strings with shared `formatDatetimeLocal`.
- `onCompletedAtChange` (in body, line 389): locked -> `flashShake()`; else shared `setSubtaskCompletedAt(prev, id, parseDatetimeLocal(value) || null)`; label `field("completion time")`.
- `toggleCompletion` (in body, line 401): locked -> shake; else shared `toggleSubtaskCompletion`; label `historyMessages.item.complete` / `uncomplete` by current `completedEndTime`.
- Inline (line 416): location Combobox options: a null "Anywhere" `Caption` first, then every location as a `MapPin` icon plus name (inline flex style, gap `space["2"]`). Locations are not sorted.
- Inline (line 435): `currentLocation` = `locations.find` by `task.locationId`.
- `handleDelete` (in body, line 437): shared `deleteGoal({ updateAll, taskId, title })`, closes the confirm and the drawer (no navigation, unlike `useItemHandlers.handleDelete`).
- `handleDuplicate` (in body, line 443): shared `duplicateSubtree({ planner, taskId })`; commits `newPlanner` with `historyMessages.item.duplicate`; focuses the new root.
- `handlePromote` (in body, line 455): shared `promoteSubtree(planner, id)`; non-array result (error) is silently ignored after closing the confirm; else commits with `historyMessages.item.promote`, closes the drawer and routes to `/items/<id>`.
- Inline (line 497, 509): inline style objects for the linked-item row (`display: flex`, `gap: space["2"]`, `fontWeight: 500`); linked title falls back to "Untitled".
- Inline (line 545, 555): split completion labels "<done> of <duration> done" via `formatDurationWithZero` ("0m", "1h 30m"); `task.duration ?? 0`.
- Inline (line 560): progress bar max = `max(task.duration ?? 0, 1)` (guards divide-by-zero).
- Inline (line 581, 595): repeated tooltip string "Mark the goal ready before completing subtasks" (three times: lines 543, 583, 597).
- Inline (line 631): splitting switch: on -> `DEFAULT_SPLITTING_SETTINGS` (`components/tasks/SplittingFields`), off -> null.
- Inline (line 681): Combobox `renderValue`: current location as `MapPin` plus name, else "Anywhere" `Caption`.
- Inline (line 784): promote body picks "task" for a leaf, "goal" otherwise, and names the effective category it adopts.

## 2. Duplicates of existing helpers

Against web/utils, web/hooks, web/components and client/shared/src:

1. `SideCards/SideCards.tsx:77` (`NextOnCalendarCard` `next` memo) vs shared `getNextScheduledForGoal` (`client/shared/src/domain/plannerStatus.ts:151`). Same job (earliest event at or after now), different matching. Shared: the goal's whole subtree (`getTaskTreeIds`), only events with `extendedProps.eventType === planner`, matched on the raw `event.id`. Inline: the item itself via `plannerIdFromEventId` (so recurring composite ids match), plus, for a goal, only direct children by `extendedProps.parentId`; no event-type filter; runs for non-goals too. Grandchildren of a goal are missed inline but found by shared.
2. `SideCards/SideCards.tsx:111`: the duration is raw minutes plus "m" ("90m") from `dateTimeService.getDuration`, where `formatDurationWithZero` / `formatDurationCompact` (`client/web/utils/timeFormatting.ts`) give "1h 30m". `schedule/page.tsx:104` uses `formatDurationCompact` for the same event-duration label, so the two item tabs disagree.
3. `_hooks/useItemHandlers.ts:105` (`handleColorChange`) vs shared `setColorOnSubtrees(planner, [item.id], color)` (`client/shared/src/domain/plannerBulkActions.ts:57`). Same subtree (`getTaskTreeIds`). Differences: shared skips rows already at that color (no `updatedAt` bump, so no spurious change) and stamps one `now`; the hook computes the tree from the render-time `planner`, not from `prev`, and stamps every row with a fresh `new Date()`. Could call shared directly.
4. `RecurringCompletion/RecurringInstances.tsx:78` (`editTaskTime`) and `RecurringCompletionModal.tsx:150` (`editLeafTime`) vs shared `manualCompletionWindow` (`client/shared/src/domain/recurringInstances.ts:149`). The arithmetic is the same (`start = end - max(1, duration) * 60_000`, ISO strings), but the end is the user-picked time instead of `min(now, period.end)`. Shared could take an optional explicit end, or a sibling `completionWindowEndingAt(endIso, duration)` could cover both.
5. `subtasks/_components/EditDrawer/EditDrawer.tsx:124` (`completionLocked`) and `:135` (`rootIsRecurring`) vs `client/web/components/tasks/TaskItem.tsx:59-67`. Identical: root via `getRootParentId` then `planner.find`; locked = `!root.isReady`; recurring = `plannerHasFlexibleRecurrence(root)`; false with no root. The EditDrawer comment says it mirrors TaskItem. Candidate shared helpers: `getRootItem(planner, id)` and `isSubtaskCompletionLocked(planner, id)`.
6. `subtasks/_components/EditDrawer/EditDrawer.tsx:416` (location options) vs `client/web/components/events/PopoverLocationPicker/PopoverLocationPicker.tsx:46`. Same list (null "Anywhere" `Caption`, then each location as `MapPin` size 12 plus name, unsorted). Differences: PopoverLocationPicker memoizes and uses the `optionLabel` class, EditDrawer uses an inline style (`gap: space["2"]`) and rebuilds each render. Also identical to `items/[id]/_components/IdentityCard/LocationSection/LocationSection.tsx:38` (other worker's chunk; inline style, memoized). Three copies; one `locationComboboxOptions(locations)` builder, or a shared location Combobox, would cover all three.
7. `_hooks/useItemHandlers.ts:20` (`FIELD_LABELS`) vs the private `FIELD_LABELS` in `client/web/components/draft/JsonTreeView/JsonTreeView.tsx:273`. Shared keys agree (plannerType "type", maxMinutesPerDay "daily limit", recurrence "repeat rule", earliestStartDate "earliest start", allowedTimes "allowed times", starts "start time") except `splitting`: "splitting" here, "chunking" there. Each has keys the other lacks (here: deadline, duration, priority, recurrenceExceptions, notes, useParentLocation, completed*Time; there: isReady, categoryId, locationId, completed, linkedItemId). One planner-field label map could serve both; the `splitting` wording needs a decision.
8. `DependencyPickerModal/DependencyPickerModal.tsx:193` (`onKeyDown` wrap-around list navigation) vs `client/web/components/ui/shell/SearchPalette/SearchPalette.tsx:203`: same `(i + 1) % n` / `(i - 1 + n) % n` with `preventDefault`. The picker also guards empty lists and handles Enter. Also in `queues/_components/AddMemberModal/AddMemberModal.tsx:111` (other chunk). A `useListKeyboardNav(count, onPick)` hook would cover all three.
9. `DependencyPickerModal/DependencyPickerModal.tsx:168` (`visible` ranking) vs `SearchPalette.tsx:116` and `queues/_components/AddMemberModal/AddMemberModal.tsx:98`: the same `matchScore` map, filter > 0, sort descending, slice pipeline. Differences: the picker scores a second field (crumbs) at -10 and caps at 40, AddMemberModal caps at 30, SearchPalette caps per group and weights addresses x0.7. A generic `rankByMatch(rows, query, scorers, limit)` in `client/web/utils/matchScore.ts` would fit.
10. `DependencyPickerModal/DependencyPickerModal.tsx:78`: focusing the input with `setTimeout(() => inputRef.current?.focus(), 30)` on open is the same as `SearchPalette.tsx:100` and `AddMemberModal.tsx:60`.

Against other app routes (not existing helpers, but exact copies outside this chunk):

11. `SideCards/SideCards.tsx:256` (`handleRemove`): identical to `graph/page.tsx:333` (`handleRemoveDependency`) and `items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx:431` (`disconnectDependency`): filter the edge out by id, history label `historyMessages.dependency.remove(<predecessor title>)` found with two nested `find`s. Three copies; a shared `removeDependencyEdge(prev, edgeId)` plus a label helper, or a `useDependencyActions` hook, would cover them.
12. `SideCards/SideCards.tsx:230-253` (`handleAdd` append): identical to `graph/page.tsx:309-331`: skip if the pair exists, else append `{ id: uuidv4(), predecessorId, successorId, userId, createdAt = updatedAt = now }` with `historyMessages.dependency.add(<predecessor title>)`. The checks before it differ: SideCards uses `wouldCreateCycleAddingNodeDependency(planner, queues, dependencies, pred, succ)` and has a "same-root" message; graph uses `wouldCreateCycleAddingDependency(queues, dependencies, pred, succ, planner)` with no same-root branch. The loop message text is identical.
13. `SideCards/SideCards.tsx:448` (`targetGoals`): identical to `capture/page.tsx:206` (`targetGoals`): top-level, triaged goals other than the current item, sorted by title `localeCompare`. `library/page.tsx:407` (`nestTargets`) is close but also drops completed goals and excludes a set of ids.
14. `alerts/page.tsx:100` (`renderCard`) and its header (line 169): a copy of `calendar/_components/EngineConsole.tsx:79` / `:157`, minus the go-to-date button and with the dismissed list always open instead of toggled. `failCount` / `warnCount` (line 86) and `placedCount` (line 93) are identical to `calendar/page.tsx:148` / `:130`. An exported `EngineMessageCard` component and an `engineSummaryCounts(messages, calendarEvents)` helper would remove both copies. Note `placedCount` on the item alerts tab counts every placed planner event in the calendar, not just this item's.

## 3. Duplicates within the chunk

1. `STATUS_LABEL` map: `RecurringCompletion/RecurringInstances.tsx:33` and `RecurringCompletion/RecurringCompletionModal.tsx:51`, identical. Home: export from `RecurringCompletion/periodLabel.ts` (rename to `labels.ts`) next to `formatPeriodLabel`; or `client/shared/src/domain/recurringInstances.ts` if mobile will show the same words.
2. `buildRecurringInstances` call with the instance constants and `now: new Date()`: `RecurringInstances.tsx:53` and `RecurringCompletionModal.tsx:107`, identical apart from the item variable. Home: a `useRecurringInstances(item)` hook in `RecurringCompletion/` that also reads `occurrenceCompletions.rows` and `usePlanner()`, which both files also repeat.
3. Completion edit from a datetime-local value: `editTaskTime` (`RecurringInstances.tsx:78`) and `editLeafTime` (`RecurringCompletionModal.tsx:150`), identical apart from the id and period source. `toggleTask` (`:66`) and `toggleLeaf` (`:136`) differ only in how they detect "already logged" (instance status vs `isLeafLoggedForPeriod`). Home: return `toggle` and `editTime` from `useOccurrenceCompletion`, or add a shared window helper (see section 2 item 4).
4. Goal period pill text (`"Done"` or `"<doneLeaves>/<totalLeaves>"`): `RecurringInstances.tsx:110` and `RecurringCompletionModal.tsx:218`, identical. Home: a `periodPillText(inst)` helper next to `formatPeriodLabel`.
5. Events belonging to an item: `SideCards/SideCards.tsx:80` (`NextOnCalendarCard`) and `schedule/page.tsx:43`. Both match `plannerIdFromEventId(e.id)` and `extendedProps.parentId`. SideCards checks the item id, plus direct children for a goal; schedule checks the whole `getTaskTreeIds` subtree for a goal and the parentId against the whole tree. Both sort by start ascending, but SideCards filters on start >= now and schedule splits on end >= now. So for a goal with grandchildren, the "Next on calendar" card can miss a block the Schedule tab lists as upcoming. Home: `client/web/utils/calendarUtils.ts` `eventsForItem(calendar, planner, item)` (sorted), and the card takes the first upcoming one.
6. Patch one planner row with a field and an `updatedAt` stamp (`prev.map(p => p.id === id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)`): `_hooks/useItemHandlers.ts:59, 94, 172` and `EditDrawer.tsx:240, 263, 278, 301, 313, 347, 368`, plus the no-stamp variant at `EditDrawer.tsx:381`. Ten copies in the chunk. Home: `client/shared/src/domain` `patchPlanner(prev, id, patch, now?)`. `useItemHandlers.handleUpdateField` already does this generically; EditDrawer could take the same hook.
7. Rename with trim: `useItemHandlers.handleSaveTitle` (`_hooks/useItemHandlers.ts:54`) and `EditDrawer.commitTitle` (`EditDrawer.tsx:258`). Same patch and `historyMessages.item.rename`; EditDrawer also skips an unchanged title.
8. Location change: `useItemHandlers.handleLocationChange` (`_hooks/useItemHandlers.ts:167`) sets `useParentLocation: false` and stamps `updatedAt`; `EditDrawer.onLocationChange` (`EditDrawer.tsx:379`) does neither. By the hook's own comment, an explicit pick that leaves `useParentLocation` true is ignored by the engine, so the drawer's version may be a bug, not just a copy. Home: one `setPlannerLocation(prev, id, locationId)` in shared.
9. Delete: `useItemHandlers.handleDelete` (`:74`) and `EditDrawer.handleDelete` (`:437`) both call `deleteGoal({ updateAll, taskId, title })`; the hook then routes to `/items`, the drawer closes itself. Thin wrappers; no move needed.
10. Root planner row of an item (`getRootParentId` then `planner.find`): `EditDrawer.tsx:126`, `:137`, and the same id used at `:152`; `SideCards.tsx:148` (`hosts`) does it per placeholder. Home: shared `getRootItem(planner, id)` in `client/shared/src/domain/goalPageHandlers.ts` (see section 2 item 5 for the `TaskItem.tsx` copy).
11. Id map `new Map(planner.map(p => [p.id, p]))`: `SideCards.tsx:138` and `DependencyPickerModal.tsx:96`. Trivial; listed for the cross-worker comparison only.
12. Top-level detour or dependency candidate lists sorted by title: `DependencyPickerModal.tsx:139` (dependency candidates, blocked last then title) and `EditDrawer.tsx:154` (detour link targets, title only, blocked annotated). Different eligibility rules (`isValidDependencyEndpoint` vs `isValidPrecedenceEndpoint`, cycle checks via reachability vs `canLinkAsDetour`); not a merge candidate, but both inline "title || Untitled" and the "would create a loop" wording.
13. `"Mark incomplete" / "Mark complete"` checkbox aria labels and the 14 px `Check` checkbox button: `RecurringInstances.tsx:134`, `RecurringCompletionModal.tsx:258`, `EditDrawer.tsx:570` (12 px). A small `CompletionCheckbox` component in `items/[id]/_components` would cover them.

## 4. Bloat marks

1. `client/web/app/(protected)/items/[id]/subtasks/_components/EditDrawer/EditDrawer.tsx`, 821 lines. Fifteen handlers and five memos in one body, ten of them the same planner-row patch. Move to a sibling `EditDrawer.ts` (or `_hooks/useSubtaskEditor.ts`): `linkTargets` (line 145), `completionLocked` / `rootIsRecurring` (124, 135), and the patch handlers `setLinkedItem`, `commitTitle`, `commitNotes`, `setDuration`, `applySplitting`, `commitSplitCompleted`, `setDeadline`, `onEarliestStartInput`, `onLocationChange`, `onCompletedAtChange`, `toggleCompletion`, `handleDuplicate`, `handlePromote`. Most collapse into a generic `patch(field, value, label)` like `useItemHandlers.handleUpdateField`. The JSX could also split into section components (completion, scheduling, connections, notes, footer confirms). Clear gain.
2. `client/web/app/(protected)/items/[id]/_components/SideCards/SideCards.tsx`, 582 lines, three unrelated exported cards in one file. Split into `NextOnCalendarCard/`, `ConnectionsCard/`, `NestIntoGoalCard/` folders. Move `ConnectionsCard`'s `hosts` / `dependsOn` / `requiredBy` / `linkedIds` memos and `handleAdd` / `handleRemove` into a sibling `ConnectionsCard.ts` hook (`useItemConnections`), since the add/remove logic is also copied in `graph/page.tsx` and `ItemDetailLayout.tsx`. Clear gain.
3. `client/web/app/(protected)/items/[id]/_components/DependencyPickerModal/DependencyPickerModal.tsx`, 318 lines. The `candidates` memo (lines 94-166: adjacency build, DFS reachability, `crumbsFor`, eligibility, sort) is pure domain logic with no React dependency. Move it to a sibling `DependencyPickerModal.ts` as `buildDependencyCandidates(anchor, planner, queues, dependencies, linkedIds)`, or into `client/shared/src/domain/precedence/` since the reachability check is engine-graph logic mobile will need. Moderate gain.
4. `RecurringCompletion/RecurringCompletionModal.tsx` (286 lines) and `RecurringInstances.tsx` (164 lines): not bloated on their own, but the shared parts (section 3 items 1-4) belong in a `RecurringCompletion/recurringCompletion.ts` beside `periodLabel.ts`. Small gain; do it with the section 3 dedup, not as its own move.

No mark for `alerts/page.tsx`, `schedule/page.tsx`, `subtasks/page.tsx`, `_hooks/useItemHandlers.ts` (already extracted, single purpose) or the `RecurringCompletion` helper files.

## 5. Compare index

topic | name | file:line | behavior
--- | --- | --- | ---
ui-timing | `READY_MESSAGE_MS` | items/[id]/_constants.ts:1 | 3500 ms ready-message visibility
ui-timing | `SHAKE_DURATION_MS` | items/[id]/_constants.ts:3 | 420 ms shake animation length
format-date | `formatPeriodLabel` | RecurringCompletion/periodLabel.ts:8 | period to "Mon, Jan 5" or "Jan 5 – Jan 11", exclusive end
recurrence | `useOccurrenceCompletion` | RecurringCompletion/useOccurrenceCompletion.ts:20 | optimistic log/unlog completion, serialized writes, revert on failure
recurrence | `STATUS_LABEL` | RecurringCompletion/RecurringInstances.tsx:33 | instance status to Done/Missed/Open/Upcoming
recurrence | inline | RecurringCompletion/RecurringInstances.tsx:53 | buildRecurringInstances with horizon and row-limit constants
recurrence | `toggleTask` | RecurringCompletion/RecurringInstances.tsx:66 | toggle period completion with manualCompletionWindow
recurrence | `editTaskTime` | RecurringCompletion/RecurringInstances.tsx:78 | datetime-local end to window, start = end - max(1,duration)
recurrence | inline | RecurringCompletion/RecurringInstances.tsx:110 | goal pill "Done" or "done/total" leaves
recurrence | `STATUS_LABEL` | RecurringCompletion/RecurringCompletionModal.tsx:51 | identical status-to-word map
category-tree | `buildSubtreeRows` | RecurringCompletion/RecurringCompletionModal.tsx:67 | goal subtree to rows with depth and isLeaf, root excluded
recurrence | inline | RecurringCompletion/RecurringCompletionModal.tsx:107 | same buildRecurringInstances memo
recurrence | `loggedFor` | RecurringCompletion/RecurringCompletionModal.tsx:133 | leaf completion row for selected period, else null
recurrence | `toggleLeaf` | RecurringCompletion/RecurringCompletionModal.tsx:136 | toggle leaf completion for selected period
recurrence | `editLeafTime` | RecurringCompletion/RecurringCompletionModal.tsx:150 | same datetime-local to completion window arithmetic
recurrence | `rollupFor` | RecurringCompletion/RecurringCompletionModal.tsx:166 | "done/total" logged leaves under a node
layout-math | inline | RecurringCompletion/RecurringCompletionModal.tsx:240 | tree indent depth * 18 px
focus | inline | DependencyPickerModal/DependencyPickerModal.tsx:78 | focus input 30 ms after open, reset on close
dependency-graph | inline | DependencyPickerModal/DependencyPickerModal.tsx:105 | edges to adjacency map fromId -> toId[]
dependency-graph | inline | DependencyPickerModal/DependencyPickerModal.tsx:114 | iterative DFS reachability set from anchor's first leaf
dependency-graph | inline | DependencyPickerModal/DependencyPickerModal.tsx:139 | eligible prerequisites, same-goal/loop blocked, blocked last, by title
breadcrumb | `crumbsFor` | DependencyPickerModal/DependencyPickerModal.tsx:125 | ancestor titles root-first joined " › ", cycle-guarded
search-match | inline | DependencyPickerModal/DependencyPickerModal.tsx:168 | matchScore title or crumbs-10, filter, sort, cap 40
keyboard | `onKeyDown` | DependencyPickerModal/DependencyPickerModal.tsx:193 | arrow keys wrap over pickable rows, Enter picks
dependency-graph | `reasonText` | DependencyPickerModal/DependencyPickerModal.tsx:210 | blocked reason to explanatory text
sort-planners | inline | SideCards/SideCards.tsx:77 | next upcoming event for item or goal's direct children
format-time | inline | SideCards/SideCards.tsx:106 | event start to "Mon · 14:05"
format-duration | inline | SideCards/SideCards.tsx:111 | event duration as raw minutes plus "m"
id-map | inline | SideCards/SideCards.tsx:138 | planners by id Map
detour | inline | SideCards/SideCards.tsx:143 | root hosts of placeholders linking to this item
dependency-graph | inline | SideCards/SideCards.tsx:162 | incoming edges joined to predecessor planners
dependency-graph | inline | SideCards/SideCards.tsx:181 | outgoing edges joined to successor planners
dependency-graph | inline | SideCards/SideCards.tsx:198 | ids linked either direction as Set
dependency-graph | `handleAdd` | SideCards/SideCards.tsx:209 | cycle/same-root check, append new dependency edge if absent
dependency-graph | `handleRemove` | SideCards/SideCards.tsx:256 | drop dependency edge by id with history label
filter-planners | inline | SideCards/SideCards.tsx:448 | top-level triaged goals except item, sorted by title
pluralize | inline | SideCards/SideCards.tsx:548 | "wait" plus "s" when one title
field-labels | `FIELD_LABELS` | _hooks/useItemHandlers.ts:20 | planner field names to plain words for undo labels
planner-patch | `useItemHandlers` | _hooks/useItemHandlers.ts:38 | item detail edits: title, field, color, date, category, location
color | `handleColorChange` | _hooks/useItemHandlers.ts:105 | set color on whole subtree with updatedAt
planner-patch | `handleDateChange` | _hooks/useItemHandlers.ts:124 | plans write starts, others deadline, ISO or null
location-lookup | `handleLocationChange` | _hooks/useItemHandlers.ts:167 | set locationId and clear useParentLocation
location-lookup | `confirmResetSubgoalLocations` | _hooks/useItemHandlers.ts:196 | set useParentLocation true across goal tree
engine-console | inline | alerts/page.tsx:86 | fail and warn counts from rendered messages
engine-console | inline | alerts/page.tsx:93 | count calendar events of type planner
engine-console | `renderCard` | alerts/page.tsx:100 | console message to tone-bordered card with dismiss/restore
id-map | inline | schedule/page.tsx:38 | goal subtree ids or item id as Set
filter-planners | inline | schedule/page.tsx:43 | events of item tree by id or parentId, by start
group-by | inline | schedule/page.tsx:56 | split events into upcoming (end >= now) and past
group-by | inline | schedule/page.tsx:67 | day buckets; past buckets most recent first
format-date | `renderBucket` | schedule/page.tsx:84 | "Mon, Jan 5" header, "14:05 — 15:00" rows, compact duration
pluralize | inline | schedule/page.tsx:147 | "past event" plus "s" unless one
url-params | inline | subtasks/page.tsx:43 | ?focus=id focuses subtask in tree, then strips param
planner-lookup | inline | EditDrawer/EditDrawer.tsx:124 | root not ready locks subtask completion
recurrence | inline | EditDrawer/EditDrawer.tsx:135 | root has flexible recurrence
detour | inline | EditDrawer/EditDrawer.tsx:145 | link targets sorted by title, loop ones blocked and annotated
keyboard | inline | EditDrawer/EditDrawer.tsx:199 | window Escape closes drawer unless defaultPrevented
category-lookup | inline | EditDrawer/EditDrawer.tsx:226 | effective category row and its color for progress bar
planner-patch | `setLinkedItem` | EditDrawer/EditDrawer.tsx:236 | patch linkedItemId, refuse blocked target
planner-patch | `commitTitle` | EditDrawer/EditDrawer.tsx:258 | trimmed non-empty changed title patch
planner-patch | `commitNotes` | EditDrawer/EditDrawer.tsx:272 | whitespace-only notes become null
keyboard | `onTitleKey` | EditDrawer/EditDrawer.tsx:287 | Enter blurs, Escape restores title and blurs
planner-patch | `setDuration` | EditDrawer/EditDrawer.tsx:297 | patch duration with duration history label
planner-patch | `applySplitting` | EditDrawer/EditDrawer.tsx:309 | patch serialized splitting settings or null
planner-patch | `commitSplitCompleted` | EditDrawer/EditDrawer.tsx:325 | set completed split minutes, skip if segments unchanged
planner-patch | `setDeadline` | EditDrawer/EditDrawer.tsx:343 | datetime-local to ISO deadline or null
planner-patch | `onEarliestStartInput` | EditDrawer/EditDrawer.tsx:362 | datetime-local to ISO earliestStartDate or null
location-lookup | `onLocationChange` | EditDrawer/EditDrawer.tsx:379 | patch locationId only, no stamp, inheritance untouched
planner-patch | `onCompletedAtChange` | EditDrawer/EditDrawer.tsx:389 | set completion time, shake when locked
planner-patch | `toggleCompletion` | EditDrawer/EditDrawer.tsx:401 | toggle subtask completion, shake when locked
location-lookup | inline | EditDrawer/EditDrawer.tsx:416 | combobox options: Anywhere then MapPin plus name
format-duration | inline | EditDrawer/EditDrawer.tsx:545 | "<done> of <duration> done" via formatDurationWithZero
clamp | inline | EditDrawer/EditDrawer.tsx:560 | progress max = max(duration, 1)
