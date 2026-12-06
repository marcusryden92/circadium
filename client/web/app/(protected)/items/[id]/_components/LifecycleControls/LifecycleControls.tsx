"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import * as Popover from "@radix-ui/react-popover";
import {
  Archive,
  MoreHorizontal,
  Pause,
  Play,
  RotateCcw,
  SquareParking,
  Trash2,
} from "lucide-react";
import { Button, StatusTag } from "@/components/ui";
import { popover as popoverRecipe, vars, zIndex } from "@/lib/theme";
import { formatShortDate } from "@/utils/timeFormatting";
import {
  canPause,
  isActive,
  lifecycleStateOf,
} from "@circadium/shared/domain/plannerLifecycle";
import { subtreeHasCompletedWork } from "@circadium/shared/domain/plannerStatus";
import type { Planner } from "@/types/prisma";
import type { LifecycleActions } from "../../_hooks/useLifecycleActions";
import { lifecycleView, type LifecycleView } from "../../_utils/itemLifecycle";
import { ReminderPopover } from "./ReminderPopover";
import {
  controls,
  iconAction,
  mainAction,
  menuDanger,
  menuOption,
  menuPanel,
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

// The main button's look whatever it carries, matching the Ready toggle.
const MAIN_ACTION_STYLE = {
  background: vars.status.success,
  borderColor: vars.status.success,
  color: vars.textOnAccent,
};

const formatDate = (date: Date) =>
  formatShortDate(date, { fallback: "", withYear: "notCurrent" });

type MenuAction = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
};

function MoreMenu({ actions }: { actions: MenuAction[] }) {
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return null;
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className={iconAction}
          aria-label="More actions"
        >
          <MoreHorizontal size={18} strokeWidth={3} />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={`${popoverRecipe({ size: "md" })} ${menuPanel}`}
          align="end"
          sideOffset={6}
          style={{ zIndex: zIndex.modal }}
        >
          {actions.map((action) => (
            <Button
              key={action.label}
              variant="ghost"
              size="sm"
              className={
                action.danger ? `${menuOption} ${menuDanger}` : menuOption
              }
              onClick={() => {
                setOpen(false);
                action.onSelect();
              }}
            >
              {action.icon}
              {action.label}
            </Button>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

type LifecycleControlsProps = {
  item: Planner;
  root: Planner;
  // Every row, hidden ones included: the item and its tree may be hidden.
  allPlanner: Planner[];
  actions: LifecycleActions;
  // The Ready toggle of an active item, when the page shows one.
  readyToggle?: ReactNode;
};

// The detail header's actions, in one arrangement for every state: one main
// button, then the rarer moves (Park, Archive, Delete) behind the ellipsis.
// The main button is the Ready toggle, Pause once a ready item has completed
// work (it can no longer be un-readied, so Pause is the move left to that
// spot), and Resume or Restore on a non-active item, whose state is named
// beside it. A paused item's reminder sits to the right of the main button.
export function LifecycleControls({
  item,
  root,
  allPlanner,
  actions,
  readyToggle,
}: LifecycleControlsProps) {
  // Opened by Pause itself: the non-blocking "Remind me?" offer.
  const [reminderOpen, setReminderOpen] = useState(false);
  const isRoot = item.id === root.id;
  const active = isActive(item);
  // An undone pause must not leave the offer armed for a later redo.
  useEffect(() => {
    if (active) setReminderOpen(false);
  }, [active]);

  const park: MenuAction = {
    label: "Park",
    icon: <SquareParking size={14} strokeWidth={2.2} />,
    onSelect: actions.park,
  };
  const archive: MenuAction = {
    label: "Archive",
    icon: <Archive size={14} strokeWidth={2.2} />,
    onSelect: actions.archive,
  };
  const remove: MenuAction = {
    label: "Delete",
    icon: <Trash2 size={14} strokeWidth={2.2} />,
    onSelect: actions.remove,
    danger: true,
  };

  if (active) {
    // A step has no whole-item moves, only its own Delete.
    if (!isRoot) {
      return (
        <div className={controls}>
          {readyToggle}
          <MoreMenu actions={[remove]} />
        </div>
      );
    }
    const pausable = canPause(allPlanner, root.id);
    const pauseIsMain =
      pausable && !!root.isReady && subtreeHasCompletedWork(allPlanner, root.id);
    const pause = () => {
      actions.pause();
      setReminderOpen(true);
    };
    const menu: MenuAction[] = [park, archive, remove];
    if (pausable && !pauseIsMain) {
      menu.unshift({
        label: "Pause",
        icon: <Pause size={14} strokeWidth={2.2} fill="currentColor" />,
        onSelect: pause,
      });
    }
    return (
      <div className={controls}>
        {pauseIsMain ? (
          <Button
            variant="solid"
            size="sm"
            className={mainAction}
            onClick={pause}
            style={MAIN_ACTION_STYLE}
          >
            <Pause size={14} strokeWidth={2.2} fill="currentColor" />
            Pause
          </Button>
        ) : (
          readyToggle
        )}
        <MoreMenu actions={menu} />
      </div>
    );
  }

  const view = lifecycleView(allPlanner, item, formatDate);
  if (!view) return null;
  const target =
    allPlanner.find((row) => row.id === view.restoreTargetId) ?? item;
  const rootState = lifecycleStateOf(root);
  const showRootMoves = isRoot && view.state !== "TRASHED";
  const menu: MenuAction[] = [];
  if (showRootMoves && rootState === "PAUSED") menu.push(park);
  if (showRootMoves && rootState !== "ARCHIVED") menu.push(archive);
  if (showRootMoves) menu.push(remove);

  // Resume already says the item is paused; the other states share Restore,
  // so they are named.
  const showStateTag = view.state !== "PAUSED";
  const showStateBlock =
    showStateTag || !!view.detail || !!view.blockedBy || !!view.stepOf;

  return (
    <div className={controls}>
      {showStateBlock && (
        <div className={stateBlock}>
          {showStateTag && (
            <StatusTag tone={STATE_TONE[view.state]}>{view.label}</StatusTag>
          )}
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
      )}

      <Button
        variant="solid"
        size="sm"
        className={mainAction}
        disabled={!!view.blockedBy}
        onClick={() => actions.restore(target)}
        style={{ ...MAIN_ACTION_STYLE, opacity: view.blockedBy ? 0.5 : 1 }}
      >
        {view.restoreLabel === "Resume" ? (
          <Play size={14} strokeWidth={2.2} fill="currentColor" />
        ) : (
          <RotateCcw size={14} strokeWidth={2.2} />
        )}
        {view.restoreLabel}
      </Button>

      {isRoot && view.state === "PAUSED" && (
        <ReminderPopover
          remindAt={root.pausedRemindAt ?? null}
          onChange={actions.setReminder}
          open={reminderOpen}
          onOpenChange={setReminderOpen}
        />
      )}

      <MoreMenu actions={menu} />
    </div>
  );
}
