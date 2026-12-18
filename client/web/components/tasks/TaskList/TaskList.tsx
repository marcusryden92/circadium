"use client";

import React, { useState, useEffect } from "react";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import TaskItem from "../TaskItem";
import TaskDivider from "@/components/tasks/TaskList/_components/TaskDivider";
import { TaskListProps } from "@/lib/taskItem";
import { getSubtasksById } from "@circadium/shared/domain/goalPageHandlers";
import { sortSiblings } from "@circadium/shared/domain/goal-handlers/sortOrderKeys";
import { Planner } from "@/types/prisma";
import { sublist } from "../lumenTasks.css";

const TaskList: React.FC<TaskListProps> = React.memo(({ id, subtasks }) => {
  const planner = usePlannerView();
  // Dividers drop with a move computed on every row, hidden ones included.
  const allPlanner = useAllPlanner();
  const { updatePlannerArray } = useCalendarActions();

  const [sortedTasks, setSortedTasks] = useState<Planner[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const subtasksToUse = subtasks || getSubtasksById(planner, id);
    if (!subtasksToUse.length) {
      setSortedTasks([]);
      setLoading(false);
      return;
    }

    if (!planner.some((task) => task.id === id)) {
      setLoading(false);
      return;
    }

    setSortedTasks(sortSiblings(subtasksToUse));
    setLoading(false);
  }, [id, subtasks, planner]);

  if (loading) return null;

  return (
    <div className={sublist}>
      {sortedTasks.length > 0 && (
        <>
          {sortedTasks.map((task) => (
            <div key={task.id}>
              <TaskDivider
                planner={allPlanner}
                updatePlannerArray={updatePlannerArray}
                targetId={task.id}
                mouseLocationInItem="top"
              />
              <TaskItem planner={planner} task={task} />
            </div>
          ))}

          <TaskDivider
            planner={allPlanner}
            updatePlannerArray={updatePlannerArray}
            targetId={sortedTasks[sortedTasks.length - 1].id}
            mouseLocationInItem="bottom"
          />
        </>
      )}
    </div>
  );
});

TaskList.displayName = "TaskList";

export default TaskList;
