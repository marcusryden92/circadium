"use client";

import { useEffect, useState } from "react";
import { formatDurationWithZero } from "@/utils/timeFormatting";
import { usePlanner } from "@/hooks/useCalendarData";
import { totalSubtaskDuration } from "@/utils/taskArrayUtils";

import { DurationDisplayProps } from "@/lib/taskItem";
import {
  durationText,
  durationTextFocused,
} from "@/components/tasks/lumenTasks.css";

const DurationDisplay: React.FC<DurationDisplayProps> = ({
  task,
  itemIsFocused,
  subtasksLength,
}) => {
  const planner = usePlanner();
  const [totalTaskDuration, setTotalTaskDuration] = useState(
    totalSubtaskDuration(task.id, planner),
  );

  useEffect(() => {
    setTotalTaskDuration(totalSubtaskDuration(task.id, planner));
  }, [planner, task.id]);

  return (
    <span
      className={`${durationText} ${itemIsFocused ? durationTextFocused : ""}`}
    >
      {formatDurationWithZero(
        subtasksLength === 0 ? task.duration || 0 : totalTaskDuration,
      )}
    </span>
  );
};

export default DurationDisplay;
