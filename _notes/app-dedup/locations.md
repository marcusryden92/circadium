# locations function inventory

Covers `client/web/app/(protected)/locations/` recursively (page, `_constants.tsx`, `_hooks/`, `_components/`).

## 1. Inventory

### client/web/app/(protected)/locations/page.tsx
- `modalReducer` (private): discriminated-union reducer for the page's modal stack. States `none | add | edit{location} | travel{from,to} | confirmDelete{locationId} | confirmClearAll`; actions `OPEN_ADD`, `OPEN_EDIT`, `OPEN_TRAVEL_EDIT`, `CONFIRM_DELETE`, `CONFIRM_CLEAR_ALL`, `CLOSE_ALL`. Each action maps 1:1 to a state; no guards. The travel-matrix modal (mobile) is a separate `useState` boolean so the travel editor / clear-all confirm can stack on top of it.
- `LocationsPage` (default export): the route component; desktop = header with transport-mode segmented control + "Fetch missing" button, rail + matrix pane; mobile = a "Travel matrix" launcher card that opens `TravelMatrixModal`. Hosts the add / edit / travel-time modals and two `ConfirmModal`s (delete location, clear all overrides).
- Inline (line 101): finds the selected `TravelTime` row by directed pair, `travelTimes.find(tt => tt.fromLocationId === from && tt.toLocationId === to) ?? null`. Note: matches on the pair only, NOT on `transportMode` (the rows in `travelTimes` are already filtered to the current mode by `useLocationsPageState`).
- Inline (lines 108, 111, 270): location by id, `locations.find(l => l.id === id) ?? null` (three times in this file; line 270 falls back to the string "this location" for the confirm body).
- Inline (line 167-169): matrix-launcher note, "Add at least 2 locations to build the travel matrix." when fewer than 2, else `` `${n} locations · ${transportMode.toLowerCase()}` `` (e.g. "4 locations · driving"); raw enum lowercased, no label map.
- Inline (lines 151, 176): `locations.length < 2` as the "matrix not buildable" gate (also used in TravelMatrixPane / TravelMatrixModal, see section 3).
- `statusBanners` (inline JSX fragment, line 115): error banner if `combinedError`, else success banner if `success`; passed into the header and into `TravelMatrixModal.statusSlot`.

### client/web/app/(protected)/locations/_constants.tsx
- Constant `SUCCESS_MESSAGE_MS` = 3000: how long the success banner stays before auto-clear.
- Re-export `MAX_LOCATIONS` from `@/utils/locations/travelRefreshPolicy` (a web-side re-export of a web util, not of shared).
- Constant `TRANSPORT_MODE_OPTIONS`: segmented-control options for the four `TransportMode` values in order DRIVING, TRANSIT, BICYCLING, WALKING, each `{ key, label: <lucide icon size 11 strokeWidth 2.4> + text }` with texts "Driving", "Transit", "Bike", "Walk" (short labels, not "Bicycling"/"Walking"). Icons: `Car`, `Train`, `Bike`, `Footprints`.

### client/web/app/(protected)/locations/_hooks/useLocationModalState.ts
- `useLocationModalState`: on every transition to `open === true` (and whenever `resetKey` changes while open) mints a fresh Google Places session token with `uuid` v4 and increments a `resetSignal` counter. Returns `{ sessionToken, resetSignal }`; the token is `null` until the first open and is NOT cleared on close. Callers hang their own form-reset effects off `resetSignal`.

### client/web/app/(protected)/locations/_hooks/usePlaceSearch.ts
- Type `Prediction`: `{ placeId, description, mainText, secondaryText }` (Places autocomplete row).
- `usePlaceSearch`: debounced Places autocomplete. Inputs `{ query, sessionToken, skip, debounceMs = 300 }`. When `skip` is true, the query is empty, or shorter than 2 characters, it clears predictions immediately with no request. Otherwise it waits `debounceMs` (a `setTimeout` held in a ref, cleared on every change and on unmount) then calls `locationActions.searchPlaces(query, sessionToken ?? undefined)` from `@/lib/api/locations`. Errors are logged with `console.error` and leave the previous predictions in place. Returns `{ predictions, searching, clear }`; `clear` empties the list. No stale-response guard: a slow earlier response can overwrite a later one.

### client/web/app/(protected)/locations/_hooks/useLocationsPageState.ts
- Type `TravelTimeOverrides`: `{ customRushHourMinutes, customRegularMinutes, customNightMinutes }`, each `number | null` (exported; consumed by `EditTravelTimeModal`).
- `useLocationsPageState`: the page's whole data layer. Reads `useLocations()`, `allTravelTimes`, `defaultTransportMode`, `isLoaded` from the `schedulingSettings` slice; no fetch on mount. Success flashes via `useFlashValue(SUCCESS_MESSAGE_MS)`; "Fetch missing" runs through `useServerAction(locationActions.fetchMissingTravelTimes)`. Returns `{ locations, travelTimes, transportMode, isLoaded, working, success, combinedError, changeTransportMode, addLocation, saveLocationEdit, deleteLocation, fetchMissingTravelTimes, saveTravelTimeOverrides, clearAllOverrides }`. Inner functions:
  - Inline (line 68): `travelTimes` = `allTravelTimes.filter(tt => tt.transportMode === transportMode)`, memoized (rows for the current mode only).
  - Inline (line 73): `combinedError = error ?? fetchMissing.status?.text ?? null`.
  - `changeTransportMode` (inner): optimistic `setDefaultTransportMode(mode)` dispatch, then `updateSchedulingPreferences({ defaultTransportMode })` from `@/lib/api/scheduling`; on failure dispatches the previous mode back and `console.error`s (no user-visible error).
  - `upsertIntoList` (inner, pure): `(list, row)` to a new array with `row` replacing the element of the same `id`, or appended at the end when absent; stated to mirror the `upsertLocation` reducer. Generic in shape (any `{ id }` row) though typed to `SerializedLocation`.
  - `addLocation` (inner): server-first `locationActions.createLocation({ name, placeId, sessionToken })`, dispatches `upsertLocation`, `markSynced("locations", upsertIntoList(...))`, flashes `Added "<name>".`; on error sets `err.message` or "Failed to add location" and rethrows.
  - `saveLocationEdit` (inner): trims the draft name. No `placeId` in the draft: pure Redux `upsertLocation({...original, name})` + flash "Location updated." With a `placeId`: optimistic name dispatch, then `locationActions.updateLocation(id, { name only if changed, placeId, sessionToken })`, dispatch the returned row, `removeTravelTimesByLocationId`, `markSynced` both `locations` and `travelTimes` (travel times filtered to drop every row touching the location id); on error rolls back to `original` and sets `err.message` or "Failed to update".
  - `deleteLocation` (inner): no-op if the id is unknown; dispatches `removeLocation` + `removeTravelTimesByLocationId`, then `updateAll` with three mappers that null `locationId` on planners, templates and categories pointing at the deleted id (mirrors the server's SetNull cascade; triggers a regen); flashes "Location deleted.".
  - Inline (lines 167-170): "drop every travel time touching location X" filter, `tt.fromLocationId !== id && tt.toLocationId !== id` (client-side mirror of `removeTravelTimesByLocationId`).
  - Inline (lines 193-204): three identical "null this locationId" mappers over planners / templates / categories, `rows.map(r => r.locationId === id ? { ...r, locationId: null } : r)`.
  - `fetchMissingTravelTimes` (inner): guards `locations.length < 2` with "Add at least 2 locations to fetch travel times."; runs the server action for the current mode; replaces all travel times (`setAllTravelTimes`) + `markSynced`; flashes a pluralized summary built inline.
  - Inline (lines 219-226): hand-rolled pluralization, `Fetched ${n} travel time${n > 1 ? "s" : ""}.` / "All travel times are up to date." plus ` ${f} pair${f > 1 ? "s" : ""} couldn't be routed.` when any failed. Uses `n > 1` (so 0 would read singular, but 0 never reaches that branch).
  - `saveTravelTimeOverrides` (inner): finds the row by id in `allTravelTimes`, no-op if missing, dispatches `upsertTravelTime({...row, ...overrides})` (sync via the diff).
  - `clearAllOverrides` (inner): for every current-mode row where shared `hasCustomOverride` is true, dispatches `upsertTravelTime` with all three `custom*Minutes` set to null (one dispatch per row, not batched); no-op when none; flashes "All overrides cleared.".

### client/web/app/(protected)/locations/_components/AddLocationModal/AddLocationModal.tsx
- `AddLocationModal`: Radix Dialog with Name input (max 50) and an Address autocomplete (`usePlaceSearch` + `usePredictionsList`), session token from `useLocationModalState({ open })`. Calls `onAdd(trimmedName, placeId, sessionToken)`.
- Inline (lines 46-53): reset-on-open effect, clears name / query / selection / error / saving on `[open, resetSignal]`.
- `handleSelect` (inner): picks a prediction, sets the query to `p.description`, and prefills the name with `p.mainText` only when the name is empty.
- Inline (lines 135-140): address `onChange` that drops the current selection once the typed text no longer equals `selected.description` (same as EditLocationModal).
- `handleSubmit` (inner): validates "Pick a place from the search results." (no selection) then "Give this location a name." (blank after trim); awaits `onAdd`; on throw shows `err instanceof Error ? err.message : "Failed to add location"`; `saving` flag around it.
- Inline (line 95): `onOpenChange={(next) => { if (!next) onClose(); }}` Radix close adapter (same in EditLocationModal).
- Inline (line 174): button label "Adding…" / "Add location".

### client/web/app/(protected)/locations/_components/EditLocationModal/EditLocationModal.tsx
- Type `EditLocationDraft`: `{ name, placeId?, sessionToken? }` (exported; consumed by `useLocationsPageState.saveLocationEdit`). `placeId` present means "address changed".
- `EditLocationModal`: Radix Dialog to rename a location or repoint its address; footer carries Delete (calls `onRequestDelete`), Cancel, Save. Session token from `useLocationModalState({ open, resetKey: location.id })`. Returns null when `location` is null (after hooks).
- Inline (lines 67-76): reset-on-open effect seeding name from `location.name`, query from `location.address || ""`, and snapshotting that address into `originalAddressRef`.
- Inline (line 81): search `skip` when a place is selected OR the query equals the original address (no search on open).
- `handleSelect` (inner): picks a prediction and sets the query to `p.description` (no name prefill, unlike Add).
- Inline (line 96): `nameChanged = trimmed !== "" && trimmed !== location.name`.
- Inline (lines 100-102): `placeChanged = selectedPlace && selectedPlace.placeId !== location.placeId` (re-picking the same place is not a change); `canSave = nameChanged || placeChanged`.
- `handleSubmit` (inner): closes without saving when nothing changed; "Give this location a name." on blank; sends `placeId` and `sessionToken` only when `placeChanged`; error text `err.message` or "Failed to save".
- Inline (lines 168-176): selection-dropping address `onChange`, identical to AddLocationModal.
- Inline (line 223): button label "Saving…" / "Save".

### client/web/app/(protected)/locations/_components/PredictionsList/PredictionsList.tsx
- `usePredictionsList(items, onSelect)`: hook returning `{ visible, onInputKeyDown, containerRef, node }`, bundling an absolutely positioned dropdown of `Prediction` rows (button per row: `mainText` over `secondaryText`, keyed by `placeId`) with keyboard navigation from `@/hooks/useListKeyboardNav` (ArrowUp/Down/Enter, hover sets the active index, `data-knav-index`) and dismissal from `@/hooks/useClickOutside` (`ignoreRadixPortals: false` so clicks elsewhere in the host Radix modal dismiss it). `visible = items.length > 0 && !dismissed`; any new `items` array re-opens it. The caller must attach `containerRef` to a wrapper around input + node. Specific to `Prediction` rows, but the structure (input-anchored dropdown + keyboard nav + click-outside) is a generic combobox.

### client/web/app/(protected)/locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx
- Type `EndpointLocation` (private): `{ id, name }`, the minimal endpoint shape for the title. Type `Period` (private): `"rush" | "regular" | "night"`.
- `EditTravelTimeModal`: Radix Dialog titled "<from name> → <to name>" (fallbacks "From" / "To") for overriding one directed travel-time row's minutes. Three rows (Rush / Regular / Night) for time-varying modes, one row labelled "Minutes" otherwise (decided by shared `isTimeVarying(transportMode)`). Each row: number input (0-999), "Google: N min" hint, revert button. Returns null when `travelTime` is null (after hooks). The `onSave` prop type repeats the `TravelTimeOverrides` shape inline instead of importing it.
- Inline (lines 65-80): seeds each period's draft as `String(custom ?? google)` for that period, i.e. the effective minutes per period (the per-period effective-value rule that shared `getEffectiveTravelTime` applies, written out three times by hand).
- `parse` (inner): string to non-negative integer via `Number.parseInt(s, 10)`; null for NaN or negative. "12abc" parses as 12; "" gives null.
- `overrideFor` (inner): `(draft, googleValue)` to the override to persist: null when the draft is unparseable or equals Google's value (so "same as Google" clears the override), else the parsed number.
- `handleSave` (inner): time-varying modes save three independent overrides via `overrideFor`; single-value modes parse the one draft and write the same override (or null) into all three `custom*Minutes` fields (re-implements `overrideFor` inline at lines 123-125 instead of calling it). Closes on success; `saving` flag in a `finally`; no error display.
- `revertOne` (inner): resets one period's draft to Google's value as a string (does not save).
- Inline (lines 148-194): `periodConfig` table of `{ key, label, draft, setDraft, googleValue, hasCustom }` rows built per mode. For the single-value mode `hasCustom` is "any of the three custom fields non-null", the same predicate as shared `hasCustomOverride`, written inline.
- Inline (lines 219-222): per-row `willOverride = parsed !== null && parsed !== google`; `canRevert = willOverride || hasCustom`.

### client/web/app/(protected)/locations/_components/LocationsRail/LocationsRail.tsx
- `LocationsRail`: left rail listing locations as buttons (pin icon, name, `address || placeId`, and chips for the categories that default to this location with a color dot), empty state "No locations yet — add one to get started.", footer "Add location" button disabled at `MAX_LOCATIONS` (label becomes "Max N reached") and a note "Up to N locations · deleting cascades to travel times".
- Inline (lines 40-49): `categoryDefaultsByLocation`, memoized group-by of `useCategories()` into `Map<locationId, { name, color }[]>`, skipping categories with no `locationId`; input order kept, no sorting, no tree awareness (a subcategory is listed flat beside its role).
- Inline (line 76): address fallback `loc.address || loc.placeId` (raw Google place id shown when the address is empty).
- Inline (lines 105, 108): `locations.length >= MAX_LOCATIONS` cap check (twice).

### client/web/app/(protected)/locations/_components/TravelMatrix/TravelMatrix.tsx
- Type `MatrixLocation` (private): `{ id, name }` (same minimal shape as `EndpointLocation` in EditTravelTimeModal).
- `TravelMatrix`: N x N table, rows = from, columns = to, both in `locations` order. Cell variants: diagonal "/" (self); "missing / fetch" button (no row for the pair; calls `onFetchMissing`, which fetches ALL missing pairs, not just that one); "no route / set manually" button (`tt.unroutable && !hasCustomOverride(tt)`); otherwise a value button showing effective reg / rush / night minutes (time-varying modes) or a single "N min" (regular period) via shared `getEffectiveTravelTime`, with `data-custom` set from shared `hasCustomOverride`. Clicking a value cell calls `onEditPair(fromId, toId)`.
- Inline (lines 53-56): directed-pair lookup map, `Map<\`${fromLocationId}->${toLocationId}\`, row>`, rebuilt every render (not memoized). Key format `"a->b"`.
- `cellTrace` (inner): crosshair hover tracing by array index: returns `"active"` for the hovered cell, `"trail"` for cells in the same row to its left or the same column above it, else undefined. Feeds a `data-trace` attribute.
- `colHeaderTrace` / `rowHeaderTrace` (inner): `"trail"` when the column / row index matches the hovered one.
- Inline (lines 202-219): period display order is regular, rush, night (the edit modal orders rush, regular, night).

### client/web/app/(protected)/locations/_components/TravelMatrixModal/TravelMatrixModal.tsx
- `TravelMatrixModal`: mobile fullscreen Radix Dialog wrapping `TravelMatrixPane variant="fill"` with a "Travel matrix" banner + Close button, a controls row (transport-mode `ResponsiveSegmentedControl` from `TRANSPORT_MODE_OPTIONS`, "Fetch missing" button disabled while `working` or `locations.length < 2`, and a page-owned `statusSlot`). Calls `useShellOverlay(open)`. Blocks outside-pointer and outside-interaction dismissal (`preventDefault`) because the stacked editor / confirm dialogs portal as siblings.
- Inline (lines 93-107): the transport-mode control + "Fetch missing" button block is a copy of the desktop header block in `page.tsx` lines 141-155 (same props, same disabled rule).

### client/web/app/(protected)/locations/_components/TravelMatrixPane/TravelMatrixPane.tsx
- `TravelMatrixPane`: matrix card (`variant` "card" for the desktop grid, "fill" for the mobile modal). Header "Travel matrix" + subtitle ("from row · to column · 3 time-of-day values" / "from row · to column · minutes (constant)") + a regular / rush / night color legend for time-varying modes. Body states in order: fewer than 2 locations ("Add at least 2 locations to see the travel matrix."), `working` (Loader "Refreshing travel times"), no rows ("No travel times yet for <mode lowercased>." + "Fetch travel times" button), else `TravelMatrix` + footer note about amber override cells and a "Clear all overrides" button.
- Inline (line 54): `anyCustomOverride = travelTimes.some(hasCustomOverride)` (shared helper; enables the clear-all button).
- Inline (line 93): `transportMode.toLowerCase()` as the user-facing mode name ("bicycling", "walking"), while `TRANSPORT_MODE_OPTIONS` labels the same modes "Bike" / "Walk".

### Barrel files
- `_components/*/index.ts` (8 files): one-line re-exports of each component (and `EditLocationDraft` type, `usePredictionsList`). Nothing to list.

## 2. Duplicates of existing helpers

Paths below are relative to `client/web/app/(protected)/locations/` unless they start with `client/`.

- `_components/EditTravelTimeModal/EditTravelTimeModal.tsx:30` type `Period` = `"rush" | "regular" | "night"`. Identical to the exported `TravelPeriod` in `client/shared/src/domain/travelTime.ts:15`.
- `_components/EditTravelTimeModal/EditTravelTimeModal.tsx:65-80` seeds each draft with `custom ?? google` for rush, regular and night, written out three times. Same value as `getEffectiveTravelTime(tt, period)` in `client/shared/src/domain/travelTime.ts:18`, which `TravelMatrix.tsx` already uses. The only extra step here is `String(...)`.
- `_components/EditTravelTimeModal/EditTravelTimeModal.tsx:189-192` sets `hasCustom` for the single-value mode as "any of the three `custom*Minutes` non-null". Identical to `hasCustomOverride(tt)` in `client/shared/src/domain/travelTime.ts:34`, which `TravelMatrix` and `TravelMatrixPane` call.
- `_hooks/useLocationsPageState.ts:88` `upsertIntoList` (inner): replace-by-id or append. Same result as the `upsertLocation` reducer in `client/shared/src/state/slices/schedulingSettingsSlice.ts:197`, which mutates through immer while this returns a new array. Its comment says it mirrors the reducer on purpose so `markSynced` gets the post-dispatch array. It is also an exact copy of the module-scope `upsertIntoList` in `client/web/app/(protected)/onboarding/_steps/LocationsStep.tsx:38`, which another worker covers. No shared generic `upsertById` exists. Candidate home: `client/shared/src/domain/` (generic over `{ id }`), used by both routes.
- `_hooks/useLocationsPageState.ts:167-170`: the filter that keeps travel rows not touching location X is the same predicate as the `removeTravelTimesByLocationId` reducer (`schedulingSettingsSlice.ts:221`). Same reason as above: an immutable copy for `markSynced`.
- `_hooks/useLocationsPageState.ts:68-71` filters `allTravelTimes` to the current mode. This is only the first step of `deriveTravelTimeMatrix` (`schedulingSettingsSlice.ts:124`). That function also drops unroutable rows that have no override and maps to effective minutes, so it cannot replace this filter: the page needs the raw rows to show "no route" and the override flags. Partial overlap, not a duplicate.
- `_components/TravelMatrix/TravelMatrix.tsx:55,131` builds the directed-pair key `` `${from}->${to}` `` inline. The same template literal is in `deriveTravelTimeMatrix` (`schedulingSettingsSlice.ts:134`), `client/shared/src/engine/helpers/TravelManager/getTravelTime.ts:46` and `client/shared/src/engine/strategies/LocationGroupingStrategy.ts:161,188`. There is no exported key builder anywhere. Candidate: `travelPairKey(from, to)` in `client/shared/src/domain/travelTime.ts`.
- `_components/TravelMatrix/TravelMatrix.tsx:159` `tt.unroutable && !hasCustomOverride(tt)` is the exact negation of the inline filter in `deriveTravelTimeMatrix` (`!tt.unroutable || hasCustomOverride(tt)`). It is the same rule ("this pair has usable minutes"), written inline in both places with no named predicate. Candidate: `hasUsableMinutes(tt)` in `client/shared/src/domain/travelTime.ts`.
- `_components/AddLocationModal/AddLocationModal.tsx:86`, `_components/EditLocationModal/EditLocationModal.tsx:122`, `_hooks/useLocationsPageState.ts:120,175` use `err instanceof Error ? err.message : "<fallback>"`. Compare `describeApiError` in `client/web/lib/api/errorMessage.ts:9`. NOT identical: `describeApiError` returns friendly sentences for `ApiError` status 0, 429 (with retry-after), 5xx and field-validation errors, and "Something went wrong. Try again." for anything that is not an `ApiError`. The inline version shows the raw `message` of any `Error`, including 5xx bodies and fetch `TypeError`s, and uses a different fallback at each site ("Failed to add location", "Failed to update", "Failed to save"). Switching would change user-visible text for the better.
- Checked, not duplicates: `usePredictionsList` vs `client/web/components/ui/Combobox` (Combobox is a select-style trigger over static options, not an input-anchored async list; `usePredictionsList` correctly reuses `@/hooks/useListKeyboardNav` and `@/hooks/useClickOutside`). `usePlaceSearch` debounces with its own timer, but there is no debounce helper in web/hooks, web/utils or shared to reuse. The `locations.find(l => l.id === id)` lookups have no shared location-lookup helper to point at (the id maps in `renderEngineMessage.buildEngineMessageLookups` are private to engine messages).

## 3. Duplicates within the chunk

- **Address-search field, AddLocationModal vs EditLocationModal.** The `searchWrap` block is near-identical: icon + `Input` + an `onChange` that drops the selection once the text no longer equals `selected.description` + spinner + `predictionsList.node`. So are `handleSelect`, the `usePlaceSearch` / `usePredictionsList` wiring, the reset-on-open effect, the `saving` / `error` handling in `handleSubmit`, the "Give this location a name." check, and the Dialog shell (header, error slot, footer). Differences: icon (`Search` vs `MapPin`), placeholder ("Start typing an address…" vs "Search for an address…"), Add prefills the name from `mainText`, Edit skips search while the query equals the original address and compares `placeId` to detect a real change. Suggested home: a `PlaceSearchField` component taking `query`, `onQueryChange`, `selected`, `onSelect`, `sessionToken`, `skip`, `icon` and `placeholder`. Because onboarding's `LocationRows.tsx` wires the same two hooks (see cross-chunk notes), put it in `client/web/components/locations/PlaceSearchField/` rather than in this route's `_components`.
- **"At least 2 locations" gate**, six sites with three different messages: `page.tsx:151,167,176`, `TravelMatrixModal.tsx:103`, `TravelMatrixPane.tsx:83` ("...to see the travel matrix."), `useLocationsPageState.ts:210` ("...to fetch travel times."), and `page.tsx:168` ("...to build the travel matrix."). Suggested: a `MIN_LOCATIONS_FOR_MATRIX = 2` constant in `_constants.tsx`, next to `MAX_LOCATIONS`.
- **Transport-mode control + "Fetch missing" button**: `page.tsx:141-155` and `TravelMatrixModal.tsx:93-107` are identical (same `ResponsiveSegmentedControl` props, same icon, same `working || locations.length < 2` disabled rule). Suggested: a `TravelMatrixControls` component in `_components/`.
- **`{ id, name }` location type**: `MatrixLocation` (`TravelMatrix.tsx:35`) and `EndpointLocation` (`EditTravelTimeModal.tsx:28`) are identical, each with a comment saying it accepts both the full and the serialized row. Suggested: one `Pick<SerializedLocation, "id" | "name">` alias in a route-level `_types.ts`, or just inline the `Pick`.
- **Override shape**: `TravelTimeOverrides` is exported from `useLocationsPageState.ts:26`, and `EditTravelTimeModal.tsx:41-45` re-declares the same three-field shape inline in its `onSave` prop. Import the type, or move it into the modal's folder.
- **Override computation within EditTravelTimeModal**: `overrideFor` (line 93) and the single-mode branch of `handleSave` (lines 123-125) compute the same "null if unparseable or equal to Google" rule; the second could call `overrideFor(regDraft, googleRegularMinutes)`.
- **Mode display name**: `transportMode.toLowerCase()` at `page.tsx:169` and `TravelMatrixPane.tsx:93` shows "bicycling" / "walking", while `TRANSPORT_MODE_OPTIONS` labels the same modes "Bike" / "Walk". There is no plain-text label map. Suggested: a `TRANSPORT_MODE_LABELS` record in `_constants.tsx` (or in the shared web home suggested in the cross-chunk notes below).
- **Period order differs**: `TravelMatrix` cells and the `TravelMatrixPane` legend use regular, rush, night; `EditTravelTimeModal` rows use rush, regular, night. This is an inconsistency, not a duplicate; one shared `TRAVEL_PERIODS` order array with labels would settle it.
- **Location by id via `find`**: `page.tsx:108,111,270` and `useLocationsPageState.ts:183`. Too trivial to extract alone. A memoized `Map` in `useLocationsPageState` would serve all four.
- **Radix close adapter** `onOpenChange={(next) => { if (!next) onClose(); }}`: in all four dialogs here (Add, Edit, EditTravelTime, TravelMatrixModal) and 8 files repo-wide. Marginal; only worth a helper if the app-wide sweep wants one.

### Cross-chunk notes for the comparing worker

- onboarding imports this route's private modules: `onboarding/_components/LocationRows.tsx:6-10` imports `usePlaceSearch` and `Prediction` from `locations/_hooks/usePlaceSearch` and `usePredictionsList` from `locations/_components/PredictionsList`; `onboarding/_steps/LocationsStep.tsx:18` imports `TRANSPORT_MODE_OPTIONS` from `locations/_constants`. These are cross-route now, so they should leave the underscore folders: `client/web/hooks/usePlaceSearch.ts`, `client/web/hooks/usePredictionsList.tsx` (or `client/web/components/locations/PredictionsList/`), and `client/web/utils/locations/transportModes.tsx` beside `travelRefreshPolicy.ts`.
- `upsertIntoList` is byte-identical in `onboarding/_steps/LocationsStep.tsx:38` (see section 2).
- Session tokens: `useLocationModalState` mints a uuid per modal open; `onboarding/_components/LocationRows.tsx:43,62` mints `uuidv4()` per row itself instead.
- Changing the transport mode has three implementations with different error policies. Locations (`useLocationsPageState.ts:75`): optimistic dispatch, then `updateSchedulingPreferences`, then a silent rollback and `console.error` on failure. Onboarding (`onboarding/_steps/LocationsStep.tsx:89`): optimistic dispatch, fire-and-forget, errors swallowed, no rollback. Settings (`settings/_components/SchedulingSection/SchedulingSection.tsx:85`): skips an unchanged mode, dispatches, runs through `useServerAction` and shows "Failed to save transport mode.".
- Transport-mode option lists: `TRANSPORT_MODE_OPTIONS` here (`{ key, label: icon + "Driving"/"Transit"/"Bike"/"Walk" }`) vs `MODES` in `settings/_components/SchedulingSection/SchedulingSection.tsx:49` (`{ value, label: "Driving"/"Transit"/"Cycling"/"Walking", Icon }`). Same four modes, same order, same lucide icons (`Car`, `Train`, `Bike`, `Footprints`); different labels and shape. The plain enum order also exists as `TRANSPORT_MODES` in `client/shared/src/draft/draftSettings.ts:8`.

## 4. Bloat marks

- `_components/EditTravelTimeModal/EditTravelTimeModal.tsx` (270 lines). `parse`, `overrideFor`, the save-payload logic in `handleSave` (three overrides vs one value copied to all three) and the per-period seeding are pure functions of `(travelTime, drafts, timeVarying)`, yet they are rebuilt inside the component on every render. Moving them to a sibling `EditTravelTimeModal.ts` (`parseMinutes`, `overrideFor`, `buildOverrides(travelTime, drafts, timeVarying)`, `initialDrafts(travelTime)` built on shared `getEffectiveTravelTime`) leaves the component as state + JSX and makes the override rules testable. A moderate gain; this is the only file in the chunk where the move clearly pays.
- Not marked: `page.tsx` (303 lines) carries only the 16-line `modalReducer`, and the rest is JSX. `useLocationsPageState.ts` (278 lines) is already the extracted data layer; its pure pieces (`upsertIntoList`, the drop-travel-rows filter, the null-location mappers) are small and better fixed by the shared moves in sections 2 and 3 than by another file. `TravelMatrix.tsx` (237 lines) has only the small hover-trace helpers. `AddLocationModal` and `EditLocationModal` are long because they duplicate each other (section 3), not because of non-component functions.

## 5. Compare index

| topic | name | file:line | behavior |
|---|---|---|---|
| modal-state | modalReducer | locations/page.tsx:52 | modal union: none/add/edit/travel/confirmDelete/confirmClearAll |
| travel-time | inline | locations/page.tsx:101 | travel row by directed from/to pair, mode not rechecked |
| location-lookup | inline | locations/page.tsx:108 | location by id via find, null fallback (also 111, 270) |
| validation | inline | locations/page.tsx:151 | fewer than 2 locations disables matrix actions (also 176) |
| pluralize | inline | locations/page.tsx:167 | "N locations · <mode lowercased>" or need-two-locations text |
| ui-timing | SUCCESS_MESSAGE_MS | locations/_constants.tsx:4 | success banner lifetime, 3000 ms |
| location-cap | MAX_LOCATIONS | locations/_constants.tsx:6 | re-export of web utils location cap |
| transport-mode | TRANSPORT_MODE_OPTIONS | locations/_constants.tsx:8 | four modes, lucide icon + Driving/Transit/Bike/Walk |
| id-generation | useLocationModalState | locations/_hooks/useLocationModalState.ts:23 | uuid v4 Places session token and reset counter per open |
| place-search | usePlaceSearch | locations/_hooks/usePlaceSearch.ts:28 | 300ms debounced Places autocomplete, min 2 chars, skip flag |
| travel-time | TravelTimeOverrides | locations/_hooks/useLocationsPageState.ts:26 | three nullable custom-minute fields type |
| travel-time | inline | locations/_hooks/useLocationsPageState.ts:68 | travel rows filtered to current transport mode, memoized |
| transport-mode | changeTransportMode | locations/_hooks/useLocationsPageState.ts:75 | optimistic mode dispatch, persist, silent rollback on failure |
| upsert-by-id | upsertIntoList | locations/_hooks/useLocationsPageState.ts:88 | immutable replace-by-id else append; mirrors upsertLocation reducer |
| location-create | addLocation | locations/_hooks/useLocationsPageState.ts:104 | server create, upsert, markSynced, flash, rethrow on error |
| error-message | inline | locations/_hooks/useLocationsPageState.ts:120 | err.message else per-site fallback (also 175, both modals) |
| location-edit | saveLocationEdit | locations/_hooks/useLocationsPageState.ts:130 | rename via Redux; place change server-first, drops travel rows |
| travel-time | inline | locations/_hooks/useLocationsPageState.ts:167 | drop travel rows touching a location id |
| location-delete | deleteLocation | locations/_hooks/useLocationsPageState.ts:182 | remove location and travel rows, null references via updateAll |
| location-cascade | inline | locations/_hooks/useLocationsPageState.ts:193 | null locationId on planners/templates/categories pointing at id |
| travel-time | fetchMissingTravelTimes | locations/_hooks/useLocationsPageState.ts:209 | needs 2 locations; replaces all rows; flashes summary |
| pluralize | inline | locations/_hooks/useLocationsPageState.ts:219 | "Fetched N travel time(s)." plus "N pair(s) couldn't be routed." |
| travel-time | saveTravelTimeOverrides | locations/_hooks/useLocationsPageState.ts:232 | merge override fields into row by id, dispatch upsert |
| travel-time | clearAllOverrides | locations/_hooks/useLocationsPageState.ts:246 | null all custom minutes on overridden current-mode rows |
| form-reset | inline | locations/_components/AddLocationModal/AddLocationModal.tsx:46 | clear name/query/selection/error on open or resetSignal |
| place-search | handleSelect | locations/_components/AddLocationModal/AddLocationModal.tsx:61 | pick prediction, query = description, name from mainText if empty |
| validation | handleSubmit | locations/_components/AddLocationModal/AddLocationModal.tsx:72 | require picked place then non-blank name, await onAdd |
| dialog | inline | locations/_components/AddLocationModal/AddLocationModal.tsx:95 | Radix onOpenChange(false) calls onClose (same in 3 modals) |
| place-search | inline | locations/_components/AddLocationModal/AddLocationModal.tsx:135 | typing away from selected description drops selection (also Edit:168) |
| place-search | EditLocationDraft | locations/_components/EditLocationModal/EditLocationModal.tsx:31 | name plus optional placeId and sessionToken type |
| form-reset | inline | locations/_components/EditLocationModal/EditLocationModal.tsx:67 | seed name/address from location, snapshot original address |
| place-search | inline | locations/_components/EditLocationModal/EditLocationModal.tsx:81 | skip search when selected or query equals original address |
| validation | inline | locations/_components/EditLocationModal/EditLocationModal.tsx:96 | nameChanged, placeChanged by placeId, canSave |
| validation | handleSubmit | locations/_components/EditLocationModal/EditLocationModal.tsx:104 | close if unchanged; send placeId and token only on place change |
| place-search | Prediction | locations/_hooks/usePlaceSearch.ts:6 | placeId, description, mainText, secondaryText row type |
| keyboard | usePredictionsList | locations/_components/PredictionsList/PredictionsList.tsx:35 | prediction dropdown, arrow/enter nav, click-outside dismiss, reopen on new items |
| location-lookup | EndpointLocation | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:28 | { id, name } type, same as MatrixLocation |
| travel-time | Period | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:30 | "rush" / "regular" / "night", same as shared TravelPeriod |
| travel-time | inline | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:65 | per-period draft = String(custom ?? google) |
| validation | parse | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:86 | parseInt base 10; null for NaN or negative |
| travel-time | overrideFor | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:93 | draft to override; null if invalid or equals Google |
| travel-time | handleSave | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:102 | three overrides, or one value copied to all three |
| travel-time | revertOne | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:138 | reset one period draft to Google value |
| travel-time | inline | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:148 | per-mode period rows with labels, Google value, hasCustom |
| travel-time | inline | locations/_components/EditTravelTimeModal/EditTravelTimeModal.tsx:219 | willOverride and canRevert per period row |
| group-by | inline | locations/_components/LocationsRail/LocationsRail.tsx:40 | categories grouped by locationId into { name, color } lists |
| location-lookup | inline | locations/_components/LocationsRail/LocationsRail.tsx:76 | address, else raw placeId |
| location-cap | inline | locations/_components/LocationsRail/LocationsRail.tsx:105 | at MAX_LOCATIONS disables add, label "Max N reached" |
| location-lookup | MatrixLocation | locations/_components/TravelMatrix/TravelMatrix.tsx:35 | { id, name } type, same as EndpointLocation |
| travel-time | inline | locations/_components/TravelMatrix/TravelMatrix.tsx:53 | Map keyed "from->to" over travel rows, rebuilt per render |
| hover-trace | cellTrace | locations/_components/TravelMatrix/TravelMatrix.tsx:68 | crosshair: active cell, trail leftward in row and upward in column |
| hover-trace | colHeaderTrace / rowHeaderTrace | locations/_components/TravelMatrix/TravelMatrix.tsx:79 | trail when header index matches hovered column / row |
| travel-time | inline | locations/_components/TravelMatrix/TravelMatrix.tsx:159 | unroutable without override renders "no route" |
| travel-time | inline | locations/_components/TravelMatrixPane/TravelMatrixPane.tsx:54 | any travel row has a custom override |
| transport-mode | inline | locations/_components/TravelMatrixPane/TravelMatrixPane.tsx:93 | mode display name via toLowerCase (also page.tsx:169) |
