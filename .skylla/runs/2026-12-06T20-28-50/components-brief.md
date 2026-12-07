# Brief: tidy client/web/components (shared by tidy-ui, tidy-drag, tidy-domain)

Three workers run in parallel, each in its own git worktree, each with its own
section below. Do only your section. The other two are moving other folders at
the same time; never move or restructure a folder that is not in your section.

## Ground rules

- You work in your worktree, not the main checkout. All paths below are relative
  to `client/web/` inside your worktree. Run pnpm from `client/` in your worktree.
- Do NOT read or edit `client/web/CLAUDE.md` (213 KB, it will exhaust your
  context). Everything you need is in this brief.
- This is a file-move refactor. The only content changes allowed are import and
  export paths, plus new `index.ts` files. No renamed components, no logic
  changes, no reformatting, no new comments, no emojis, no markdown files in
  the repo.
- Move with `git mv` so history follows the file.
- Layout convention (already used by most of the folder, copy a neighbour such as
  `components/ui/Combobox/`):
  - a component lives in `Name/Name.tsx`, styles in `Name/Name.css.ts`, and
    `Name/index.ts` re-exports every public export of the folder, values and
    types, using named re-exports like `export { Combobox } from "./Combobox";`
    and `export type { ComboboxOption } from "./Combobox";`. If the file has a
    default export, re-export it the way existing importers consume it.
  - hooks that are not components go in `_hooks/`, pure helpers in `_utils/`,
    React contexts in `_context/` (no index.ts in those folders; import the file).
- Keep import paths stable wherever a folder index makes that possible:
  `@/components/x/Name` must keep working after `x/Name.tsx` becomes
  `x/Name/Name.tsx`. Do not rewrite an importer that still resolves.
- Sibling components import each other through the folder index
  (`../AuthCard`, not `../AuthCard/AuthCard`), so `jest.mock` on the folder path
  still intercepts them. Deep imports of `*.css` files stay deep.
- Keep each import in the style it already has (alias `@/components/...` stays
  alias, relative stays relative, with the depth corrected).
- Importers live in `app/`, `components/`, `hooks/`, `lib/`, `__tests__/` under
  `client/web`. Search all of them, including `jest.mock(...)`, `import(...)`
  and `require(...)` string paths. In files outside your section, change only
  the import path lines you must.
- Check each moved file's line count before and after: it must be identical
  except for changed import lines. No collapsed one-line blocks.

## Setup and verification

1. From `client/` in your worktree: `pnpm install --frozen-lockfile --prefer-offline`.
2. Work in small waves; after each wave run from `client/web`:
   `pnpm exec tsc --noEmit` and fix what you broke.
3. At the end, from `client/web`:
   - `pnpm exec tsc --noEmit` and `pnpm exec tsc -p tsconfig.test.json --noEmit`,
     both clean.
   - `pnpm exec eslint <the files you changed>` (never `eslint .`, never
     `pnpm lint`).
   - `pnpm exec jest <the test paths named in your section>` (never the full suite).
   The machine is small: run one heavy command at a time and make sure no node
   process of yours is left running when you finish.
4. Commit everything on your worktree branch as one commit with a one-sentence
   message in the past tense. Do not push. Do not touch any other branch.
5. Write your move map to
   `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-06T20-28-50\<your-name>-moves.md`
   (absolute path, in the main checkout): one line per moved file,
   `old path -> new path`, then the list of new `index.ts` files, then anything
   you could not do or found odd. Write it as you go, not only at the end.
6. Report in a few lines: commit hash, counts of moved files and rewritten
   importers, the result of each verification command, open issues.

## Section tidy-ui: components/ui

Goal: the root of `components/ui/` holds only `index.ts` and folders.

- Each loose component becomes `ui/<Name>/<Name>.tsx` + `index.ts` (plus its
  `.css.ts` if it has one): Button, Caption, CategoryBadge, CategoryDot,
  ConicDot, Glass, Kbd (with Kbd.css.ts), ProgressBar, StatusTag, ThemeProvider,
  TypeBadge. `@/components/ui/Button`, `@/components/ui/ThemeProvider` and the
  `./Name` lines in `ui/index.ts` must keep resolving unchanged.
- `ui/srOnly.ts` -> `ui/_styles/srOnly.ts`;
  `ui/useResolvedCategoryColor.ts` -> `ui/_hooks/useResolvedCategoryColor.ts`.
  Update their importers (about 10 and 5 files, several are `*.css.ts` files
  across `app/` and `components/`) and the two lines in `ui/index.ts`.
- `ui/shell/`: the seven context files (AiAccessContext, AssistantContext,
  CaptureContext, NavHistoryContext, SearchContext, ShellOverlayContext,
  ShellPortalContext) move to `ui/shell/_context/`. `nav.ts` and `index.ts`
  stay where they are. Update `ui/shell/index.ts` and every deep importer
  (`@/components/ui/shell/ShellPortalContext` becomes
  `@/components/ui/shell/_context/ShellPortalContext`, and so on). Do not point
  deep importers at the barrel instead; that can create import cycles.
- The set of names exported by `ui/index.ts` and `ui/shell/index.ts` must be
  exactly what it is now. Diff the export names before and after.
- Leave the already-foldered primitives alone.
- Tests to run: `pnpm exec jest __tests__/components` plus any test file you edited.

## Section tidy-drag: components/draggable, components/tasks, components/GoalPickerList

Target:

```
components/draggable/
  DraggableContext/DraggableContext.tsx, index.ts
  DragBox/DragBox.tsx, index.ts
  FloatingDragPill/FloatingDragPill.tsx, index.ts
  ReorderRefusalBanner/            (unchanged)
  _hooks/usePointerGripDrag.ts, useRowDragReorder.ts, useTouchDragReorder.ts
  _utils/autoScroll.ts, touchDropResolution.ts
components/tasks/
  lumenTasks.css.ts                (stays, shared stylesheet with 10+ importers)
  SplittingFields/                 (unchanged)
  TaskList/TaskList.tsx, index.ts
  TaskList/_components/TaskDivider/TaskDivider.tsx, index.ts
  TaskItem/TaskItem.tsx, index.ts
  TaskItem/_components/<Name>/<Name>.tsx, index.ts   for each of:
    AddSubtask, DurationDisplay, RootTaskListWrapper, TaskDisplay, TaskHeader,
    TaskListWrapper, DraggableItem, DragDisableListWrapper
components/goals/GoalPickerList/   (moved from components/GoalPickerList/)
```

- `TaskDivider`, `DraggableItem` and `DragDisableListWrapper` leave `draggable/`
  because only the task list uses them. `tasks/task-item-subcomponents/` is
  removed once empty.
- Paths that must keep resolving unchanged: `@/components/draggable/DraggableContext`,
  `@/components/draggable/FloatingDragPill`, `@/components/draggable/ReorderRefusalBanner`,
  `@/components/tasks/TaskList`, `@/components/tasks/lumenTasks.css`,
  `@/components/tasks/SplittingFields`.
- Paths that change, update every importer: the three hooks and two helpers
  (`@/components/draggable/useRowDragReorder` ->
  `@/components/draggable/_hooks/useRowDragReorder`, and so on),
  `@/components/tasks/task-item-subcomponents/<Name>` ->
  `@/components/tasks/TaskItem/_components/<Name>`, and
  `@/components/GoalPickerList` -> `@/components/goals/GoalPickerList`.
- `draggable/FloatingDragPill` importing `tasks/lumenTasks.css` is a known
  leftover; leave it and list it in your move map.
- Tests to run: `pnpm exec jest __tests__/draggable __tests__/items` plus any
  test file you edited.

## Section tidy-domain: components/auth, calendar/timeGrid, events pickers, draft and engine indexes

- `components/auth/`: each of AuthCard (with AuthCard.css.ts), Social,
  LoginButton, LoginForm, RegisterForm, ResetForm, NewPasswordForm,
  NewVerificationForm, ConfirmDeletionForm, OAuthComplete, OAuthConfirm becomes
  `auth/<Name>/<Name>.tsx` + `index.ts`. `AuthForm.css.ts` and `spamHint.ts`
  stay at the `auth/` root (shared by the forms). Every existing
  `@/components/auth/<Name>` path, including those in `__tests__/components/auth`,
  must keep resolving unchanged. `LoginButton` has no importers; move it like
  the others, do not delete it, and note it in your move map.
- `components/calendar/timeGrid/` -> `components/calendar/TimeGridShell/`:
  `TimeGridShell.tsx`, `timeGrid.css.ts` renamed to `TimeGridShell.css.ts`,
  `useDragInteraction.ts` -> `_hooks/useDragInteraction.ts`,
  `timeGridGeometry.ts` -> `_utils/timeGridGeometry.ts`, new `index.ts`
  exporting what `TimeGridShell.tsx` exports. Update every importer
  (`components/calendar/WeekStructureModal`, `app/(protected)/calendar`,
  `__tests__/calendar`).
- `components/events/PopoverColorPicker/` -> `components/events/popover/PopoverColorPicker/`
  and `components/events/PopoverLocationPicker/` -> `components/events/popover/PopoverLocationPicker/`.
  Update every importer. Do not add them to `events/popover/index.ts`.
- Add `index.ts` to `components/draft/DiffStatusBadge/`, `components/draft/HabitsView/`
  and `components/engine/EngineMessageCard/`, then shorten the importers that
  use the doubled path (`@/components/draft/DiffStatusBadge/DiffStatusBadge` ->
  `@/components/draft/DiffStatusBadge`, same for the other two).
- Leave everything else in `events/`, `draft/`, `calendar/`, `landing/` and
  `locations/` alone.
- Tests to run: `pnpm exec jest __tests__/components/auth __tests__/calendar`
  plus any test file you edited.
