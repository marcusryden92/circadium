# Owner decisions for the DECISION NEEDED items in findings.md

The owner answered every `DECISION NEEDED` question in
`_notes/app-dedup/findings.md`. These answers are final and override the
"behavior-preserving" rule in merge-brief.md for exactly the items below:
where a decision changes behavior, make that change, and only that change.
Everything not listed here still has to behave as it does today.

Each entry names the findings item, the decision, and what it means in code.

## Look and wording

- **A8 Switch.** Use the shared `components/ui/Switch` for the hand-made
  toggles. Accept its look; do not restyle `Switch`.
- **A9 fallback greys.** No ad-hoc grey hex literals in components. Where the
  grey is only a CSS value (a swatch background, a dot), use an existing theme
  token (`vars.color.muted` or a step of the grayscale ramp in
  `lib/theme/scales.ts`). Where the value flows into data or hex math (stored
  on an event, handed to a color picker as the current value, passed to
  `categoryTint` / `categoryGlow` / `categoryGradient`, which need a hex
  string), use ONE exported constant in `lib/theme/categoryColor.ts`, taken
  from the grayscale ramp if that ramp exposes raw hex values, otherwise
  `#9ca3af`. The same constant serves categories and external calendar
  sources; `UNASSIGNED_COLOR`, `FALLBACK_ACCENT`, `FALLBACK_DOT_COLOR`,
  the two `FALLBACK_COLOR` copies and the `"#888"` literals all go.
- **A19 weekday lists and allowed-times wording.** One describer for both the
  item editor and the engine console, in the item editor's style: days in the
  user's week order, every contiguous run collapsed with an en dash
  ("Mon–Fri"), parts joined with " · ", and "Any time" for no restriction.
  Where the engine console places the phrase in the middle of a sentence it
  may lower-case the first letter; nothing else may differ.
- **B2.28 travel period order.** Rush, regular, night everywhere.
- **A6 server-action errors.** `useServerAction` maps thrown errors through
  `describeApiError` for every caller, Locations included.

## Behavior fixes

- **B2.2 subtask location.** Picking a location in the subtask drawer sets
  `useParentLocation: false` and stamps `updatedAt`, as item detail does.
- **B2.3 "Next on calendar".** The card covers the whole subtree, like the
  Schedule tab and shared `getNextScheduledForGoal`.
- **B1.2 Alerts tab placed count.** Count only placed events that belong to
  the item's subtree.
- **E11 Uncompleted list.** Split-task chunks and recurring occurrences
  should appear in the dashboard's Uncompleted list: resolve a calendar event
  to its planner row through the shared event-id helpers
  (`plannerIdFromEventId`) instead of matching the raw id.
- **A18 end of day.** "23:59" means end of day (1440 minutes) in onboarding
  as it does in the engine. The category windows mini grid draws overnight
  windows.
- **B1.11 transport mode save.** One policy on all three screens: apply
  immediately, roll back on failure, and show the error.

## Product choices

- **B1.4 nest targets.** A completed goal stays a valid "file under a goal"
  target on all three surfaces (capture, item detail, library; the library
  currently hides them and must now offer them). Completed goals are shown
  as such: a visible "Completed" marker and a dimmed row, still selectable.
- **B1.11 transport mode labels.** "Driving / Transit / Cycling / Walking"
  on every screen. (Both screens already offer the same four modes; only the
  wording differed.)
- **B1.12 queue category picker.** Hierarchical, with "No category", like the
  other category pickers.
- **A13 picker lists.** Keyboard navigation wraps at both ends.
- **B1.13 search ranking.** The habit picker ranks with `matchScore`. The
  library search only trims the query; it does not rank.
- **A24 graph category order.** Graph category lanes follow the name order
  used by every other category list (shared `compareCategoryNames` /
  `buildCategoryTree` ordering) instead of `sortOrder`.
- **A24 new category colors.** New categories take their color from the
  shared calendar palette (`calendarColors`), not the private 18-color
  `SWATCH_PALETTE`.
- **A24 field label.** The planner field is labelled "splitting" everywhere
  (the tutorials already call the feature "Splitting").

## Reporting

In your final report, list every behavior change you made under a heading
"Behavior changes", one line each, naming the decision above it implements.
Any behavior change not traceable to an entry here is a defect.
