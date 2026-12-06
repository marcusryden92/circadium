"use client";

import { useFocusOnOpen } from "@/hooks/useFocusOnOpen";
import { useListKeyboardNav } from "@/hooks/useListKeyboardNav";
import { srOnly } from "@/components/ui/_styles/srOnly";
import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Search } from "lucide-react";
import type { Planner, Queue, PlannerDependency } from "@/types/prisma";
import { BottomSheet, Input, TypeBadge } from "@/components/ui";
import { useIsMobile } from "@/hooks/useIsMobile";
import { matchScore, rankByMatch } from "@/utils/matchScore";
import {
  buildDependencyCandidates,
  type DependencyBlockedReason,
  type DependencyCandidate,
} from "@circadium/shared/domain/precedence/buildDependencyCandidates";
import {
  overlay,
  dialog,
  inputRow,
  inputIcon,
  input,
  scrollArea,
  item,
  itemActive,
  itemBlocked,
  itemBody,
  itemTitle,
  itemCrumbs,
  itemReason,
  emptyState,
} from "./DependencyPickerModal.css";

type DependencyPickerModalProps = {
  open: boolean;
  onClose: () => void;
  // The successor: picking an item makes it this item's prerequisite.
  anchor: Planner;
  planner: Planner[];
  queues: Queue[];
  dependencies: PlannerDependency[];
  // Ids already linked to the anchor in either direction (hidden).
  linkedIds: ReadonlySet<string>;
  onPick: (predecessorId: string) => void;
};

export function DependencyPickerModal({
  open,
  onClose,
  anchor,
  planner,
  queues,
  dependencies,
  linkedIds,
  onPick,
}: DependencyPickerModalProps) {
  const isMobile = useIsMobile();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");

  const candidates = useMemo<DependencyCandidate[]>(
    () =>
      open
        ? buildDependencyCandidates({
            planner,
            queues,
            dependencies,
            anchorId: anchor.id,
            linkedIds,
          })
        : [],
    [open, planner, queues, dependencies, anchor.id, linkedIds],
  );

  const visible = useMemo(() => {
    const q = query.trim();
    if (!q) return candidates.slice(0, 40);
    return rankByMatch(
      candidates,
      q,
      (row, needle) =>
        Math.max(
          matchScore(row.planner.title ?? "", needle),
          matchScore(row.crumbs, needle) - 10,
        ),
      40,
    );
  }, [candidates, query]);

  const pickable = useMemo(
    () => visible.filter((row) => !row.blockedReason),
    [visible],
  );

  const pick = (row: DependencyCandidate) => {
    if (row.blockedReason) return;
    onPick(row.planner.id);
    onClose();
  };

  const { activeIndex, setActiveIndex, onKeyDown, containerRef } =
    useListKeyboardNav(pickable, pick, { wrap: true, initialIndex: 0 });

  useEffect(() => {
    if (open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open, setActiveIndex]);
  useFocusOnOpen(open, inputRef);

  const reasonText = (reason: DependencyBlockedReason): string =>
    reason === "same-goal"
      ? "same goal — order is set by the list"
      : "would create a loop";

  const content = (
    <>
      <div className={inputRow}>
        <span className={inputIcon} aria-hidden>
          <Search size={16} strokeWidth={2} />
        </span>
        <Input
          ref={inputRef}
          variant="bare"
          className={input}
          placeholder="Add a prerequisite…"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          aria-label="Search items to depend on"
        />
      </div>

      <div className={scrollArea} ref={containerRef}>
        {visible.length === 0 ? (
          <div className={emptyState}>
            {query.trim()
              ? `No matches for "${query}"`
              : "No eligible items to depend on."}
          </div>
        ) : (
          visible.map((row) => {
            const activeId =
              activeIndex === null ? undefined : pickable[activeIndex]?.planner.id;
            const knavIndex = pickable.findIndex(
              (r) => r.planner.id === row.planner.id,
            );
            return (
              <button
                key={row.planner.id}
                type="button"
                className={`${item} ${
                  row.blockedReason
                    ? itemBlocked
                    : row.planner.id === activeId
                      ? itemActive
                      : ""
                }`}
                aria-disabled={row.blockedReason !== null}
                data-knav-index={knavIndex >= 0 ? knavIndex : undefined}
                onMouseEnter={() => {
                  if (knavIndex >= 0) setActiveIndex(knavIndex);
                }}
                onClick={() => pick(row)}
              >
                <TypeBadge size="sm">{row.planner.plannerType}</TypeBadge>
                <span className={itemBody}>
                  <span className={itemTitle}>
                    {row.planner.title || "Untitled"}
                  </span>
                  {row.crumbs && (
                    <span className={itemCrumbs}>{row.crumbs}</span>
                  )}
                </span>
                {row.blockedReason && (
                  <span className={itemReason}>
                    {reasonText(row.blockedReason)}
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={(next) => !next && onClose()}
        title="Add prerequisite"
        hideTitle
        flush
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {content}
      </BottomSheet>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          className={dialog}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <Dialog.Title style={srOnly}>
            Add prerequisite
          </Dialog.Title>
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
