# Brief: carry out one work package from the duplicate sweep

You are doing one package of a behavior-preserving refactor in the Circadium
monorepo: duplicated functions in `client/web/app` are merged into single
helpers, and the copies are replaced with calls.

## Where you are

- You are in your own git worktree on your own branch (`skylla/<your name>`),
  cut from `refactor/function-cleanup`. Work and commit ONLY inside this
  worktree. Do not switch branches, do not check out `main`, do not push, do
  not merge.
- The findings file is NOT in your worktree (it is untracked). Read it from
  the main checkout by absolute path, read-only:
  `C:/Users/marcu/Desktop/circadium/_notes/app-dedup/findings.md`
  Never write anything under `C:/Users/marcu/Desktop/circadium/` outside your
  worktree.
- Path shorthand in findings.md: `P/` = `client/web/app/(protected)/`,
  `W/` = `client/web/`, `S/` = `client/shared/src/` (imported in web as
  `@circadium/shared`).
- Do NOT open `client/web/CLAUDE.md` (213 KB; it will exhaust your context).
  The rules you need are below.

## Setup

1. All JS tooling runs from `client/` (there is no package.json at the repo
   root). In your worktree: `cd client` then
   `pnpm install --frozen-lockfile --prefer-offline`.
2. No baseline run is needed: the branch you start from passes type-check,
   lint and tests. If your first type-check fails for an environment reason
   (for example generated code that is missing in a fresh worktree), fix the
   environment, not the code; if you cannot, say so in your report.

## How to read your package

1. In findings.md, find your package under `## E. Suggested work packages`
   (Grep for its `#### E<n>` heading). It lists the A / B items it covers and
   the files it touches.
2. Read each covered item (Grep for `### A<n>.` or `#### B1.<n>` or
   `- B2.<n>`). Each gives every site as `file:line`, a verdict, the
   differences between the copies, and a proposed home and name.
3. Read the actual code at every site before changing it. Line numbers are
   from the sweep and may have drifted slightly.

## Rules for the change

- BEHAVIOR-PRESERVING. After your change every site must behave exactly as
  it does today. Where the copies differ (`near` verdict), the shared helper
  takes a parameter or option so each site keeps its current behavior. Do
  not pick a winner, do not "fix" a difference, even when findings.md
  recommends one: anything marked `DECISION NEEDED` is out of scope and
  stays as it is. If an item in your package cannot be merged without a
  behavior change, leave that item alone and list it in your report.
- The only allowed behavior improvement is one your prompt names explicitly.
- Stay inside the files your package lists, plus new helper files and their
  tests. If you find you must touch another file, keep the edit minimal and
  list it in your report: other workers are editing other files in parallel.
- Follow the proposed names and homes in findings.md unless the code shows a
  better fit; say so in your report if you deviate.
- Folder convention: a component lives in `Component/` with `Component.tsx`,
  `Component.css.ts`, optional `_components/`, `_hooks/`, `_utils/` for
  things used only there. Styling is vanilla-extract in `*.css.ts`.
- Delete code that becomes unused (the old copies, their now-unused imports
  and constants). Do not leave re-export shims.
- Tests: move existing tests with the code they cover. For each new pure
  helper in `client/shared/src` or `client/web/utils`, add a focused unit
  test next to the neighboring tests, following their conventions.
- Do not edit any CLAUDE.md, anything under `_notes/`, or any other
  documentation. A later step updates the docs from your report.

## Project rules (apply to code and comments)

- No emojis.
- No narration comments ("// moved from X", "// now shared"). A comment
  explains why something is the way it is, never what changed.
- No references to plans, steps, packages or this sweep in code or comments.
- No summary, changelog or notes markdown files.
- Spell out "category", never "cat". The location surface is "Locations",
  never "Places".

## Before you commit

This machine is small and several workers run at once, so do NOT run the
full lint or the full test suite; the orchestrator runs those once per wave
on the merged branch. Run only these, one at a time, never in parallel:

- Type-check: from `client/web`, `pnpm exec tsc --noEmit` and
  `pnpm exec tsc -p tsconfig.test.json --noEmit`; the same two in
  `client/shared` if you touched shared.
- eslint on the files you changed only, from the package folder:
  `pnpm exec eslint <file> <file> ...` (never `eslint .`).
- Tests related to what you changed only:
  `pnpm exec jest --findRelatedTests <changed source files>`, in `client/web`
  and, if you touched shared, in `client/shared`.

Never leave a command running. If a command times out or is moved to the
background, stop it before starting anything else, and do not start a second
copy of a check that is still running. Before your final report, confirm
that no process you started is still alive (for example with
`tasklist //FI "IMAGENAME eq node.exe"` and the command lines of any node
process under your worktree path) and stop any that are.

If a test fails that also fails on the baseline, say so in the report and do
not try to fix it.

## Commit

One commit on your branch for the whole package. Stage only files you
changed on purpose (no lockfile churn, no logs, no build output). Message
style used on this branch: the subject is a plain sentence stating the
resulting rule, not the activity, for example "Completing a task from its
tile is a shared rule" or "Travel-time overrides are resolved by one pair of
shared helpers". Then a short body naming the helpers and what they
replaced. No package ids (E1, B1.9) in the message.

## Final report

- Branch name and commit hash.
- Every new or moved helper: name, path, one line on what it does (this
  feeds the documentation update).
- Every site replaced, as a count per helper.
- Items from the package you left alone, and why.
- Files touched outside the package's list.
- Check results (lint, type-check, tests), with any baseline failures.
