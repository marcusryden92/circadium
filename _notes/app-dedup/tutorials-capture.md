# tutorials-capture function inventory

Folders covered: `client/web/app/(protected)/tutorials/` and `client/web/app/(protected)/capture/`, both recursively (`*.css.ts` skipped).

## 1. Inventory

### client/web/app/(protected)/tutorials/page.tsx

- Constant `RAIL_COLLAPSE_KEY` (private, line 58): localStorage key `"circadium.tutorials.railCollapsed"`, stored as `"1"` / `"0"`.
- Constant `FIRST_SLUG` (private, line 59): slug of `TUTORIAL_ARTICLES[0]`, the default article.
- Constant `ORDINAL_BY_SLUG` (private, line 63): `Map<slug, 1-based index>` over the flat `TUTORIAL_ARTICLES` list (one running count across all sections). An id-map built inline at module scope.
- `readHashSlug` (private, line 67): reads `window.location.hash`, strips the leading `#`, returns the slug only if `findArticleIndex(slug) !== -1`, else null; null on the server (`typeof window === "undefined"`).
- `TutorialsPage` (default export): the tutorials reader. Desktop: collapsible left rail of sections and numbered article buttons; mobile: a scope pill opening a `BottomSheet` picker. Main card shows kicker, title, summary, `ArticleBody`, and a previous / next pager.
- Inline (lines 78-102): persisted boolean collapse state. A `useLayoutEffect` reads `localStorage[RAIL_COLLAPSE_KEY] === "1"` once (try/catch for private mode), sets a `railHydrated` flag, then arms `railTransitionsReady` on the next `requestAnimationFrame` (suppresses the collapse transition on first paint via `data-no-transitions`). A second `useLayoutEffect` writes `"1"` / `"0"` back after hydration, try/catch for quota. A `usePersistedBoolean(key)` hook could do this job.
- Inline (lines 106-115): `#slug` deep link; reads the hash on mount and subscribes to `hashchange`, ignoring unknown slugs.
- Inline (lines 117-123): prev / next neighbor lookup in a flat list by index (`activeIndex > 0 ? list[i-1] : null`, `i < len-1 ? list[i+1] : null`); falls back to article 0 if the index is -1.
- `goTo` (useCallback, line 125): sets the active slug, closes the mobile picker, writes `window.location.hash = slug` (try/catch for sandboxed frames), and scrolls `#tutorial-scroll` to top via `document.getElementById(...).scrollTo({ top: 0 })`.
- Inline (lines 162-165): title / aria-label "Expand sidebar" / "Collapse sidebar" by collapsed flag.
- Inline (lines 148, 220): counts "{N} guides" and "Guide {i+1} of {N}" (no pluralize; N is always > 1).

### client/web/app/(protected)/tutorials/_components/ArticleBody/ArticleBody.tsx

- `renderInline` (private, line 23): a minimal inline Markdown renderer, string to ReactNode. Splits on `**bold**` first (`/(\*\*[^*]+\*\*)/g`), wraps matches in `<span className={strong}>`; each remaining part is split on `*italic*` (`/(\*[^*]+\*)/g`), wrapped in `<span className={emphasis}>` when the segment starts and ends with `*` and is longer than 2 characters. No nesting, no escaping, no links or code spans. Keys are array indexes.
- `ArticleBody` (exported): renders a `Block[]` by `kind`: `h` to `<h2>` (plain text, no inline formatting), `p` to `<p>`, `ul` / `ol` to lists, `terms` to a `<dl>` of term / definition rows, `note` to an `<aside>` with a lucide `Lightbulb` icon. Unknown kinds render null. Every text slot except headings and term names goes through `renderInline`.

### client/web/app/(protected)/tutorials/_lib/tutorials.ts

567 lines, almost all static content (no template literals, no computed values in the article bodies).

- Types `Block` (union of `p` / `h` / `ul` / `ol` / `terms` / `note`), `Article` (`slug`, `title`, `summary`, `blocks`), `TutorialSection` (`title`, `articles`).
- Constant `TUTORIAL_SECTIONS` (line 26): 5 sections, 15 articles (slugs `welcome`, `tasks-plans-goals`, `capture`, `roles-categories`, `week`, `locations`, `calendar`, `deadlines-priorities`, `splitting`, `timing-rules`, `queues-dependencies`, `habits`, `views`, `assistant`, `external-calendars`). Text uses `**bold**` and `*italic*` markers consumed by `ArticleBody`'s `renderInline`.
- Constant `TUTORIAL_ARTICLES` (line 561): `TUTORIAL_SECTIONS.flatMap(s => s.articles)`, reading order.
- `findArticleIndex` (line 565): slug to index in `TUTORIAL_ARTICLES` via `findIndex`; -1 when unknown.
- Side note (not a function): line 231 has the subhead "Places you go" inside the `locations` article; the project wording rule names the surface "Locations".

### client/web/app/(protected)/capture/_constants.ts

- Type `TriageType`: `"task" | "plan" | "goal"` (the same three values as `PlannerType`).
- Constant `DEFAULT_DRAFT_DURATION_MIN` (line 3): `30`, the duration given to a jot that has none when it is triaged.
- Constant `TYPE_OPTIONS` (line 5): the three type choices with lowercase `label` ("task" / "plan" / "goal"), a one-line `sub` ("scheduler picks a slot", "fixed time", "holds subtasks") and the keyboard `hint` "1" / "2" / "3". A planner-type label map.

### client/web/app/(protected)/capture/_hooks/useCaptureKeyboard.ts

- `useCaptureKeyboard` (exported hook, line 13): a window `keydown` listener for the triage flow, active only when an item is selected and `paused` is false. Ignores events from `INPUT` / `TEXTAREA` / `SELECT` (Escape blurs the field) and from inside `[data-capture-picker]`. Keys: `1` / `2` / `3` set the draft type to task / plan / goal (hard-coded, not read from `TYPE_OPTIONS.hint`); `x` / `X` trashes; Enter trashes when the type cursor sits on the trailing trash slot (`typeCursor === typeKeys.length`), else commits with `markReady = true`; ArrowUp / ArrowDown move the selection through `queue` with wrap-around (no-op under 2 items or when the selected id is not in the queue); ArrowLeft / ArrowRight cycle the type cursor over `typeKeys.length + 1` slots with wrap-around and set the draft type when the slot is a type.
- Inline (line 68 and line 74): wrap-around index step `(i + delta + n) % n`, used twice.
- Inline (lines 39-45): the "is the event target an editable field" check (`tagName` in INPUT / TEXTAREA / SELECT). It does not consider `contentEditable`.

### client/web/app/(protected)/capture/_components/CategoryPicker/CategoryPicker.tsx

- Type `CategoryOption` (private): `{ id, name, color?, depth }`.
- Constant `NO_CATEGORY` (private, line 37): the sentinel option, empty-string id, name "No category", depth 0.
- `CategoryPicker` (exported): a custom single-select category dropdown (props `categories`, `value` id, `onChange(id)`, `selected` row). Trigger shows a `CategoryDot` plus the selected name, or a muted "No category". The list is `NO_CATEGORY` followed by `buildIndentedCategoryList(categories)` (tree order) mapped down to `{ id, name, color, depth }`; each row is indented `depth * space["3"]` px with an empty spacer span, a dashed-circle swatch for the none option, a `CategoryDot` for colored rows, or a blank 10 px spacer. Keyboard: `useListKeyboardNav` for the list, ArrowDown / Enter / Space open, Escape closes; `useClickOutside` closes; on open the active index jumps to the current value (or 0). Selecting refocuses the trigger. Marks itself `data-capture-picker` so `useCaptureKeyboard` stands aside. Styles come from the route's `page.css.ts`, plus inline styles for the swatch and spacers.
- Inline (lines 62-67): maps `buildIndentedCategoryList` output to the option shape, dropping the box-drawing `prefix` the helper computes.

### client/web/app/(protected)/capture/page.tsx

- `CapturePage` (default export): the Capture inbox triage surface. Left rail: quick-add input plus the queue of untriaged jots with ages; right pane (a `BottomSheet` on mobile): the selected jot's triage card with type cards (task / plan / goal / trash), duration, deadline or start, category, save / save-as-draft / trash, and a "file under existing goal" nest modal.
- Inline (lines 115-124): the triage queue = `planner.filter(isUnprocessed)` sorted by `createdAt` ascending (oldest first) via `new Date(...).getTime()` subtraction.
- Inline (lines 134-142): auto-pin selection to `queue[0]` when nothing is selected or the selected id has left the queue; null when the queue is empty.
- Inline (lines 144-148): `selected` = the queue row with `selectedId`, else null (an id lookup with `find`, rebuilt per render of the memo).
- Type `Draft` (local, line 160): `{ type, duration, deadline, starts, categoryId }`, form state for the triage card. Defaults: task, `DEFAULT_DRAFT_DURATION_MIN`, empty strings.
- Inline (lines 190-202): seeds the draft from the selected row. `plannerType` to `TriageType` by a nested ternary (plan / goal / else task, an identity map today); `duration` falls back to `DEFAULT_DRAFT_DURATION_MIN` when 0 or less; `deadline` = `selected.deadline.slice(0, 10)` and `starts` = `selected.starts.slice(0, 16)`. Both slices take the UTC wall clock out of a stored ISO string ("2026-12-03T23:00:00.000Z" gives "2026-12-03" even where it is already Dec 4 locally), not the local date or time.
- Inline (lines 206-218): nest targets = top-level (`parentId == null`), triaged, `plannerType === "goal"` rows other than the selected one, sorted by title with `localeCompare` (empty title as "").
- Inline (lines 220-223): keeps the type cursor on the index of `draft.type` in `typeKeys`.
- `advanceAfterSelectedId` (useCallback, line 225): after an item leaves the queue, selects the next row, else the previous one, else null.
- `handleQuickAdd` (useCallback, line 234): on Enter with a non-blank trimmed title, appends a full new `Planner` literal (uuidv4 id, `plannerType: "task"`, `isReady: true`, `isTriaged: false`, `duration: 0`, `priority: PRIORITY_DEFAULT`, every optional column null, `sortOrder: 0`, `useParentLocation: false`, `createdAt` = `updatedAt` = now ISO) through `updatePlannerArray` with the `historyMessages.capture.jot(title)` undo label, then clears the input. An inline "new untriaged planner row" factory.
- `applyTriage` (useCallback, line 284): `(row, isReady, typeOverride?)` to a triaged row: `plannerType` = override or draft type; `duration` = 0 for goals else `Math.max(1, draft.duration)`; `deadline` = `new Date(draft.deadline).toISOString()` or null (a bare "YYYY-MM-DD" parses as UTC midnight); `starts` = `new Date(draft.starts).toISOString()` only for plans (a "YYYY-MM-DDTHH:mm" string parses as local time), else null; `categoryId` = draft id or null; `isTriaged: true`; `updatedAt` now.
- `commitSelected` (useCallback, line 308): applies `applyTriage` to the selected row with `isReady` forced false for goals (a goal needs subtasks before it can be readied), labelled `historyMessages.capture.save(title)`, then advances the selection.
- `commitNest` (useCallback, line 338): the "file under existing goal" path. Triages the selected row as a goal with its current readiness (`applyTriage(p, p.isReady === true, "goal")`) on a mapped copy of the planner, then runs shared `demoteRootIntoGoal(triaged, id, targetId, queues, dependencies)`; an `{ error }` result goes to `nestError`, an array is committed through `updatePlannerArray` labelled `historyMessages.item.demote(title, targetTitle ?? "goal")`, then the modal closes and the selection advances.
- `skipSelected` (useCallback, line 377): advances the selection without changing the row.
- `trashSelected` (useCallback, line 382): shared `deleteGoal({ updateAll, taskId })` on the selected row, then advances.
- `setDraftType` (useCallback, line 389): patches `draft.type`.
- Inline (lines 410-413): `selectedCategory` = `categories.find(c => c.id === draft.categoryId) ?? null`, null for the empty id. A category-by-id lookup.
- Inline (lines 415-417): nest target title by `find` over `targetGoals`, "Untitled" for an empty title, null when nothing is picked.
- Inline (lines 422-426): breadcrumb position "N of M" (`Math.max(0, findIndex) + 1`).
- Inline (lines 431-433): "captured 5 minutes ago" via date-fns `formatDistanceToNowStrict(new Date(createdAt), { addSuffix: true })` (strict: "5 minutes ago", "1 hour ago", no "about"). The queue rows in the same file use `ageLabel` ("5m") for the same timestamp.
- Inline (lines 479-482): duration field shows an em dash at 0.4 opacity for goals; for others a number input `Number(value) || 0` (an empty or invalid entry becomes 0, later raised to 1 by `applyTriage`).
- Inline (line 555): primary button label "Save" for goals, "Save & mark ready" otherwise.
- Inline (lines 568-570): header summary "Inbox empty" or "`N` to triage · raw notes → schedulable items" (no pluralize needed).
- Inline (lines 628-629): mobile row highlight only while the sheet is open.
- Inline (lines 687-693): a `role="button"` span with inline underline styles that `router.push("/library")` (a link rendered as a span; no keyboard handler).
- Inline (lines 710-718): three BottomSheet outside / Escape handlers that `preventDefault` while the nest modal is open (same three-line guard repeated).
- Inline styles (lines 603-609, 615-619, 659, 690): flex-center loader wrapper, icon margins and opacity, link underline; candidates for `page.css.ts`.

## 2. Duplicates of existing helpers

Each pair below was read on both sides.

- **`capture/page.tsx:199-200` and `:292-298` vs shared `formatDatetimeLocal` / `parseDatetimeLocal`** (`client/shared/src/domain/datetime/formatDatetimeLocal.ts`). The shared pair converts an ISO string to the LOCAL "YYYY-MM-DDTHH:mm" picker value ("" for null or invalid) and back to ISO ("" for empty or invalid). Capture does it by hand and gets it wrong. (a) It seeds with `iso.slice(0, 16)` / `iso.slice(0, 10)`, which is the UTC wall clock, not local. (b) It writes back with `new Date(value).toISOString()`, which reads "YYYY-MM-DDTHH:mm" as local but a bare "YYYY-MM-DD" as UTC midnight. The `DateTimePicker` source comment warns about exactly this. Effect: a plan start that is already set shows shifted by the UTC offset, and saving again moves it by that offset. A deadline picked in capture is stored as UTC midnight, which lands on the previous local evening west of UTC. Item detail (`DateSection`, `EditDrawer`) stores deadlines as local datetimes through `formatDatetimeLocal`, so the two surfaces also use different deadline conventions. Not identical; capture should use the shared pair (`formatDatetimeLocal(x).slice(0, 10)` for the date-only picker).
- **`capture/page.tsx:234-271` (`handleQuickAdd`) vs `components/ui/shell/CapturePalette/CapturePalette.tsx:51-93` (`saveNote`)**. The 30-field `Planner` literal for a new untriaged jot is the same field for field: uuidv4 id, task, `isReady: true`, `isTriaged: false`, `duration: 0`, `PRIORITY_DEFAULT`, all nulls, `sortOrder: 0`, `useParentLocation: false`, timestamps now. Both pass the same `historyMessages.capture.jot` label to `updatePlannerArray`. Differences: the palette also fires `captureEvent("item_captured")` and returns a boolean; the capture page fires no analytics event, so jots added on the page are not counted. Suggested home: a framework-free `buildCaptureJot({ title, userId, now })` in `client/shared/src/domain/` (next to `historyMessages`), with the analytics call left at each call site.
- **`capture/_hooks/useCaptureKeyboard.ts:39-45` vs `hooks/useCalendarUndoRedoShortcut.ts:47-52`**: both skip global shortcuts while typing in a field. The undo hook uses `target.closest("input, textarea, select") || target.isContentEditable`. Capture checks only the target's own `tagName` (no ancestors) and ignores contentEditable, and it adds "Escape blurs the field". There is no shared helper yet. Suggested `isEditableTarget(target)` in `client/web/utils/` (DOM-specific).
- **`capture/_hooks/useCaptureKeyboard.ts:68` and `:74` vs `components/GoalPickerList/GoalPickerList.tsx:81`**: the same wrap-around step, `(idx + delta + n) % n`. GoalPickerList jumps to the first or last item when nothing is selected (`idx < 0`); capture returns early in that case. `hooks/useListKeyboardNav.ts:51-56` clamps rather than wraps, so it is not a match. Small; a `wrapIndex(i, delta, n)` in `client/shared/src/domain/generalUtils` would cover all three.
- **`tutorials/page.tsx:78-102` (persisted rail-collapse boolean) vs `components/ui/shell/Sidebar/Sidebar.tsx:52-71`**: same load-once / write-after-hydration localStorage pattern with "1" / "0", try/catch on both sides, and a `hydrated` gate. The Sidebar uses `useEffect` and has no transitions-ready flag; tutorials uses `useLayoutEffect` plus a `requestAnimationFrame` that arms `railTransitionsReady`. Cross-chunk copies that match line for line: `app/(protected)/library/page.tsx:221-247` (identical to tutorials, same comments, key `circadium.library.railCollapsed`) and `app/(protected)/calendar/page.tsx:246-268` (identical shape, key `circadium.engine.collapsed`, state names `hydrated` / `transitionsReady`). Suggested `usePersistedFlag(key, { suppressFirstTransition })` in `client/web/hooks/`, returning `[value, setValue, transitionsReady]`.
- **`capture/page.tsx:206-218` (nest targets) vs `app/(protected)/items/[id]/_components/SideCards/SideCards.tsx:448-460`** (cross-chunk): identical. Both filter top-level, triaged, goal-typed rows other than the current item and sort them by title with `localeCompare`. **`app/(protected)/library/page.tsx:407-419` (`nestTargets`) differs**: it works over `rootItems`, also drops completed goals (`!plannerCompletedEnd(i)`), and excludes a set of selected ids. So capture and item detail offer completed goals as nest targets and the library does not. All three feed `GoalPickerList`. Suggested `demoteTargetGoals(planner, excludeIds)` next to `demoteRootIntoGoal` in `client/shared/src/domain/goal-handlers/`, with the completed-goal rule decided once.
- **`capture/_components/CategoryPicker/CategoryPicker.tsx:59-70` vs `app/(protected)/items/[id]/_components/IdentityCard/CategorySection/CategorySection.tsx:12-40`** (cross-chunk): the option list is the same: "No category" first, then `buildIndentedCategoryList(categories)` indented `depth * space["3"]` with a color swatch. The widgets differ: capture has its own dropdown with `useListKeyboardNav` and `useClickOutside`, a 10 px `CategoryDot`, and an empty-string id for none. CategorySection uses the design-system `Combobox` with an inline 9 px swatch span and a null value for none. Both drop the helper's box-drawing `prefix`. A shared `categoryOptions(categories)` or a `CategorySelect` in `components/ui` would unify them; the capture picker could probably become the `Combobox`.
- **`capture/page.tsx:431-433` vs `utils/timeFormatting.ts` `ageLabel` and `components/draft/ChatHistoryPopover` `formatUpdatedAt`**: a relative "captured 5 minutes ago" label from date-fns `formatDistanceToNowStrict` with a suffix. Not identical to any helper. `ageLabel` gives the bare "5m" (and the queue rows in the same file use it for the same timestamp); `formatUpdatedAt` uses non-strict `formatDistanceToNow` ("about 1 hour ago", empty string for invalid input); `formatLastRun` gives "5m ago". This is the only strict-distance call in web. Related, not a duplicate; worth one `relative-time` decision.
- **No existing helper found for**: `renderInline` (`**bold**` / `*italic*` markup; the only splitter of its kind in `client/`), `readHashSlug` / the `hashchange` deep link (the only hash routing in web), `TYPE_OPTIONS` (the only planner-type label table; `TypeBadge` was not checked beyond a grep for label-map constants).

## 3. Duplicates within the chunk

- **Rail / sheet article rows, `tutorials/page.tsx:177-191` and `:275-290`**: the same section loop, `active = a.slug === activeSlug`, `ORDINAL_BY_SLUG.get(slug)` number, `goTo(slug)` click and `aria-current`. Only the class names and the trailing chevron differ. A small `ArticleRow` (or a row-render helper) in `tutorials/_components/` would remove the copy.
- **Type keys hard-coded twice, `capture/_hooks/useCaptureKeyboard.ts:46-51` vs `capture/_constants.ts` `TYPE_OPTIONS[].hint`**: the hook maps "1" / "2" / "3" to task / plan / goal by hand while the constant already carries `hint` per key. Same behavior today; two sources of truth. The hook could look up `typeKeys.find(...)` by hint.
- **Index-of-selected lookups, `capture/page.tsx:227`, `:424` and `useCaptureKeyboard.ts:65`**: `queue.findIndex(q => q.id === id)` three times. The page also does id-to-row `find` four times (`:146`, `:360`, `:412`, `:416`). Not worth a helper alone; an `idMap` memo over `planner` would serve the page.
- **Two age formats for one timestamp, `capture/page.tsx:431` (`formatDistanceToNowStrict`, "5 minutes ago") vs `:642` (`ageLabel`, "5m")**: deliberate density difference, but the same fact. Keep both or pick one; listed so the cross-worker pass sees it.
- **"No category" literal twice, `CategoryPicker.tsx:39` and `:98`**: `NO_CATEGORY.name` and the trigger fallback. `triggerLabel` could read `NO_CATEGORY.name`.
- **Neighbor selection, `tutorials/page.tsx:119-123` (prev / next by index) vs `capture/page.tsx:225-231` (`advanceAfterSelectedId`: next else prev)**: similar index-neighbor logic doing different jobs (pager vs advance after removal). Not a real duplicate; no move suggested.

## 4. Bloat marks

- **`client/web/app/(protected)/capture/page.tsx`, 765 lines.** About 230 lines are non-JSX logic inside the component; the rest is one large render plus a `triageInner` fragment of about 120 lines. Worth moving:
  - `handleQuickAdd`'s planner literal: to the shared `buildCaptureJot` described in section 2, which also serves `CapturePalette`.
  - The draft seed (lines 190-202, as `draftFromPlanner(row): Draft`) and `applyTriage` (as a pure `applyTriageDraft(row, draft, isReady, typeOverride?)`), plus the `Draft` type and its default: to `capture/_utils/triageDraft.ts`. Both are pure given the draft. Moving them is also where the date-conversion fix (`formatDatetimeLocal` / `parseDatetimeLocal`) lands, and they become unit-testable.
  - The queue selector (lines 115-124) and nest-target selector (lines 206-218): to the same `_utils` file, or to the shared `demoteTargetGoals` for the second.
  - Component extraction (not a function move, but the larger gain): `triageInner` plus the nest `ConfirmModal` body read as a `TriageCard` component in `capture/_components/`. The page would keep selection and queue state only.
- **`tutorials/page.tsx` (300 lines), `ArticleBody.tsx` (114), `CategoryPicker.tsx` (196), `useCaptureKeyboard.ts` (96)**: nothing qualifies. Their only movable logic is the rail-collapse block, which belongs in a shared hook (section 2) rather than a sibling file.
- **`tutorials/_lib/tutorials.ts` (567 lines)**: content data, already in `_lib`; no action.

## 5. Compare index

topic | name or "inline" | file:line | behavior in at most 12 words
--- | --- | --- | ---
storage | RAIL_COLLAPSE_KEY | client/web/app/(protected)/tutorials/page.tsx:58 | localStorage key for the tutorials rail collapse flag
id-map | ORDINAL_BY_SLUG | client/web/app/(protected)/tutorials/page.tsx:63 | slug to 1-based reading-order number over all articles
url-params | readHashSlug | client/web/app/(protected)/tutorials/page.tsx:67 | location hash to known article slug, else null
storage | inline | client/web/app/(protected)/tutorials/page.tsx:82 | persisted collapse boolean, "1"/"0", hydration gate, rAF transitions flag
url-params | inline | client/web/app/(protected)/tutorials/page.tsx:106 | hashchange listener syncing active article from the hash
list-neighbors | inline | client/web/app/(protected)/tutorials/page.tsx:119 | previous and next item by index, null at ends
dom-geometry | goTo | client/web/app/(protected)/tutorials/page.tsx:125 | set slug, write hash, scroll reader pane to top
markdown-inline | renderInline | client/web/app/(protected)/tutorials/_components/ArticleBody/ArticleBody.tsx:23 | **bold** and *italic* spans to React nodes, no nesting
content | TUTORIAL_SECTIONS | client/web/app/(protected)/tutorials/_lib/tutorials.ts:26 | five sections, fifteen block-structured tutorial articles
content | TUTORIAL_ARTICLES | client/web/app/(protected)/tutorials/_lib/tutorials.ts:561 | flat article list in reading order
search-match | findArticleIndex | client/web/app/(protected)/tutorials/_lib/tutorials.ts:565 | slug to article index, -1 when unknown
planner-type-labels | TYPE_OPTIONS | client/web/app/(protected)/capture/_constants.ts:5 | task/plan/goal labels, one-line descriptions, keyboard hints 1-3
planner-defaults | DEFAULT_DRAFT_DURATION_MIN | client/web/app/(protected)/capture/_constants.ts:3 | 30-minute default duration for triaged jots
keyboard | useCaptureKeyboard | client/web/app/(protected)/capture/_hooks/useCaptureKeyboard.ts:13 | window keys: 1-3 type, x trash, Enter save, arrows cycle
keyboard | inline | client/web/app/(protected)/capture/_hooks/useCaptureKeyboard.ts:39 | skip when target tag is INPUT/TEXTAREA/SELECT; Escape blurs
wrap-index | inline | client/web/app/(protected)/capture/_hooks/useCaptureKeyboard.ts:68 | (i + delta + n) % n wrap-around step, used twice
category-tree | NO_CATEGORY | client/web/app/(protected)/capture/_components/CategoryPicker/CategoryPicker.tsx:37 | sentinel option, empty id, "No category"
category-tree | inline | client/web/app/(protected)/capture/_components/CategoryPicker/CategoryPicker.tsx:59 | "No category" plus buildIndentedCategoryList mapped to id/name/color/depth
filter-planners | inline | client/web/app/(protected)/capture/page.tsx:115 | isUnprocessed rows sorted by createdAt ascending (oldest first)
id-map | inline | client/web/app/(protected)/capture/page.tsx:144 | selected row by id via find, else null
format-date | inline | client/web/app/(protected)/capture/page.tsx:199 | ISO slice(0,10)/(0,16) to picker value; UTC, not local
filter-planners | inline | client/web/app/(protected)/capture/page.tsx:206 | top-level triaged goals except self, sorted by title
list-neighbors | advanceAfterSelectedId | client/web/app/(protected)/capture/page.tsx:225 | select next row, else previous, else null
planner-factory | handleQuickAdd | client/web/app/(protected)/capture/page.tsx:234 | full untriaged task Planner literal from a title, uuidv4 id
planner-triage | applyTriage | client/web/app/(protected)/capture/page.tsx:284 | stamps type, duration, deadline, starts, category, isTriaged onto row
format-date | inline | client/web/app/(protected)/capture/page.tsx:292 | picker value to ISO via new Date; date-only reads UTC
planner-triage | commitSelected | client/web/app/(protected)/capture/page.tsx:308 | triage selected row, goals forced unready, then advance
planner-triage | commitNest | client/web/app/(protected)/capture/page.tsx:338 | triage as goal then demoteRootIntoGoal under target goal
category-lookup | inline | client/web/app/(protected)/capture/page.tsx:410 | category row by draft categoryId, null when empty
relative-time | inline | client/web/app/(protected)/capture/page.tsx:431 | formatDistanceToNowStrict with suffix: "captured 5 minutes ago"
relative-time | inline (ageLabel call) | client/web/app/(protected)/capture/page.tsx:642 | queue row age "5m" via ageLabel
validation | inline | client/web/app/(protected)/capture/page.tsx:493 | number input to Number or 0; applyTriage raises to 1
