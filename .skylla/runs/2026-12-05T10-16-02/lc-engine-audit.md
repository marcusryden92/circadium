# lc-engine (S3) audit: consumers and write paths of the planner

Branch skylla/lc-engine. One line per consumer or write path: file | verdict | why.
Verdicts: SAFE (as is), FIXED (in S3), LATER (named later step).
Paths: S/ = client/shared/src, W/ = client/web.

## Engine and shared state

- S/engine/calendarGeneration.ts | FIXED | input boundary now runs applyLifecycleBoundary after the untriaged drop: non-active rows (and live rows under a non-active ancestor) leave, previous-calendar events of hidden planners are dropped, queues/dependencies passed to CalendarGenerator are the bridged ones.
- S/engine/helpers/CalendarGenerator/applyLifecycleBoundary.ts | FIXED (new) | rows of a COMPLETED-archived subtree that carry completed work pass through with isReady:false (plans excluded), so they can only emit completed tiles; their completed tiles stay in the previous calendar so the re-emit keeps identity (no sync churn).
- S/engine/helpers/Scheduler/precedenceEdges.ts | SAFE | untouched; it now receives the bridged queues/dependencies, so no edge touches a hidden row and the gate cannot emit QUEUE_SEQUENCE_BROKEN / DEPENDENCY_BROKEN for one.
- S/domain/precedence/validationEdges.ts + findCycle.ts | SAFE | untouched, not unified with the gated builder; they see whatever planner the caller passes (web callers audited below must pass the FULL array).
- S/domain/goalPageHandlers.ts shouldFollowDetourLink (engine detour enumerator getScheduledLeafSequence) | FIXED | now requires detourSplicesTarget(target): a non-active target splices nothing; the link is never written by the engine.
- S/domain/precedence/detourSplice.ts | FIXED (new) | detourSplicesTarget moved here from bridgeInactive.ts (still re-exported there) to avoid an import cycle goalPageHandlers <-> bridgeInactive.
- S/domain/precedence/bridgeInactive.ts | FIXED | added addInternalOrder: order entering a whole non-active item at one node and leaving at a later one (A -> G, G.step2 -> C) was lost; now bridged A -> C. Forward only, completed leaves carry no order, trashed steps of active items get no internal edges.
- S/domain/precedence/readinessBlockers.ts | FIXED | dependencyReadyBlockers and readyDependents skip an endpoint or root that is not active.
- S/state/thunks/calendarThunks.ts resolveSourceUpdate (prunePlannerDetours, pruneQueueMembers, pruneDependencies) | SAFE | predicates ignore lifecycle and run on the full store arrays; proven by S/__tests__/state/lifecyclePruning.test.ts (pause/park/archive/trash then restore, with an unrelated edit in between, returns identical arrays; trashed step keeps its node-level dependency).
- S/state/thunks/calendarThunks.ts buildEngineRequest | SAFE | passes source.planner/queues/dependencies (full store arrays); test asserts the request carries the paused rows.
- S/state/thunks/calendarThunks.ts refreshCalendarState | SAFE | reads the full store planner only to decide which previous events to keep; hidden planners' events are dropped at the engine boundary anyway.
- S/state/thunks/calendarThunks.ts undo/redo (stepHistory) | SAFE | snapshots are full store arrays; restore goes through the same path; test: undoing a pause restores everything.

## Web: the two reads

- W/hooks/useCalendarData.ts usePlanner | FIXED | reselect selector over activePlanner: active rows only, the same array until the store's planner changes, the store array itself when every row is active (W/__tests__/hooks/useCalendarData.test.tsx).
- W/hooks/useCalendarData.ts useAllPlanner | FIXED (new) | every row; for writes, loop checks, the sync and views of non-active items.
- W/context/CalendarProvider.tsx | FIXED | useAllPlanner: the sync diff needs the full array (a filtered read would delete every hidden row), and the location lookups also serve the completed tiles of archived goals.
- W/hooks/useColdLoadAutoregen.ts | SAFE | reads state.calendarSource.planner directly (full) only to decide whether to regen.
- S/state/thunks/calendarThunks.ts (thunks, cold-load regen, manual refresh) | SAFE | read getState() arrays, which are full; the engine filters at its own boundary.

## Web write paths

- S/domain/goalPageHandlers.ts addSubtask (W/components/tasks/task-item-subcomponents/AddSubtask.tsx, TaskHeader.tsx) | FIXED | built the new array from the caller's planner and wrote it whole; now builds inside the functional updater on the store's array (planner param removed). Test: S/__tests__/domain/addSubtask.test.ts (hidden rows kept, new key after a hidden sibling).
- W/utils/calendarEventHandlers.ts handleClickCompleteTask (W/components/events/EventContent/EventContent.tsx) | FIXED | wrote manuallyUpdatedTaskArray computed from the component's planner; now computes on prev inside the updater (planner param removed). Test: W/__tests__/utils/completeFromTile.test.ts.
- W/components/events/EventPopover/EventPopover.tsx applyColor | FIXED | wrote planner.map(...) from the read; now functional on prev. Other writes there were already functional.
- W/components/events/EventWrapper/EventWrapper.tsx | FIXED | useAllPlanner: resolves the tile's row, which may be a completed-history row of an archived goal.
- W/app/(protected)/calendar/_components/own/OwnCalendar.tsx + _hooks/useCalendarEdits.ts + editRouting.ts | FIXED | edit routing now reads the full array so a completed-history tile of an archived goal re-times as a completed window instead of falling through to the start-edit path; every write there (S/calendar-core/eventHandlers.ts) is functional.
- S/domain/goal-handlers/moveItem.ts commitMove (W/components/draggable/DraggableItem.tsx, useTouchDragReorder.ts, W/components/tasks/TaskList.tsx -> TaskDivider, TaskItem.tsx move menu) | FIXED | writes the proposed array whole and validates it; all four callers now pass useAllPlanner. Touch drop resolution still uses the active rows (it follows the rendered DOM). Test: S/__tests__/domain/goal-handlers/sortOrderKeys.test.ts (hidden rows kept, lands before a hidden sibling).
- W/app/(protected)/capture/page.tsx commitNest | FIXED | demote ran on the read; now on allPlanner.
- W/app/(protected)/items/[id]/_components/NestIntoGoalCard/NestIntoGoalCard.tsx | FIXED | manifest and demote on allPlanner; target picker stays on active items.
- W/app/(protected)/library/page.tsx bulk nest | FIXED | buildNestManifest, nestRootsUnder and the changed check on allPlanner. Test: W/__tests__/library/bulkNest.test.ts. Bulk category/color/priority/delete were already functional.
- W/app/(protected)/items/[id]/subtasks/_components/EditDrawer/_hooks/useSubtaskEditor.ts duplicate / promote | FIXED | wrote an array built from the read; now withHiddenRows(allPlanner, result). Other writes functional. Test: withHiddenRows in S/__tests__/domain/plannerLifecycle.test.ts.
- S/domain/plannerLifecycle.ts withHiddenRows | FIXED (new) | merges hidden rows back into an edit computed on the active rows; a hidden row whose parent the edit removed goes with it.
- W/components/draft/AIDraftModal/AIDraftModal.tsx save (applyDraftForestToPlanner, relocations, detours, precedence, habits) | FIXED (minimal) | the assistant still sees active items only; the written planner is withHiddenRows(allPlanner, ...); canonical precedence and habit states leave out hidden references (S/draft/hiddenScope.ts) so their absence from the pruned working copy is not read as a removal; the precedence apply gets the merged planner for its loop defense; a hidden member of a queue the assistant edits is put back in its old place (restoreHiddenQueueSlots, appended instead if that place would close a loop). Test: W/__tests__/draft/hiddenItemsSave.test.ts (incl. a control showing the drop without the fix).
- W/components/draft/AIDraftModal/AIDraftModal.tsx assistant view of hidden items | LATER S7 | hidden items are invisible to the assistant; a sibling sortOrder restamp of a retained goal does not move a hidden step's key, and a re-minted parent takes its hidden children with it.
- W/app/(protected)/queues/_hooks/useQueueActions.ts add / reorder | FIXED | useAllPlanner: loop checks see hidden items and the reorder index addresses the full member order.
- W/app/(protected)/graph/page.tsx add dependency / lane reorder | FIXED | commits check loops against allPlanner; lanes get allPlanner so memberOrderRows keep a hidden member's slot for the drop index (W/__tests__/graph/graphModel.test.ts). Display stays on active rows.
- W/app/(protected)/items/[id]/_components/ConnectionsCard/ConnectionsCard.tsx add dependency | FIXED | commit-time check on allPlanner; picker gets allPlanner.
- W/app/(protected)/items/[id]/_hooks/useItemHandlers.ts, useReadinessGate.ts, ItemDetailPage.tsx | SAFE | every write functional; the gate reads active rows, consistent with readinessBlockers skipping non-active endpoints.
- W/app/(protected)/dashboard/_hooks/useDashboardData.ts | SAFE | both writes functional; builders read active rows (hidden items leave the agenda).
- W/app/(protected)/onboarding/OnboardingFlow.tsx (applyBrainDump, work category) | SAFE | functional writes on prev.
- W/app/(protected)/locations/_hooks/useLocationsPageState.ts | SAFE | functional write on prev.
- W/components/ui/shell/CapturePalette/CapturePalette.tsx, W/app/(protected)/library/_components/NewItemModal/NewItemModal.tsx | SAFE | append on prev.
- W/components/tasks/TaskItem.tsx toggle completion | SAFE | functional.
- W/app/(protected)/categories/page.tsx | SAFE | category writes are direct slice dispatches plus updateAll() regen; no planner write.
- Undo / redo (W/hooks/useCalendarUndoRedoShortcut.ts, UndoRedoControls) | SAFE | store snapshots of full arrays, restored through the thunk.
- S/domain/goalPageHandlers.ts deleteGoal, S/domain/plannerBulkActions.ts deleteSubtrees | LATER S4 | functional hard delete on the full array (hidden children go too); Trash and the root-childless rule counting hidden children belong to S4.

## Web readers (display and pickers)

- W/app/(protected)/queues/_components/QueueMemberList (splitQueueRows) | FIXED | non-active members are hidden from the list and history; `rows` keeps the full order for the drop index; empty state shows when nothing visible is left. Test: W/__tests__/queues/splitQueueRows.test.ts.
- W/app/(protected)/queues/_components/AddMemberModal/_utils/memberCandidates.ts | FIXED | offers active items only; loop check sees every row. Test: W/__tests__/queues/memberCandidates.test.ts.
- W/app/(protected)/queues/_components/QueueRail/QueueRail.tsx, queues/page.tsx member counts | LATER S5 | counts are queue.members.length (completed and hidden included, as before).
- S/domain/precedence/buildDependencyCandidates.ts (DependencyPickerModal) | FIXED | offers active items only; loop reachability over every row. Test: S/__tests__/domain/precedence/buildDependencyCandidates.test.ts.
- W/app/(protected)/items/[id]/subtasks/_components/EditDrawer/_utils/buildLinkTargets.ts | FIXED | detour targets active only; loop check over every row. Test: W/__tests__/items/buildLinkTargets.test.ts.
- W/app/(protected)/graph/_components/GraphCanvas (useLinkDrag live preview) | SAFE | live preview checks against the active rows; the commit in graph/page.tsx is hard-checked against every row and refuses with the banner.
- W/app/(protected)/graph/_lib/graphModel.ts buildGraphEdges | SAFE | edges whose endpoint is hidden are not drawn (the endpoint does not resolve in the active rows).
- W/app/(protected)/items/[id]/_components/ItemDetailLayout/ItemDetailLayout.tsx item lookup | LATER S4 | a non-active item's detail page reads as not found until S4 builds its view; goalReadinessBlockers there counts active children only.
- W/app/(protected)/items/[id] ConnectionsCard lists, NextOnCalendarCard, RecurringCompletionModal, useRecurringInstances, alerts/page.tsx, schedule/page.tsx, subtasks/page.tsx, EditDrawer.tsx | SAFE | display on active rows; no planner write-back.
- W/app/(protected)/calendar/page.tsx (useRenderEngineMessages) | SAFE | engine messages for hidden items stop after the next regen; bridged messages name visible items only.
- W/app/(protected)/mindmap/page.tsx | SAFE | display only, active rows.
- W/app/(protected)/habits/HabitsClient.tsx | LATER S7 | pickers offer active items (correct); habit stats and tracked-item chips of hidden items are S7. Habit writes are out of band and never write the planner.
- W/components/ui/shell/SearchPalette/SearchPalette.tsx | LATER S5 | searches active rows; finding hidden items is the library views' job.
- W/components/draft/GlobalAssistant/GlobalAssistant.tsx, W/components/tasks/task-item-subcomponents/DurationDisplay.tsx, W/components/tasks/TaskList.tsx display | SAFE | active rows, no write-back.
- W/app/(protected)/categories/page.tsx counts | SAFE | counts active roots.
- W/app/(protected)/library/page.tsx lists | LATER S5 | lists active items; the lifecycle views read useAllPlanner in S5.
- Completed-history tiles of an archived goal: un-completing a step from its tile | LATER S6 | the goal stays archived until reactivateOnUncompletion is wired.
