"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Archive, Pause, Play, RotateCcw, SquareParking, Trash2 } from "lucide-react";
import { Button, StatusTag } from "@/components/ui";
import { vars } from "@/lib/theme";
import { formatShortDate } from "@/utils/timeFormatting";
import {
  isActive,
  lifecycleStateOf,
} from "@circadium/shared/domain/plannerLifecycle";
import type { Planner } from "@/types/prisma";
import type { LifecycleActions } from "../../_hooks/useLifecycleActions";
import { lifecycleView, type LifecycleView } from "../../_utils/itemLifecycle";
import { ReminderPopover } from "./ReminderPopover";
import {
  controls,
  parentLink,
  stateBlock,
  stateDetail,
} from "./LifecycleControls.css";

const STATE_TONE: Record<LifecycleView["state"], "info" | "ok" | "fail"> = {
  PAUSED: "info",
  PARKED: "info",
  ARCHIVED: "ok",
  TRASHED: "fail",
};

const formatDate = (date: Date) =>
  formatShortDate(date, { fallback: "", withYear: "notCurrent" });

type LifecycleControlsProps = {
  item: Planner;
  root: Planner;
  // Every row, hidden ones included: the item and its tree may be hidden.
  allPlanner: Planner[];
  actions: LifecycleActions;
};

// The item's place in the lifecycle, in the detail header. An active whole
// item offers Pause, Park and Archive (Delete sits in the page's bottom dock).
// A non-active item shows its state with Restore, or Resume when paused, and
// the moves still open to it.
export function LifecycleControls({
  item,
  root,
  allPlanner,
  actions,
}: LifecycleControlsProps) {
  // Opened by Pause itself: the non-blocking "Remind me?" offer.
  const [reminderOpen, setReminderOpen] = useState(false);
  const isRoot = item.id === root.id;
  const active = isActive(item);
  // An undone pause must not leave the offer armed for a later redo.
  useEffect(() => {
    if (active) setReminderOpen(false);
  }, [active]);

  if (active) {
    if (!isRoot) return null;
    return (
      <div className={controls}>
        <Button
          variant="glass"
          size="sm"
          onClick={() => {
            actions.pause();
            setReminderOpen(true);
          }}
        >
          <Pause size={12} strokeWidth={2.2} />
          Pause
        </Button>
        <Button variant="ghost" size="sm" onClick={actions.park}>
          <SquareParking size={12} strokeWidth={2.2} />
          Park
        </Button>
        <Button variant="ghost" size="sm" onClick={actions.archive}>
          <Archive size={12} strokeWidth={2.2} />
          Archive
        </Button>
      </div>
    );
  }

  const view = lifecycleView(allPlanner, item, formatDate);
  if (!view) return null;
  const target =
    allPlanner.find((row) => row.id === view.restoreTargetId) ?? item;
  const rootState = lifecycleStateOf(root);
  const showRootMoves = isRoot && view.state !== "TRASHED";

  return (
    <div className={controls}>
      <div className={stateBlock}>
        <StatusTag tone={STATE_TONE[view.state]}>{view.label}</StatusTag>
        {view.detail && (
          <span className={stateDetail} title={view.detail}>
            {view.detail}
          </span>
        )}
        {view.blockedBy && (
          <Link href={`/items/${view.blockedBy.id}`} className={parentLink}>
            Open it
          </Link>
        )}
        {view.stepOf && (
          <Link
            href={`/items/${view.stepOf.id}/subtasks`}
            className={parentLink}
          >
            Step of “{view.stepOf.title || "Untitled"}”
          </Link>
        )}
      </div>

      {isRoot && view.state === "PAUSED" && (
        <ReminderPopover
          remindAt={root.pausedRemindAt ?? null}
          onChange={actions.setReminder}
          open={reminderOpen}
          onOpenChange={setReminderOpen}
        />
      )}

      <Button
        variant="solid"
        size="sm"
        disabled={!!view.blockedBy}
        onClick={() => actions.restore(target)}
        style={{
          background: vars.status.success,
          borderColor: vars.status.success,
          color: vars.textOnAccent,
          opacity: view.blockedBy ? 0.5 : 1,
        }}
      >
        {view.restoreLabel === "Resume" ? (
          <Play size={12} strokeWidth={2.2} />
        ) : (
          <RotateCcw size={12} strokeWidth={2.2} />
        )}
        {view.restoreLabel}
      </Button>

      {showRootMoves && rootState === "PAUSED" && (
        <Button variant="ghost" size="sm" onClick={actions.park}>
          <SquareParking size={12} strokeWidth={2.2} />
          Park
        </Button>
      )}
      {showRootMoves && rootState !== "ARCHIVED" && (
        <Button variant="ghost" size="sm" onClick={actions.archive}>
          <Archive size={12} strokeWidth={2.2} />
          Archive
        </Button>
      )}
      {showRootMoves && (
        <Button variant="ghost" size="sm" onClick={actions.remove}>
          <Trash2 size={12} strokeWidth={2.2} />
          Delete
        </Button>
      )}
    </div>
  );
}
