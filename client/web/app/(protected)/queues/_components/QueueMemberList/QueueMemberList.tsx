"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import type { Category, Planner, Queue } from "@/types/prisma";
import { TypeBadge, CategoryBadge } from "@/components/ui";
import { plannerCompletedEnd } from "@circadium/shared/domain/plannerCompletion";
import {
  rowInsertIndex,
  useRowDragReorder,
} from "@/components/draggable/_hooks/useRowDragReorder";
import { formatDurationCompact, formatShortDate } from "@/utils/timeFormatting";
import { resolveMemberCategory, splitQueueRows } from "./_utils/splitQueueRows";
import {
  list,
  memberRow,
  orderNumber,
  memberTitle,
  memberTitleLink,
  memberHint,
  inheritedBadge,
  memberSpacer,
  memberDuration,
  memberRemove,
  emptyNote,
  historyToggle,
  historyPanel,
  historyRow,
  historyDate,
  historyRemove,
} from "./QueueMemberList.css";

type QueueMemberListProps = {
  queue: Queue;
  planner: Planner[];
  categories: Category[];
  // `toIndex` addresses the order after the moved member is removed.
  onReorder: (plannerId: string, toIndex: number) => void;
  onRemove: (plannerId: string) => void;
};

function RemoveMemberButton({
  className,
  item,
  onRemove,
}: {
  className: string;
  item: Planner;
  onRemove: (plannerId: string) => void;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={() => onRemove(item.id)}
      aria-label={`Remove ${item.title || "item"} from queue`}
    >
      <X size={13} strokeWidth={2.2} />
    </button>
  );
}

export function QueueMemberList({
  queue,
  planner,
  categories,
  onReorder,
  onRemove,
}: QueueMemberListProps) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const historyRef = useRef<HTMLDivElement>(null);

  const plannerById = new Map(planner.map((p) => [p.id, p]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const queueCategory = queue.categoryId
    ? categoryById.get(queue.categoryId)
    : undefined;

  const { rows, activeRows, completedRows } = splitQueueRows(
    queue,
    plannerById,
  );

  useEffect(() => {
    if (!historyOpen) return;
    const panel = historyRef.current;
    if (panel) panel.scrollTop = panel.scrollHeight;
  }, [historyOpen, completedRows.length]);

  const { draggedId, dropZoneFor, rowDragProps } = useRowDragReorder({
    onMove: (sourceId, targetId, zone) => {
      const insertIdx = rowInsertIndex(
        rows.map((p) => p.id),
        sourceId,
        targetId,
        zone,
      );
      if (insertIdx !== null) onReorder(sourceId, insertIdx);
    },
  });

  if (activeRows.length === 0 && completedRows.length === 0) {
    return (
      <div className={emptyNote}>
        Nothing in this queue yet — add tasks or goals and they will be
        scheduled in order.
      </div>
    );
  }

  return (
    <div className={list}>
      {completedRows.length > 0 && (
        <button
          type="button"
          className={historyToggle}
          aria-expanded={historyOpen}
          onClick={() => setHistoryOpen((prev) => !prev)}
        >
          History · {completedRows.length}
        </button>
      )}
      {historyOpen && completedRows.length > 0 && (
        <div className={historyPanel} ref={historyRef}>
          {completedRows.map((item) => {
            const completedEnd = plannerCompletedEnd(item);
            return (
              <div key={item.id} className={historyRow}>
                <span className={memberTitle}>
                  <Link
                    href={`/items/${item.id}`}
                    className={memberTitleLink}
                    draggable={false}
                  >
                    {item.title || "Untitled"}
                  </Link>
                </span>
                <span className={memberSpacer} />
                {completedEnd && (
                  <span className={historyDate}>
                    {formatShortDate(completedEnd, { fallback: "" })}
                  </span>
                )}
                <RemoveMemberButton
                  className={historyRemove}
                  item={item}
                  onRemove={onRemove}
                />
              </div>
            );
          })}
        </div>
      )}
      {activeRows.length === 0 ? (
        <div className={emptyNote}>
          Everything in this queue is completed.
        </div>
      ) : (
        activeRows.map((item, index) => {
          const unreadyGoal =
            item.plannerType === "goal" && item.isReady !== true;
          const { category: shownCategory, isInherited } =
            resolveMemberCategory(item, categoryById, queueCategory);
          const dropZone = dropZoneFor(item.id);

          return (
            <div
              key={item.id}
              className={memberRow}
              data-dragging={draggedId === item.id || undefined}
              data-drag-over={dropZone ?? undefined}
              {...rowDragProps(item.id)}
            >
              <span className={orderNumber}>{index + 1}</span>
              <TypeBadge size="sm">{item.plannerType}</TypeBadge>
              <span className={memberTitle}>
                <Link
                  href={`/items/${item.id}`}
                  className={memberTitleLink}
                  draggable={false}
                >
                  {item.title || "Untitled"}
                </Link>
              </span>
              {unreadyGoal && (
                <span className={memberHint}>not ready — passes through</span>
              )}
              <span className={memberSpacer} />
              {shownCategory && (
                <CategoryBadge
                  size="sm"
                  color={shownCategory.color ?? "currentColor"}
                  className={isInherited ? inheritedBadge : undefined}
                  title={
                    isInherited
                      ? `Inherited from the queue's category`
                      : undefined
                  }
                >
                  {shownCategory.name}
                </CategoryBadge>
              )}
              {item.duration > 0 && (
                <span className={memberDuration}>
                  {formatDurationCompact(item.duration)}
                </span>
              )}
              <RemoveMemberButton
                className={memberRemove}
                item={item}
                onRemove={onRemove}
              />
            </div>
          );
        })
      )}
    </div>
  );
}
