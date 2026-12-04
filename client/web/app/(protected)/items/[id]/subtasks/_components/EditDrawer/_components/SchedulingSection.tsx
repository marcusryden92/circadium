import { MapPin } from "lucide-react";
import { space } from "@/lib/theme";
import {
  Caption,
  Combobox,
  DateTimePicker,
  DurationField,
  FieldStack,
  Switch,
} from "@/components/ui";
import { DEFAULT_SPLITTING_SETTINGS, SplittingFields } from "@/components/tasks/SplittingFields";
import type { Planner } from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import { formatDatetimeLocal } from "@circadium/shared/domain/datetime/index";
import type { TaskSplittingSettings } from "@circadium/shared/domain/taskSplitting";
import type { SubtaskEditor } from "../_hooks/useSubtaskEditor";
import {
  drawerSection,
  sectionHead,
  sectionHeadLabel,
  sectionHeadRule,
  splitToggleRow,
  splitHint,
} from "../EditDrawer.css";

interface SchedulingSectionProps {
  task: Planner;
  editor: SubtaskEditor;
  locations: { id: string; name: string }[];
  splitSettings: TaskSplittingSettings | null;
  splitCompleted: number;
  weekStartDay: WeekDayIntegers;
}

export function SchedulingSection({
  task,
  editor,
  locations,
  splitSettings,
  splitCompleted,
  weekStartDay,
}: SchedulingSectionProps) {
  const locationOptions = [
    { value: null, label: <Caption>Anywhere</Caption> },
    ...locations.map((l) => ({
      value: l.id,
      label: (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: space["2"],
          }}
        >
          <MapPin size={12} strokeWidth={2} />
          <span>{l.name}</span>
        </span>
      ),
    })),
  ];

  const currentLocation = locations.find((l) => l.id === task.locationId);

  return (
    <div className={drawerSection}>
      <div className={sectionHead}>
        <span className={sectionHeadLabel}>Scheduling</span>
        <span className={sectionHeadRule} aria-hidden />
      </div>

      <FieldStack size="sm" label="Duration">
        <DurationField
          minutes={task.duration ?? 0}
          ariaLabel="Duration"
          onCommit={editor.setDuration}
        />
      </FieldStack>

      {editor.isLeaf && task.plannerType !== "plan" && (
        <FieldStack size="sm" label="Split into chunks">
          <div className={splitToggleRow}>
            <Switch
              checked={splitSettings !== null}
              onCheckedChange={(checked) =>
                editor.applySplitting(
                  checked ? DEFAULT_SPLITTING_SETTINGS : null,
                )
              }
              aria-label="Split into chunks"
            />
            {!splitSettings && (
              <span className={splitHint}>
                Schedule as flexible chunks instead of one block
              </span>
            )}
          </div>
          {splitSettings && (
            <SplittingFields
              settings={splitSettings}
              duration={task.duration ?? 0}
              completed={splitCompleted}
              onChange={editor.applySplitting}
              showCompleted={false}
            />
          )}
        </FieldStack>
      )}

      <FieldStack size="sm" label="Deadline">
        <DateTimePicker
          value={formatDatetimeLocal(task.deadline)}
          onChange={editor.onDateInput}
          weekStartsOn={weekStartDay}
          ariaLabel="Deadline"
        />
      </FieldStack>

      {task.plannerType !== "plan" && (
        <FieldStack size="sm" label="Earliest start">
          <DateTimePicker
            value={formatDatetimeLocal(task.earliestStartDate)}
            onChange={editor.onEarliestStartInput}
            weekStartsOn={weekStartDay}
            ariaLabel="Earliest start"
          />
        </FieldStack>
      )}

      <FieldStack size="sm" label="Location">
        <Combobox
          value={task.locationId ?? null}
          options={locationOptions}
          onChange={editor.onLocationChange}
          renderValue={() =>
            currentLocation ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: space["1.5"],
                }}
              >
                <MapPin size={12} strokeWidth={2} />
                {currentLocation.name}
              </span>
            ) : (
              <Caption>Anywhere</Caption>
            )
          }
          ariaLabel="Location"
        />
      </FieldStack>
    </div>
  );
}
