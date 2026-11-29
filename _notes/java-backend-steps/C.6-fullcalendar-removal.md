# C.6 FullCalendar removal

**Status:** DONE 2026-11-29 -- Phase C (sixth and last step) -- cross-cutting
context in [0.0a.java-backend-plan.md](0.0a.java-backend-plan.md)

The calendar has one renderer. `/calendar?renderer=<anything>` just renders
the calendar: the page no longer reads the parameter. None of the decided
divergences (Q1-Q7, [C.review-parity-inventory.md](C.review-parity-inventory.md))
changed; that file and the older step files keep describing the two-renderer
period as it was.

## Deleted

| What | Note |
|---|---|
| `calendar/_components/Calendar.tsx` | The `<FullCalendar>` element, plugins, drop/resize adapters, `stubCalendarEvent` |
| `calendar/_components/calendarRenderer.ts` | `rendererFromParam` and its `useSearchParams` read in `page.tsx` |
| `utils/calendar-rendering/toFullCalendarInput.ts`, `fromEventImpl.ts` | The mapper and the EventImpl shim |
| `utils/calendar-rendering/index.ts` | Barrel; its only importer was Calendar.tsx |
| `calendar/_styles/fullcalendar.css.ts`, `app/calendar.css` | All `.fc-*`; the one rule on `.circadium-calendar` itself repeated the wrapper's page style, so the class went too |
| `__tests__/calendar/toFullCalendarInput.test.ts` | 6 tests of the deleted mapper |
| shared `__tests__/calendar-core/layout/placement/generateFixtures.ts` | Not in C.5's list: a script importing `@fullcalendar/core/internal`. `fixtures.json` is now frozen; the parity test is unchanged |
| `handleEventDrop`, `handleEventResize` | Only Calendar.tsx called them |
| `handleTemplateSelect`, `populateTemplateCalendar`, `getRRuleDayTypeFromIndex` | Already dead: no callers |
| `@fullcalendar/{core,daygrid,interaction,react,timegrid}` | Lockfile 68 lines shorter; `preact` 10.12.1 went with them (10.29, another dependency's, stays) |

Kept: `ScopeModals`, `TileContent`, `editRouting`, `NewPlanModal`, the apply
functions, the five-stream `buildCalendarEvents`, the MIT attribution in
`calendar-core/layout/placement/`, and comments crediting a ported algorithm.

`EventWrapper` now matches `[data-tile-selected]` only. `fcWrap` is
`calendarWrap`.

## TileEvent

`tileEvent.ts` stays: `OwnCalendar` builds every tile from
`tileEventFromCalendarEvent`, and the tile components, popovers and handlers
take `TileEvent`. Only the EventImpl conversion went.

`tileEventParity.test.ts` drove a real FullCalendar instance, so it could not
survive. It is `tileEvent.test.ts` now: the same seven fixtures, with the exact
expected output written out, plus the color fallbacks that only the mapper's
test covered.

## rrule: stays

- `shared/src/engine/helpers/TemplateExpander/expandTemplates.ts` imports
  `RRule` at runtime, and the engine runs in the browser (worker, and inline
  on drag). It is now the only importer; web source has none.
- **Alias.** Built without it: exit 0, all static JS 5,899,156 bytes against
  5,895,136. So it is not needed for the build to pass. It selects the es5
  build over `dist/esm`, and dropping it would change the code the engine runs
  in the browser; no runtime check of that was made, so it stays.
- **web's `rrule` dependency.** Built without it: exit 0, but only because
  `node-linker=hoisted` puts shared's copy where the alias finds it. The alias
  names the package from web's config, so web keeps declaring it.

Both could go if the engine stops using RRule: it needs only a weekday
constant, to serialize into an event's `rrule` string.

## Bundle

`next build` before and after, sizes summed from `.next/static` (Next 16 prints
no per-route sizes):

| | Before | After | Delta |
|---|---|---|---|
| All static JS | 6,222,495 | 5,895,136 | -327,359 (gzip -96,005) |
| All static CSS | 368,190 | 361,618 | -6,572 (gzip -1,665) |
| JS in the /calendar manifest | 1,580,544 | 1,310,888 | -269,656 (gzip -78,761) |

The manifest row counts every client chunk the route's client-reference
manifest names, layouts included; it is not a measured first load.

## Tests

Web 717 to 710 in 67 suites (was 68): the mapper's 6, plus the `rendererFromParam`
case in `ownCalendarGeometry.test.ts`. `tileEvent.test.ts` keeps 9. Shared
unchanged at 624. `completed-task-not-rescheduled.test.ts` only swapped the
`EventImpl` type for `TileEvent`.

Not done here: a browser pass. Nothing was run beyond the suites and the build.
