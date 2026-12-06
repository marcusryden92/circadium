## Part 3: likely bugs audit

Checked read-only against branch skylla/e16l-leftovers (commit f41acff6). P/ = client/web/app/(protected)/.

| entry | file | status | evidence |
|---|---|---|---|
| Capture dates seeded with UTC slice, saved via toISOString | P/capture/page.tsx, capture/_utils/triageDraft.ts | fixed | bd408ebc; triageDraft.ts uses formatDatetimeLocal / parseDatetimeLocal |
| Category parent change has no cycle guard | P/categories/page.tsx, CategoryEditor.tsx | fixed | 87e45521; both call shared canReparentCategory |
| Overnight windows not drawn | P/categories/_components/WindowsMiniGrid/WindowsMiniGrid.tsx | fixed | end computed with windowSpanMinutes (wraps); not run in the app |
| Subtask location pick leaves useParentLocation true, no updatedAt stamp | P/items/[id]/subtasks/_components/EditDrawer | fixed | useSubtaskEditor calls setPlannerLocation, which sets useParentLocation false and stamps |
| Drawer effective category ignores queue category | EditDrawer | fixed | useSubtaskEditor passes queueCategoryByRootId |
| Ready shortcut accepts a deadline only, not a repeat rule | P/items/[id]/_components/ItemDetailLayout | fixed | 8817f50d; useReadinessGate uses shared goalReadinessBlockers |
| Alerts "placed" count global while messages filtered | P/items/[id]/alerts/page.tsx | fixed | engineSummaryCounts gets the item's tree ids |
| "Next on calendar" misses grandchildren | P/items/[id]/_components/NextOnCalendarCard | fixed | 00f2c2bc; uses eventsForItem over the subtree |
| Raw completedEndTime hides a root goal that gained a repeat rule | P/dashboard/_data/buildPriorityGoals.ts | fixed | uses plannerIsCompleted |
| Goal categorized through its queue shows no category | buildPriorityGoals.ts | fixed | queueCategoryByRootId is passed to the category lookup |
| Uncompleted lookup by raw event.id | P/dashboard/_data/buildUncompletedItems.ts | fixed | uses plannerIdFromEventId |
| categoryColor without a theme takes light fallback | P/dashboard/_components/PriorityGoalsCard | cannot tell without running the app | still calls resolveCategoryColor({ color }) with no theme argument; effect depends on the function's runtime theme handling |
| useFlashAction retrigger on another id; no unmount cleanup | P/dashboard/_hooks/useFlashAction.ts | still present | setTimeout never cleared; first timer clears flash of the second row |
| date-fns format throws on bad ISO: buildPriorityGoals | P/dashboard/_data/buildPriorityGoals.ts:67 | still present | format(new Date(upcoming.start), ...) unguarded |
| same: QueueMemberList, RecurrenceSection, IntegrationsSection | those files | fixed | now formatShortDate / formatShortDateTime with a fallback |
| same: library ItemRow | P/library/_components/ItemRow | fixed | no format( call remains |
| Raw err.message shown to users | P/locations modals, useLocationsPageState, onboarding LocationsStep | fixed | all use describeApiError |
| Transport mode / week start saved with no rollback | P/settings/_components/SchedulingSection | still present | setWeekStart dispatches first and only shows an error on failure; no restore |
| same: transport mode in onboarding LocationsStep | P/onboarding/_steps/LocationsStep.tsx | cannot tell without running the app | the old mode-saving code is gone; the shared replacement was not traced |
| Week step preview under-counts overnight work | P/onboarding/_steps/WeekStep.tsx | still present | totalBlocks is still summed from per-range counts in the step |
| Existing-location rows lack sessionToken | P/onboarding/OnboardingFlow.tsx, _components/LocationRows.tsx | still present | LocationRows still backfills the token and fires an extra onChange (documented in its comment) |
| Quick add fires no item_captured | P/capture/page.tsx | fixed | captureEvent("item_captured") at line 192 |
| Capture typing guard checks only target tag | P/capture/_hooks/useCaptureKeyboard.ts | fixed | uses isEditableTarget |
| Library search needle not trimmed | P/library/_lib/libraryFilters.ts | fixed | search.trim() |
| No cycle guard: library breadcrumbPath | P/library/page.tsx | fixed | uses categoryTrail with a seen-set |
| No cycle guard: shared getRootParentId | client/shared/src/domain/goalPageHandlers.ts | still present | still plain recursion on parentId |
| Color cascade uses render-time planner, bumps unchanged rows | P/items/[id]/_hooks/useItemHandlers.ts | fixed | setColorOnSubtrees(prev, ...) skips rows already at the color |
| describeAllowedSettings returns "" for no days and no ranges | W/utils/renderEngineMessage.ts | fixed | function no longer exists; describeAllowedTimes in shared replaces it |
| nodeHeightForZoom skips clamp | P/graph/_lib/graphModel.ts | fixed | t is clamped to 0..1 |
| SWATCH_PALETTE colors not reselectable | P/categories/_components/CategoryEditor | fixed | SWATCH_PALETTE no longer exists anywhere; picker reselect behavior not run |
| Habit with own color shows bucket-colored section dot | P/habits/HabitsClient.tsx | fixed | f4ac17bc; both use habitColor; the section dot is the bucket's by design |
| AddMemberModal highlight can move off-screen | P/queues/_components/AddMemberModal | fixed | useListKeyboardNav calls scrollIntoView on the active row |
| EditDrawer isCompleted ignores split auto-completion | EditDrawer.tsx | fixed | uses plannerIsCompleted |
| Missing singular: "1 events" | P/settings/.../integrationsDisplay.ts | still present | `${eventCount} events`; deliberately left (only the library header was to change) |
| Missing singular: library "items" | P/library/page.tsx | fixed | header uses pluralize (in this package) |
| Dead code P/_mock/calendar.ts | P/_mock/calendar.ts | fixed | directory does not exist on the branch |
| Dead code IdentityCard/DeleteRow | P/items/[id]/_components/IdentityCard/DeleteRow | fixed | directory does not exist on the branch |

## Part 1: skipped items

- Title fallback `title || "Untitled"`: a helper call is not shorter than the inline expression, and sites mix `||` and `??` (different for empty strings) and "Untitled queue".
- Find by id (`.find((x) => x.id === id)`): the inline form is already one line.
- Id map (`new Map(rows.map((r) => [r.id, r]))`): same, one line.
- Radix close adapter, Enter submits an input, `name.trim().toLowerCase()` in settings, title sort by localeCompare, percent rounding, user display-name fallbacks, initial letter with "?" fallback, `canSubmit`, wrap-around index step, canvas back button: not made into helpers; each would not be simpler than the code it replaces (judged from the findings, sites not individually re-read).
- Two-digit pad in client/shared: only the web sites were done.
- Hand-written plurals left as they were: `> 1` sites in useLocationsPageState and SchedulingSection (differ at 0), DashboardHeader "thing/things on today", the "1 events" wording in integrationsDisplay.ts.
- Clamp sites not converted: graphCanvasHelpers (Math.min(Math.max()) with min >= max handling), render.ts line 107 (compound expression), DurationField (not a clamp).
- clsx: unconditional joins (`${a} ${b}`) left as template literals; only conditional ones converted.
- B2.52 exception count (`countWindowExceptions`): the per-window count is `parseRecurrenceExceptions(x).length`, so the helper is not simpler.
- B2.51 depth-based aria labels in CategoryTreeNode: they occur once and categoryNouns already exists; no duplicate remains.
- Shared public footer component: the landing and privacy footers differ in content and styles, so only the copyright line was shared (Copyright component).

## Part 2: naming slips

- Library `cat` loop variable: not found (already gone).
- "Reset sub-goal places" in LocationSection, ItemDetailLayout title and body: fixed ("locations"); the quoting comment in useItemHandlers updated.
- Tutorials subhead "Places you go": fixed ("Locations you go"). The summary "getting places" and body prose "places" are ordinary English and were left.
- Onboarding comments naming the step "Places" (onboardingProgress.ts, onboarding.css.ts): fixed ("Locations"). Google Places API comments left.
- Borderline AddLocationModal "Pick a place from the search results." / "Place selected": left; they refer to the Google search result, not the Locations surface.
- Raw enum in UI copy (transportMode.toLowerCase() in locations/page.tsx and TravelMatrixPane): left; no project rule applies and the wording is a decision.
- Cross-route imports of route-private folders: left; fixing needs files moved (onboarding from capture/_constants and locations/*, alerts from calendar's EngineConsole).
- `WEEKDAYS` clash in onboarding/_lib/weekTemplates.ts: fixed (renamed WORKDAYS; DEFAULT_WEEK.workDays uses it; test imports updated).
- Categories page `userId: ""`: left; needs the session user id, a behavior change.
- SnapshotInspector literal 4: not found (uses PRIORITY_DEFAULT).
- Admin feedback reversed name/email fallback order: left; changing it changes visible text (still present at page.tsx lines 168 and 209).
- EmailCard dirty check: not found (uses normalizeEmail).
- Settings two switch looks: not found (no aria-pressed toggles remain).
- RolesStep comment citing a removed categories rail: not found (comment gone).
- Planner field labels "splitting" vs "chunking": not found (shared plannerFieldLabels).
- Travel period order: not found (one TRAVEL_PERIODS constant used by matrix and edit modal).
