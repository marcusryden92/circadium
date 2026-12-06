# mindmap function inventory

Folders covered: `client/web/app/(protected)/mindmap` (page.tsx, `_lib/`, `_components/MindmapCanvas`, `_components/MindmapControls`).

## 1. Inventory

### client/web/app/(protected)/mindmap/_lib/mindmapModel.ts

1053 lines. Pure TS (no React): tree building, node sizing, two layout engines (horizontal tidy tree, radial starburst with leaf bubbles), overlap separation, bezier edge building, zoom slider mapping. Imports `buildCategoryTree` (shared/domain/categoryTree), `getSortedTreeBottomLayer` (shared/domain/goalPageHandlers, an alias of `getTreeBottomLayer`), `plannerIsCompleted` (shared/domain/plannerCompletion), `categoryColor` (web/lib/theme/categoryColor: own `color` else `#3b82f6` light / `#60a5fa` dark).

- Constants `MINDMAP_ROOT_ID = "mindmap:root"`, `MINDMAP_UNCATEGORIZED_ID = "mindmap:uncategorized"`: synthetic node ids.
- Types `MindmapKind` (`"root" | "role" | "category" | "item" | "leaf"`), `MindmapTreeNode` (`id, kind, label, color, branchColor, category, planner, itemCount, completed, href, children`), `MindmapLaidNode` (`node, depth, side, x, y, w, h`; x/y are the node CENTER), `MindmapLaidEdge` (cubic bezier as points `x1,y1,c1x,c1y,c2x,c2y,x2,y2` plus `id "${from}->${to}"`, `fromId`, `toId`, `color`), `MindmapLayout` (`nodes, edges, nodeById: Map, width, height, centerX: 0, centerY: 0`), `MindmapLayoutKind` (`"radial" | "horizontal"`), `MindmapLayoutOptions`.
- `sortItemsByTitle` (private): copy of a Planner list sorted by `title` with `localeCompare` (missing title treated as ""); no tiebreak. Used because root `sortOrder` is 0 on all roots.
- `buildMindmapTree`: `{planner, categories, userName, theme, showCompleted, hideEmpty, showLeaves}` to one `MindmapTreeNode` rooted at `MINDMAP_ROOT_ID` (label `userName || "Me"`). Algorithm:
  - category tree via shared `buildCategoryTree` (orphans dropped); a recursive walk collects every reachable category id into a Set.
  - Inline (line 69-81): groups items into `Map<categoryId | null, Planner[]>`. Admits only roots (`parentId == null`), `isTriaged`, `plannerType` task or goal, and (unless `showCompleted`) not `plannerIsCompleted`. Uses the DIRECT `categoryId` (no parent-chain or queue inheritance); a category id that is not reachable falls into the `null` (Uncategorized) bucket.
  - `leafNode` (inner): Planner to kind "leaf" node, label `title || "Untitled"`, `color: leaf.color ?? branchColor`, `href "/items/${id}"`, `completed` via `plannerIsCompleted`.
  - `goalLeaves` (inner): a goal's `getSortedTreeBottomLayer` leaves (depth-first, siblings by sortOrder, detour links not followed) minus the goal itself (a childless goal is its own bottom layer) and minus completed ones unless `showCompleted`, mapped to leaf nodes.
  - `itemNode` (inner): Planner to kind "item" node (same fields as leafNode); children are `goalLeaves` only when `showLeaves` and the item is a goal.
  - `categoryNode` (inner, recursive): CategoryNode + depth + inherited branch color. Own color = `categoryColor(category, theme)`; `branchColor` = own color at depth 1 (a role), else the inherited one (falling back to own). Children = child categories first (in `buildCategoryTree` order), then direct items sorted by title. `itemCount` = direct items + sum of child categories' `itemCount` (counts items only, never leaves). kind "role" at depth 1 else "category"; `href "/categories"`.
  - `pruneEmpty` (inner, recursive): when `hideEmpty`, drops category branches whose pruned children list is empty; item nodes and the Uncategorized node are always kept.
  - Uncategorized bucket: a kind "role" node with id `MINDMAP_UNCATEGORIZED_ID`, label "Uncategorized", null colors, null href, items sorted by title, appended after the category roles only when non-empty.
  - Inline (line 147-148, 211): itemCount rollup by `reduce` over children.
- Constant `MINDMAP_LAYOUT_DEFAULTS`: `{layout: "radial", levelDistance: 150, siblingSpacing: 14, armClearance: 1.15, branchSpread: 0.6, branchCurve: 0.45, leafSpread: 0.5, leafWrap: 1}`.
- Constants (private): `TAU = 2*PI`, `CANVAS_PADDING = 160` (added on each side of the extent), `BRANCH_SPREAD_MIN = 0.3`.
- `handleFraction` (private): branchCurve to S-curve control handle fraction `0.5 - clamp01(curve) * 0.34` (0.5 at curve 0, 0.16 at curve 1).
- `clamp01` (private): clamps a number to [0, 1] (no NaN handling).
- `estimateSize` (private): node to pill `{w, h}` in px from label length (no text measuring). Root is a fixed 112x112 circle. Otherwise `w = max(44, round(min(labelCap, label.length * charWidth) + padding))` with per-kind tables: charWidth role 9 / category 7.4 / item and leaf 6.9; labelCap leaf 120 / item 150 / role and category 168; padding role 54 / category 50 / item 40 / leaf 34; height role 32 / category 27 / item 24 / leaf 22. The canvas draws pills at exactly this width.
- `layoutMindmap`: `(root, options = MINDMAP_LAYOUT_DEFAULTS)` to `MindmapLayout`. Inline (line 351-372) flattens the tree pre-order into an index array (`depth, parentIndex, children[]` of indices, size from `estimateSize`). Dispatches to `layoutRadial` or `layoutHorizontal` (which mutate x/y/side and return edges). Root pinned at (0,0); `width/height = ceil((max over nodes of |center| + half size + 160) * 2)`, a symmetric extent around the root; builds `nodeById` Map.
- `layoutHorizontal` (private): balanced two-sided tidy tree. Algorithm:
  - `branchHeight` (inner, recursive): a leaf's `h + rowGap`, else sum of children (rowGap = siblingSpacing).
  - Greedy side balance: roles taken in order, each assigned to the right when rightWeight <= leftWeight else left; `assignSide` (inner) stamps side +1 / -1 down the subtree.
  - Columns: x = side * colCenter[depth]; colCenter[d] = colCenter[d-1] + maxHalfWidth[d-1] + gap + maxHalfWidth[d], gap = levelDistance * 0.55 for depth 1 and * 0.34 deeper (per-depth max half width across BOTH sides).
  - `layoutSide` (inner): classic leaf-cursor tidy: leaves stack top to bottom with `rowGap` between, a parent's y = midpoint of its first and last child; branchGap = 2 * siblingSpacing between roles; each side recentered so its vertical span midpoint is y = 0 (`shift`, inner recursive).
  - Edges: from the parent's outer side edge (`from.x + side * from.w/2`) to the child's inner side edge, horizontal-tangent S-curve with control x at `dx * handleFraction` from each end, control y equal to the endpoint y. Color = child `branchColor ?? color`.
- Constants (private, radial): `LEAF_WRAP_MIN = 0.35*PI`, `LEAF_WRAP_MAX = 1.9*PI`, `LEAF_RING_GAP = 18`, `LEAF_SHELL_GAP = 18`, `LEAF_COLLISION_MARGIN = 12`, `LEAF_NUDGE_STEP = 0.03` rad, `MAX_LEAF_SHELLS = 128`, `DEOVERLAP_MARGIN = 8`, `DEOVERLAP_ITERATIONS = 150`; inline `gapAngle = 0.12` rad between role sectors.
- `tangentialHalf` (private): `(w, h, theta)` to half the center spacing two axis-aligned pills need when offset perpendicular to direction theta: `min(w/2/|sin|, h/2/|cos|)` with |sin| and |cos| floored at 0.09.
- `layoutRadial` (private): radial starburst. Algorithm:
  - `placeLeafDisc` (inner): for a "hub" (node whose children are all childless) at angle theta, wraps the children around it within an arc of `wrap` radians centered on theta (wrap = lerp(LEAF_WRAP_MIN, LEAF_WRAP_MAX, leafWrap)). Inner clearance radius `rClear` = max over 65 sampled angles of `min(halfW/|cos|, halfH/|sin|)` (floors 0.02). `evenRingPositions` (inner-inner): tries to deal all kids on one ring at a radius, angle-aware chord widths via `asin((tangentialHalf + 9)/r)`, slack dealt evenly, 6 refinement iterations, then verifies every neighbour pair (including the wrap-around pair) with real rectangle tests; null on failure. `ringR` grows rClear by x1.12 up to 48 times until one ring fits; working radius `r = lerp(rClear, ringR, leafSpread)`. Shell 0 uses the even ring if it fits (each slot nudged toward the center by 0.03 rad until clear of placed obstacles); otherwise shells pack tight from the arm direction outward with alternating +/- cursors. Each further shell adds `leafH + 18`. Overflow past 128 shells stacks down the arm. Records `hubGap` = outermost shell radius + radial half-extents of a leaf and of the parent + 12, and returns the disc's tangential half-breadth (`reach`).
  - `clears` (inner-inner): rectangle-vs-obstacle-list test with `LEAF_COLLISION_MARGIN`.
  - `radialHalf`, `extent` (inner-inner): projections of a rectangle's half size onto the radial / tangential axis.
  - `tidyArm` (inner): leaf-cursor tidy along the tangential axis of angle theta; a leaf reserves `2*(tangentialHalf + sib/2)`, a hub reserves `2*reach + sib`; returns the arm breadth (at least the root pill's height).
  - Inline (line 840-845): leaf counts per subtree, bottom-up over the pre-order array.
  - `sectorAngles` (inner): weights to role center angles, starting at -PI/2 (12 o'clock), clockwise, usable arc = `TAU - 0.12 * roles` (floored at 0.35 * TAU), each sector sized by weight share. Run twice: first with leaf counts, then with real `tidyArm` breadths.
  - First-tier radius `R1 = max(levelDistance, totalBreadth / usable) * armClearance / spread`; deeper step `levelStep = levelDistance / spread` (spread = branchSpread clamped to [0.3, 1]). Each arm's tidy offset maps linearly to an angle within `sweep = usable * share * spread`; a node's radius = parent radius + max(step, hubGap); hubs re-run `placeLeafDisc` at their final angle; bubble leaves placed at hub + offset.
  - Then `separateOverlaps` with intra-bubble pairs grouped out, `side = sign(x)`, edges from `radialEdges`.
- `separateOverlaps` (private): `(items, margin, iterations, group?)` iterative pairwise AABB de-overlap, O(n^2) per pass, up to `iterations` passes or until nothing moves. For an overlapping pair it pushes along the axis of SMALLER penetration, split half each, or the full amount on the non-root node (root index 0 never moves). Pairs with the same non-negative `group` value are skipped. Re-pins root at (0,0).
- `radialEdges` (private): edges from final positions. Handle amount `amt = 0.28 + clamp01(branchCurve) * 0.24` of the parent-child distance; the first control point leaves the parent along the parent's radial direction (or the edge direction when the parent is at the origin), the second arrives at the child along the child's radial direction. Color = child `branchColor ?? color`.
- Constants `MINDMAP_ZOOM_MIN_SCALE = 0.14`, `MINDMAP_ZOOM_MAX_SCALE = 2.4`.
- `mindmapZoomToScale`: slider value 0..100 to scale, logarithmic: `MIN * (MAX/MIN)^(t/100)` (0 -> 0.14, 100 -> 2.4). No clamping of t. Comment says it mirrors the graph view's zoom slider.
- `mindmapScaleToZoom`: inverse; clamps the scale to [0.14, 2.4], returns `100 * ln(s/MIN) / ln(MAX/MIN)` clamped to [0, 100].

### client/web/app/(protected)/mindmap/page.tsx

454 lines. `MindmapPage` (client component): header (title, counts, view toggles, zoom slider, Reset view), legend row, canvas card with loader / empty state / `MindmapCanvas` plus the layout tuning panel (`MindmapControls` on desktop, `MindmapControlsBody` in a `BottomSheet` on touch), and a mobile settings `BottomSheet` duplicating the header controls. Reads `usePlanner`, `useCategories`, `useIsCalendarLoaded`, Redux `state.user.user`, `useTheme`, `usePlatform`, `useCoarsePointer`, `useIsMobile`, `usePreviousPathname`.

- Constant `DEFAULT_ZOOM = 46` (slider units 0..100; about scale 0.52 through `mindmapZoomToScale`).
- Constant `SLIDER_THUMB_PX = 13`: must match `SLIDER_THUMB` in page.css.ts.
- `goBack` (inner): `router.push(previousPathname ?? "/dashboard")` (the canvas-route back button).
- Inline (line 102-116): legacy localStorage seed. Key `circadium.mindmap.layout.${userId}`; read once (ref-guarded), JSON-parsed as `Partial<MindmapLayoutOptions>` and merged over `MINDMAP_LAYOUT_DEFAULTS`; malformed JSON ignored. Never written any more (only removed in `resetView`).
- Inline (line 120-142): view-state persistence through `useViewStatePersistence("mindmap", snapshot, apply)`. Snapshot = `JSON.stringify({showCompleted, hideEmpty, showLeaves, layoutOptions})` (zoom deliberately excluded). Apply callback: `JSON.parse`, then a typeof-boolean guard per toggle and an object guard for `layoutOptions` merged over the defaults; malformed blob keeps defaults.
- `resetView` (inner): resets zoom to `DEFAULT_ZOOM`, the three toggles to false, layout options to defaults, and removes the legacy localStorage key (errors swallowed).
- `patchLayoutOptions` (inner, useCallback): shallow-merges a partial into the layout options state.
- Inline (line 163-175): `buildMindmapTree` memo; passes the hard-coded `userName: "me"` (the user's name is never used, so the model's `userName || "Me"` fallback is dead and the root reads "me" in lowercase).
- Inline (line 181-184): `rolesCount` = categories with no `parentId` (counts orphan-parent categories as non-roles, unlike nothing else here).
- Inline (line 185-195): `itemsCount` re-implements the model's item admission filter (root, `isTriaged`, task or goal, completed only when `showCompleted`). Same predicate as `buildMindmapTree` line 71-73; duplicated, not shared.
- `handleZoomDelta` (inner, useCallback): adds a delta to the zoom slider value, clamped to [0, 100].
- `handleFit` (inner, useCallback): `(viewportWidth, viewportHeight)` to a zoom: ignores non-positive sizes; fit scale = `min(vw / layout.width, vh / layout.height) * 0.92`, clamped to [`MINDMAP_ZOOM_MIN_SCALE` (0.14), 1.1], converted with `mindmapScaleToZoom`. Reads the latest layout through a ref.
- Inline (line 219-221): empty-state logic. `hasAnything` = root has children; `hiddenByToggle` = nothing rendered while `hideEmpty` is on and there are roles or items.
- Inline (line 239-240): pluralizes "role"/"roles" and "item"/"items" with `n === 1 ? "" : "s"`, joined with " · ".
- Inline (line 285, 418): slider fill width `calc(${zoom}% + ${(SLIDER_THUMB_PX * (50 - zoom)) / 100}px)` so the fill ends under the range thumb; the whole zoom-slider block (track bar, fill, `<input type=range min 0 max 100 step 1>`) appears twice (header and mobile sheet), and the three view-toggle `Switch` rows appear twice too.

### client/web/app/(protected)/mindmap/_components/MindmapControls/MindmapControls.tsx

140 lines. (`index.ts` only re-exports `MindmapControls`, `MindmapControlsBody`.)

- Constant `SLIDER_THUMB_PX = 13` (private): second copy of the page's constant; must match `SLIDER_THUMB` in MindmapControls.css.ts.
- Constant `LAYOUT_OPTIONS` (private): `SegmentedOption<MindmapLayoutKind>[]`, `radial` "Radial" / `horizontal` "Horizontal".
- Constant `SLIDERS` (private): table of slider definitions `{key, label, min, max, decimals, radialOnly?}`: Level distance 70-320 (0 dp), Sibling spacing 4-46 (0 dp), Arm clearance 0-1.5 (2 dp, radial only), Branch spread 0.3-1 (2 dp, radial only), Branch curve 0-0.85 (2 dp), Bubble size (`leafSpread`) 0-1 (2 dp, radial only), Wrap angle (`leafWrap`) 0-1 (2 dp, radial only).
- `MindmapControlsBody`: props `{options, onChange(patch)}`. A `SegmentedControl` for the layout kind plus one labelled range slider per `SLIDERS` row (value shown with `toFixed(decimals)`, `step="any"`, disabled with `data-disabled` when radial-only and the layout is horizontal).
  - Inline (line 74-77): value to percent of `[min, max]`, 0 when the range is empty (no clamping).
  - Inline (line 89): the same thumb-compensated fill width formula as page.tsx, `calc(${pct}% + ${(13 * (50 - pct)) / 100}px)`.
- `MindmapControls`: a collapsible floating panel (`+` / `-` button and a "Settings" title button both toggle local `open` state) that renders `MindmapControlsBody` when open.

### client/web/app/(protected)/mindmap/_components/MindmapCanvas/MindmapCanvas.tsx

968 lines. `MindmapCanvas` draws the laid-out mindmap on an HTML `<canvas>` (not DOM nodes) with its own pan / zoom-about-pivot / hover-focus / click-to-navigate, a touch mode driven by the shared `useCanvasGestures` hook (`pinchZoomDelta` also from there), and a DOM "Open" chip for the touch-selected node. Props `{layout, scale, refitToken?, touch?, onZoomDelta(delta), onFit(vw, vh)}`. (`index.ts` only re-exports `MindmapCanvas`.)

Module scope:
- Constants (private): `TAU = 2*PI` (second copy, also in mindmapModel.ts), `MAX_DPR = 2` (devicePixelRatio cap), `MINDMAP_LOG_RANGE = ln(MINDMAP_ZOOM_MAX_SCALE / MINDMAP_ZOOM_MIN_SCALE)` (the log span that `mindmapScaleToZoom` also computes inline), `HOVER_EDGE_TOL_PX = 7`, `EDGE_SAMPLES = 14` (bezier samples per edge for hover hit-testing), `FOCUS_CLEAR_DELAY_MS = 200` (hover-out delay before un-dimming).
- `pointSegDist2` (private): squared distance from a point to segment a-b (projection parameter clamped to [0,1]; a zero-length segment measures to a). Pure geometry.
- Type `Colors` (private): `{tileFill, paper, ink, inkSoft, muted, fontFamily}` as concrete strings.
- Constant `KIND` (private): per-kind draw spec `{padL, dotR, font, text}`: root 18 / 0 / "650 40px" / ink; role 11 / 4.5 / "650 13px" / ink; category 11 / 3.5 / "550 12px" / ink; item 11 / 4 / "500 11.5px" / ink; leaf 9 / 3 / "450 11px" / inkSoft. Must agree with `estimateSize` padding in mindmapModel.ts (padL*2 + dot + gap + count), but the two tables are maintained separately.
- `resolveColors` (private): resolves theme CSS custom properties (`vars.tileFill`, `vars.paper`, `vars.ink`, `vars.inkSoft`, `vars.muted`, and `vars.font.ui`) to concrete computed strings by appending a hidden probe `<span>` to a host element, setting `style.color` / `style.fontFamily` to each token and reading `getComputedStyle`; falls back to "sans-serif" for the font. Generic "CSS var to canvas color" helper.
- `ellipsize` (private): `(ctx, text, maxWidth)` to text trimmed one character at a time from the end until `text + "…"` fits per `ctx.measureText`; "" when maxWidth <= 0; the text unchanged when it fits; "…" alone when nothing fits. Linear (one measure per removed char).
- Constant `EDGE_WIDTH` (private): stroke width by the CHILD node's kind: root / role 3.4, category 2.2, item 1.7, leaf 1.1.
- `buildDrawList` (private): `(layout, colors, measureCtx)` to `{nodes: DrawNode[], edges: DrawEdge[]}`. Converts center coords to top-left, places the color dot (`dotX = x + padL + dotR`, label shifted by `2*dotR + 6`), reserves the right-aligned item count (roles and categories with `itemCount > 0`, font "400 10px", plus 6px gap), ellipsizes the label into the remaining width, fills the root with `paper` and the rest with `tileFill`, ink border (width 1, roles 1.8), dot color `node.color ?? muted`. Edges copy the bezier points, stroke `edge.color ?? muted`, width from `EDGE_WIDTH` of the child kind (default "item"). Inline (line 208-209) builds an id-to-kind Map.
- `pillPath` (private): `(ctx, x, y, w, h)` traces a stadium (fully rounded rectangle, radius `min(h/2, w/2)`) path with four `arcTo` calls. Canvas-only primitive.

Inside `MindmapCanvas` (all view state lives in refs; repaint is imperative):
- Inline (line 344-348): `parentById` memo, child id to parent id Map built from `layout.edges`.
- Inline (line 351-359): `drawList` memo; lazily creates an offscreen 2D context for text measuring, then `buildDrawList`.
- `positionChip` (inner, useCallback): projects the selected node's right edge and center y from world to screen (`world * scale + pan`), sets the "Open" chip's CSS transform to `translate(round(sx + 8)px, round(sy)px) translateY(-50%)`.
- `draw` (inner, useCallback): full repaint. `setTransform(dpr)`, clear, `translate(pan)`, `scale(s)`; edges as bezier strokes with `lineWidth = width / s` (constant on-screen width) and alpha 0.72 (0.1 when focus is set and the edge is outside it); nodes as `pillPath` fill + ink stroke (`borderW / s`), alpha 1 / 0.5 completed, dimmed 0.28 / 0.16 completed; color dot via `arc`; right-aligned count; label. The root label is centered by a 0.65 / 0.35 blend of advance-width centering and ink-bounds centering, vertically ink-centered (font-specific tweak for Hubot Sans). Ends with `positionChip`.
- `scheduleDraw` (inner, useCallback): requestAnimationFrame coalescer, at most one pending frame (`rafRef`, reset to 0 on unmount for StrictMode).
- `cancelClearTimer` / `scheduleFocusClear` (inner, useCallback): a 200 ms (`FOCUS_CLEAR_DELAY_MS`) delayed hover-focus clear, cancelled by a fresh hover, a no-op when nothing is hovered or a timer is already pending.
- `centerOnMe` (inner, useCallback): pan so world (layout.centerX, layout.centerY), always (0,0), sits at the viewport center for a given scale: `pan = (w/2 - cx*s, h/2 - cy*s)`.
- Inline effect (line 506-510): `resolveColors` on mount and whenever the theme's `dark` flips.
- Inline effect (line 513-524): after `document.fonts.ready`, clones the colors object to force a re-bake of ellipsized labels against the real font metrics.
- Inline effect (line 528-582): DPR-aware canvas sizing. Host `clientWidth/clientHeight` (layout size, not bounding rect), `dpr = min(devicePixelRatio || 1, 2)`, backing store `round(size * dpr)` reassigned only when it changed (assignment clears the canvas); a `ResizeObserver` on the host plus a re-armed `matchMedia("(resolution: Ndppx)")` listener to catch DPR-only changes. On the first non-zero size it calls `centerOnMe` and `onFit(w, h)`.
- Inline effect (line 587-598): on `refitToken` change (skipping the first run) recenters and calls `onFit`.
- Inline effect (line 602-622): zoom about a pivot. When `scale` changes, keeps the world point under `pivotRef` (cursor or pinch centroid; viewport center when unset) fixed: `world = (pivot - pan) / prev; pan = pivot - world * scale`; then clears the pivot.
- Inline effect (line 626-632): a new draw list clears hover, focus and the touch selection.
- Inline effect (line 636-665): native non-passive `wheel` listener. `deltaMode === 1` (lines) multiplies by 16. ctrl or meta (trackpad pinch sends ctrlKey) zooms: pivot = cursor in canvas-local coords, `onZoomDelta(-deltaY * step * 0.06)` in slider units, pivot dropped next frame in case the zoom was clamped to a no-op. Otherwise pans by `-deltaX`, `-deltaY`. Both `preventDefault`.
- `hitTest` (inner, useCallback): screen point to world `((sx - pan.x)/s, (sy - pan.y)/s)`, then the LAST draw node whose axis-aligned rectangle contains it (topmost in paint order); ignores the rounded corners.
- `edgeHitTest` (inner, useCallback): nearest edge within `7 / s` world units: per edge a control-hull bounding-box reject, then the cubic bezier evaluated at 14 samples (inline Bernstein formula) and `pointSegDist2` against each polyline segment; returns the edge's CHILD id.
- `computeFocus` (inner, useCallback): id to the Set of the node, all its ancestors (walking `parentById`, cycle-guarded by the set) and all its descendants (iterative stack over `node.children`). Used to dim everything else.
- `handleHover` (inner, useCallback): ignores touch pointers and active pans; cursor "pointer" over a node with an href, else "grab"; focus id = node hit, else nearest edge's child; a new id cancels the clear timer and recomputes focus; no hit schedules the delayed clear.
- `clearHover` (inner): pointer leave, schedules the delayed clear.
- `beginPan` (inner, useCallback): primary-button mouse drag pan with window-level pointermove / pointerup / pointercancel listeners. A 4px dead zone in either axis before the pan activates (sets `data-panning` on the host and cursor "grabbing"); a pointerup without activation is a click that hit-tests and `router.push(href)`. `teardown` is stored in a ref so unmount removes the window listeners. Skipped for touch pointers in touch mode.
- `handleTouchPan` (inner): adds a drag delta to the pan.
- `handleTouchTap` (inner): tap on empty space clears selection and focus; a second tap on the selected node with an href navigates; otherwise focuses the node's lineage and selects it (shows the Open chip).
- `handleTouchPinch` (inner): pivot = pinch centroid; `onZoomDelta(pinchZoomDelta(scaleFactor, MINDMAP_LOG_RANGE))` (shared hook helper: `100 * ln(ratio) / logRange` slider units).
- `handlePinchEnd` (inner): clears the pinch pivot.
- `useCanvasGestures(containerRef, {enabled: touch, onTap, onDragMove, onPinch, onPinchEnd})`: shared touch gesture hook.
- Inline (line 934-937): `selectedNode` = the draw node with the selected id, only when it has an href (`Array.find`).
- Inline (line 643-647, 788-790, 866-867): client to canvas-local coords as `clientX - rect.left, clientY - rect.top` (three copies).

## 2. Duplicates of existing helpers

Short paths (`mindmap/...`, `page.tsx`, `MindmapCanvas.tsx`) in sections 2 to 4 are relative to `client/web/app/(protected)/`.

- `mindmap/_lib/mindmapModel.ts:103-110` (`goalLeaves`): `getSortedTreeBottomLayer(planner, goal.id).filter(leaf => leaf.id !== goal.id && ...)`. The first two steps are exactly shared `getDescendantLeaves` (`client/shared/src/domain/goalPageHandlers.ts:431`): both run `bottomLayerOf(getTreeIndex(planner), id)` and drop the item itself, in the same depth-first sortOrder order. Identical. Only the extra `showCompleted || !plannerIsCompleted(leaf)` filter is mindmap-specific. Replace with `getDescendantLeaves(planner, goal.id).filter(...)`.
- `mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:643-647, 788-790, 866-867`: client to element-local point as `{x: clientX - rect.left, y: clientY - rect.top}`. Identical to `clientToCanvasPoint(rect, clientX, clientY)` in `client/web/hooks/useCanvasGestures.ts:91`, which this file already imports from (it uses `useCanvasGestures` and `pinchZoomDelta`).
- `mindmap/_lib/mindmapModel.ts:300` `clamp01`: same behavior as the private inline `clamp01` in `client/shared/src/engine/strategies/LocationGroupingStrategy.ts:69` (`Math.min(1, Math.max(0, v))`; both pass NaN through). Neither is exported, and there is no general clamp helper in web/utils or shared (only `clampPriority` in shared/domain/plannerPriority.ts, which clamps to the 1-7 priority scale). Candidate for a shared `clamp(v, min, max)`; `page.tsx:198` (`handleZoomDelta`, [0, 100]), `page.tsx:213` (`handleFit`, [0.14, 1.1]) and `mindmapScaleToZoom` (two clamps) would use it too.
- `mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:528-582` (canvas sizing effect): partial overlap with `client/web/components/landing/VectorField/useCanvas.ts:23-36`. Both cap `devicePixelRatio` at 2 (`|| 1` fallback) and resize the backing store from a host `ResizeObserver`. They differ: VectorField reads `getBoundingClientRect` and floors, always reassigns `canvas.width/height`, sets the CSS width/height and the DPR transform on each resize; mindmap reads `clientWidth/clientHeight` (ignores ancestor transforms) and rounds, reassigns only on a real change, applies the DPR transform per frame in `draw`, and also listens for DPR-only changes through `matchMedia("(resolution: Ndppx)")`. A shared `useHiDpiCanvas` hook is plausible, but the two are not interchangeable as written.
- `mindmap/_lib/mindmapModel.ts:53` relies on shared `buildCategoryTree` (siblings by `compareCategoryNames`: natural-order name, createdAt tiebreak; a category with a missing parent is DROPPED with its subtree, and its items fall into Uncategorized through the `reachableCategoryIds` check). Not a duplicate, but for the graph comparison: per `_notes/utils-dedup-inventory.md`, graphModel builds its own children-by-parent map with siblings by `sortOrder` then name and orphans kept at top level, so the two views disagree on sibling order and on orphans.
- No existing helper found (checked by grep in web/utils, web/hooks, web/components, web/lib, shared/src) for: pluralizing ("role"/"roles", `page.tsx:239`), title sort of planners (`sortItemsByTitle`), text ellipsizing by `measureText` (`ellipsize`), CSS-variable-to-color resolving (`resolveColors`), point-to-segment distance (`pointSegDist2`), log zoom slider mapping (`mindmapZoomToScale` / `mindmapScaleToZoom`; the model comments that it mirrors the graph view's zoom, so the graph worker's output is the place to compare), or a range-slider component (no `components/ui` slider; `type="range"` inputs exist only in mindmap, `graph/page.tsx` and `calendar/_components/EngineControls.tsx`).

## 3. Duplicates within the chunk

- Item admission predicate. `page.tsx:185-195` (`itemsCount`) repeats `mindmapModel.ts:71-73` exactly: root (`parentId == null`), `isTriaged`, task or goal, completed only when `showCompleted`. Every admitted item ends up in a counted node (reachable category or Uncategorized, and `pruneEmpty` never drops items or changes `itemCount`), so `itemsCount === tree.itemCount` in every case. Fix: use `tree.itemCount` in the page, or export an `isMindmapItem(item, showCompleted)` from `_lib/mindmapModel.ts`.
- `leafNode` and `itemNode` (`mindmapModel.ts:83` and `:112`): the same Planner-to-node mapping (label `title || "Untitled"`, `color ?? branchColor`, `href /items/${id}`, `completed` via `plannerIsCompleted`); they differ only in `kind` and `children`. One `plannerNode(p, kind, branchColor, children)` in the same file.
- Range slider with thumb-compensated fill. `SLIDER_THUMB_PX = 13` is declared in both `page.tsx:74` and `MindmapControls.tsx:27` (each also has to match a `SLIDER_THUMB` in its own `.css.ts`), and the fill formula `calc(${pct}% + ${(13 * (50 - pct)) / 100}px)` appears at `page.tsx:285`, `page.tsx:418` and `MindmapControls.tsx:89`. The page's zoom slider block (track bar + fill + `<input type=range>`) is copied verbatim between the desktop header and the mobile sheet. Suggest a `RangeSlider` component in `client/web/components/ui` (graph/page.tsx and calendar EngineControls are other range-input sites to check), else at least a route `_components/MindmapSlider`.
- View toggles. The three `Switch` rows (Leaf tasks, Hide empty, Show completed) with identical aria-labels are copied between the desktop header (`page.tsx:254-277`) and the mobile sheet (`page.tsx:387-410`). Suggest a `mindmap/_components/MindmapViewToggles` component taking a row wrapper / layout variant.
- Log zoom range. `MINDMAP_LOG_RANGE` (`MindmapCanvas.tsx:48`) and the inline `Math.log(MAX / MIN)` in `mindmapScaleToZoom` (`mindmapModel.ts:1050`) are the same value. Export one constant from `_lib/mindmapModel.ts`.
- `TAU = Math.PI * 2` is declared in both `mindmapModel.ts:294` and `MindmapCanvas.tsx:46`. Trivial; export from the model or inline.
- Per-kind pill spec split across two files. `estimateSize` (`mindmapModel.ts:308`: padding, height, char width, label cap) and `KIND` (`MindmapCanvas.tsx:94`: left padding, dot radius, font) must agree (the model's padding has to cover `2*padL + 2*dotR + 6` plus the count) but are maintained separately. Suggest one `MINDMAP_KIND_SPEC` table in `_lib/mindmapModel.ts` that both read.
- AABB-overlap-with-margin test, three copies in `mindmapModel.ts`: `pairClear` (`:655`), `clears` (`:678`), and the overlap check inside `separateOverlaps` (`:963-967`, which also computes the penetration depth). One private `rectsOverlap(a, b, margin)` in the same file.
- Leaf-cursor tidy-tree pass, twice in `mindmapModel.ts`: `layoutSide`/`assignY` (`:467`, a leaf takes `h + rowGap`) and `tidyArm`/`rec` (`:815`, a leaf takes `2 * (tangentialHalf + sib/2)`, plus a hub case). Both put a parent at the midpoint of its first and last child. Could share a `tidyOffsets(root, footprintOf)` with a footprint callback; the hub branch makes this a modest gain.
- Edge record header. `layoutHorizontal` (`:505-509`) and `radialEdges` (`:1013-1017`) build the same `id: "${from}->${to}"`, `fromId`, `toId`, `color: child.branchColor ?? child.color`; only the control points differ.
- Screen and world conversion in `MindmapCanvas.tsx`: `(screen - pan) / s` inline in `hitTest` (`:691`), `edgeHitTest` (`:718`) and the pivot zoom (`:614`); `world * s + pan` in `positionChip` (`:370`). Suggest `screenToWorld` / `worldToScreen` helpers in the component's sibling `.ts` (see section 4).
- Recenter plus fit (`centerOnMe(scale)` then `onFit(w, h)`) is run by both the size effect (`MindmapCanvas.tsx:550-555`) and the refit effect (`:595-596`). Small.

## 4. Bloat marks

- `client/web/app/(protected)/mindmap/_components/MindmapCanvas/MindmapCanvas.tsx` (968 lines). About 300 lines of module-scope non-component code (types `Colors` / `DrawNode` / `DrawEdge` / `DrawList`, `KIND`, `EDGE_WIDTH`, `pointSegDist2`, `resolveColors`, `ellipsize`, `buildDrawList`, `pillPath`) should move to a sibling `MindmapCanvas.ts`. The component also holds pure logic that only reads refs: the paint body of `draw` (a `paintMindmap(ctx, list, {dpr, w, h, scale, pan, focus})`), `hitTest`, `edgeHitTest` (with the inline cubic bezier evaluation) and `computeFocus` (ancestors plus descendants). These can become plain functions in the same sibling file, taking the draw list and view state. That leaves the component with refs, effects and event wiring (about 450 lines). `ellipsize`, `pillPath`, `resolveColors` and `pointSegDist2` are generic canvas helpers; they would go to `client/web/utils/canvas.ts` only if another canvas surface needs them (the landing VectorField is the only other 2D canvas found).
- `client/web/app/(protected)/mindmap/page.tsx` (454 lines). Little helper logic, but the view-settings state and persistence (four `useState`s, the legacy localStorage seed, the `useViewStatePersistence` snapshot and guarded parse, `resetView`, `patchLayoutOptions`, about 70 lines) would read better as a route hook `mindmap/_hooks/useMindmapViewSettings.ts`. The duplicated toggle and slider JSX (section 3) accounts for most of the remaining length. A moderate gain.
- `client/web/app/(protected)/mindmap/_lib/mindmapModel.ts` (1053 lines). Already a pure `_lib` module, so not bloat as defined. An optional split by concern would help the graph comparison: `mindmapTree.ts` (types, ids, `buildMindmapTree`, about 215 lines), `mindmapLayout.ts` (`estimateSize`, `layoutMindmap`, `layoutHorizontal`, `separateOverlaps`, edges), `mindmapRadial.ts` (`layoutRadial`, `placeLeafDisc`, `tangentialHalf`, about 380 lines), `mindmapZoom.ts` (zoom constants and mappings).
- `MindmapControls.tsx` (140 lines): nothing qualifies.

## 5. Compare index

Paths are relative to `client/web/app/(protected)/`.

topic | name | file:line | behavior
--- | --- | --- | ---
id-generation | `MINDMAP_ROOT_ID` / `MINDMAP_UNCATEGORIZED_ID` | mindmap/_lib/mindmapModel.ts:7 | synthetic "mindmap:root" and "mindmap:uncategorized" node ids
sort-planners | `sortItemsByTitle` | mindmap/_lib/mindmapModel.ts:32 | planners by title localeCompare, missing title "", no tiebreak
category-tree | `buildMindmapTree` | mindmap/_lib/mindmapModel.ts:36 | roles, categories, root items, goal leaves into one display tree
category-tree | inline `collectReachable` | mindmap/_lib/mindmapModel.ts:58 | flattens buildCategoryTree into Set of reachable category ids
group-by | inline | mindmap/_lib/mindmapModel.ts:69 | root items grouped by direct categoryId; unreachable ids go to null
filter-planners | inline | mindmap/_lib/mindmapModel.ts:71 | root, triaged, task or goal, completed only if showCompleted
tree-leaves | `goalLeaves` | mindmap/_lib/mindmapModel.ts:103 | goal's bottom-layer leaves minus itself; equals getDescendantLeaves plus completion filter
color | inline `categoryNode` branchColor | mindmap/_lib/mindmapModel.ts:137 | role's categoryColor inherited down its whole branch
tree-rollup | inline itemCount | mindmap/_lib/mindmapModel.ts:146 | item counts summed up the category tree, leaves excluded
tree-prune | `pruneEmpty` | mindmap/_lib/mindmapModel.ts:166 | drops category branches without items; keeps items and Uncategorized
layout-math | `MINDMAP_LAYOUT_DEFAULTS` | mindmap/_lib/mindmapModel.ts:283 | radial, level 150, sibling 14, curve 0.45, spreads
layout-math | `handleFraction` | mindmap/_lib/mindmapModel.ts:299 | curve 0..1 to bezier handle fraction 0.5..0.16
clamp | `clamp01` | mindmap/_lib/mindmapModel.ts:300 | clamp number to [0, 1]
node-sizing | `estimateSize` | mindmap/_lib/mindmapModel.ts:308 | pill w from label length times per-kind char width; root 112
layout-math | `layoutMindmap` | mindmap/_lib/mindmapModel.ts:346 | flatten, run layout, root at origin, symmetric extent plus 160
tree-flatten | inline `flatten` | mindmap/_lib/mindmapModel.ts:351 | pre-order tree to index array with parent and child indices
layout-math | `layoutHorizontal` | mindmap/_lib/mindmapModel.ts:417 | two-sided tidy tree, greedy side balance, per-depth column x
layout-math | inline `layoutSide` / `assignY` | mindmap/_lib/mindmapModel.ts:464 | leaf cursor stacking; parent at midpoint of first and last child
edge-path | inline horizontal edges | mindmap/_lib/mindmapModel.ts:497 | side-to-side horizontal S cubic bezier, child branch color
layout-math | `LEAF_*` / `DEOVERLAP_*` constants | mindmap/_lib/mindmapModel.ts:541 | bubble wrap 0.35-1.9 PI, gaps 18, margin 12, 150 passes
layout-math | `tangentialHalf` | mindmap/_lib/mindmapModel.ts:555 | pill half spacing perpendicular to direction, sin/cos floored 0.09
layout-math | `layoutRadial` | mindmap/_lib/mindmapModel.ts:561 | role sectors, tidy arms mapped to arcs, hub bubbles, de-overlap
layout-math | `placeLeafDisc` | mindmap/_lib/mindmapModel.ts:586 | hub children on one even ring or packed concentric shells
rect-overlap | inline `pairClear` / `clears` | mindmap/_lib/mindmapModel.ts:655 | axis-aligned rectangle overlap test with 12px margin
layout-math | `tidyArm` | mindmap/_lib/mindmapModel.ts:813 | leaf-cursor tidy along branch tangent; hubs reserve disc breadth
layout-math | `sectorAngles` | mindmap/_lib/mindmapModel.ts:847 | weights to role angles from 12 o'clock, 0.12 rad gaps
rect-overlap | `separateOverlaps` | mindmap/_lib/mindmapModel.ts:949 | pairwise AABB push-apart on smaller axis, root pinned, grouped skip
edge-path | `radialEdges` | mindmap/_lib/mindmapModel.ts:997 | cubic bezier leaving and arriving along radial directions
zoom-scale | `MINDMAP_ZOOM_MIN_SCALE` / `MAX` | mindmap/_lib/mindmapModel.ts:1033 | zoom scale range 0.14 to 2.4
zoom-scale | `mindmapZoomToScale` | mindmap/_lib/mindmapModel.ts:1036 | slider 0..100 to scale, logarithmic, unclamped
zoom-scale | `mindmapScaleToZoom` | mindmap/_lib/mindmapModel.ts:1040 | scale to slider 0..100, log, clamped both sides
zoom-scale | `DEFAULT_ZOOM` | mindmap/page.tsx:70 | default zoom slider value 46
slider-fill | `SLIDER_THUMB_PX` + inline fill width | mindmap/page.tsx:74 | range fill width compensated for 13px thumb
url-params | `goBack` | mindmap/page.tsx:88 | push previous pathname, else /dashboard
storage | inline legacy seed | mindmap/page.tsx:102 | read-once localStorage JSON layout options merged over defaults
storage | inline view-state | mindmap/page.tsx:120 | useViewStatePersistence snapshot; typeof-guarded parse, zoom excluded
category-lookup | inline `rolesCount` | mindmap/page.tsx:181 | count of categories without parentId
filter-planners | inline `itemsCount` | mindmap/page.tsx:185 | repeats the model's admission predicate; equals tree.itemCount
clamp | `handleZoomDelta` | mindmap/page.tsx:197 | zoom slider plus delta clamped to [0, 100]
zoom-fit | `handleFit` | mindmap/page.tsx:205 | 0.92 of viewport/extent ratio, clamped 0.14..1.1, to slider
pluralize | inline | mindmap/page.tsx:239 | "role"/"roles", "item"/"items" by n === 1
slider-fill | `SLIDER_THUMB_PX` + inline fill width | mindmap/_components/MindmapControls/MindmapControls.tsx:27 | second copy of thumb-compensated fill width
label-map | `LAYOUT_OPTIONS` | mindmap/_components/MindmapControls/MindmapControls.tsx:29 | radial "Radial", horizontal "Horizontal" segmented options
slider-defs | `SLIDERS` | mindmap/_components/MindmapControls/MindmapControls.tsx:45 | layout slider keys, labels, min/max, decimals, radial-only flags
layout-math | inline pct | mindmap/_components/MindmapControls/MindmapControls.tsx:74 | value to percent of min..max, 0 for empty range
canvas-draw | `MAX_DPR` / `HOVER_EDGE_TOL_PX` / `EDGE_SAMPLES` / `FOCUS_CLEAR_DELAY_MS` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:47 | DPR cap 2, hover tol 7px, 14 samples, 200ms
zoom-scale | `MINDMAP_LOG_RANGE` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:48 | ln(max/min scale) for pinch deltas
geometry | `pointSegDist2` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:63 | squared point-to-segment distance, t clamped to [0, 1]
node-sizing | `KIND` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:94 | per-kind left padding, dot radius, font, text color
color | `resolveColors` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:150 | theme CSS vars to computed colors via hidden probe span
text-fit | `ellipsize` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:174 | trim chars until text plus ellipsis fits measureText width
canvas-draw | `EDGE_WIDTH` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:195 | edge stroke width by child kind, 3.4 down to 1.1
canvas-draw | `buildDrawList` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:203 | layout to baked pills, dots, counts, ellipsized labels, edges
canvas-draw | `pillPath` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:283 | stadium rounded-rect path via four arcTo calls
id-map | inline `parentById` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:344 | child id to parent id Map from edges
dom-geometry | `positionChip` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:364 | world to screen, places Open chip right of node
canvas-draw | `draw` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:375 | full repaint, scale-invariant strokes, focus dimming, completed alpha
debounce | `scheduleDraw` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:464 | requestAnimationFrame coalescer, one pending frame
debounce | `scheduleFocusClear` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:482 | 200ms delayed hover-focus clear, cancellable
pan-zoom | `centerOnMe` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:496 | pan so world origin sits at viewport center
canvas-dpr | inline size effect | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:528 | DPR-capped backing store, ResizeObserver, DPR media query
pan-zoom | inline scale effect | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:602 | zoom about pivot keeping world point fixed
pan-zoom | inline wheel listener | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:636 | ctrl/meta wheel zooms at cursor (0.06/px), else pans
hit-test | `hitTest` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:685 | screen to world, last node rectangle containing point
hit-test | `edgeHitTest` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:712 | nearest sampled bezier within 7px, returns child id
tree-walk | `computeFocus` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:758 | node plus all ancestors and descendants as a Set
drag | `beginPan` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:822 | mouse pan after 4px dead zone; click navigates to href
pan-zoom | `handleTouchPinch` | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:915 | pinch centroid as pivot, pinchZoomDelta in slider units
dom-geometry | inline client to local | mindmap/_components/MindmapCanvas/MindmapCanvas.tsx:643 | clientX - rect.left; duplicates clientToCanvasPoint
