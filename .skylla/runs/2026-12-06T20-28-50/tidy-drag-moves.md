components/draggable/DragBox.tsx -> components/draggable/DragBox/DragBox.tsx
components/draggable/DraggableContext.tsx -> components/draggable/DraggableContext/DraggableContext.tsx
components/draggable/FloatingDragPill.tsx -> components/draggable/FloatingDragPill/FloatingDragPill.tsx
components/draggable/usePointerGripDrag.ts -> components/draggable/_hooks/usePointerGripDrag.ts
components/draggable/useRowDragReorder.ts -> components/draggable/_hooks/useRowDragReorder.ts
components/draggable/useTouchDragReorder.ts -> components/draggable/_hooks/useTouchDragReorder.ts
components/draggable/autoScroll.ts -> components/draggable/_utils/autoScroll.ts
components/draggable/touchDropResolution.ts -> components/draggable/_utils/touchDropResolution.ts
components/GoalPickerList/GoalPickerList.css.ts -> components/goals/GoalPickerList/GoalPickerList.css.ts
components/GoalPickerList/GoalPickerList.tsx -> components/goals/GoalPickerList/GoalPickerList.tsx
components/GoalPickerList/index.ts -> components/goals/GoalPickerList/index.ts
components/tasks/TaskItem.tsx -> components/tasks/TaskItem/TaskItem.tsx
components/tasks/task-item-subcomponents/AddSubtask.tsx -> components/tasks/TaskItem/_components/AddSubtask/AddSubtask.tsx
components/draggable/DragDisableListWrapper.tsx -> components/tasks/TaskItem/_components/DragDisableListWrapper/DragDisableListWrapper.tsx
components/draggable/DraggableItem.tsx -> components/tasks/TaskItem/_components/DraggableItem/DraggableItem.tsx
components/tasks/task-item-subcomponents/DurationDisplay.tsx -> components/tasks/TaskItem/_components/DurationDisplay/DurationDisplay.tsx
components/tasks/task-item-subcomponents/RootTaskListWrapper.tsx -> components/tasks/TaskItem/_components/RootTaskListWrapper/RootTaskListWrapper.tsx
components/tasks/task-item-subcomponents/TaskDisplay.tsx -> components/tasks/TaskItem/_components/TaskDisplay/TaskDisplay.tsx
components/tasks/task-item-subcomponents/TaskHeader.tsx -> components/tasks/TaskItem/_components/TaskHeader/TaskHeader.tsx
components/tasks/task-item-subcomponents/TaskListWrapper.tsx -> components/tasks/TaskItem/_components/TaskListWrapper/TaskListWrapper.tsx
components/tasks/TaskList.tsx -> components/tasks/TaskList/TaskList.tsx
components/draggable/TaskDivider.tsx -> components/tasks/TaskList/_components/TaskDivider/TaskDivider.tsx

New index.ts files:
components/draggable/DraggableContext/index.ts
components/draggable/DragBox/index.ts
components/draggable/FloatingDragPill/index.ts
components/tasks/TaskList/index.ts
components/tasks/TaskList/_components/TaskDivider/index.ts
components/tasks/TaskItem/index.ts
components/tasks/TaskItem/_components/AddSubtask/index.ts
components/tasks/TaskItem/_components/DurationDisplay/index.ts
components/tasks/TaskItem/_components/RootTaskListWrapper/index.ts
components/tasks/TaskItem/_components/TaskListWrapper/index.ts
components/tasks/TaskItem/_components/DraggableItem/index.ts
components/tasks/TaskItem/_components/DragDisableListWrapper/index.ts
components/tasks/TaskItem/_components/TaskDisplay/index.ts
components/tasks/TaskItem/_components/TaskHeader/index.ts

Notes:
- Known leftover kept: draggable/FloatingDragPill still imports tasks/lumenTasks.css.
- tasks/task-item-subcomponents/ removed (empty).
