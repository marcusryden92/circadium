"use client";

import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import type { Planner } from "@/types/prisma";
import { DateTimePicker } from "@/components/ui";
import { useCalendarActions } from "@/context/CalendarProvider";
import { useWeekStartDay } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import {
  getGoalTree,
  getTreeBottomLayer,
} from "@circadium/shared/domain/goalPageHandlers";
import { formatDatetimeLocal, parseDatetimeLocal } from "@circadium/shared/domain/datetime/index";
import {
  isLeafLoggedForPeriod,
  manualCompletionWindow,
} from "@circadium/shared/domain/recurringInstances";
import { CompletionCheckbox } from "../CompletionCheckbox";
import { useOccurrenceCompletion } from "@/hooks/useOccurrenceCompletion";
import { useRecurringInstances } from "./useRecurringInstances";
import { periodPillText } from "./recurringCompletion";
import { formatPeriodLabel } from "./periodLabel";
import {
  overlay,
  modal,
  header,
  headerText,
  title,
  subtitle,
  closeBtn,
  columns,
  instanceListCol,
  instanceListRow,
  instanceListLabel,
  statusPill,
  panel,
  panelHeading,
  treeRow,
  treeName,
  treeNameParent,
  treeRowActions,
  rollup,
  modalEmpty,
} from "./RecurringCompletion.css";

interface SubtreeRow {
  node: Planner;
  depth: number;
  isLeaf: boolean;
}

// getGoalTree lists the subtree depth-first with siblings in sortOrder, so a
// parent always precedes its children and a node's first child, if it has
// one, is the next entry.
function buildSubtreeRows(planner: Planner[], rootId: string): SubtreeRow[] {
  const tree = getGoalTree(planner, rootId);
  const depthById = new Map<string, number>([[rootId, -1]]);
  const rows: SubtreeRow[] = [];
  tree.forEach((node, index) => {
    if (node.id === rootId || !node.parentId) return;
    const depth = (depthById.get(node.parentId) ?? -1) + 1;
    depthById.set(node.id, depth);
    rows.push({
      node,
      depth,
      isLeaf: tree[index + 1]?.parentId !== node.id,
    });
  });
  return rows;
}

interface RecurringCompletionModalProps {
  open: boolean;
  goal: Planner;
  initialPeriodKey: string | null;
  onClose: () => void;
}

// Completion-only surface for a recurring goal: instances on the left, and for
// the selected period the goal's tree on the right where the ONLY editable
// thing is per-leaf completion (structure lives in the subtasks view). A period
// is done when every leaf is logged; parents show a live rollup.
export function RecurringCompletionModal({
  open,
  goal,
  initialPeriodKey,
  onClose,
}: RecurringCompletionModalProps) {
  const planner = usePlannerView();
  const weekStartDay = useWeekStartDay();
  const { updateAll } = useCalendarActions();
  const setCompleted = useOccurrenceCompletion(updateAll);

  const { instances, completions: rows } = useRecurringInstances(goal);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  useEffect(() => {
    if (open) setSelectedKey(initialPeriodKey);
  }, [open, initialPeriodKey]);

  const effectiveKey = selectedKey ?? instances[0]?.key ?? null;
  const selected = instances.find((i) => i.key === effectiveKey) ?? null;

  const subtreeRows = useMemo(
    () => buildSubtreeRows(planner, goal.id),
    [planner, goal.id],
  );

  const loggedFor = (leafId: string) =>
    selected ? isLeafLoggedForPeriod(rows, leafId, selected.key) : null;

  const toggleLeaf = (leaf: Planner) => {
    if (!selected) return;
    const existing = isLeafLoggedForPeriod(rows, leaf.id, selected.key);
    setCompleted(
      leaf.id,
      selected.key,
      existing
        ? null
        : manualCompletionWindow(selected, leaf.duration, new Date()),
    );
  };

  // Edit a completed leaf's logged time (start back-dated by the leaf's
  // duration); clearing the picker un-completes it for this period.
  const editLeafTime = (leaf: Planner, value: string) => {
    if (!selected) return;
    const endIso = parseDatetimeLocal(value);
    if (!endIso) {
      setCompleted(leaf.id, selected.key, null);
      return;
    }
    setCompleted(
      leaf.id,
      selected.key,
      manualCompletionWindow(
        selected,
        leaf.duration,
        new Date(),
        new Date(endIso),
      ),
    );
  };

  const rollupFor = (nodeId: string): string => {
    if (!selected) return "";
    const leaves = getTreeBottomLayer(planner, nodeId);
    const done = leaves.filter((l) => !!loggedFor(l.id)).length;
    return `${done}/${leaves.length}`;
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content className={modal} aria-describedby={undefined}>
          <div className={header}>
            <div className={headerText}>
              <Dialog.Title className={title}>Manage completion</Dialog.Title>
              <span className={subtitle}>
                Mark each period&apos;s subtasks done for{" "}
                {goal.title || "this goal"}. Structure is edited in Subtasks.
              </span>
            </div>
            <button
              type="button"
              className={closeBtn}
              onClick={onClose}
              aria-label="Close"
            >
              <X size={16} strokeWidth={2} />
            </button>
          </div>

          <div className={columns}>
            <div className={instanceListCol}>
              {instances.length === 0 ? (
                <span className={subtitle}>No instances yet.</span>
              ) : (
                instances.map((inst) => (
                  <button
                    key={inst.key}
                    type="button"
                    className={instanceListRow}
                    data-active={inst.key === effectiveKey}
                    onClick={() => setSelectedKey(inst.key)}
                  >
                    <span className={instanceListLabel}>
                      {formatPeriodLabel(inst)}
                    </span>
                    <span className={statusPill} data-status={inst.status}>
                      {periodPillText(inst)}
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className={panel}>
              {selected ? (
                <>
                  <div className={panelHeading}>
                    {formatPeriodLabel(selected)}
                  </div>
                  {subtreeRows.map(({ node, depth, isLeaf }) => {
                    const logged = isLeaf ? loggedFor(node.id) : null;
                    const done = !!logged;
                    return (
                      <div
                        key={node.id}
                        className={treeRow}
                        style={{ paddingLeft: depth * 18 }}
                      >
                        <span className={isLeaf ? treeName : treeNameParent}>
                          {node.title || "Untitled"}
                        </span>
                        {isLeaf ? (
                          <div className={treeRowActions}>
                            {done && (
                              <DateTimePicker
                                variant="bare"
                                size="sm"
                                value={formatDatetimeLocal(logged?.end)}
                                onChange={(value) => editLeafTime(node, value)}
                                weekStartsOn={weekStartDay}
                                clearable
                                ariaLabel="Completed at"
                              />
                            )}
                            <CompletionCheckbox
                              completed={done}
                              onToggle={() => toggleLeaf(node)}
                            />
                          </div>
                        ) : (
                          <span className={rollup}>{rollupFor(node.id)}</span>
                        )}
                      </div>
                    );
                  })}
                </>
              ) : (
                <div className={modalEmpty}>Select a period to manage it.</div>
              )}
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
