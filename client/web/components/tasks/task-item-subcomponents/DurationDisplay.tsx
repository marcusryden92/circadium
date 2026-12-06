"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { formatDurationWithZero } from "@/utils/timeFormatting";
import { usePlannerView } from "@/hooks/usePlannerView";
import { getLeafDurationTotals } from "@circadium/shared/domain/plannerStatus";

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
  const planner = usePlannerView();
  const [totalTaskDuration, setTotalTaskDuration] = useState(
    getLeafDurationTotals(task.id, planner).total,
  );

  useEffect(() => {
    setTotalTaskDuration(getLeafDurationTotals(task.id, planner).total);
  }, [planner, task.id]);

  return (
    <span
      className={clsx(durationText, itemIsFocused && durationTextFocused)}
    >
      {formatDurationWithZero(
        subtasksLength === 0 ? task.duration || 0 : totalTaskDuration,
      )}
    </span>
  );
};

export default DurationDisplay;
