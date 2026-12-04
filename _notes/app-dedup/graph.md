# graph function inventory

Covers `client/web/app/(protected)/graph` recursively: `page.tsx`, `_lib/graphModel.ts`, `_components/GraphCanvas`, `_components/MarkerMenu` (`*.css.ts` and `index.ts` re-exports skipped).

## 1. Inventory

### client/web/app/(protected)/graph/_lib/graphModel.ts

791 lines, no React. Pure model + layout for the graph timeline. Imports date-fns (`addDays`, `format`, `startOfDay`), shared `plannerIdFromEventId`, `isCompletedSegmentEventId`, `sortQueueMembers`, `plannerIsCompleted`, `TIME_CONSTANTS`.

- Type `GraphSpan` `{ start: number; end: number }` (epoch ms).
- Constant `INDEPENDENT_LANE_KEY = "independent"`: lane key for the trailing "Uncategorized" lane and the laneKey stamped on every non-queue node.
- Constants `ZOOM_MIN_PX_PER_DAY = 6`, `ZOOM_MAX_PX_PER_DAY = 960`: zoom range in px per day (6 px/day = season view, 960 px/day = 40 px/hour).
- Constants `NODE_HEIGHT_MIN = 18`, `NODE_HEIGHT_MAX = 30` (private): node pill height range in px.
- `nodeHeightForZoom(pxPerDay)`: node height in px, log-interpolated over the zoom range: `t = clamp01(ln(pxPerDay/6) / ln(960/6))`, returns `round(18 + t * 12)`. So 6 px/day -> 18, 960 px/day -> 30, about 76 px/day -> 24. Clamps outside the range. The log fraction is the same formula a log slider uses (see GraphCanvas/page `zoomToSlider`).
- `bandRootHeight(nodeHeight)`: height of a leaf-view band's root card, `max(14, round(nodeHeight * 0.65))` (18 -> 14, 30 -> 20).
- Constant `GRAPH_METRICS` (layout px): `rowSpacing 8`, `lanePadTop 8`, `lanePadBottom 14`, `laneHeadHeight 26`, `headerLanePadBottom 2`, `dockNodeWidth 150`, `dockGap 56`, `dockNodeGap 10`, `rightPad 48`, `minRowGapX 6`, `bandGap 12`.
- `makeRootResolver(planner)` (private): returns a memoized `(id) => rootId | null`. Builds `parentById` (id -> parentId ?? null), walks up the parent chain with a `seen` set (cycle guard). Returns the id whose parent is null; returns null when the id or any ancestor is not in the planner array, or on a cycle. Cache per resolver. Nearly the same job as shared `getRootParentId` (see section 2) but Map-based, cached, cycle-safe and null for orphans.
- `makeStaleSegmentCheck(planner)` (private): returns `(eventId, plannerId) => boolean`, true when the event id is a completed-segment id (`isCompletedSegmentEventId`) AND the planner is a goal-typed row that has at least one child (built as: set of goal ids, then set of those that appear as some row's `parentId`). Excludes split-segment history from a task later retyped into a goal container.
- `aggregateRootSpans(calendar, planner, accept)` (private): for every calendar event with `extendedProps.eventType === "planner"`, maps event id -> planner id via `plannerIdFromEventId`, skips when `accept(eventId, plannerId)` is false, resolves the root via `makeRootResolver` (skip if null), parses `start`/`end` with `Date.parse` (skip NaN), and keeps a min-start / max-end span per root id. Returns `Map<rootId, GraphSpan>`. Mutates the span objects in place when widening.
- `buildRootSpans(calendar, planner)`: `aggregateRootSpans` accepting every event except stale segments. One span per root covering all its placed events.
- `buildRootOrderingSpans(calendar, planner)`: same, but also drops every completed-segment event and every event whose planner row is completed (`plannerIsCompleted`). Span of uncompleted work only.
- `buildLeafSpans(calendar, planner)`: `Map<rootId, Map<leafPlannerId, GraphSpan>>`, same event filters as `buildRootSpans` (planner events, stale segments skipped, NaN skipped), min/max per leaf planner id. Re-implements the min/max fold of `aggregateRootSpans` inline (lines 176-197) instead of reusing it.
- Types `GraphLeaf`, `GraphNode` (span, orderingSpan, laneKey, completed, unreadyGoal, leaves), `GraphLane` (key, queue, category, title, depth, headerOnly, nodes, memberOrderRows).
- `sortNodesByStart(nodes)` (private): copy sorted by `span.start` ascending, nodes without a span last (POSITIVE_INFINITY), tiebreak `title.localeCompare` (empty title for null).
- `buildGraphLanes({ planner, queues, dependencies, categories, spans, orderingSpans?, leafSpans?, showCompleted, showLooseTasks? })`: the lane list. Steps:
  - `plannerById` id map; `knownCategoryIds` set.
  - Inline (line 272): queues sorted by `sortOrder`, then `createdAt.localeCompare`, then `id.localeCompare`.
  - `toLeaves(rootId)` (inner): leaves for a root from `leafSpans`; rows missing from the planner skipped; `completed` via `plannerIsCompleted`; sorted by span start then title; returns `[]` when no leaf id differs from the root id (a lone own block is nothing to expand).
  - `toNode(row, laneKey)` (inner): builds a `GraphNode`; `orderingSpan` falls back to `spans`; `unreadyGoal = plannerType === "goal" && isReady !== true`.
  - Inline (line 315): per queue, member rows via shared `sortQueueMembers` then id-map lookup (missing dropped); collects `queuedIds`.
  - Inline (line 324): groups queues by `categoryId` when the category exists, else `unattachedQueues`. Manual `Map.get / push / set` group-by.
  - `toQueueLane(queue, depth)` (inner): lane keyed by queue id, title `queue.title || "Untitled queue"`, nodes filtered by `showCompleted || !completed`, `memberOrderRows` = full member rows incl. completed.
  - Unattached queue lanes come first, depth 0.
  - Inline (line 356): set of dependency endpoint ids (predecessor and successor).
  - Inline (line 362): independent-node filter: root (`parentId == null`), `isTriaged`, type task or goal, not queued, and (goal OR `showLooseTasks` OR dependency endpoint); then completed filter.
  - Inline (line 379): nodes grouped by category id (unknown or null category -> null key). Manual group-by.
  - Inline (line 390): category children-by-parent map. Categories sorted by `sortOrder`, then `name.localeCompare` (plain, not natural), then `id`; a parent not in the set -> top level (null key). Already listed in the utils inventory. Hand-rolled equivalent of shared `groupByParent` with a different sort (see section 2).
  - `subtreeHasContent(categoryId)` (inner, memoized, seeded false before recursion as a cycle guard): true if the category has direct nodes, attached queues, or any descendant with content.
  - `walkCategory(category, depth)` (inner): depth-first pre-order walk; skips empty subtrees; pushes a category lane (`key "category:<id>"`, `headerOnly` when no direct nodes, nodes via `sortNodesByStart`), then its attached queue lanes at `depth + 1`, then children at `depth + 1`.
  - Trailing "Uncategorized" lane (key `INDEPENDENT_LANE_KEY`) when any node has no category.
- Types `LaidLeaf`, `LaidNode` (x, w, y, row, docked, leaves), `LaidLane` (y, height, rows, nodes), `GraphLayout` (domainStart, domainEnd, pxPerDay, nodeHeight, width, height, lanes, nodeById, dockX, nowX, scheduleEndX).
- `layoutGraph(lanes, { pxPerDay, now })`: pixel layout.
  - Domain: min span start / max span end over all lane nodes; empty -> `[now, now + 13 days]`; always widened to include `now`; then padded by 1 day each side (`TIME_CONSTANTS.MS_PER_DAY`).
  - Inline `toX(t) = ((t - domainStart) / MS_PER_DAY) * pxPerDay` (line 529). Same formula re-declared in `buildGraphTicks` (line 712).
  - Dock: when any node lacks a span, `dockX = toX(domainEnd) + 56`; docked node i sits at `dockX + i * (150 + 10)`, width 150.
  - Placed node: `x = toX(start)`, `w = max(nodeHeight, toX(end) - x)` (min width = height). Leaves the same.
  - Row assignment per lane: header-only lane = height `26 + 2`, no rows. Queue lane without bands: alternate rows `index % 2` (weave), at most 2 rows. Queue lane with bands: one row per member, band rows taller. Non-queue lane: greedy interval packing of non-band nodes sorted by x into the first row whose last right edge + 6 <= x (first-fit), then each band on its own row after them, sorted by x. Empty lane gets one empty row.
  - Band height = `bandRootHeight + 12 + nodeHeight`; leaf pills sit at `rowY + rootHeight + 12`.
  - Lane height = `26 + 8 + sum(row heights) + (rows - 1) * 8 + 14`. Rows start at `laneY + 26 + 8`.
  - `width = ceil(maxRight + 48)`; `scheduleEndX = max(toX(rawMaxEnd), rightmost non-docked pill edge)` or null when nothing is scheduled; `nowX = toX(now)`.
- Types `GraphTickUnit` ("hour" | "day" | "week" | "month"), `GraphTick` `{ x, label, unit }`, `GraphTickUnits` (per-unit booleans).
- Constants (private): `MAX_TICK_DAYS = 1500` (loop cap), `TICK_LINE_MIN_SPACING = 10` px, `TICK_LABEL_MIN_SPACING` `{ hour 44, day 56, week 56, month 32 }` px, `HOUR_LABEL_STRIDES = [1, 2, 3, 6, 12]`.
- `buildGraphTicks(layout, weekStartDay, units, window?)`: vertical time markers.
  - Per-unit spacing px: hour `pxPerDay/24`, day `pxPerDay`, week `pxPerDay*7`, month `pxPerDay*28`. A unit's lines show when enabled and spacing >= 10; its label is "" when spacing < the per-unit label minimum.
  - Dedup: `Math.round(x * 2)` key set (half-pixel), first push wins.
  - Day loop over local midnights (date-fns `startOfDay`/`addDays`) inside the domain: day 1 of month -> month tick label `format "MMM"` ("Jun"); else weekday == weekStartDay -> week tick `"MMM d"` ("Jun 29"); else day tick `"EEE d"` ("Mon 29"). Coarsest visible unit wins.
  - Hour loop (when visible): label stride = first of [1,2,3,6,12] with `stride * hourSpacing >= 44`, else no labels; label `format "HH:mm"` ("14:00") on hours divisible by the stride. Range clipped to the optional pixel `window` converted back to time. Hours that coincide with a day tick are dropped by the dedup.

### client/web/app/(protected)/graph/page.tsx

644 lines. `GraphPage` client page: header controls (desktop inline, mobile `BottomSheet`), legend row, cycle-error banner, and `GraphCanvas`. Reads calendar data hooks (`usePlanner`, `useCategories`, `useQueues`, `useDependencies`, `useCalendarEvents`, `useWeekStartDay`), `useCalendarActions`, `useCalendarLookups().queueCategoryByRootId`.

- `zoomToPxPerDay(t)` (private): slider value 0..100 to px/day, `round(6 * (960/6)^(t/100))` (0 -> 6, 50 -> 76, 100 -> 960). Log zoom slider mapping.
- `pxPerDayToZoom(pxPerDay)` (private): inverse; clamps px/day to [6, 960], returns `100 * ln(px/6) / ln(160)` clamped to [0, 100] (not rounded).
- Constant `DEFAULT_HORIZON_DAYS = 7` (private): initial view fits now .. now + 7 days.
- Constant `DEFAULT_ZOOM = 32` (private): slider value before the viewport is measured (about 30 px/day).
- Constant `DEFAULT_MARKERS` (private): all four tick units on.
- Constant `SLIDER_THUMB_PX = 13` (private): must match `SLIDER_THUMB` in `page.css.ts`; used for the fill-width math.
- `LegendSwatch({ dashed?, arrow?, color, opacity? })` (private component): 26x10 SVG with a horizontal 1.5px line (x 0..26, or 0..18 when `arrow`), dash `"4 3"` when `dashed`, and a filled triangle arrowhead `M 25 5 l -7 -4 l 0 8 z`. Small generic legend glyph; a mindmap legend could plausibly draw the same.
- `goBack` (inner): `router.push(previousPathname ?? "/dashboard")` (mobile back button on canvas routes).
- `handleZoomDelta(delta)` (inner, useCallback): `setZoom(clamp(prev + delta, 0, 100))`.
- `handleFitWeek(viewportWidth)` (inner, useCallback): once per mount (ref guard, ignores width <= 0), sets zoom to `pxPerDayToZoom(viewportWidth / 7)`.
- Inline (line 195): `viewSnapshot` = `JSON.stringify` of `{ zoom, showCompleted, showLooseTasks, leafView, hoverLabels, markers }`, persisted with `useViewStatePersistence("graph", ...)`.
- Inline (line 207, restore callback): `JSON.parse` in try/catch; per-field `typeof` guards; zoom clamped to [0, 100] and marks the fit as done; markers merged key-by-key over the current object, only boolean values accepted. Pattern of a typed view-state restore that mindmap probably repeats.
- `resetView` (inner): resets all six view settings to their defaults.
- Inline (line 247-291): memoized pipeline `buildRootSpans` / `buildRootOrderingSpans` / `buildLeafSpans` (only when `leafView`) -> `buildGraphLanes` -> `layoutGraph({ pxPerDay, now })`; `nodeCount` = sum of lane node counts.
- `handleAddDependency(predecessorId, successorId)` (inner): `wouldCreateCycleAddingDependency(queues, dependencies, pred, succ, planner)`; on cycle sets the banner `"That link would create a loop: " + describeCycle(...)`; otherwise appends a `PlannerDependency` with `uuidv4()` id and `createdAt`/`updatedAt` = now ISO, skipping an existing identical pair; history label `historyMessages.dependency.add(title)`.
- `handleRemoveDependency(edgeId)` (inner): filters the edge out; history label from the predecessor's title (nested `planner.find` over `dependencies.find`).
- `handleReorderMember(queueId, plannerId, toIndex)` (inner): shared `reorderQueueMember`; refusal -> banner `"That order would create a loop: " + describeCycle(...)`; success -> `updateQueueArray(result.queues, historyMessages.queue.reorderMember(title))`.
- Inline (line 393-396): pluralized summary "3 queues · 1 dependency · 5 items" by hand-written ternaries (`queue{s}`, `dependenc{y|ies}`, `item{s}`). Pluralize helper candidate.
- Inline (line 450 and 585, duplicated): zoom slider fill width `calc(${zoom}% + ${(13 * (50 - zoom)) / 100}px)` so the fill ends under the thumb center.
- Inline (lines 411-463 and 546-598, duplicated): the same five switch rows (Leaf tasks, Hover labels, Show completed, Standalone tasks, Zoom slider) rendered twice, once for the desktop header and once in the mobile sheet; same for the two-entry legend (474-486 vs 616-628) and the touch hint string "Drag to pan · Pinch to zoom · Tap to inspect · Hold to reorder" (490 and 631).
- Inline (line 603): per-unit marker switches over `MARKER_UNIT_ROWS`, aria label via `unit.label.toLowerCase()`.

### client/web/app/(protected)/graph/_components/MarkerMenu/MarkerMenu.tsx

68 lines.

- Constant `MARKER_UNIT_ROWS` (exported): `[{hour, "Hours"}, {day, "Days"}, {week, "Weeks"}, {month, "Months"}]`; also drives the mobile sheet switches in `page.tsx`.
- `MarkerMenu({ value, onChange })`: Radix popover ("Markers" trigger with chevron) listing the four units as toggle buttons with a check box (`aria-pressed`), each click calls `onChange({ ...value, [key]: !value[key] })`, plus the hint "Markers show once the zoom gives them room." A generic multi-toggle checklist popover; worth comparing with any similar checklist popover in mindmap.

### client/web/app/(protected)/graph/_components/GraphCanvas/GraphCanvas.tsx

1685 lines. `GraphCanvas`: the scrollable timeline (axis, lanes, nodes, bands, SVG connectors, link handles, reorder drag, hover badge, edge chip). Imports `formatDurationCompact`, `useCanvasGestures` + `pinchZoomDelta` / `clientToCanvasPoint` / `canvasPointToClient`, shared `getEffectiveCategoryId`, `getRootParentId`, `wouldCreateCycleAddingDependency`, `describeCycle`, `categoryColor`, date-fns `format`.

Module scope:
- Types `DragZone` ("before" | "after"), `ReorderTarget`, `ReorderPreview`, `ReorderState` (phase "drag" | "settle"), `LinkDirection`, `LinkDragState`, `HoverTarget`, `EdgeGeometry`.
- Constants (private): `TITLE_MIN_WIDTH = 40` (below it the node shows only its first letter), `TITLE_TIGHT_PAD_WIDTH = 72`, `INITIAL_MIN_NODE_HEIGHT = 22` (the initial letter only shows at node height >= 22).
- Constant `GRAPH_LOG_RANGE = ln(960 / 6)` (private): the log span of the zoom range, used to convert a pinch scale into slider units.
- Constant `TICK_LINE_OPACITY` (private): month 0.9, week 0.6, day 0.4, hour 0.2.
- `edgePath(x1, y1, x2, y2, direction = 1)` (private): SVG cubic Bezier string `M x1 y1 C x1+dx y1, x2-dx y2, x2 y2` with `dx = max(28, |x2 - x1| / 2) * direction` (horizontal S-curve; direction -1 loops back for a leftward connection).
- `isBroken(from, to)` (private): true when both ordering spans exist and `to.orderingSpan.start < from.orderingSpan.end - 60000` (one minute slack).
- `previewedOrder(ids, draggedId, over)` (private): list with the dragged id removed and reinserted before or after `over.id`; null if the target is missing. Generic array "move item before/after target" helper.

Component body, part 1 (lines 213-420):
- Inline (line 234-239): "latest value" refs (`layoutRef.current = layout`, `onZoomDeltaRef`, `onFitWeekRef`) assigned on every render so native listeners read fresh props.
- Effect (line 264): zoom anchoring. On first layout: `scrollLeft = max(0, nowX)`, anchor 0, calls `onFitWeek(clientWidth)`. On a px/day change: anchor = pending cursor anchor, else 0 when `scrollLeft <= 0` (pinned to the domain start), else `clientWidth / 2`; new `scrollLeft = max(0, (scrollLeft + anchor) * (newPx / oldPx) - anchor)`. Keeps the time under the anchor fixed. Zoom-about-point math.
- Effect (line 284): native non-passive `wheel` listener. `scale = deltaMode === 1 ? 16 : 1` (line mode to px). ctrl/meta + wheel: anchor = `clientX - rect.left`, zoom delta `-deltaY * scale * 0.06` slider units. shift + wheel: vertical scroll by `deltaY` (or `deltaX` if 0). Plain wheel: horizontal scroll by `deltaY + deltaX`. All `preventDefault`.
- Effect (line 307): `ResizeObserver` on the scroller -> `viewportHeight` state (clientHeight).
- Effect (line 323): passive scroll listener computing a quantized hour-tick pixel window: `start = max(0, floor((scrollLeft - 2000)/1000)*1000)`, `end = ceil((scrollLeft + clientWidth + 2000)/1000)*1000`; only sets state when changed. Default window before measure `{ 0, 6000 }`.
- Inline (line 355): `contentHeight = max(layout.height, viewportHeight - AXIS_HEIGHT)` (canvas fills the card).
- Inline (line 357): `categoryById` id map (`new Map(categories.map(c => [c.id, c]))`).
- Inline (line 362): `laneColorByKey`: per lane, null for non-queue lanes, else `queue.color ?? queueCategory.color ?? null`.
- Inline (line 378): `accentById`: per laid node, `planner.color`, else the color of the effective category (shared `getEffectiveCategoryId(planner, id, queueCategoryByRootId)`) resolved via `categoryColor(category, dark ? "dark" : "light")`, else null. Item accent color resolution.
- `edgeAnchors(laid)` (inner): in/out connection points: plain node -> left edge / right edge at `y + nodeH/2`; band -> first leaf's left edge and last leaf's right edge.

Component body, part 2 (lines 420-835):
- Inline (line 420, `edges` memo): connector geometry. Queue lanes: for each consecutive member pair `(i-1, i)` in lane order, a "chain" edge only when `isBroken` (healthy chains draw nothing). Dependencies: each edge resolves both endpoints; geometry from the predecessor's out-anchor to the successor's in-anchor, overridden by an exact leaf pill's edge when present; `broken` only for root-to-root edges. Path via `edgePath`.
  - `geometry(from, to)` (inner): out-anchor of `from` to in-anchor of `to`.
  - `resolveEndpoint(id)` (inner): laid node by id; else the root's laid node via shared `getRootParentId(planner, id)` plus the matching leaf pill if placed (`interior: true`); null if no root pill.
- Inline (line 499): `selectedEdge` lookup by dependency id.
- `toContentPoint(e)` (inner): client point to content coordinates via `clientToCanvasPoint(contentRect, clientX, clientY)`; `{0,0}` without a ref.
- `hitTestNode(x, y)` (inner): linear scan of `layout.nodeById`; returns the laid node whose root pill rect `[x, x+w] x [y, y+nodeH]` or any leaf pill rect contains the point (inclusive bounds); null otherwise. Point-in-rect hit test.
- `hitTestNodeLeaf(x, y)` (inner): the same scan but returns `{ root, leafId }` (leafId null for the root pill). Near-copy of `hitTestNode` (only the return value differs).
- `laneForNode(id)` (inner): first queue lane containing the node.
- `findReorderTarget(laneKey, x, draggedId)` (inner): the lane member (not the dragged one) whose horizontal extent contains x, zone "before" for the left half else "after". 1D hit test.
- `contentPointFromLocal(pt)` (inner): gesture-local point -> client via `canvasPointToClient(scrollerRect, pt)` -> content via `toContentPoint`.
- `orderEndpoints(sourceId, targetId, direction)` (inner): "forward" -> source is predecessor; "backward" -> target is predecessor.
- `evaluateLinkTarget(sourceId, targetId, direction)` (inner): link validity: no laid target -> invalid; target completed -> "Already completed"; an edge in either direction already exists -> "Already linked"; `wouldCreateCycleAddingDependency` -> "Would create a loop" with the cycle; else valid.
- `handleLinkMove(e)` (inner): pointer move during a link drag: hit test, skip the source itself, re-evaluate only when the target changes.
- `handleLinkUp` (inner): valid -> `onAddDependency(orderEndpoints(...))`; refused with cycle -> `onLinkRefused("That link would create a loop: " + describeCycle(...))`. Same message string as `page.tsx` `handleAddDependency`.
- `beginLink(e, sourceId, direction, origin)` (inner): preventDefault, stopPropagation, `setPointerCapture`, seeds the link-drag state.
- `applyReorder(next, over)` (inner): writes both refs and both states together (ref + state mirror).
- Effect (line 737): unmount runs the pending reorder teardown.
- Layout effect (line 740): in "settle" phase, releases the held preview once the dragged node's laid `x` or `w` differs from the held values (the regen moved it) or it vanished.
- Effect (line 751): settle safety timeout, 1500 ms.
- Inline (line 760, `reorderPreview` memo): bubble preview. Previewed order via `previewedOrder`; each id in the new order is shifted to the position of the node that currently occupies that index (`anchor = laidLane.nodes[index]`), shift `{dx, dy}` = anchor minus current; the dragged node gets the landing `slot` and `anchorShift` instead.
- Inline (line 789): `activePreview` = frozen preview during settle, else live.
- `commitReorder` (inner): on release, computes the previewed order; no-op if unchanged; converts the drop to an index in the FULL member order (`memberOrderRows`, completed included) minus the dragged id, +1 for "after"; calls `onReorderMember`; enters "settle" with the held `{x, w}` and the frozen preview.

Component body, part 3 (lines 835-1290):
- `beginReorder(e, draggedId, laneKey)` (inner, about 80 lines): desktop pointer reorder. Ignored on touch, non-primary button, during a link drag, or while a drag is already active. Records `grabX` in content coordinates; activates after a 5 px horizontal threshold (`Math.abs(dx) < 5`), then captures the pointer; while dragging, target = `findReorderTarget` or the last target (sticky over gaps/own slot). Window listeners for pointermove / pointerup (commit) / pointercancel (cancel) / keydown Escape (cancel), plus a scroller scroll listener that re-runs the update at the last clientX. `finish` removes all listeners, releases capture (try/catch), clears `didReorderDragRef` on the next tick (`setTimeout 0`) so the trailing click is suppressed. Teardown stored in a ref for unmount. A drag-threshold + window-listener drag pattern that other canvases may repeat.
- `handleTouchTap(pt)` (inner): hit test (`hitTestNodeLeaf`); hit -> select (sets `hovered` + `hoverX`); miss -> clear hover and the selected edge.
- `handleTouchLongPress(pt)` (inner): on a non-completed queue member starts a touch reorder (`touchReorderRef`), else selects like a tap.
- `handleTouchDragMove(dx, dy, pt)` (inner): active touch reorder -> update target and dx; otherwise pans: `scrollLeft -= dx; scrollTop -= dy`.
- `handleTouchDragEnd` (inner): commits a touch reorder and clears the click-suppress flag on the next tick.
- `handleTouchPinch({ scaleFactor, centroid })` (inner): sets the zoom anchor to `centroid.x`, calls `onZoomDelta(pinchZoomDelta(scaleFactor, GRAPH_LOG_RANGE))`.
- `handleTouchPinchEnd` (inner): clears the zoom anchor.
- `useCanvasGestures(scrollerRef, { enabled: touch, onTap, onLongPress, onDragMove, onDragEnd, onPinch, onPinchEnd })`: the shared touch-gesture hook (also used by mindmap per the hook's description).
- `hoverMeta(laid, leaf)` (inner): hover badge meta line. Scheduled: `"Jun 29, 14:05 – Jun 30, 09:00"` (date-fns `format(span, "MMM d, HH:mm")` twice joined by an en dash); unscheduled: "not ready" for an unready goal else "not scheduled"; then `formatDurationCompact(duration)` when `duration > 0` ("1h 30m"); parts joined with " · ".
- `edgeStroke(edge)` (inner): connector style. Active = selected edge or touching the hovered root. Chain: error color, dash "4 3", opacity 0.85 active / 0.65, width 1.5. Dependency: error if broken, accent primary if active, else muted; opacity 1 / 0.65; width 2 / 1.5; dashed only when broken.
- `arrowFill(edge)` (inner): arrowhead fill derived from `edgeStroke`.
- `renderPill(opts)` (inner render helper, about 170 lines): one pill (root, docked, leaf, or compact band root card). Logic worth noting:
  - Inline (line 1087): title fallback `row.title || "Untitled"`.
  - Inline (line 1093-1102): title fit: inline title when compact or width >= 40; else first-letter initial when node height >= 22; font size compact `pillH >= 17 ? 10.5 : 9.5`, normal `nodeH >= 22 ? 12 : 10`; link padding 0 (initial), "0 8px" (compact), "0 5px" when width < 72.
  - Inline (line 1179): initial letter `(title || "?").trim().charAt(0).toUpperCase()`.
  - Inline (line 1114): accent as `borderLeft: 3px solid <accent>`.
  - Inline (line 1135): click-capture suppression on touch or right after a reorder drag.
  - Hover enter / move / leave set the hovered target and the content-space x for the badge.
  - Navigates via `<Link href="/items/<leafId ?? rootId>">`.
  - Two link handles (in = "backward", out = "forward"), hidden on completed pills, `data-gesture-skip` so the gesture hook ignores them.
- `renderItem(laidLane, laid)` (inner): computes draggability (queue lane and not completed), accent, and the reorder transform (`translate(dx, 0)` while dragging, the anchor shift while settling, the preview shift for other lane nodes); plain node -> one `renderPill`; band -> wrapper box spanning `min(root.x, leaves left)` .. `max(root right, leaves right)` (inline min/max bounding box over leaves, line 1272).

Component body, part 4 (lines 1290-1685):
- Band rendering (line 1283-1333): band box height `firstLeaf.y + nodeH - laid.y`; compact root card with `maxWidth = band width`; brace at `top: rootH + 3`, height 7, width `max(2, leaves span)`; leaf pills use `leaf.planner.color ?? root accent`.
- Inline (line 1336-1353): hovered laid node / leaf / rect resolution (badge only when hover labels on or touch, and no link or reorder drag); band root rect uses `rootH`.
- Layout effect (line 1357): measures the badge width after each hover change.
- `badgeLeft(rect)` (inner): badge center x: follows the pointer within `[rect.x + half, rect.x + rect.w - half]` (centered when the badge is wider than the rect), then clamped to the visible scroller window with 8 px margins (`scrollLeft + half + 8` .. `scrollLeft + clientWidth - half - 8`); the left bound wins. Tooltip-clamp-to-viewport math.
- Inline (line 1377): "zooming" flag: compares a ref of the last rendered px/day with the current one; ref updated in an effect after every render. Disables position easing while zoom changes.
- Inline (line 1393): axis labels render only ticks with a non-empty label; month ticks emphasized; "Not scheduled" dock label at `dockX`.
- SVG background layer: tick lines (opacity from `TICK_LINE_OPACITY`), the after-schedule wash (`ink` at 0.035 opacity from `scheduleEndX` to the right edge) and a dashed "6 4" delimiter line with `<title>` "End of the scheduled forecast", a rule line under every non-header lane, and the "now" line (`accent.now`, 1.5).
- Lane rendering (line 1482): lane tint `color-mix(in srgb, <laneColor> 7%, transparent)`; heading indent `depth * 24` px; `CategoryDot` (size 7) with `categoryColor(category, dark ? "dark" : "light")`; "Queue: " caption; inline pluralized count "1 item" / "3 items" (line 1521); empty queue note "empty — add items on the Queues page"; drop-slot box during reorder.
- Edge layer: connector path + arrowhead `M x2 y2 l -7 -4 l 0 8 z` (same triangle shape as `LegendSwatch` in page.tsx) + a transparent wide hit path (14 px, 26 px on touch) for dependencies.
- Link-drag preview: dashed "5 4" Bezier via `edgePath(origin, pointer, direction ±1)`, error color over an invalid target; reason chip offset `+12, +14` from the pointer.
- Hover badge: title (or "Untitled"), `hoverMeta`, and on touch an "Open →" link to `/items/<leafId ?? rootId>`.
- Edge chip at the edge midpoint `((x1+x2)/2, (y1+y2)/2)`: "A → before → B" (titles with "Untitled" fallback) and a remove button.

## 2. Duplicates of existing helpers

- `client/web/app/(protected)/graph/_lib/graphModel.ts:62` `makeRootResolver` vs shared `getRootParentId` (`client/shared/src/domain/goalPageHandlers.ts:343`). Same answer on well-formed data (the top-level ancestor id; nothing when the id or an ancestor is missing from the array). Differences: graph uses an id Map plus a per-resolver cache (O(1) amortized), has a `seen`-set cycle guard (shared recurses with `planner.find` per hop and would overflow the stack on a parentId cycle), and returns `null` instead of `undefined`. The same chunk also calls `getRootParentId` directly (`GraphCanvas.tsx:462`), so the chunk uses two root lookups. Suggest a memoized, cycle-safe resolver in shared, built on the existing WeakMap tree index in `goalPageHandlers.ts` (`getTreeIndex`, line 374), and have both call sites use it.
- `graphModel.ts:390` inline category children-by-parent map (already listed in the utils inventory) vs shared `groupByParent` + `compareCategoryNames` (`client/shared/src/domain/groupByParent.ts`, `categoryTree.ts`), and its walk (`walkCategory`, line 423) vs `buildIndentedCategoryList` (`client/web/utils/categoryUtils.ts`). Differences: (1) sibling sort. Graph sorts by `sortOrder`, then plain `name.localeCompare`, then `id`. Shared sorts by natural name (`numeric: true`, `sensitivity: "base"`), then `createdAt`, and its comment says categories carry no user-authored order, so name is the one predictable sort. So graph lanes can be in a different order than the /categories rail and every other category list. (2) Orphans. Graph moves a category whose parent is missing to the top level at grouping time, sorted among the roots. `buildIndentedCategoryList` appends orphans after the real roots, unsorted. `buildCategoryTree` drops them. (3) Graph's walk also prunes subtrees with no content and interleaves queue lanes, so it can't be swapped for `buildIndentedCategoryList` outright. It could still use `groupByParent(categories with orphans remapped, compareCategoryNames)` for the grouping.
- `graphModel.ts:272` queue sort `sortOrder, createdAt, id` is the same comparator as shared `compareSiblings` (`client/shared/src/domain/goal-handlers/sortOrderKeys.ts:9`, typed to `Planner`), `sortQueueMembers` (`queue-handlers/mutateQueueMembers.ts:24`, `QueueMember`), and private copies in `precedence/findCycle.ts:210`, `precedence/validationEdges.ts:50`, `engine/helpers/Scheduler/precedenceEdges.ts:37`. The logic is identical, applied to `Queue` rows. No shared helper takes `Queue`. Suggest one generic `compareSortOrderRows<T extends { sortOrder; createdAt; id }>` in shared.
- `graphModel.ts:754` `const HOUR_MS = 60 * 60 * 1000` is identical to `TIME_CONSTANTS.MS_PER_HOUR` (`client/shared/src/engine/constants.ts:40`). The same file already imports `TIME_CONSTANTS` for `MS_PER_DAY`.
- `GraphCanvas.tsx:1025` `format(span.start, "MMM d, HH:mm")` ("Jun 29, 14:05") uses the same format string as private `formatStarts` in `client/web/components/draft/JsonTreeView/JsonTreeView.tsx:294`. Differences: JsonTreeView takes an ISO string and returns the raw string when it is invalid. Graph takes epoch ms (always valid) and joins start and end with an en dash.
- `GraphCanvas.tsx:390` and `:1506` `categoryColor(category, dark ? "dark" : "light")` is the exact body of the `useResolvedCategoryColor` hook (`client/web/components/ui/useResolvedCategoryColor.ts`). Graph can't call the hook because both sites sit inside a loop or memo. A non-hook variant (for example `useCategoryColorResolver()` returning `(category) => string`) would cover both.
- `GraphCanvas.tsx:291` (wheel anchor) and `:848` / `:854` (reorder grab and move) compute `e.clientX - el.getBoundingClientRect().left` by hand. That is the x part of `clientToCanvasPoint` (`client/web/hooks/useCanvasGestures.ts:91`), which the same file already uses in `toContentPoint`. Identical math.
- Related but not a duplicate: `pinchZoomDelta(ratio, logRange)` (`useCanvasGestures.ts:85`) is the delta form of the same log slider mapping as `page.tsx:82` `zoomToPxPerDay` / `pxPerDayToZoom`. Nothing in web/utils or hooks holds the absolute mapping (see section 3, log zoom).
- Checked and found no existing helper: pluralization (web/utils has none; other files use inline ternaries, for example `components/draft/AIDraftModal/AIDraftModal.tsx:728`), clamp (shared has only `clampPriority`), point-in-rect hit testing (shared `calendar-core/layout/hitTest.ts` is time-grid specific), and the SVG Bezier edge path.

## 3. Duplicates within the chunk

- Time to x conversion: `graphModel.ts:529` (`layoutGraph`) and `:712` (`buildGraphTicks`) declare the same `toX(t) = ((t - domainStart) / MS_PER_DAY) * pxPerDay`. `buildGraphTicks` also inverts it inline (lines 762, 769: `domainStart + (px / pxPerDay) * MS_PER_DAY`). Home: exported `timeToX(layout, t)` / `xToTime(layout, x)` in `graphModel.ts`.
- Span min/max fold: `graphModel.ts:125-131` (`aggregateRootSpans`) and `:190-196` (`buildLeafSpans`) are the same "create or widen a span in a Map" block. `buildLeafSpans` also repeats the whole event filter loop. Related min/max folds: the domain bounds in `layoutGraph` (line 511) and the band's leaf bounding box in `GraphCanvas.tsx:1272`. Home: a private `widenSpan(map, key, start, end)` in `graphModel.ts`, with `buildLeafSpans` reusing the aggregate loop through a key function.
- Sort by span start, then title: `graphModel.ts:237` `sortNodesByStart` (null span last) and `:293` (`toLeaves`, span never null). Same comparator over two types. Home: one `compareBySpanStart` in `graphModel.ts`.
- Hit testing: `GraphCanvas.tsx:513` `hitTestNode` and `:539` `hitTestNodeLeaf` are the same scan and differ only in the return shape. Home: one pure `hitTestLayout(layout, nodeH, x, y) -> { root, leafId } | null` in `graphModel.ts`, with `hitTestNode` becoming `hit?.root`.
- Cycle refusal message: `"That link would create a loop: " + describeCycle(cycle, planner, queues)` appears at `page.tsx:303` and `GraphCanvas.tsx:696`. A third variant, `"That order would create a loop: "`, is at `page.tsx:362`. Home: one formatter in a route `_utils` file, or GraphCanvas passes the cycle up and only the page formats it.
- Pluralization: `page.tsx:393-396` (`queue/queues`, `dependency/dependencies`, `item/items`) and `GraphCanvas.tsx:1521` (`item/items`). Home: `client/web/utils/pluralize.ts` (count, singular, optional plural). Probably repeated app-wide.
- Duplicated JSX in `page.tsx`: the five view controls (lines 411-463 desktop vs 546-598 mobile sheet), the two-entry legend (474-486 vs 616-628), the touch hint string (490 vs 631) and the slider fill `calc(${zoom}% + ${13 * (50 - zoom) / 100}px)` (450 vs 585). Home: a config array of toggles plus `_components/ZoomSlider` and `_components/GraphLegend` at the graph route level. Mindmap probably has the same desktop/sheet split (cross-chunk).
- Arrowhead and dashed error stroke: triangle `l -7 -4 l 0 8 z` at `page.tsx:144` (LegendSwatch) and `GraphCanvas.tsx:1559`, and dash `"4 3"` with the error color in both `LegendSwatch` and `edgeStroke` (line 1042, 1054). Home: `arrowPath(x, y)` and an `ERROR_DASH` constant in `graphModel.ts`, or a route `_utils` file.
- Status hint `unreadyGoal ? "not ready" : "not scheduled"`: `GraphCanvas.tsx:1027` and `:1184`. Item href `/items/${leafId ?? rootId}`: `GraphCanvas.tsx:1162` and `:1643`. Title fallback `title || "Untitled"`: `GraphCanvas.tsx:1087`, `1636`, `1663`, `1666` (and `"Untitled queue"` in `graphModel.ts:342`). Small, but each could be a one-line helper in `GraphCanvas.ts`.
- Click-suppress reset `setTimeout(() => { didReorderDragRef.current = false }, 0)`: `GraphCanvas.tsx:886` and `:990`.
- Clamp to [0, 100]: `page.tsx:183`, `:211`, `:97`; clamp to [6, 960] at `page.tsx:90`; clamp01 in `graphModel.ts:30`. Home: a `clamp(value, min, max)` in `client/web/utils` (none exists).
- Log zoom mapping: `ln(960 / 6)` is computed in four places: `page.tsx:85` (`zoomToPxPerDay`, as `pow`), `page.tsx:96` (`pxPerDayToZoom`), `graphModel.ts:35` (`nodeHeightForZoom`'s `t` is `pxPerDayToZoom / 100` without the clamp-to-range-first step), and `GraphCanvas.tsx:169` (`GRAPH_LOG_RANGE`). Home: move `zoomToPxPerDay`, `pxPerDayToZoom` and `ZOOM_LOG_RANGE` into `graphModel.ts` and derive `nodeHeightForZoom` from them. Across routes, a generic `logSliderToValue(t, min, max)` / `valueToLogSlider(v, min, max)` in `client/web/utils` would also serve mindmap: a grep (mindmap files not read) shows `mindmapModel.ts:1033-1050` with the same `MIN * pow(MAX/MIN, t/100)` pair over `MINDMAP_ZOOM_MIN_SCALE = 0.14` / `MAX = 2.4`, and `__tests__/hooks/useCanvasGestures.test.ts:23` re-declares the graph mapping.

Pointers for the mindmap comparison (graph side only, mindmap not read):
- Zoom anchoring (`GraphCanvas.tsx:264`): `newScroll = max(0, (scroll + anchor) * newScale/oldScale - anchor)`. The anchor is the cursor x (ctrl+wheel), the pinch centroid, else the viewport center, or 0 when scrolled fully left. Horizontal only: graph scales only x, rows keep their pixel heights.
- Wheel mapping (`GraphCanvas.tsx:284`): native `{ passive: false }`; `deltaMode 1` times 16; ctrl/meta gives zoom of `-deltaY * 0.06` slider units; shift scrolls vertically; a plain wheel pans horizontally by `deltaY + deltaX`.
- Pinch: `pinchZoomDelta(scaleFactor, ln(max/min))` plus the centroid anchor; touch pan is `scrollLeft -= dx; scrollTop -= dy` (the scroller is a native overflow element, not a CSS transform).
- Node sizing: log-interpolated height 18-30 px over the zoom (`nodeHeightForZoom`), min width = height (circle clamp), title shown at width >= 40, initial letter at height >= 22, font 12 / 10 px (10.5 / 9.5 for compact cards).
- Tree walk: category tree depth-first pre-order, empty subtrees pruned by a memoized `subtreeHasContent` seeded false (cycle guard), heading indent `depth * 24` px, siblings by `sortOrder`, then name, then id.
- Row packing: greedy first-fit interval packing, sorted by x, 6 px minimum horizontal gap; bands get a row each.
- View-state persistence: JSON snapshot plus a typed per-field restore with clamp, through `useViewStatePersistence("graph", ...)`.

## 4. Bloat marks

- `client/web/app/(protected)/graph/_components/GraphCanvas/GraphCanvas.tsx`, 1685 lines. One component body carries about 40 inner functions and effects. Moves that are a real gain:
  - Pure layout and geometry that reads only `layout` / props, into `graphModel.ts` (next to the existing graph model tests): the `edges` builder (line 420, with `edgeAnchors` and `resolveEndpoint`) as `buildGraphEdges(layout, dependencies, planner, nodeH)`; `hitTestNode` / `hitTestNodeLeaf` merged; `findReorderTarget`; the `reorderPreview` builder (line 760) as `buildReorderPreview(layout, laneKey, draggedId, over)`; the drop-index math in `commitReorder` (line 804-821) as `memberDropIndex(memberOrderRows, draggedId, over)`; plus the existing module-scope `edgePath`, `isBroken`, `previewedOrder`.
  - Component-only pure helpers, into a sibling `GraphCanvas.ts`: `orderEndpoints`, `evaluateLinkTarget` (pure given layout, dependencies, queues, planner), `hoverMeta`, `edgeStroke` / `arrowFill`, `badgeLeft` (pass widths and scroll in), and the `laneColorByKey` / `accentById` builders.
  - Stateful logic, into `_components/GraphCanvas/_hooks/`: zoom-anchor effect plus wheel listener (`useTimelineZoomScroll`), the quantized hour-tick window (`useScrollWindow`), the mouse and touch reorder state machine (`beginReorder`, settle effects, `applyReorder`, touch handlers) as `useLaneReorder`, and link dragging (`beginLink`, `handleLinkMove`, `handleLinkUp`) as `useLinkDrag`.
  - `renderPill` (line 1064, about 170 lines) into `_components/GraphCanvas/_components/GraphPill/`.
- `client/web/app/(protected)/graph/page.tsx`, 644 lines. About 120 lines are the desktop and mobile copies of the same controls and legend. Move the zoom mapping (`zoomToPxPerDay`, `pxPerDayToZoom`) into `_lib/graphModel.ts`. Move the controls into route-level `_components` (`GraphViewControls`, `ZoomSlider`, `GraphLegend` with `LegendSwatch`). Move the view-state parse/restore (line 207) and `DEFAULT_*` constants into a sibling `page.ts` or `_lib/graphViewState.ts`.
- `client/web/app/(protected)/graph/_lib/graphModel.ts`, 791 lines. Already a pure, React-free model file; nothing needs to move out. Optionally it could split into `graphSpans.ts` / `graphLanes.ts` / `graphLayout.ts` / `graphTicks.ts`, but that is tidiness, not a real gain.
- `MarkerMenu.tsx` (68 lines): nothing qualifies.

## 5. Compare index

Paths are relative to `client/web/app/(protected)/graph/`.

```
topic | name | file:line | behavior
zoom-range | ZOOM_MIN_PX_PER_DAY / ZOOM_MAX_PX_PER_DAY | _lib/graphModel.ts:20 | zoom bounds 6 and 960 px per day
node-sizing | NODE_HEIGHT_MIN / NODE_HEIGHT_MAX | _lib/graphModel.ts:23 | node pill height range 18..30 px
node-sizing | nodeHeightForZoom | _lib/graphModel.ts:29 | log-interpolated node height 18..30 over zoom range, clamped
node-sizing | bandRootHeight | _lib/graphModel.ts:43 | band root card height max(14, round(h * 0.65))
layout-math | GRAPH_METRICS | _lib/graphModel.ts:46 | lane, row, dock, band pixel spacing constants
category-lookup | INDEPENDENT_LANE_KEY | _lib/graphModel.ts:18 | "independent" key for uncategorized lane and non-queue nodes
tree-walk | makeRootResolver | _lib/graphModel.ts:62 | cached cycle-safe planner root lookup, null for orphans
planner-status | makeStaleSegmentCheck | _lib/graphModel.ts:94 | completed-segment event on goal row with children is stale
event-span | aggregateRootSpans | _lib/graphModel.ts:109 | min-start/max-end per root over accepted planner events
event-span | buildRootSpans | _lib/graphModel.ts:136 | root spans over all events except stale segments
event-span | buildRootOrderingSpans | _lib/graphModel.ts:152 | root spans over uncompleted work only
event-span | buildLeafSpans | _lib/graphModel.ts:169 | per-root per-leaf min/max spans, stale segments skipped
sort-planners | sortNodesByStart | _lib/graphModel.ts:237 | span start ascending, unscheduled last, then title
sort-queues | inline | _lib/graphModel.ts:272 | queues by sortOrder, createdAt, id
sort-planners | inline (toLeaves) | _lib/graphModel.ts:293 | leaves by span start then title; [] if only own block
group-by | inline | _lib/graphModel.ts:324 | queues grouped by known categoryId, rest unattached
filter-planners | inline | _lib/graphModel.ts:362 | triaged root task/goal, unqueued, goal or loose or dependency endpoint
group-by | inline | _lib/graphModel.ts:379 | independent nodes grouped by known category id, else null
category-tree | inline | _lib/graphModel.ts:390 | category children map, sortOrder/name/id, orphans to top
category-tree | subtreeHasContent | _lib/graphModel.ts:407 | memoized: category or descendants hold nodes or queues
category-tree | walkCategory | _lib/graphModel.ts:423 | depth-first lanes, prune empty, queues at depth+1
layout-math | buildGraphLanes | _lib/graphModel.ts:247 | queue lanes, category-tree lanes, trailing Uncategorized lane
layout-math | layoutGraph | _lib/graphModel.ts:502 | time domain, pill rects, row packing, lane heights
layout-math | inline toX | _lib/graphModel.ts:529 | epoch ms to px: (t - domainStart) / day * pxPerDay
layout-math | inline (row packing) | _lib/graphModel.ts:614 | greedy first-fit interval rows, 6 px gap, bands own row
layout-math | inline (queue weave) | _lib/graphModel.ts:596 | queue members alternate between two rows
time-ticks | MAX_TICK_DAYS / TICK_*_MIN_SPACING / HOUR_LABEL_STRIDES | _lib/graphModel.ts:688 | tick loop cap, line 10 px, label minimums, hour strides
time-ticks | buildGraphTicks | _lib/graphModel.ts:705 | month/week/day/hour markers, hidden when too dense
format-date | inline | _lib/graphModel.ts:745 | tick labels "MMM", "MMM d", "EEE d", "HH:mm"
time-constant | inline HOUR_MS | _lib/graphModel.ts:754 | 3600000, duplicates TIME_CONSTANTS.MS_PER_HOUR
zoom-mapping | zoomToPxPerDay | page.tsx:82 | slider 0..100 to px/day, 6 * 160^(t/100)
zoom-mapping | pxPerDayToZoom | page.tsx:89 | px/day to slider 0..100, log inverse, clamped
view-defaults | DEFAULT_HORIZON_DAYS / DEFAULT_ZOOM / DEFAULT_MARKERS | page.tsx:101 | fit 7 days, slider 32, all markers on
layout-math | SLIDER_THUMB_PX | page.tsx:115 | 13 px thumb, mirrors page.css.ts
clamp | handleZoomDelta | page.tsx:182 | slider += delta clamped 0..100
zoom-mapping | handleFitWeek | page.tsx:189 | once: zoom so viewport width shows 7 days
storage | inline (view snapshot + restore) | page.tsx:195 | JSON view state, per-field typeof guards, zoom clamp
id-generation | handleAddDependency | page.tsx:293 | cycle check, uuidv4 dependency row, skip duplicate pair
cycle-message | inline | page.tsx:303 | "That link would create a loop: " + describeCycle
cycle-message | inline | page.tsx:362 | "That order would create a loop: " + describeCycle
pluralize | inline | page.tsx:393 | queue/s, dependency/ies, item/s by hand
layout-math | inline (slider fill) | page.tsx:450 | fill width calc(z% + 13*(50-z)/100 px), duplicated 585
time-ticks | MARKER_UNIT_ROWS | _components/MarkerMenu/MarkerMenu.tsx:12 | tick unit keys with labels Hours/Days/Weeks/Months
layout-math | TITLE_MIN_WIDTH / TITLE_TIGHT_PAD_WIDTH / INITIAL_MIN_NODE_HEIGHT | _components/GraphCanvas/GraphCanvas.tsx:165 | title at w>=40, tight pad <72, initial at h>=22
zoom-mapping | GRAPH_LOG_RANGE | _components/GraphCanvas/GraphCanvas.tsx:169 | ln(960/6) for pinch delta
color | TICK_LINE_OPACITY | _components/GraphCanvas/GraphCanvas.tsx:171 | marker opacity month .9 week .6 day .4 hour .2
svg-path | edgePath | _components/GraphCanvas/GraphCanvas.tsx:178 | horizontal cubic Bezier, handle max(28, dx/2)
planner-status | isBroken | _components/GraphCanvas/GraphCanvas.tsx:192 | successor ordering start before predecessor end minus 1 min
reorder | previewedOrder | _components/GraphCanvas/GraphCanvas.tsx:197 | move id before/after target in id list
dom-geometry | zoom-anchor effect | _components/GraphCanvas/GraphCanvas.tsx:264 | keep anchor time fixed: (scroll+a)*ratio-a
wheel-input | wheel listener | _components/GraphCanvas/GraphCanvas.tsx:284 | ctrl zoom, shift vertical, plain horizontal pan
dom-geometry | ResizeObserver effect | _components/GraphCanvas/GraphCanvas.tsx:307 | track scroller clientHeight
dom-geometry | tick window effect | _components/GraphCanvas/GraphCanvas.tsx:323 | scroll window +/-2000 px quantized to 1000
id-map | inline categoryById | _components/GraphCanvas/GraphCanvas.tsx:357 | category id to row Map
color | inline laneColorByKey | _components/GraphCanvas/GraphCanvas.tsx:362 | queue.color, else queue category color, else null
color | inline accentById | _components/GraphCanvas/GraphCanvas.tsx:378 | planner color, else effective category color by theme
layout-math | edgeAnchors | _components/GraphCanvas/GraphCanvas.tsx:400 | pill or first/last leaf connection points
layout-math | inline edges | _components/GraphCanvas/GraphCanvas.tsx:420 | broken queue chains plus dependency connectors with leaf fallback
tree-walk | resolveEndpoint | _components/GraphCanvas/GraphCanvas.tsx:457 | node pill, else root pill plus leaf via getRootParentId
dom-geometry | toContentPoint | _components/GraphCanvas/GraphCanvas.tsx:507 | client to content coords via clientToCanvasPoint
hit-test | hitTestNode | _components/GraphCanvas/GraphCanvas.tsx:513 | point in root or leaf pill rect, returns node
hit-test | hitTestNodeLeaf | _components/GraphCanvas/GraphCanvas.tsx:539 | same scan, returns root and leaf id
hit-test | findReorderTarget | _components/GraphCanvas/GraphCanvas.tsx:573 | lane member under x, before/after by half
dom-geometry | contentPointFromLocal | _components/GraphCanvas/GraphCanvas.tsx:593 | gesture point to client to content coords
precedence | orderEndpoints | _components/GraphCanvas/GraphCanvas.tsx:604 | forward: source predecessor; backward: target predecessor
validation | evaluateLinkTarget | _components/GraphCanvas/GraphCanvas.tsx:613 | completed, already linked, or cycle refusal reasons
drag | handleLinkMove / handleLinkUp / beginLink | _components/GraphCanvas/GraphCanvas.tsx:649 | pointer-captured link drag, re-validate on target change
drag | beginReorder | _components/GraphCanvas/GraphCanvas.tsx:835 | 5 px threshold, window listeners, Escape cancels
reorder | inline reorderPreview | _components/GraphCanvas/GraphCanvas.tsx:760 | shift nodes to previewed order's anchor slots
reorder | commitReorder | _components/GraphCanvas/GraphCanvas.tsx:792 | drop to full member-order index, then settle
drag | settle effects | _components/GraphCanvas/GraphCanvas.tsx:740 | release held preview when node moves or after 1500 ms
drag | touch handlers | _components/GraphCanvas/GraphCanvas.tsx:922 | tap select, long-press reorder, drag pan, pinch zoom
format-date | hoverMeta | _components/GraphCanvas/GraphCanvas.tsx:1017 | "MMM d, HH:mm – MMM d, HH:mm · 1h 30m"
color | edgeStroke / arrowFill | _components/GraphCanvas/GraphCanvas.tsx:1032 | connector stroke by kind, broken, active
capitalize | inline (initial) | _components/GraphCanvas/GraphCanvas.tsx:1179 | first letter of trimmed title, uppercased, "?" fallback
layout-math | inline (title fit + font) | _components/GraphCanvas/GraphCanvas.tsx:1093 | inline title vs initial, 12/10/10.5/9.5 px font
layout-math | inline (band bounds) | _components/GraphCanvas/GraphCanvas.tsx:1272 | min/max x over root and leaves
dom-geometry | badgeLeft | _components/GraphCanvas/GraphCanvas.tsx:1363 | follow pointer in rect, clamp to viewport with 8 px
dom-geometry | inline zooming flag | _components/GraphCanvas/GraphCanvas.tsx:1377 | px/day changed since last render disables easing
color | inline lane tint | _components/GraphCanvas/GraphCanvas.tsx:1492 | color-mix 7% lane color over transparent
pluralize | inline | _components/GraphCanvas/GraphCanvas.tsx:1521 | "1 item" / "N items"
svg-path | inline arrowhead | _components/GraphCanvas/GraphCanvas.tsx:1559 | triangle M x y l -7 -4 l 0 8 z
```
