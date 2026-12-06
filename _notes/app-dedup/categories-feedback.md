# categories-feedback function inventory

Folders covered: `client/web/app/(protected)/categories` and `client/web/app/(protected)/feedback`, both recursively (`*.css.ts` skipped).

## 1. Inventory

### client/web/app/(protected)/categories/page.tsx

530 lines. `CategoriesPage` (default export): the Roles page; a rail of the category tree (drag to reparent), the `CategoryEditor` in a main card on desktop or a `BottomSheet` on mobile, `WeekStructureModal` for windows, `ConfirmModal` for delete. Every mutation dispatches `recordHistory` + a `calendarSourceSlice` action (`upsertCategory` / `removeCategory` / `upsertTimeWindow`) then calls `updateAll()`.

- Inline (line 82-88): unmount cleanup clearing a `window.setTimeout` held in a ref (`dropFlashTimer`).
- Inline (line 90): `buildCategoryTree(categories)` from `@circadium/shared/domain/categoryTree`, memoized.
- Inline (line 93-94): default selection = first top-level tree node id when nothing is selected; null for an empty tree.
- Inline (line 96-102): category lookup by id with `categories.find`, null when no id or not found. Same `categories.find((c) => c.id === X)` lookup repeats at lines 211, 248, 344, 499 (by-id lookups, no id map built).
- Inline (line 104-116): `itemCounts`, a `Map<categoryId, number>`: for each category, the number of TOP-LEVEL planner rows (`!parentId`) whose own `categoryId` is in the category's subtree (`getCategoryAndDescendants`). Rolled-up count, descendants included. O(categories x planner); ignores queue-inherited categories (`getEffectiveCategoryId` not used).
- Inline (line 118-126): `subCategories`: direct children of the selected category (`parentId === selected.id`), sorted with shared `compareCategoryNames`; empty when nothing selected.
- `replace` (private, in component body, line 132-137): patches the selected category: `recordHistory({label})`, `upsertCategory({...selected, ...next})`, `updateAll()`. No-op when nothing selected.
- `handleRename`, `handleChangeColor`, `handleChangeLocation`, `handleToggleStrict`, `handleToggleUseTimeWindows`, `handleToggleConfine` (private, in body, line 139-168): one-field wrappers over `replace`, each with a `historyMessages.category.*` label; the three toggles flip a boolean flag.
- `handleChangeWindowExceptions` (private, in body, line 173-186): finds the window row by id in `selected.timeSlots`, dispatches `upsertTimeWindow({...row, recurrenceExceptions: serialized})` (granular, the category row is not restamped). No-op when the window is not found.
- `handleChangeParent` (private, in body, line 190-199): reparent the selected category, `sortOrder` = (max `sortOrder` among the new parent's children, self excluded, -1 when none) + 1. Integer append, not the 1024-step fractional keys of shared `sortOrderKeys`.
- Inline sibling append key, three copies: line 192-194 (self excluded), 263-265 (self excluded), 303-305 (no exclusion): `categories.filter(c => c.parentId === P [&& c.id !== self]).reduce((max, c) => Math.max(max, c.sortOrder), -1) + 1`.
- `handleConfirmDelete` (private, in body, line 201-218): when deleting the selected category, reselects the first remaining top-level category (input order, not tree order) or null and closes the mobile sheet; then `recordHistory` + `removeCategory(id)` (subtree cascade is server/slice-side) + `updateAll()`.
- `handleSelect`, `handleOpenWindows`, `handleCloseWindows` (private, in body, line 220-238): selection and modal open/close; on mobile the sheet steps aside (`window.scrollTo({top: 0})`) while the windows modal is open and returns afterwards.
- `performDrop` (private, in body, line 247-282): folder-style drop. Target `{kind: "into", id}` nests under that category, `{kind: "root"}` moves to top level. Returns false (no-op) when the source is missing, the parent would not change, the target is the source, the target is inside the source's subtree (cycle guard via `getCategoryAndDescendants`), or the target id does not exist. Otherwise appends with the sibling max + 1 key, dispatches `upsertCategory`, `updateAll()`, and expands the target row.
- `handleDrop` (private, in body, line 284-293): `performDrop`, then sets `droppedId` for a 700 ms landing flash (timer restarted if one is pending).
- `handleCreate` (private, in body, line 295-332): builds a new `Category` row: `uuidv4()` id, name "New role" (top level) or "New category" (nested), color `SWATCH_PALETTE[categories.length % SWATCH_PALETTE.length]` (round-robin by total count), sibling max + 1 `sortOrder`, all flags false, `locationId` null, `userId: ""`, `timeSlots: []`, `createdAt`/`updatedAt` = now ISO. Selects it, opens the sheet on mobile, expands the parent.
- `toggleExpand` (private, in body, line 334-341): toggles an id in a `Set<string>` state immutably (copy, delete-or-add).
- Inline (line 343-347): name of the category being deleted with fallback "this role"; `isRole = !parentId` (true when not found).
- Inline (line 377): pluralize: `{n} role{n === 1 ? "" : "s"}`.
- Inline (line 378): count of top-level planner rows with a non-null own `categoryId` ("categorized").
- Inline (line 476-478, 513): level-aware wording: "Edit category" / "Edit role", "Delete category?" / "Delete role?" from `parentId`.
- Inline (line 497-501): drag-box label = dragged category's name, null when not dragging.
- Inline (line 397-418): loader and empty-state blocks styled with inline `style` objects (not `.css.ts`).

### client/web/app/(protected)/categories/_components/CategoryEditor/CategoryEditor.tsx

459 lines. `CategoryEditor`: the right-hand editor for one category (header with inline rename, color, parent, default location, the three scheduling toggles, windows mini grid, exceptions modal launcher, sub-category list). All writes go through callback props.

- Constant `SWATCH_PALETTE` (exported, line 50-69): 18 Tailwind-500 hex colors in hue order, red `#ef4444` through rose `#f43f5e`, then slate `#64748b`. The page picks new-category colors from it round-robin.
- Constant `FALLBACK_COLOR` (private, line 71): `"#9ca3af"` (Tailwind gray-400), used when `category.color` is empty (header swatch, sub-category dots).
- Inline (line 130-138): `totalExceptions`: sum over the category's windows of `parseRecurrenceExceptions(w.recurrenceExceptions).length` (shared `planRecurrence`).
- Inline (line 141): avatar initial: first character uppercased, "?" for an empty name.
- Inline (line 145-154): level-aware nouns: `isRole = !parentId`; `selfNoun` "role" / "category"; child noun "category" / "categories" for a role, "sub-category" / "sub-categories" below, singular when exactly 1 child.
- Inline (line 156-174): parent picker options: a "Top-level" null option, then `buildIndentedCategoryList(categories)` (web `utils/categoryUtils`) minus the category itself and its DIRECT children only (deeper descendants stay selectable, so a cycle-making parent is not filtered here; the page's `handleChangeParent` does not guard either). Each option is indented `depth * 12` px with a color dot when the category has a color. The box-drawing `prefix` from the helper is not used.
- Inline (line 176-187): location picker options: "No default" null option, then every location with a `MapPin` icon and its name.
- Inline (line 189-192): location by id and parent category by id via `.find`.
- Inline (line 193-201): header summary joined with " · ": "{n} item(s)" (pluralized), "{n} {childCountLabel}" when there are children, "strict" when strict; null parts filtered out.
- Inline (line 219-222): Enter commits, Escape cancels the inline rename input.
- Inline (line 302-316, 330-343, 392-406): the same hand-rolled pill toggle three times (`button.strictToggle` with `data-on`, `aria-pressed`, a thumb span, and an "On"/"Off" or "Confined"/"Cascades up" label). Not the `Switch` UI primitive.
- Inline (line 372): button suffix " · {n}" only when the exception total is above zero.
- Inline (line 436): pluralize "{n} item" / "{n} items".

### client/web/app/(protected)/categories/_components/CategoryEditor/useInlineEdit.ts

- `useInlineEdit({value, resetKey, onCommit})`: click-to-rename state for one text value. Returns `{editing, draft, setDraft, inputRef, startEdit, commit, cancel}`. Resets the draft and leaves edit mode whenever `resetKey` or `value` changes; focuses and selects the input on entering edit mode. `commit` trims; calls `onCommit(trimmed)` only when non-empty and different from `value`, otherwise restores the draft; always exits edit mode. `cancel` restores the draft and exits. No keyboard handling (the caller wires Enter/Escape).

### client/web/app/(protected)/categories/_components/CategoryEditor/index.ts

- Barrel re-exporting `CategoryEditor` and `SWATCH_PALETTE`.

### client/web/app/(protected)/categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx

175 lines. `CategoryExceptionsModal`: a Radix `Dialog` (own `Dialog.Portal`, no shell portal target) with the category's windows on the left and the selected window's `WindowExceptionEditor` (from `components/events`) on the right; writes go out serialized through `onChangeWindowExceptions(windowId, serialized)`. The header comment (line 48-50) says it "only offers Restore", but the embedded `WindowExceptionEditor` offers Skip/Move as well, and the subtitle says so.

- Constant `FALLBACK_COLOR` (private, line 36): `"#9ca3af"`, second copy of the one in `CategoryEditor.tsx`.
- Inline (line 59-68): sort windows into week order: rank map from shared `orderedWeekDays(weekStartDay)` (day int to position), then `startTime` string compare as tiebreak. Copies the array.
- Inline (line 73-77): selection resets to null on open or category change; effective selection falls back to the first sorted window.
- Inline (line 81-87, 122-124): `parseRecurrenceExceptions(...)` for the selected window, and its `.length` per row as the exception count badge (shown only when above 0).
- Inline (line 135, 148-149): window label `"{WEEKDAY_SHORT_LABELS[day]} {startTime}–{endTime}"`, e.g. "Mon 09:00–17:00" (raw 24h strings, en dash, no overnight marker).
- Inline (line 155-158): `serializeRecurrenceExceptions(next)` from shared `planRecurrence` before calling the prop.

### client/web/app/(protected)/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx

169 lines. `WindowsMiniGrid`: a read-only, clickable (role="button") 24-hour week grid of a category's windows, day columns in the user's week order, blocks painted with a pinstripe gradient; empty state "No time windows yet — click to add some". Any click opens the WeekStructureModal via `onOpen`.

- Constants (private, line 33-38): `TOTAL_HOURS = 24`, `ROW_HEIGHT_PX = 14`, `GRID_HEIGHT_PX = 336`, `DEFAULT_SCROLL_HOUR = 6` (initial scroll lands at 6am).
- `parseTime` (private, line 41-45): "HH:MM" to fractional hour, `"09:30"` -> 9.5; the `"23:59"` sentinel -> 24. No validation (NaN for malformed input).
- `formatHourLabel` (private, line 47-51): hour 0-24 to a compact 12h label: 0 and 24 -> "12a", 12 -> "12p", 1-11 -> "1a".."11a", 13-23 -> "1p".."11p".
- `onKey` (private, in body, line 67-72): Enter or Space on the role="button" wrapper calls `onOpen` (preventDefault).
- Inline (line 62-65): mount-only scroll to `DEFAULT_SCROLL_HOUR * ROW_HEIGHT_PX`.
- Inline (line 93): pinstripe block background string: `repeating-linear-gradient(45deg, transparent 0 5px, ${color} 5px 6.5px), color-mix(in srgb, ${color} 80%, transparent)` (comment says it matches the WeekStructureModal window styling).
- Inline (line 133): windows filtered per day column by `w.day === dayInt`.
- Inline (line 144-147): block geometry: `top = startH / 24 * GRID_HEIGHT_PX`, `height = (endH - startH) / 24 * GRID_HEIGHT_PX`. Overnight windows (`endTime <= startTime`, valid per the domain wrap convention) get zero or negative height and so do not render; the spill into the next day is never drawn.

### client/web/app/(protected)/categories/_components/CategoryTreeNode/CategoryTreeNode.tsx

161 lines. `CategoryTreeNode`: one recursive rail row (grip, expand chevron, color dot, name, item count, hover "+" add-child) that renders its children when expanded. Styles come from the route's `page.css`.

- Type `CategoryDropTarget` (exported, line 22-24): `{kind: "into", id}` | `{kind: "root"}`.
- Inline (line 78): indentation `paddingLeft: 8 + depth * 14` px.
- Inline (line 124-128): level-aware label "Add category to X" (depth 0) / "Add sub-category to X".
- Inline (line 92, 99-102, 129-132): `stopPropagation` on the grip, chevron and add-child spans nested inside the row button (span with role="button" because nested buttons are invalid).

### client/web/app/(protected)/categories/_components/CategoryTreeNode/useCategoryDrag.ts

187 lines.

- Constant `DRAG_THRESHOLD_PX` (private, line 11): 8; movement must exceed it (squared-distance compare) before a drag starts.
- `useCategoryDrag({nodeId, isTopLevel, setDraggedId, setDragOver, onDrop})`: pointer-event drag from a grip (mouse button 0 or touch/pen), window `pointermove`/`pointerup`/`pointercancel` listeners bound at pointerdown, latest callbacks held in refs. Returns `{onGripPointerDown}`. Hit-tests with `document.elementFromPoint` + `closest("[data-category-id]")` (row = `into` target, never itself) or `closest("[data-category-root-zone]")` (= `root` target, only when the dragged node is not top level). Calls `setDragOver` only when the target changes. Drops through `onDrop(nodeId, target)` on pointerup when a drag started and a target exists. Unmount mid-gesture ends the gesture. `preventDefault` on mouse pointerdown to suppress text selection.
- `endGesture` (private, in hook, line 51-64): clears pointer id, flags, listeners, rAF, scroll parent and drop ref, and resets both state setters to null.
- `updateDropTarget` (private, in hook, line 73-100): the hit test above plus a structural equality check on the previous target (`kind` and `id`).
- `autoScrollStep` (private, in hook, line 102-126): rAF loop auto-scrolling the grip's scroll parent while the pointer is within `AUTO_SCROLL_EDGE_PX` of its top or bottom edge (clamped to the viewport), step from `speedForDistance`, all from `components/draggable/autoScroll`; re-runs the hit test when the scroll actually moved. The root scroller uses the viewport bounds.
- `onGripPointerDown` (private, in hook, line 128-183): the gesture entry described above.

### client/web/app/(protected)/categories/_components/CategoryDragBox/CategoryDragBox.tsx

50 lines. `CategoryDragBox` (default export) `({label: string | null})`: a floating pill following the pointer (reuses the `dragBox` class from `components/tasks/lumenTasks.css`), opacity 0.85 while `label` is set and 0 otherwise, keeping the last non-null label through the fade-out. Positions itself every animation frame at `(x - width/2, y - height*0.7)` from a document `pointermove` listener. The rAF loop runs for the whole page lifetime, dragging or not.

### Barrels

- `CategoryTreeNode/index.ts`, `CategoryDragBox/index.ts`, `CategoryExceptionsModal/index.ts`, `WindowsMiniGrid/index.ts`: one-line re-exports, nothing to list.

### client/web/app/(protected)/feedback/page.tsx

33 lines. `FeedbackPage` (default export): `PageHeader` plus the `SupportCard` and `SuggestionWall` side by side; an "Admin view" link to `/admin/feedback` when `useCurrentRole() === "ADMIN"`. No logic to list.

### client/web/app/(protected)/feedback/_components/SuggestionWall/SuggestionWall.tsx

250 lines. `SuggestionWall`: the suggestion composer (title + optional details) and the voted list, loaded from `lib/api/feedback` (`getSuggestions` / `createSuggestion` / `voteSuggestion` / `deleteSuggestion`); delete through a `ConfirmModal`, offered on the user's own rows or to an ADMIN.

- Constant `MIN_TITLE_CHARS` (private, line 44): 3; the Post button stays disabled while the trimmed title is shorter.
- `sortSuggestions` (private, line 46-52): copy sorted by `score` descending, then `createdAt` descending (ISO string compare), then `id` ascending.
- `formatDate` (private, line 54-58): ISO to "Dec 3" with date-fns `format(date, "MMM d")`; empty string for an invalid date. No year.
- `reload` (private, in body, line 72-79): fetches the list into state; on failure sets "Could not load suggestions — try refreshing." (keeps the stale list).
- `handlePost` (private, in body, line 90-98): `useServerAction(createSuggestion)` run with `{title, body: body || undefined}`; on success prepends the created row and clears the fields. The title is sent untrimmed.
- `handleVote` (private, in body, line 102-114): optimistic toggle vote: clicking the current direction resets to 0, otherwise sets 1 / -1; recomputes `upvotes`, `downvotes` and `score = upvotes - downvotes` locally; on API failure reloads the whole list.
- `handleConfirmDelete` (private, in body, line 116-122): optimistic removal from the list, reload on API failure.
- Inline (line 124-126): suggestion by id via `.find` for the confirm text; fallback "this suggestion".
- Inline (line 160-172): status line colored `vars.status.error` for `tone === "error"`, else `vars.status.success`. Same block as `SupportCard.tsx` line 86-98.
- Inline (line 215): meta line "{authorName} · {formatDate(createdAt)}".

### client/web/app/(protected)/feedback/_components/SupportCard/SupportCard.tsx

104 lines. `SupportCard`: support message textarea, an "include a data snapshot" `Switch`, and Send through `useServerAction(sendSupportMessage)`; on success clears the form and shows "Sent — thanks! Replies go to your account email.".

- Constant `MIN_MESSAGE_CHARS` (private, line 22): 10; Send stays disabled while the trimmed message is shorter.
- Inline (line 48-50): hard-coded support address `feedback@circadium.app` (mailto link).
- Inline (line 86-98): status line colored error/success by `status.tone`, same as `SuggestionWall.tsx` line 160-172.

### Barrels

- `feedback/_components/SuggestionWall/index.ts`, `feedback/_components/SupportCard/index.ts`: one-line re-exports.

## 2. Duplicates of existing helpers

1. **`useCategoryDrag`** (`categories/_components/CategoryTreeNode/useCategoryDrag.ts:21`) vs `useTouchDragReorder` (`client/web/components/draggable/useTouchDragReorder.ts:32`). Near-identical skeleton, line for line: the same `DRAG_THRESHOLD_PX = 8` constant (both private), the same ref set (`pointerIdRef`, `draggingRef`, `lastPointRef`, drop ref, `scrollParentRef`, `rafRef`, `removeListenersRef`), the same `endGesture`, the same unmount cleanup, an identical `autoScrollStep` (useCategoryDrag 102-126 = useTouchDragReorder 128-153), the same squared-distance threshold start, the same window `pointermove`/`pointerup`/`pointercancel` binding, the same "unchanged target" check. Differences: useCategoryDrag accepts mouse (button 0, with `preventDefault`), touch and pen, while useTouchDragReorder returns early for anything but touch; the hit test differs (`[data-category-id]` / `[data-category-root-zone]` vs `[data-divider-target]` / `[id^="draggable-"]` + `resolveTouchDropTarget`); the drop runs a callback prop vs `moveToEdge`/`moveToMiddle`; useCategoryDrag has no `consumeDragClick`; state setters arrive as props (held in refs) vs from `DraggableContext`. A generic `usePointerGripDrag({resolveTarget, sameTarget, onStart, onDrop, acceptPointer})` in `components/draggable/` would carry both; each caller keeps only its hit test and drop.
2. **`CategoryDragBox`** (`categories/_components/CategoryDragBox/CategoryDragBox.tsx:10`) vs `DragBox` (`client/web/components/draggable/DragBox.tsx:5`). The same component with a different data source: identical document `pointermove` listener, an identical permanent rAF loop placing the box at `(x - width/2, y - height*0.7)`, the same `dragBox` class from `components/tasks/lumenTasks.css`, the same keep-the-last-label ref trick, the same 0.85 / 0 opacity. Differences: label from a prop vs `currentlyClickedItem.taskTitle` from `DraggableContext`, and `DragBox` also writes `setDisplayDragBox` back into the context. Extract a presentational `FloatingDragPill({label, visible})` into `components/draggable/` and have `DragBox` wrap it.
3. **`useInlineEdit`** (`categories/_components/CategoryEditor/useInlineEdit.ts:11`) vs `useTitleEditor` (`client/web/hooks/useTitleEditor.ts:11`). Same click-to-rename shape: focus and select on entering edit mode, trim, an empty draft is not saved, cancel restores. Differences: `useTitleEditor` is hard-wired to calendar tiles (saves through `handleUpdateTitle` + `updateAll`), owns `handleKeyDown` (Enter/Escape) and `handleBlur`, saves even when the trimmed title is unchanged, and never resets when the source title changes; `useInlineEdit` is generic (`onCommit`), skips unchanged values, resets on `resetKey`/`value` change, and leaves keyboard handling to the caller (CategoryEditor wires Enter/Escape inline, line 219-222). Moving `useInlineEdit` to `client/web/hooks/` (plus an optional `onKeyDown`) would let `useTitleEditor` become a thin wrapper.
4. **`FALLBACK_COLOR = "#9ca3af"`** (`CategoryEditor.tsx:71`, `CategoryExceptionsModal.tsx:36`) vs `UNASSIGNED_COLOR = "#9ca3af"` (`client/web/components/calendar/WeekStructureModal/constants.ts:4`). Identical value, three private-ish copies; semantics differ slightly (WeekStructureModal: a window with no category; here: a category with no color).
5. **`SWATCH_PALETTE`** (`CategoryEditor.tsx:50`) vs `calendarColors` / `FALLBACK_COLORS` / `fallbackCalendarColor` (`client/shared/src/domain/calendarColors.ts`). Not a copy but a competing palette: 18 lowercase Tailwind-500 hexes, 9 of which are in `CALENDAR_COLOR_GROUPS` (uppercase there: `#EF4444`, `#F97316`, `#F59E0B`, `#22C55E`, `#14B8A6`, `#3B82F6`, `#8B5CF6`, `#EC4899`, `#64748B`) and 9 of which the `PopoverColorPicker` never offers (`#eab308`, `#84cc16`, `#10b981`, `#06b6d4`, `#0ea5e9`, `#6366f1`, `#a855f7`, `#d946ef`, `#f43f5e`). So a new category can start with a color the editor's own picker cannot reselect. The round-robin pick (`palette[count % length]`, page.tsx:296) mirrors WeekStructureModal's `TEMPLATE_PALETTE[tplsWorking.length % TEMPLATE_PALETTE.length]` (`WeekStructureModal.tsx:223`, where `TEMPLATE_PALETTE = calendarColors`). Using `FALLBACK_COLORS` (round-robin) or `fallbackCalendarColor(id)` would align the two.
6. **Sibling append key** (`categories/page.tsx:192-194`, `263-265`, `303-305`): `max(-1, sibling sortOrders) + 1`. Shared `appendKey` exists twice (`client/shared/src/domain/goal-handlers/sortOrderKeys.ts:21` for Planner, `client/shared/src/domain/queue-handlers/sortOrderKeys.ts:16` for any `{id, sortOrder}`), but behaves differently: `max(0, ...) + 1024`. The category convention (integer, -1 base) is the same as `client/shared/src/draft/applyDraftWindows.ts:207-220` (`(maxSortOrderByParent.get(parent) ?? -1) + 1`) and `queues/page.tsx:173` (`max(-1, ...) + 1` over queues). So categories have one consistent integer convention spread over four places with no named helper; a `nextCategorySortOrder(categories, parentId, excludeId?)` in `client/shared/src/domain/categoryTree.ts` would serve the page and `applyDraftWindows`.
7. **Week-order window sort** (`CategoryExceptionsModal.tsx:59-68`) vs `client/shared/src/draft/diffDraftWindows.ts:123-135`. Same rank map from `orderedWeekDays(weekStartDay)` and the same `startTime.localeCompare` tiebreak; the only difference is the rank fallback for a day not in the map (`?? a.day` here, `?? 7` there), irrelevant for valid 0-6 days. Neither is exported. A `compareWindowsInWeekOrder(weekStartDay)` in `client/shared/src/domain/weekdays.ts` (or `calendar-core/timeWindow.ts`) would serve both.
8. **`parseTime`** (`WindowsMiniGrid.tsx:41`) vs `timeToMinutes` (`client/shared/src/calendar-core/timeWindow.ts`) plus the `"23:59"` sentinel rule in the private `windowWeekSpan` (same file, line 52-62) and `client/shared/src/draft/draftWindows.ts:205`. Same parse and the same 23:59 -> end-of-day sentinel, but in hours instead of minutes, and without the overnight wrap (`if (endMin <= startMin) endMin += 24 * 60`) that both shared copies apply. That missing wrap is why the mini grid cannot draw overnight windows. Exporting a `windowSpanMinutes(startTime, endTime)` from `timeWindow.ts` would fix the grid and remove the third copy of the sentinel rule.
9. **`formatDate`** (`SuggestionWall.tsx:54`, ISO to "Dec 3", empty string if invalid) vs `formatDateLabel` (`client/web/utils/renderEngineMessage.ts:683`, private, null if invalid) and `formatDeadline` (`client/web/components/draft/JsonTreeView/JsonTreeView.tsx:288`, private, the raw string if invalid). Same date-fns `format(d, "MMM d")`; only the invalid fallback differs. None is exported; `utils/timeFormatting.ts` has no short-date formatter. Candidate: `formatShortDate(iso, fallback)` in `client/web/utils/timeFormatting.ts`.
10. **Pinstripe window background** (`WindowsMiniGrid.tsx:93`) vs `client/web/components/calendar/WeekStructureModal/EventTile/EventTile.tsx:28-33`. Same idiom (`repeating-linear-gradient(45deg, transparent ..., color ...)` over `color-mix(in srgb, color 80%, transparent)`) with different stripe metrics (5px / 6.5px here, 6px / 7.5px there); EventTile also has an unassigned variant (ink 8%). A `windowPinstripe(color, scale)` in `client/web/lib/theme/effects.ts` would keep them in step.
11. **Hand-rolled pill toggles** (`CategoryEditor.tsx:302-316`, `330-343`, `392-406`) vs the `Switch` primitive in `client/web/components/ui` (used by `feedback/_components/SupportCard/SupportCard.tsx:66`). Three copies of a button with `data-on` / `aria-pressed` / thumb span / label; `Switch` (Radix-style `checked` / `onCheckedChange`) does the same job.
12. **`handleCreate` row builder** (`categories/page.tsx:306-321`) vs `makeRoleCategory` (`client/web/app/(protected)/onboarding/_lib/starterCategories.ts:63-86`, another chunk). Same field defaults (icon null, three flags false, `locationId` null, `timeSlots: []`, both timestamps = now ISO). Differences: `makeRoleCategory` trims the name, always has `parentId: null`, takes `userId` and `sortOrder` as arguments; the page builds nested categories too and writes `userId: ""`. A `makeCategoryRow({id, name, color, parentId, sortOrder, userId, nowIso})` in `client/shared/src/domain/` would cover both.

Not existing helpers, but identical copies in another chunk (flagged for the compare pass):

13. **Rolled-up category item counts** (`categories/page.tsx:104-116`) vs `library/page.tsx:274-285` (`categoryCounts`). Identical behavior: per category, the number of top-level planner rows (`library`'s `rootItems = planner.filter(i => !i.parentId)`) whose own `categoryId` is in `getCategoryAndDescendants`. Candidate home: `countRootItemsByCategory(categories, planner)` in `client/shared/src/domain/categoryTree.ts`.
14. **Set toggle** `toggleExpand` (`categories/page.tsx:334-341`) vs `library/page.tsx:446` and `:478`: the same copy-then-delete-or-add `Set` toggle.

## 3. Duplicates within the chunk

1. **Fallback category color** `"#9ca3af"`: `CategoryEditor.tsx:71` and `CategoryExceptionsModal.tsx:36`, identical. With WeekStructureModal's `UNASSIGNED_COLOR` (section 2 #4) there are three copies; single home: one exported constant in `client/shared/src/domain/calendarColors.ts` (e.g. `NEUTRAL_FALLBACK_COLOR`), or at least `categories/_utils/constants.ts`.
2. **Sibling append key**: three copies in `categories/page.tsx` (192-194, 263-265, 303-305); the third does not exclude the row itself because it is new. One helper with an optional `excludeId`; home `client/shared/src/domain/categoryTree.ts` (shared with `applyDraftWindows`, section 2 #6).
3. **Level-aware role / category wording**: `page.tsx` (343-347 "this role" fallback; 476-478 "Edit role" / "Edit category"; 513 "Delete role?" / "Delete category?"), `CategoryEditor.tsx` (145-154 `selfNoun`, `childCountLabel`; 223, 238, 252 aria labels; 418 "Categories" / "Sub-categories" heading), `CategoryTreeNode.tsx` (124-128 "Add category to" / "Add sub-category to"). All derive from `!parentId` (the tree node uses `depth === 0`, equivalent there). Single home: `categories/_utils/categoryNouns.ts` with `categoryNoun(category)` -> "role" / "category" and `childCategoryNoun(category, count)` -> "category" / "categories" / "sub-category" / "sub-categories".
4. **Pluralize by count**: `page.tsx:377` ("role" / "roles"), `CategoryEditor.tsx:194` and `:436` ("item" / "items"). Same `n === 1 ? "" : "s"` idiom; no `pluralize` helper exists anywhere in `client/` (grep found none). Single home: `client/web/utils/` (e.g. next to `joinList.ts`), since the idiom is certainly repeated app-wide.
5. **Category by id via `.find`**: `page.tsx` lines 99, 211, 248, 344, 499 and `CategoryEditor.tsx:191`. Six linear lookups over the same array; one memoized `Map` in the page (passed down or rebuilt in the editor) would replace them. Small gain; mostly a readability point.
6. **Status line colored by tone**: `SuggestionWall.tsx:160-172` and `SupportCard.tsx:86-98`, identical (`status.text` in a `statusText` span colored `vars.status.error` for `tone === "error"`, else `vars.status.success`). Only these two files use this exact pattern over `useServerAction`'s `status`. Single home: a `StatusLine({status})` component, in `feedback/_components/` if it stays route-local, or `components/ui/` if other `useServerAction` callers render the status the same way.
7. **Window label** `"{WEEKDAY_SHORT_LABELS[day]} {startTime}–{endTime}"`: twice in `CategoryExceptionsModal.tsx` (135 and 148-149). A local `windowLabel(w)` helper; the same label probably exists in the WeekStructureModal WindowEditor rail and `WindowExceptionEditor` (outside this chunk, not checked).
8. **Exception count per window** (`parseRecurrenceExceptions(w.recurrenceExceptions).length`): `CategoryEditor.tsx:130-138` sums it over all windows, `CategoryExceptionsModal.tsx:122-124` per row. Same parse; a `countWindowExceptions(window)` next to `parseRecurrenceExceptions` in `client/shared/src/domain/planRecurrence.ts` would serve both. Minor.

## 4. Bloat marks

1. **`client/web/app/(protected)/categories/page.tsx`**, 530 lines. Most of the body is a dozen short handlers bound to page state, which belong where they are. Four pieces are pure domain logic and would read better outside the component:
   - `itemCounts` computation (104-116) -> `countRootItemsByCategory(categories, planner)` in `client/shared/src/domain/categoryTree.ts` (also used by `library/page.tsx`, section 2 #13);
   - the sibling append key (three copies) -> `nextCategorySortOrder` in the same shared file (section 2 #6);
   - the new-row builder inside `handleCreate` (306-321) -> `makeCategoryRow` in `client/shared/src/domain/` (shared with onboarding, section 2 #12);
   - the drop-legality checks inside `performDrop` (248-261: missing source, same parent, self, descendant, unknown target) -> a pure `canReparentCategory(categories, sourceId, newParentId)` in `categoryTree.ts`, which `handleChangeParent` (190-199) could then also call; today the Parent combobox path has no cycle guard at all (the editor only filters out the category itself and its direct children).
   After the move the page keeps its handlers as thin dispatch wrappers, roughly 80 lines shorter.
2. **`client/web/app/(protected)/categories/_components/CategoryEditor/CategoryEditor.tsx`**, 459 lines. No function move is worth making: the logic is a few option builders and a summary string. The size comes from JSX, mainly three copies of the hand-rolled toggle row (section 2 #11); replacing them with `Switch`, or a local `ToggleRow` component, is the gain, not a `CategoryEditor.ts` sibling.

Nothing else in the chunk qualifies: `useCategoryDrag.ts` and `CategoryDragBox.tsx` are duplicates (section 2) rather than bloated, and the feedback files are small.

## 5. Compare index

Paths relative to `client/web/app/(protected)/`.

```
topic | name | file:line | behavior
timer-cleanup | inline | categories/page.tsx:82 | clears pending flash timeout on unmount
category-tree | inline | categories/page.tsx:90 | memoized shared buildCategoryTree(categories)
category-lookup | inline | categories/page.tsx:93 | default selection: first top-level tree node, else null
category-lookup | inline | categories/page.tsx:96 | category by id via find; repeated at 211, 248, 344, 499
category-count | inline | categories/page.tsx:104 | top-level items per category subtree, rolled up, as Map
category-tree | inline | categories/page.tsx:118 | direct children of selected, sorted by compareCategoryNames
category-mutation | replace | categories/page.tsx:132 | recordHistory, upsertCategory with patch, updateAll
category-mutation | handleRename and 5 more | categories/page.tsx:139 | one-field / flag-flip wrappers over replace with history labels
recurrence | handleChangeWindowExceptions | categories/page.tsx:173 | upsertTimeWindow with serialized exceptions; category row untouched
sort-order | handleChangeParent | categories/page.tsx:190 | reparent with append sortOrder; no cycle guard
sort-order | inline | categories/page.tsx:192 | sibling max(-1, sortOrders) + 1; copies at 263, 303
category-mutation | handleConfirmDelete | categories/page.tsx:201 | reselect first top-level, removeCategory, updateAll
category-tree | performDrop | categories/page.tsx:247 | reparent by drop; refuses self, descendant, unknown, same parent
drag | handleDrop | categories/page.tsx:284 | performDrop then 700 ms landed flash id
id-generation | handleCreate | categories/page.tsx:295 | new Category row: uuidv4, round-robin swatch, default flags
set-toggle | toggleExpand | categories/page.tsx:334 | toggle id in Set state immutably
category-label | inline | categories/page.tsx:343 | deleting name fallback "this role"; isRole from parentId
pluralize | inline | categories/page.tsx:377 | "role" / "roles" by count
category-count | inline | categories/page.tsx:378 | top-level items with own non-null categoryId
category-label | inline | categories/page.tsx:476 | "Edit/Delete role" vs "category" by parentId (also 513)
category-lookup | inline | categories/page.tsx:497 | dragged category name for drag pill, null when idle
color | SWATCH_PALETTE | categories/_components/CategoryEditor/CategoryEditor.tsx:50 | 18 Tailwind-500 hexes; half not in calendarColors
color | FALLBACK_COLOR | categories/_components/CategoryEditor/CategoryEditor.tsx:71 | "#9ca3af" for a category without color
recurrence | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:130 | total parsed exceptions across the category's windows
capitalize | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:141 | first character uppercased, "?" when name empty
category-label | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:145 | role/category noun and singular/plural child noun
category-tree | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:156 | parent options: indented list minus self and direct children
location-lookup | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:176 | location options plus "No default" null option
location-lookup | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:189 | location and parent category by id via find
join-list | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:193 | summary parts, nulls dropped, joined with " · "
keyboard | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:219 | Enter commits, Escape cancels inline rename
toggle-ui | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:302 | hand-rolled pill toggle; copies at 330, 392
pluralize | inline | categories/_components/CategoryEditor/CategoryEditor.tsx:194 | "item" / "items" by count; again at 436
inline-edit | useInlineEdit | categories/_components/CategoryEditor/useInlineEdit.ts:11 | rename draft; trims, skips empty/unchanged, focus-selects, resets on key
color | FALLBACK_COLOR | categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:36 | "#9ca3af", second copy
weekday-labels | inline | categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:59 | windows sorted by week-start rank, then startTime
recurrence | inline | categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:81 | parse selected window's exceptions; per-row count at 122
format-time | inline | categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:135 | window label "Mon 09:00–17:00"; again at 148
recurrence | inline | categories/_components/CategoryExceptionsModal/CategoryExceptionsModal.tsx:155 | serialize exceptions before the change callback
layout-math | constants | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:33 | 24 rows x 14 px grid, initial scroll at 6am
format-time | parseTime | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:41 | "HH:MM" to fractional hour; "23:59" gives 24
format-time | formatHourLabel | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:47 | hour to "12a", "9a", "12p", "3p"
keyboard | onKey | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:67 | Enter or Space activates a role=button div
color | inline | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:93 | 45deg pinstripe over 80% color-mix, window idiom
layout-math | inline | categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx:144 | window block top/height px; overnight windows not drawn
layout-math | inline | categories/_components/CategoryTreeNode/CategoryTreeNode.tsx:78 | tree row indent 8 + depth * 14 px
category-label | inline | categories/_components/CategoryTreeNode/CategoryTreeNode.tsx:124 | "Add category to" vs "Add sub-category to" by depth
drag | DRAG_THRESHOLD_PX | categories/_components/CategoryTreeNode/useCategoryDrag.ts:11 | 8 px movement before a drag starts
drag | useCategoryDrag | categories/_components/CategoryTreeNode/useCategoryDrag.ts:21 | grip pointer drag, any pointer; near-copy of useTouchDragReorder
drag | updateDropTarget | categories/_components/CategoryTreeNode/useCategoryDrag.ts:73 | elementFromPoint: row = nest target, rail = root target
drag | autoScrollStep | categories/_components/CategoryTreeNode/useCategoryDrag.ts:102 | rAF edge auto-scroll of grip's scroll parent
drag | CategoryDragBox | categories/_components/CategoryDragBox/CategoryDragBox.tsx:10 | rAF floating label pill at pointer; copy of DragBox
validation | MIN_TITLE_CHARS | feedback/_components/SuggestionWall/SuggestionWall.tsx:44 | trimmed suggestion title needs 3 characters
sort-suggestions | sortSuggestions | feedback/_components/SuggestionWall/SuggestionWall.tsx:46 | score desc, createdAt desc, id asc
format-date | formatDate | feedback/_components/SuggestionWall/SuggestionWall.tsx:54 | ISO to "Dec 3" via date-fns; "" if invalid
data-fetch | reload | feedback/_components/SuggestionWall/SuggestionWall.tsx:72 | fetch suggestions; error message, stale list kept on failure
optimistic-update | handleVote | feedback/_components/SuggestionWall/SuggestionWall.tsx:102 | toggle vote, recompute up/down/score locally, reload on failure
optimistic-update | handleConfirmDelete | feedback/_components/SuggestionWall/SuggestionWall.tsx:116 | remove row locally, reload on failure
status-tone | inline | feedback/_components/SuggestionWall/SuggestionWall.tsx:160 | status text colored error/success by tone
validation | MIN_MESSAGE_CHARS | feedback/_components/SupportCard/SupportCard.tsx:22 | trimmed support message needs 10 characters
status-tone | inline | feedback/_components/SupportCard/SupportCard.tsx:86 | status text colored error/success by tone
```
