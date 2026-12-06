# Item lifecycle: rules for the three parallel steps (S4, S5, S6)

Read this after the build brief (`lifecycle-build-brief.md`, same folder). Three workers run at the same time in separate worktrees, and their commits are cherry-picked onto one branch afterwards. Stay inside the files you own.

## What is already on your base branch

- S1: the six planner fields end to end.
- S2: `client/shared/src/domain/plannerLifecycle.ts` (isActive, activePlanner, withHiddenRows, pauseItem, resumeItem, parkItem, archiveItem, trashItem, restoreItem, restoreBlocker, trashPurgeAt, postponeItem, isParkPromptDue, archiveOnCompletion, reactivateOnUncompletion), `plannerLifecycleConstants.ts`, `precedence/bridgeInactive.ts`, `precedence/permanentDelete.ts` (repointOnPermanentDelete, purgeExpiredTrash). Read the ones you use before designing.
- S3: the engine drops non-active rows at its input boundary and bridges ordering around them. `usePlanner` (client/web/hooks/useCalendarData.ts) returns ACTIVE rows only; `useAllPlanner` returns every row.
- The S3 audit: `C:\Users\marcu\Desktop\circadium\.skylla\runs\2026-12-05T10-16-02\lc-engine-audit.md` (main checkout, read-only). Its lines marked LATER with your step name are yours to finish.

## Rules every step follows

- **Never write back a filtered read.** Every planner write is a functional updater on the store's array, or is computed on `useAllPlanner` rows, or goes through `withHiddenRows`. Loop and cycle checks run on every row.
- **There is no hard delete outside "Delete permanently" and the purge.** Every other delete is `trashItem`.
- **Archive rule:** an ACTIVE root goal that is complete with every step answered is archived as COMPLETED. "Answered" means each live, non-plan row under it is complete; a trashed step counts as dropped. A goal completed on its own row while a step is still open stays active. Only goals auto-archive; a completed standalone task stays as it is.
- **Restore of a goal archived as COMPLETED reopens it:** `restoreItem` clears the goal's own completion and keeps its steps'. Manual Archive uses the reason LET_GO.
- **Drop** on any row (a step or a whole item) sends it to Trash.
- **Park prompt answers:** Park calls parkItem; "No" resets `postponeCount` to 0; "Don't ask again" sets `parkPromptOptOut`.
- User-facing names: Paused, Parking Lot, Archive, Trash. No dialogs, toasts or notifications for prompts. A confirm is used only for Delete permanently.

## File ownership (do not edit files another step owns; report instead)

| Step | Owns |
|---|---|
| S4 lc-item-detail | `client/web/app/(protected)/items/**`; `client/web/components/events/**`; `handleClickDelete` in `client/web/utils/calendarEventHandlers.ts`; `client/shared/src/domain/goalPageHandlers.ts`; `client/shared/src/domain/goal-handlers/subtaskCompletion.ts`; `client/shared/src/state/thunks/calendarThunks.ts`; `client/shared/src/domain/historyMessages.ts`; any new shared UI primitive under `client/web/components/ui/` |
| S5 lc-library | `client/web/app/(protected)/library/**`; `client/shared/src/domain/plannerBulkActions.ts`; `client/shared/src/domain/plannerStatus.ts`; queue member counts in `client/web/app/(protected)/queues/` (QueueRail, page); the purge-at-load hook (a new file under `client/web/hooks/`) and its mount in `client/web/context/CalendarProvider.tsx` |
| S6 lc-dashboard | `client/web/app/(protected)/dashboard/**`; `handlePostponeTask` in `client/web/utils/calendarEventHandlers.ts` |

Nobody edits `plannerLifecycle.ts`, `plannerLifecycleConstants.ts`, `bridgeInactive.ts` or `permanentDelete.ts`. New pure helpers go in a new file of your own next to them, with tests. If you believe one of those four files is wrong, describe the problem at the end of your report.

`client/web/CLAUDE.md` and `server/CLAUDE.md` are not updated in these steps.
