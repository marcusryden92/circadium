# Brief: cross-compare the 13 app inventories and write findings.md

Repo root: C:\Users\marcu\Desktop\circadium (branch refactor/function-cleanup).

## Hard limits

- READ-ONLY on source code. Do not edit any source file, do not switch
  branches, do not commit, do not run builds or tests.
- The only file you create or change is `_notes/app-dedup/findings.md`. Do
  not edit the 13 inventory files or `_notes/utils-dedup-inventory.md`.
- Do NOT open `client/web/CLAUDE.md` (213 KB; it will exhaust your context).
- Never read a whole large source file to verify one function. Use Grep to
  find it, then Read with offset/limit around the lines you need.

## What exists

The owner deduplicated `client/web/utils` and recorded the helpers in
`_notes/utils-dedup-inventory.md` (14 KB; covers web/utils, some of
web/components, and the parts of `client/shared/src` web uses). Thirteen
workers then inventoried `client/web/app` by folder. Their outputs are in
`_notes/app-dedup/`:

calendar-habits.md, categories-feedback.md, dashboard-queues.md, graph.md,
items-a.md, items-b.md, library.md, locations.md, mindmap.md, misc.md,
onboarding.md, settings.md, tutorials-capture.md

Each file has five sections with these exact headings:

- `## 1. Inventory` - one bullet per function, per file. Long. Do NOT read
  it in full; look things up in it with Grep when you need detail.
- `## 2. Duplicates of existing helpers` - re-implementations of utils /
  components / shared helpers, already checked against the code by that
  worker.
- `## 3. Duplicates within the chunk`
- `## 4. Bloat marks` - files whose non-component functions should move to a
  sibling `Component.ts` or a `_utils` / `_hooks` folder.
- `## 5. Compare index` - a pipe table, one line per helper / hook / constant
  / inline logic: `topic | name | file:line | behavior`. The topic tags were
  chosen from a common vocabulary so the same job has the same tag across
  files, but workers also invented tags, so match on meaning, not only on
  the tag text.

Sections 2 to 5 of all 13 files total about 250 KB. Section 5 alone is about
100 KB. Use `Grep -n '^## '` on a file to get the line number of each
section, then Read with offset/limit.

Each worker only read its own folder, so nobody has yet compared one folder
against another. That cross-folder comparison is the main thing you add.

## How to work (in this order, writing as you go)

WRITE INCREMENTALLY. Create `findings.md` with its headings at the start and
append after every pass and every verified group. Your context may be
compacted; anything not yet in the file is lost. Re-read your own file to
refresh your memory rather than re-reading inputs.

Pass 1 - indexes. Read `_notes/utils-dedup-inventory.md`, then section 5 of
each of the 13 files. Group entries that do the same job across different
files. Write the raw candidate groups to a temporary `## Working notes`
section at the bottom of findings.md (you delete this section at the end).

Pass 2 - chunk findings. Read sections 2, 3 and 4 of each file, one file at
a time, and fold each item into the right part of findings.md as you go:
section 2 items into A, section 3 items into B (merging with your pass 1
groups where they are the same job), section 4 items into C. Several workers
noted likely bugs and naming-rule slips in passing; collect those into D.

Pass 3 - verify in code. For every group in B that spans more than one
chunk, open each site (Grep, then a narrow Read) and record one verdict:

- `identical` - same behavior; a merge is a drop-in.
- `near` - same job, and list each behavioral difference exactly (inputs,
  edge cases, sort order, wording, constants). A merge has to pick one
  behavior; say which you recommend and why.
- `rejected` - not actually the same job; say why in one line and move it
  out of B.

Items in A were already verified by the chunk worker. Re-verify an A item
only when two workers describe the same existing helper differently, or
when the claim looks doubtful.

Pass 4 - work packages (section E), then delete `## Working notes`.

## findings.md format

Title `# client/web/app duplicate sweep: findings`, a two or three line
summary with the counts, then these sections.

### `## A. Re-implementations of existing helpers`

Grouped by the existing helper (name and path). Under each: every app site
as `file:line`, verdict (`identical` or the exact difference), and the
action: replace with the helper, extend the helper (say how), or leave (say
why). Order the groups by number of sites, largest first.

### `## B. Duplicates across the app`

One group per job. For each: a short name for the job; every site as
`file:line` with the function name or "inline"; the verdict from pass 3 and
the differences; the proposed single home (`client/web/utils/<file>`,
`client/web/hooks/<file>`, `client/web/components/...`,
`client/shared/src/...` when it is not web-specific, or a route-level
`_utils` when all sites are inside one route) and a proposed name; and
whether the merge is a drop-in or changes behavior somewhere. Mark every
behavior-changing merge with `DECISION NEEDED:` and the question the owner
has to answer.

Split B into `### B1. Across routes` and `### B2. Within one route`. Order
each by value: number of sites times size, with real divergence risk first.
Put low-value repeats (a one-line expression repeated many times, such as a
title fallback or a hand-written plural) in a final `### B3. Small repeats`
list with site counts only; do not expand them.

### `## C. Bloat marks`

A table: file | lines | what should move | destination (sibling
`Component.ts`, component-level or route-level `_utils`, `_hooks`, or a new
`_components` child) | note. Keep the chunk workers' judgment unless two of
them conflict. Largest files first.

### `## D. Likely bugs and rule slips noticed in passing`

Not part of the dedup, but worth keeping. One line each with `file:line`.
Separate `### Likely bugs` from `### Naming and convention slips` (for
example UI copy saying "Places" where the rule is "Locations", or a variable
named `cat` where the rule is to spell out "category").

### `## E. Suggested work packages`

Group the actions from A, B and C into packages a single worker could do in
one sitting, so the merge phase can be planned. For each package: a name;
which A / B / C items it covers; the files it touches; whether it is
mechanical or needs a `DECISION NEEDED` answer first; and which other
packages touch the same files (those cannot run in parallel). Put drop-in,
mechanical packages first.

## Writing rules

No emojis. Spell out "category", never "cat". The location surface is
"Locations", never "Places" (quote offending UI copy verbatim when reporting
it in D). Paths relative to the repo root. Plain statements, no hedging
filler; when you could not verify something, say that it is unverified.

## Final report

When done, report: the output path; counts for A (helpers, sites), B1, B2,
B3, C, D; how many B groups were identical / near / rejected; the list of
`DECISION NEEDED` questions; and the work package names with one line each.
