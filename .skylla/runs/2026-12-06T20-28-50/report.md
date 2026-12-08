# skylla run report

- run: 2026-12-06T20-28-50
- duration: 66.0 min
- total: 5.00eq (budget unlimited)
- orchestrator: claude-fable-5-2 · $4.16 · 1 gen(s)

## Summary
client/web/components reorganised to one layout (folder per component with index.ts; _hooks/_utils/_context for non-components; lowercase domain folders). 173 client files staged on staging, uncommitted. tsc (both configs), eslint on touched files and full jest (121 suites, 1121 tests) pass. client/web/CLAUDE.md tree and links updated. Worktrees and skylla branches removed; .skylla/trees/ added to .gitignore and the three accidentally committed gitlinks unstaged from tracking. One empty locked folder (.skylla/trees/tidy-domain/client) remains. Flagged: auth/LoginButton is unused; draggable/FloatingDragPill still imports tasks/lumenTasks.css.

## Workers
| name | model | gens | cost | status |
|---|---|---|---|---|
| tidy-domain | claude-sonnet-5-5 | 1 | $0.41 | killed |
| tidy-drag | claude-sonnet-5-5 | 1 | $0.00 | killed |
| tidy-ui | claude-sonnet-5-5 | 1 | $0.43 | killed |
