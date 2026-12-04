# Brief: read-only function inventory of one chunk of client/web/app

Repo root: C:\Users\marcu\Desktop\circadium (branch refactor/function-cleanup).

## Hard limits

- READ-ONLY on source code. Do not edit any source file, do not switch
  branches, do not commit, do not run builds or tests.
- The only file you create or change is your one output file,
  `_notes/app-dedup/<chunk>.md` (the name is given in your prompt).
- Do NOT open `client/web/CLAUDE.md`. It is 213 KB and will exhaust your
  context. Everything you need from it is in this brief.
- Stay inside your chunk when reading app code. Other workers cover the other
  folders. Outside your chunk, use Grep (not full reads) to look things up in
  `client/web/utils`, `client/web/hooks`, `client/web/components` and
  `client/shared/src`, and read only the specific function you are comparing
  against.
- Skip `*.css.ts` files and test files.

## Context you need

- `client/web` is a Next.js app. Routes live in `client/web/app`. Shared
  helpers live in `client/web/utils`; cross-platform domain logic lives in
  `client/shared/src` (imported as `@circadium/shared`).
- Local convention: a component lives in a folder `Component/` holding
  `Component.tsx`, `Component.css.ts`, and optionally `_components/`,
  `_hooks/`, `_utils/` subfolders for things used only by that component. A
  route folder can carry the same `_components` / `_hooks` / `_utils` /
  `_lib` subfolders.
- The owner has already deduplicated `client/web/utils` and recorded the
  result in `_notes/utils-dedup-inventory.md` (14 KB). Read it in full before
  you start: it lists the helpers in web/utils, some of web/components, a few
  app files, and the parts of client/shared/src that web uses.
- The same sweep is now being run over `client/web/app`, split across 13
  workers by folder. A later worker compares all 13 outputs, so your
  descriptions must be precise enough to spot a duplicate WITHOUT opening the
  code.

## How to work

1. Read `_notes/utils-dedup-inventory.md`.
2. List the files in your chunk (Glob), then read every one in full, one
   folder at a time. Do not sample.
3. WRITE INCREMENTALLY. Create your output file with the section 1 heading
   as soon as you start, and append the entries for each file right after
   reading it (or after each small folder). Never hold more than a few files
   of unwritten notes: your context may be compacted, and anything not yet in
   the output file is lost.
4. When every file is inventoried, write sections 2 to 5. Re-read your own
   output file if you need to refresh your memory rather than re-reading the
   source.

## Output file format

Start with a `# <chunk> function inventory` title and one line naming the
folders covered. Then five sections with exactly these headings.

### `## 1. Inventory`

One `### <path relative to repo root>` heading per file that has anything to
list, then one bullet per function, in the style of the existing inventory:

- `name`, then `(private)` if not exported, then what it does concretely:
  input to output, example outputs for formatters ("45m" / "1h 30m"), edge
  cases (null, invalid, zero), sort order, and which library or service it
  leans on (date-fns, `dateTimeService`, and so on).

Include:

- module-scope helper functions;
- custom hooks;
- module-scope constants and lookup tables that could be shared (label maps,
  weekday arrays, magic numbers);
- helper functions defined inside a component body;
- inline logic inside components or JSX that does a job a named helper could
  do: formatting dates or durations, capitalizing, pluralizing, sorting /
  grouping / filtering domain lists, building id maps, category tree walks,
  clamping, id generation, and the like. Write these as
  `Inline (line N): ...`.

React components get a few words each, unless it is a small generic
presentational component that could plausibly be duplicated elsewhere in the
app (then describe its props and output). A file that is a single component
with no logic worth listing gets one line.

### `## 2. Duplicates of existing helpers`

Every place in your chunk that re-implements, fully or nearly, something in
`_notes/utils-dedup-inventory.md`, or something you find by grepping
`client/web/utils`, `client/web/hooks`, `client/web/components` or
`client/shared/src`. For each: `file:line`, the existing helper and its path,
and whether the behavior is identical or exactly how it differs. Differences
matter: do not call something a duplicate without reading both
implementations.

### `## 3. Duplicates within the chunk`

Functions or inline logic repeated between files in your chunk, with behavior
differences noted, and a suggested single home: `client/web/utils/<file>`,
`client/shared` if it is not web-specific, or a route-level `_utils` folder
if it is only used inside one route.

### `## 4. Bloat marks`

Files where a page or component carries so many or such large non-component
functions that it would read better with them moved out. For each: file, line
count, which functions should move, and where to:

- a sibling `Component.ts` next to `Component.tsx`, for logic used only by
  that component; or
- a `_utils` folder at the component or route level, for logic used by
  several siblings.

Only mark a file when the move is a real gain. Say so plainly if nothing
qualifies.

### `## 5. Compare index`

A compact table of every entry from section 1 that is NOT a plain React
component: helpers, hooks, shareable constants, and inline logic. One line
each, pipe-separated:

`topic | name or "inline" | file:line | behavior in at most 12 words`

`topic` is a short lowercase tag for the job the code does, so the same job
gets the same tag across workers. Prefer these where they fit:
`format-duration`, `format-date`, `format-time`, `relative-time`,
`capitalize`, `pluralize`, `join-list`, `weekday-labels`, `category-tree`,
`category-lookup`, `id-map`, `sort-planners`, `filter-planners`,
`group-by`, `planner-status`, `recurrence`, `location-lookup`,
`travel-time`, `color`, `clamp`, `id-generation`, `search-match`,
`debounce`, `storage`, `dom-geometry`, `keyboard`, `drag`, `layout-math`,
`validation`, `url-params`. Invent a new tag when none fits.

## Writing rules

No emojis. Spell out "category", never "cat". The location surface is
"Locations", never "Places".

## Final report

When done, report: the output path, counts (entries inventoried, duplicates
of existing helpers, duplicates within the chunk, bloat marks), and the five
most notable findings in a few lines each.
