# library function inventory

Covers `client/web/app/(protected)/library` recursively (page, `_lib`, `_components/*`); `*.css.ts` and barrel `index.ts` files skipped.

## 1. Inventory

### client/web/app/(protected)/library/_lib/smartViews.ts
- Constant `SMART_VIEWS`: ordered array of the seven library smart views as `{ key: SmartView, label, icon (lucide), alert? }`: today "Today" (Calendar), this-week "This week" (CalendarDays), inbox "Inbox" (Inbox), overdue "Overdue" (AlertTriangle, `alert: true`), all-goals "All goals" (Target), all-plans "All plans" (Flag), done-7d "Done · 7d" (CheckCircle2). Keys are the shared `SmartView` union from `@circadium/shared/domain/plannerStatus`; this is the label/icon map for that union.

### client/web/app/(protected)/library/_components/CategoryTreeNode/CategoryTreeNode.tsx
- Type `Selection` (exported): library rail selection, `{ kind: "all" } | { kind: "view"; view: SmartView } | { kind: "category"; id }`.
- Constants `TREE_BASE_PADDING_PX = 8` and `TREE_DEPTH_STEP_PX = 14` (private): tree indentation, `paddingLeft = 8 + depth * 14` px.
- `CategoryTreeNode`: recursive rail row for one `CategoryNode` (from shared `buildCategoryTree`): chevron toggle (click stops propagation and calls `toggleExpand(id)`) or spacer when childless, color dot or a no-color placeholder, name, count from `counts.get(id) ?? 0`; clicking selects `{ kind: "category", id }`; renders children only when expanded (expanded state is a `Set<string>` owned by the parent).
- Inline (line 52): depth indentation math `TREE_BASE_PADDING_PX + depth * TREE_DEPTH_STEP_PX`.

### client/web/app/(protected)/library/_components/BulkActionBar/BulkActionBar.tsx
- Type `MenuKey` (private): `"category" | "priority"`, which popover is open (one at a time).
- `BulkActionBar`: bottom toolbar while a library selection exists: "N selected" count, Category popover, Color (`PopoverColorPicker`), Priority popover, Nest, Delete, "esc to clear" hint, Clear. Calls `useShellOverlay(true)` so the mobile floating chrome steps aside. Props: `currentColor` is "" when mixed, `currentPriority` null when mixed.
- `menuProps` (inside component, line 76): popover key to Radix `{ open, onOpenChange }` pair that keeps only one popover open.
- Inline (line 71): `buildIndentedCategoryList(categories)` (web/utils/categoryUtils) memoized for the category menu; "No category" row first, calls `onAssignCategory(null)`.
- Inline (line 126): category menu indentation `paddingLeft: 8 + category.depth * 14`, the same 8/14 px numbers as `CategoryTreeNode`'s `TREE_BASE_PADDING_PX` / `TREE_DEPTH_STEP_PX`, but as bare literals.
- Inline (line 172): priority picker as one pill per shared `PRIORITY_LEVELS` (1-7, `@circadium/shared/domain/plannerPriority`), `aria-pressed` on the current value.

### client/web/app/(protected)/library/_components/ItemRow/ItemRow.tsx
- `ItemRow`: one library list item in two layouts. Desktop (`mobile` false): table row of checkbox, title, type badge, duration, priority, deadline, category (dot + ellipsized name, em dash when none), status/progress, actions menu + chevron. Mobile: card with checkbox, title, meta line (type badge, duration, deadline, category, status/progress), menu + chevron. Row click opens; checkbox and menu clicks stop propagation. The "..." popover holds one Delete action.
- Inline (line 69): overdue flag from shared `isItemOverdue(item, now)`, used to tint the deadline.
- Inline (line 71): show goal progress instead of status only when `0 < goalProgress < 1`; renders `Math.round(goalProgress * 100) + "%"` (lines 187, 264).
- Inline (line 75): item status label: "Done" if shared `plannerCompletedEnd(item)` is set, else "Draft" if `!isTriaged`, else "Ready" if `isReady`, else "Not ready".
- Inline (line 123, mobile): duration label: if `remainingDuration` is given, `formatDurationCompact(remainingDuration)` when > 0 else null (hidden); otherwise `formatDurationCompact(item.duration)` when > 0 else null.
- Inline (line 231, desktop): duration cell: `remainingDuration` given → `formatDurationCompact` when > 0 else "—"; otherwise `formatDurationCompact(item.duration)` (which itself yields "—" for zero). The explicit `> 0 ? ... : "—"` branch is redundant with `formatDurationCompact`'s own zero handling.
- Inline (line 132, mobile): deadline label with date-fns `format`: "MMM d" ("Jun 29") when the deadline is in the current year of `now`, else "MMM d, yyyy" ("Jun 29, 2027"); null when no deadline.
- Inline (line 239, desktop): deadline cell `format(new Date(deadline), "MMM d, yyyy")` ("Jun 29, 2026") always with year; "—" when none. Differs from the mobile label (always shows the year).
- Inline (lines 163, 226): type badge tone via `plannerTypeBadgeTone(item.plannerType)` (web/utils/badgeTone), label is the raw lowercase `plannerType`.

### client/web/app/(protected)/library/_components/NewItemModal/NewItemModal.tsx
- Type `NewItemType` (private): `"task" | "plan" | "goal"`, the same union as the planner type.
- Constants `DEFAULT_DURATION_MINUTES = 30` and `MIN_DURATION_MINUTES = 15` (private): new-item duration default and floor (non-goal items need a positive duration or the engine rejects them).
- `NewItemModal`: "New item" dialog (Radix Dialog on desktop, `BottomSheet` on mobile via `useIsMobile`): title input (Enter submits when non-blank), Task/Plan/Goal `SegmentedControl`, `DurationField` hidden for goals, Cancel / Create. Resets title/type/duration on open and focuses the input after 30 ms.
- `create` (inside component, line 72): builds a full new root `Planner` row and appends it via `updatePlannerArray` with `historyMessages.item.create(title)`, fires `captureEvent("item_created", { type })`, closes, and navigates to `/items/{id}`. Row defaults: `id = uuidv4()`, trimmed title, `parentId: null`, `isReady: defaultReadyForType(type)` (shared `plannerReadiness`), `isTriaged: true`, duration `0` for goals else `Math.max(15, duration)`, every nullable field null (deadline, starts, recurrence, recurrenceExceptions, splitting, completedSegments, maxMinutesPerDay, earliestStartDate, allowedTimes, linkedItemId, notes, completed times, locationId, categoryId), `sortOrder: 0`, `priority: PRIORITY_DEFAULT`, `color: fallbackCalendarColor(id)` (shared `calendarColors`), `useParentLocation: false`, `createdAt`/`updatedAt` = now ISO.
- `onKeyDown` (inside component, line 126): Enter with a non-blank title prevents default and calls `create`.
- Inline (line 211): visually hidden dialog title via inline style `{ position: "absolute", left: -10000 }`.

### client/web/app/(protected)/library/_components/ScopeSheet/ScopeSheet.tsx
- Constants `BASE_PADDING_PX = 16` and `DEPTH_STEP_PX = 16` (private): sheet tree indentation, `paddingLeft = 16 + depth * 16` px.
- `SheetCategoryRow` (private): mobile twin of `CategoryTreeNode`: recursive category row with chevron toggle (stops propagation) or spacer, color dot or no-color placeholder, name, count `counts.get(id) ?? 0`; clicking calls `onPick({ kind: "category", id })`; children render only when expanded. Same props and logic as `CategoryTreeNode`; differs only in class names, icon sizes (15 vs 11), indent numbers (16/16 vs 8/14), `type="button"`, and `onPick` (closes the sheet) instead of `setSelection`.
- `ScopeSheet`: mobile "Browse library" `BottomSheet`: a "Smart views" section ("Browse all" with `rootItemCount`, then one row per `SMART_VIEWS` entry with its count, alert tint when `alert && count > 0`) and a "Categories" section (`SheetCategoryRow` per root, "No categories yet" when empty). `pick` (inside component, line 122) selects and closes the sheet.
- Inline (line 165): alert count tint rule `v.alert && count > 0`.

### client/web/app/(protected)/library/page.tsx
- Constant `RAIL_COLLAPSE_KEY = "circadium.library.railCollapsed"` (private): localStorage key for the rail collapsed flag, stored as "1" / "0".
- Types `TypeFilter` (`"all" | "task" | "plan" | "goal"`), `SortKey` (`title | type | duration | priority | deadline | category`), `SortDir` (`asc | desc`), `Readiness` (`all | ready | not-ready`) (private).
- Constant `DEFAULT_SORT_DIR` (private): first-click sort direction per column: title, type, deadline, category "asc"; duration, priority "desc".
- Constant `SORT_OPTIONS` (private): mobile sort `Combobox` options, `"newest"` (stands in for the null sort key = created-desc) then Title, Type, Duration, Priority, Deadline, Category.
- `SortHeader` (private): sortable table header button: label plus an icon that is `ChevronsUpDown` (idle, dimmed) when not the active column, `ChevronUp` for asc, `ChevronDown` for desc; click calls `onSort(k)`. Generic sortable-column header; props `k, label, sortKey, sortDir, onSort`.
- `LibraryPage` (default export): the library route: category/smart-view rail (collapsible, persisted), filter strip (search, type, readiness, show completed, show drafts), sortable table or mobile cards, bulk selection with bulk actions, delete confirm, nest-under-goal flow, new-item modal, mobile scope sheet.
- Inline (line 201): `now` frozen once per mount with `useMemo(() => new Date(), [])`, used for overdue and smart-view checks.
- Inline (line 227): rail-collapsed localStorage read in `useLayoutEffect` wrapped in try/catch (private mode), sets a hydrated flag, then enables width transitions one `requestAnimationFrame` later so a restored collapse does not animate; second `useLayoutEffect` (line 240) writes "1"/"0" back once hydrated, also try/catch. A load-once + persist boolean pattern that a `useLocalStorageFlag` hook could own.
- `onSort` (inside component, line 249): same column flips asc/desc; a new column sets the key and its `DEFAULT_SORT_DIR`.
- Inline (line 258): root items = `planner.filter(i => !i.parentId)`.
- Inline (line 263): `buildCategoryTree(categories)` (shared) memoized for the rail.
- Inline (line 268): `categoryIndex`: id-to-Category `Map` built by a for loop.
- Inline (line 274): `categoryCounts`: for each category, `getCategoryAndDescendants(id, categories)` (shared) to a Set, then counts root items whose own `categoryId` is in it; so a category count includes items in descendant categories. O(categories x roots), recomputes the descendant walk per category. Uses `cat` as the loop variable (style rule: spell out "category").
- Inline (line 287): `smartViewCounts`: a `Record<SmartView, number>` zero-initialized with all seven keys written out by hand, then for each root item and each `SMART_VIEWS` entry increments when shared `isInSmartView(item, key, now)`.

- Inline (line 305): `filteredItems` pipeline over root items, in order: selection (smart view via shared `isInSmartView`; category via `getCategoryAndDescendants` Set membership on the item's own `categoryId`), search, completed (`!plannerCompletedEnd(i)` unless show completed), drafts (`isTriaged` unless show drafts), type, readiness (`!!i.isReady === wantReady`), then sort.
- Inline (line 319): title search: case-insensitive `title.toLowerCase().includes(search.toLowerCase())`; gated on `search.trim()` but the needle itself is not trimmed (a trailing space is part of the match). No `matchScore` ranking.
- Inline (line 341): library sort comparator: null sort key = `createdAt` descending (newest first); title and type `localeCompare`; duration and priority numeric; deadline by timestamp with missing deadlines ALWAYS last (returns before the direction flip, so desc keeps them last); category by category name looked up through `categoryIndex`, missing or unknown names ALWAYS last; then `asc ? cmp : -cmp`.
- Inline (line 402): `draftCount` = root items with `!isTriaged`.
- Inline (line 407): `nestTargets`: root goals that are triaged, not completed (`plannerCompletedEnd`), and not selected, sorted by `(title || "").localeCompare`.
- Inline (line 421): `selectedRoots` = planner rows whose id is in `selectedIds`.
- Inline (line 426): `sharedColor`: the color every selected row shares, else "" (also "" when the first has no color or nothing is selected).
- Inline (line 431): `sharedPriority`: the priority every selected row shares, else null; null when nothing selected. Same "common value or sentinel" job as `sharedColor`, written twice.
- Inline (line 437): nest failure notice auto-clears after 8000 ms (`setTimeout` effect).
- `toggleExpand` (inside component, line 443): immutable Set toggle on `expanded`.
- Inline (line 454): prunes `selectedIds` to ids that are still root planner rows whenever `planner` changes; returns the previous Set by identity when nothing was dropped.
- Inline (line 465): window `keydown` listener, active only while something is selected: Escape (not `defaultPrevented`) clears the selection.
- `toggleSelect` (inside component, line 475, `useCallback`): immutable Set toggle on `selectedIds`; identical body to `toggleExpand`.
- Inline (line 484): `allVisibleSelected` (non-empty and every filtered item selected), `someVisibleSelected`; `toggleSelectAll` (line 489) clears when all are selected, else selects exactly the visible ids (drops any hidden selection).
- `handleAssignCategory` (inside component, line 497): looks up whether the target category has a `locationId`, then shared `assignCategoryToSubtrees(prev, ids, categoryId, categoryHasLocation)` with `historyMessages.item.categoryMany(n)`.
- `handleSetColor` (line 513) / `handleSetPriority` (line 520): shared `setColorOnSubtrees` / `setPriorityOnRoots` with `historyMessages.item.colorMany(n)` / `priorityMany(n)`.
- Inline (line 530): `nestManifest`: aggregates shared `buildDemoteLossManifest` per selected id into `{ queueLeavers (count with a queueTitle), queueTitles (distinct), inboundLosers (count with inbound detour hosts) }`; computed only while the nest picker is open.
- `closeNestPicker` (line 551), `confirmBulkNest` (line 556): close and reset target; confirm runs `handleNestUnder` then closes.
- `handleNestUnder` (inside component, line 562): folds shared `demoteRootIntoGoal` over the selected ids (skipping the target itself), threading the planner array; a non-array result is a refusal, collected as `"<title>" — <error>` with "Untitled" fallback. Commits once if anything changed, history `historyMessages.item.demote(<single title or "N items">, <target title or "goal">)` (single-title fallback "item"). Clears selection and shows failures joined by a space as the notice.

- `confirmDelete` (inside component, line 596): shared `deleteSubtrees(prev, ids)` with `historyMessages.item.delete(title)` for one id or `deleteMany(n)`; removes the deleted ids from the selection; closes the confirm.
- Inline (line 614): `deleteTargetTitle`: the title when exactly one delete target, else undefined.
- Inline (line 619): `goalProgressByItemId`: id-to-progress `Map` for root goals via shared `getGoalDurationProgress(item, planner)` (null skipped).
- Inline (line 629): `remainingDurationByItemId`: id-to-minutes `Map` for every root via shared `getRolledUpRemainingDuration(item, planner)` (null, i.e. childless, skipped).
- Inline (line 638): `breadcrumbPath`: walks the selected category's `parentId` chain through `categoryIndex` up to the root and returns it root-first (`unshift`); stops at a missing parent; no cycle guard (a parent cycle in data would loop forever). Category ancestor-chain walk.
- Inline (line 649): `selectionLabel`: "All items" / the smart view's `SMART_VIEWS` label (fallback "View") / the category name (fallback "Category").
- Inline (line 657): `breadcrumbCrumbs`: `["All items"]`, `[viewLabel]`, or the category path names root-first; joined with " › " on mobile (line 789) and rendered as "Library › a › b" with the last crumb highlighted on desktop (line 808).
- Inline (line 673): header summary pluralization: "N items · N categor" + ("y" when 1 else "ies"). "items" is never singularized ("1 items"), and N is `planner.length` (every row, subtasks included) while the rail's "Browse all" count is root items only.
- Inline (line 698): rail collapse toggle labels "Expand sidebar" / "Collapse sidebar".
- Inline (line 712-746): desktop rail "Smart views" section ("Browse all" with root count, then one row per `SMART_VIEWS` with count and alert tint `v.alert && count > 0`): same markup and logic as `ScopeSheet`'s "Smart views" section, differing only in class names, icon size (13 vs 15) and click handler (`setSelection` vs `pick`).
- Inline (line 751): rail "Categories" section: "No categories yet" placeholder (inline-styled div: `space["2"]` padding, 12.5px, muted) or `CategoryTreeNode` per root; same structure as `ScopeSheet`'s "Categories" section.

- Inline (line 862): draft hint pluralization: "1 draft stays" / "N drafts stay" + " off the calendar until processed — Open Capture" (button pushes `/capture`).
- Inline (line 893): search placeholder `Search ${selectionLabel.toLowerCase()}…` ("Search all items…", "Search overdue…").
- Inline (line 900): mobile sort `Combobox` mapping: "newest" sets the sort key to null, any other key sets it plus its `DEFAULT_SORT_DIR` (same as `onSort`'s new-column branch, written again); a separate direction toggle button (line 915) flips asc/desc, aria-label "Sorted ascending — switch to descending" / the reverse.
- Inline (line 949): loading state with an inline-styled flex-centered `Loader` (min height 200px); empty state "Nothing here yet".
- Inline (line 977): tri-state select-all checkbox: `aria-checked` true / "mixed" / false and `data-checked` "true" / "mixed" / undefined from `allVisibleSelected` / `someVisibleSelected`; icon Check / Minus / none.
- Inline (line 1002-1043): six `SortHeader` calls written out one by one (title, type, duration, priority, deadline, category), then a plain "Status" header.
- Inline (line 1052): per-row category = `categoryIndex.get(item.categoryId)` (the root's own category, no parent-chain walk; fine because only root items are listed).
- Inline (line 1093): nest confirm body pluralization: "The selected item and everything under it moves" / "The N selected items and everything under them move" + " inside the goal you pick, adopting its category and readiness."
- Inline (line 1109): nest manifest prose: "1 item leaves its queue" / "N items leave their queues", followed by the distinct queue titles each wrapped in double quotes and joined with ", " inside parentheses (no "and"); "Links into 1 item / N items from other goals are removed."; "Dropped connections cannot be restored by promoting them back later."
- Inline (line 1160): delete confirm pluralization: title "Delete item?" / "Delete N items?"; body `This permanently removes "<title>" and all of its subtasks.` / `This permanently removes N items and all of their subtasks.`

## 2. Duplicates of existing helpers

- `library/_components/ItemRow/ItemRow.tsx:231` (desktop duration cell). Existing: `formatDurationCompact` (`client/web/utils/timeFormatting.ts:37`), which already returns "—" for `minutes <= 0`. The inline `remainingDuration > 0 ? formatDurationCompact(remainingDuration) : "—"` re-implements that zero branch; output is identical, so the ternary can collapse to `formatDurationCompact(remainingDuration ?? item.duration)`. The mobile variant (line 123) differs on purpose: it returns null (hides the chip) for zero instead of "—", so it does not collapse to the helper alone.
- `library/_components/ItemRow/ItemRow.tsx:239` (desktop deadline `format(new Date(deadline), "MMM d, yyyy")`, "—" when missing). Existing: `formatDate` (private) in `client/web/app/(protected)/admin/feedback/_components/SnapshotInspector/SnapshotInspector.tsx:147`, the same "Dec 3, 2026" format. Differences: SnapshotInspector returns null for missing AND invalid dates; ItemRow has no validity guard (an unparseable ISO makes date-fns `format` throw `RangeError`) and returns "—" for missing. `items/[id]/.../RecurrenceSection.tsx:58` formats "MMM d, yyyy" inline too (outside chunk). No public helper exists; a `formatShortDate(iso, { withYear })` in `client/web/utils/timeFormatting.ts` would cover all three.
- `library/_components/ItemRow/ItemRow.tsx:132` (mobile deadline, "Jun 29" in the current year, "Jun 29, 2027" otherwise). Nearest existing: `formatDateLabel` (private, `client/web/utils/renderEngineMessage.ts:685`, "Jun 29", null if invalid) and `formatDeadline` (private, `client/web/components/draft/JsonTreeView/JsonTreeView.tsx`, "Jun 29", raw string if invalid). Not identical: neither ever adds the year, and ItemRow has no invalid-date guard. Only partial overlap.
- `library/page.tsx:1113` (queue titles each wrapped in double quotes, joined with ", "). Existing: `joinQuoted` (`client/web/utils/joinList.ts:8`), which yields `"a", "b" and "c"`. Differs: the library joins every pair with ", " and never uses "and". Switching to `joinQuoted` changes the copy to the house style, which is probably the intent.
- `library/page.tsx:319` (title search: `title.toLowerCase().includes(search.toLowerCase())`, gated on `search.trim()`). Existing near-twin: the filter in `client/web/components/GoalPickerList/GoalPickerList.tsx:47-50`, `(g.title || "Untitled").toLowerCase().includes(query.trim().toLowerCase())`. Differences: GoalPickerList trims the needle and searches the "Untitled" fallback for empty titles; the library does neither, so "plan " (trailing space) matches differently. Also not ranked like `matchScore` (`client/web/utils/matchScore.ts`), which the search palette, queue modal and dependency picker use, so library search ordering ignores relevance.
- `library/_components/NewItemModal/NewItemModal.tsx:82-116` (full new root `Planner` literal: every nullable field null, `sortOrder: 0`, `priority: PRIORITY_DEFAULT`, timestamps = now). Existing copies of the same literal, with no shared factory anywhere: `client/web/components/ui/shell/CapturePalette/CapturePalette.tsx:55-86` (`saveNote`) and shared `addSubtask` (`client/shared/src/domain/goalPageHandlers.ts:42-72`); also `capture/page.tsx` and `onboarding/_lib/brainDumpRows.ts` outside the chunk. Same field list; differences are only in the defaults: Capture uses `plannerType: "task"`, `isReady: true`, `isTriaged: false`, `duration: 0`, `color: null`; `addSubtask` uses `parentId: task.id`, `plannerType: goal`, `isReady` from the root, `sortOrder: appendKey(siblings)`, priority from the parent, `color: parent || calendarColors[0]`, `useParentLocation: true`; NewItemModal uses `defaultReadyForType(type)`, `isTriaged: true`, `fallbackCalendarColor(id)`. A `newPlannerRow(overrides)` in `client/shared/src/domain` would remove four to five copies and stop new columns from being missed.
- `library/_components/NewItemModal/NewItemModal.tsx:79` (`Math.max(MIN_DURATION_MINUTES = 15, duration)`). Existing: the same 15-minute floor as a bare literal in shared `addSubtask` (`client/shared/src/domain/goalPageHandlers.ts:49`, `taskDuration < 15 ? 15 : taskDuration`). Identical behavior; no shared constant exists.
- `library/_components/NewItemModal/NewItemModal.tsx:60-68` (on open: reset fields, `setTimeout(() => inputRef.current?.focus(), 30)` with cleanup). Existing: the same 30 ms focus effect in `CapturePalette.tsx:44-49`. Identical focus timing; Capture resets on close instead of open.
- `library/page.tsx:465` (window `keydown`: Escape clears the selection while something is selected). Existing: `useKeyboardShortcuts` (`client/web/hooks/useKeyboardShortcuts.ts`), `{ shortcuts: { Escape: fn }, isActive }`. Differences: the library skips events with `e.defaultPrevented` (so an Escape that closed a popover or dialog does not also clear the selection) and listens on `window`; the hook ignores `defaultPrevented`, listens on `document`, and re-subscribes whenever the `shortcuts` object identity changes. Not a drop-in replacement without adding a `defaultPrevented` guard to the hook.
- `library/page.tsx:268` (`categoryIndex`: id-to-Category `Map`). Existing copies of the same id map: `categoryById` in `client/web/components/calendar/WeekStructureModal/WeekStructureModal.tsx:126` and the category map inside `buildEngineMessageLookups` (`client/web/utils/renderEngineMessage.ts`). Identical job; there is no single-purpose id-map helper to reuse, only these local copies.
- `library/page.tsx:274` (`categoryCounts`) uses shared `getCategoryAndDescendants` correctly (self plus descendants), but calls it once per category, and each call rebuilds `groupByParent` over every category: O(C^2 log C + C*R). Not a duplicate; noted because a single bottom-up pass over `buildCategoryTree` (already built at line 263) gives the same counts.

## 3. Duplicates within the chunk

- Recursive category rail row: `CategoryTreeNode` (`library/_components/CategoryTreeNode/CategoryTreeNode.tsx`) vs `SheetCategoryRow` (private, `library/_components/ScopeSheet/ScopeSheet.tsx:26`). Same props and logic (chevron toggle with stopPropagation or spacer, color dot or no-color placeholder, name, `counts.get(id) ?? 0`, recursion only when expanded, `{ kind: "category", id }` selection). Differences: class names, chevron size 11 vs 15, indent 8+14*depth vs 16+16*depth, `type="button"` only on the sheet, `setSelection` vs `onPick` (picks and closes). Suggested home: one tree-row component in `library/_components/CategoryTreeNode` taking a `variant: "rail" | "sheet"` (classes, icon size, indent) and an `onPick` callback. Outside the chunk, `categories/_components/CategoryTreeNode/CategoryTreeNode.tsx` is a third near-copy (same name, `onSelect(id)` instead of a `Selection`, same 11px chevrons and `8 + depth * 14` indent, plus drag grip and add button); the merger should weigh a shared `components/` tree row.
- Smart views list: desktop rail `library/page.tsx:710-747` vs `ScopeSheet.tsx:135-173`. Identical logic ("Browse all" with the root count, one row per `SMART_VIEWS` with its count, alert tint when `alert && count > 0`, active when `selection.view === key`); differs in classes, icon size 13 vs 15, and click handler. Suggested home: a `SmartViewList` component in `library/_components`, used by both.
- Tree indentation numbers 8 px base + 14 px per depth: `CategoryTreeNode.tsx:16-17` (named constants) and `BulkActionBar.tsx:126` (bare literals); same as `categories/.../CategoryTreeNode.tsx:78` outside the chunk. Suggested home: export the constants (or a `categoryIndentPx(depth)` helper) from `client/web/utils/categoryUtils.ts`, next to `buildIndentedCategoryList` whose `depth` they consume.
- Immutable Set toggle: `toggleExpand` (`library/page.tsx:443`) and `toggleSelect` (`library/page.tsx:475`) have identical bodies (copy, delete if present else add, return copy). Suggested home: a generic `toggleSetMember<T>(set, value): Set<T>` in `client/shared/src/domain/generalUtils.ts` (not web-specific); likely repeated in other routes.
- "Common value or sentinel" across a selection: `sharedColor` (`library/page.tsx:426`, "" when mixed or empty) and `sharedPriority` (`library/page.tsx:431`, null when mixed or empty). Suggested home: `commonValue(items, get)` returning the value or undefined, in `library/_lib` (or `client/shared` if other bulk surfaces need it).
- Item duration label computed twice in `ItemRow.tsx`: mobile (line 123, null for zero) and desktop (line 231, "—" for zero). Item deadline label computed twice: mobile (line 132, year only when not the current year) and desktop (line 239, always with year). Status/progress cell duplicated at lines 185-191 and 262-268. Suggested home: a sibling `ItemRow.ts` with `itemDurationLabel`, `itemDeadlineLabel`, `itemStatusLabel`, and a tiny `StatusCell`.
- Sort-key change: `onSort`'s new-column branch (`library/page.tsx:253-254`) and the mobile `Combobox` `onChange` (`library/page.tsx:907-908`) both do `setSortKey(k); setSortDir(DEFAULT_SORT_DIR[k])`. Suggested home: one `selectSortKey(k)` inside the page (or a `useLibrarySort` hook in `library/_hooks`).
- Count-based pluralization written by hand five times in `library/page.tsx`: line 673 ("categor" + "y"/"ies"), 862 ("1 draft stays" / "N drafts stay"), 1093 ("The selected item ... moves" / "The N selected items ... move"), 1109 and 1122 ("1 item" / "N items"), 1161-1168 ("Delete item?" / "Delete N items?"). Line 673 also never singularizes "items". Suggested home: `pluralize(n, singular, plural?)` in `client/web/utils` (none exists in web/utils, hooks, components or shared).
- Root-row filtering `!p.parentId` twice: `rootItems` (`library/page.tsx:258`) and the selection-prune effect (`library/page.tsx:457-458`), which rebuilds its own root id set from `planner` instead of reusing `rootItems`.
- Planner title lookup by id, `planner.find((p) => p.id === id)?.title`, five times in `library/page.tsx` (lines 577, 586, 589, 602, 616) with different fallbacks ("Untitled", "item", "goal", none). Suggested home: a memoized planner id map in the page plus one `titleOf(id, fallback)`; the fallback words could then be made consistent.

## 4. Bloat marks

- `client/web/app/(protected)/library/page.tsx`, 1180 lines (37 KB). The default export carries roughly 25 non-component helpers, memos and effects before its JSX. A real gain; suggested moves:
  - `library/_lib/libraryFilters.ts`: the `TypeFilter` / `SortKey` / `SortDir` / `Readiness` types, `DEFAULT_SORT_DIR`, `SORT_OPTIONS`, and the filter pipeline plus sort comparator from `filteredItems` (lines 305-400) as a pure `filterAndSortLibraryItems(rootItems, criteria, categoryIndex, now)`. Pure, testable, and the largest block.
  - `library/_lib/libraryCounts.ts`: `categoryCounts` (line 274) and `smartViewCounts` (line 287) as pure functions (and the zero-initialized Record could be derived from `SMART_VIEWS` instead of written out by hand).
  - `library/_lib/bulkNest.ts`: the `nestManifest` aggregation (line 530) and the `demoteRootIntoGoal` fold in `handleNestUnder` (line 562) as a pure `nestSelectedUnder(planner, ids, targetId, queues, dependencies) -> { next, failures }`.
  - `library/_hooks/useLibrarySelection.ts`: `selectedIds` state, the prune-on-planner-change effect (454), Escape-to-clear (465), `toggleSelect`, select-all tri-state (484-493), `sharedColor` / `sharedPriority`.
  - `library/_hooks/useRailCollapsed.ts`: the two localStorage `useLayoutEffect`s plus hydrated/transition flags (lines 221-247).
  - The category ancestor walk `breadcrumbPath` (line 638) to `client/shared/src/domain/categoryTree.ts` as `getCategoryAncestors(id, categories)` (root-first, with a cycle guard).
  - `SortHeader` and the desktop rail JSX (lines 693-776) to `library/_components` (a `LibraryRail` sharing `SmartViewList` with `ScopeSheet`, see section 3).
- `client/web/app/(protected)/library/_components/ItemRow/ItemRow.tsx`, 276 lines. Minor mark: the status, duration and deadline label logic (lines 71-81, 123-139, 231-239) to a sibling `ItemRow.ts`, so both layouts read one rule each. Worth doing mainly to settle the mobile/desktop differences listed in section 3.
- Nothing else qualifies: `BulkActionBar.tsx` (224), `NewItemModal.tsx` (219; its one large literal belongs in a shared planner factory, see section 2, not a sibling file), `ScopeSheet.tsx` (196), `CategoryTreeNode.tsx` (96), `smartViews.ts` (25).

## 5. Compare index

Paths relative to `client/web/app/(protected)/`.

```
smart-view-labels | SMART_VIEWS | library/_lib/smartViews.ts:12 | SmartView key to label, lucide icon, alert flag; seven entries
layout-math | TREE_BASE_PADDING_PX/TREE_DEPTH_STEP_PX | library/_components/CategoryTreeNode/CategoryTreeNode.tsx:16 | category tree indent 8px + 14px per depth
layout-math | inline | library/_components/BulkActionBar/BulkActionBar.tsx:126 | category menu indent 8 + depth*14, bare literals
layout-math | BASE_PADDING_PX/DEPTH_STEP_PX | library/_components/ScopeSheet/ScopeSheet.tsx:23 | sheet category indent 16px + 16px per depth
category-tree | inline | library/_components/BulkActionBar/BulkActionBar.tsx:71 | buildIndentedCategoryList for menu, "No category" row first
ui-state | menuProps | library/_components/BulkActionBar/BulkActionBar.tsx:76 | one-open-popover-at-a-time Radix open/onOpenChange pair
planner-status | inline | library/_components/ItemRow/ItemRow.tsx:69 | overdue via shared isItemOverdue(item, now)
progress-percent | inline | library/_components/ItemRow/ItemRow.tsx:71 | show goal progress when 0<p<1, Math.round(p*100)+"%"
planner-status | inline | library/_components/ItemRow/ItemRow.tsx:75 | Done / Draft (untriaged) / Ready / Not ready label
format-duration | inline | library/_components/ItemRow/ItemRow.tsx:123 | remaining or own duration via formatDurationCompact; null when zero
format-duration | inline | library/_components/ItemRow/ItemRow.tsx:231 | same via formatDurationCompact; redundant explicit "—" for zero
format-date | inline | library/_components/ItemRow/ItemRow.tsx:132 | deadline "MMM d", adds ", yyyy" outside current year; no invalid guard
format-date | inline | library/_components/ItemRow/ItemRow.tsx:239 | deadline "MMM d, yyyy" always, "—" if none; no invalid guard
planner-type-label | inline | library/_components/ItemRow/ItemRow.tsx:163 | type badge tone via plannerTypeBadgeTone, raw lowercase type label
planner-factory | create | library/_components/NewItemModal/NewItemModal.tsx:72 | full new root Planner literal, uuid, fallback color, history, navigate
validation | DEFAULT_DURATION_MINUTES/MIN_DURATION_MINUTES | library/_components/NewItemModal/NewItemModal.tsx:38 | new item duration default 30, floor 15; goals get 0
focus | inline | library/_components/NewItemModal/NewItemModal.tsx:60 | reset form on open, focus input after 30 ms
keyboard | onKeyDown | library/_components/NewItemModal/NewItemModal.tsx:126 | Enter with non-blank title submits
a11y | inline | library/_components/NewItemModal/NewItemModal.tsx:211 | visually hidden dialog title via left:-10000 inline style
storage | RAIL_COLLAPSE_KEY | library/page.tsx:126 | localStorage key for library rail collapsed flag
sort-planners | DEFAULT_SORT_DIR | library/page.tsx:139 | first-click direction per column; duration/priority desc
sort-planners | SORT_OPTIONS | library/page.tsx:149 | mobile sort options, "newest" means null key (createdAt desc)
sort-planners | SortHeader | library/page.tsx:159 | sortable column header with idle/asc/desc chevron icon
storage | inline | library/page.tsx:227 | load/persist boolean flag in localStorage, try/catch, no first-frame transition
sort-planners | onSort | library/page.tsx:249 | same column flips direction, new column takes its default
filter-planners | inline | library/page.tsx:258 | root items = planner rows without parentId
category-tree | inline | library/page.tsx:263 | buildCategoryTree(categories) memoized for the rail
id-map | categoryIndex | library/page.tsx:268 | id to Category Map via for loop
category-tree | categoryCounts | library/page.tsx:274 | per category, root items in self-or-descendant categories; O(C^2)
smart-view-labels | smartViewCounts | library/page.tsx:287 | Record<SmartView, count> via isInSmartView, keys hand-written
filter-planners | filteredItems | library/page.tsx:305 | view/category, search, completed, drafts, type, readiness filters
search-match | inline | library/page.tsx:319 | lowercase includes on title; needle not trimmed, no ranking
sort-planners | inline | library/page.tsx:341 | createdAt desc default; deadline/category missing always last
filter-planners | draftCount | library/page.tsx:402 | count of untriaged root items
filter-planners | nestTargets | library/page.tsx:407 | triaged uncompleted root goals not selected, sorted by title
common-value | sharedColor | library/page.tsx:426 | color every selected row shares, else ""
common-value | sharedPriority | library/page.tsx:431 | priority every selected row shares, else null
timer | inline | library/page.tsx:437 | nest failure notice auto-clears after 8000 ms
set-toggle | toggleExpand | library/page.tsx:443 | immutable Set add/remove toggle for expanded categories
selection | inline | library/page.tsx:454 | prune selected ids to existing roots, identity kept if unchanged
keyboard | inline | library/page.tsx:465 | Escape clears selection unless defaultPrevented; window listener
set-toggle | toggleSelect | library/page.tsx:475 | immutable Set add/remove toggle for selected ids
selection | inline | library/page.tsx:484 | all/some visible selected; select-all toggles visible ids only
bulk-actions | handleAssignCategory | library/page.tsx:497 | assignCategoryToSubtrees with category-has-location flag, history
bulk-actions | handleSetColor/handleSetPriority | library/page.tsx:513 | setColorOnSubtrees / setPriorityOnRoots with history messages
bulk-actions | nestManifest | library/page.tsx:530 | aggregate buildDemoteLossManifest into queue and inbound-link counts
bulk-actions | handleNestUnder | library/page.tsx:562 | fold demoteRootIntoGoal over selection, collect quoted failures
bulk-actions | confirmDelete | library/page.tsx:596 | deleteSubtrees, single/many history, drop ids from selection
id-map | goalProgressByItemId | library/page.tsx:619 | root goal id to getGoalDurationProgress (nulls skipped)
id-map | remainingDurationByItemId | library/page.tsx:629 | root id to getRolledUpRemainingDuration (nulls skipped)
category-tree | breadcrumbPath | library/page.tsx:638 | category ancestor chain root-first via parentId; no cycle guard
category-lookup | selectionLabel | library/page.tsx:649 | "All items" / smart view label / category name with fallbacks
join-list | breadcrumbCrumbs | library/page.tsx:657 | crumb labels; mobile joins with " › "
pluralize | inline | library/page.tsx:673 | "categor" + y/ies; "items" never singular
pluralize | inline | library/page.tsx:862 | "1 draft stays" / "N drafts stay"
sort-planners | inline | library/page.tsx:900 | mobile combobox: "newest" to null key, else key + default dir
selection | inline | library/page.tsx:977 | tri-state checkbox aria-checked true/"mixed"/false
category-lookup | inline | library/page.tsx:1052 | row category = categoryIndex.get(own categoryId)
pluralize | inline | library/page.tsx:1093 | nest body singular/plural sentence
join-list | inline | library/page.tsx:1113 | quoted queue titles joined ", " (no "and"), cf. joinQuoted
pluralize | inline | library/page.tsx:1122 | "1 item" / "N items"
pluralize | inline | library/page.tsx:1161 | "Delete item?" / "Delete N items?" and matching body
planner-lookup | inline | library/page.tsx:577 | planner.find by id for title, 5 copies, mixed fallbacks
```
