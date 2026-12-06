"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { ChevronRight, Plus, X } from "lucide-react";
import { BottomSheet, TypeBadge } from "@/components/ui";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  useCalendarUserId,
  useCalendarActions,
  useCalendarLookups,
} from "@/context/CalendarProvider";
import {
  useAllPlanner,
  useQueues,
  useDependencies,
} from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { DependencyPickerModal } from "../DependencyPickerModal";
import { getRootParentId } from "@circadium/shared/domain/goalPageHandlers";
import { isValidDependencyEndpoint } from "@circadium/shared/domain/precedence/endpoints";
import { wouldCreateCycleAddingNodeDependency } from "@circadium/shared/domain/precedence/findCycle";
import {
  appendDependencyEdge,
  dependencyEdgeLabel,
  removeDependencyEdge,
} from "@circadium/shared/domain/precedence/dependencyEdges";
import { describeCycleRefusal } from "@circadium/shared/domain/precedence/describeCycle";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import type { PlannerDependency } from "@/types/prisma";
import { useItem } from "../ItemContext";
import {
  card,
  cardSectionTitle,
  cardLink,
  cardError,
} from "../SideCard/SideCard.css";
import {
  whyText,
  depGroupLabel,
  depGroupHeader,
  depGroupHeaderLabel,
  depAddBtn,
  depRow,
  depTitleLink,
  depRemove,
  depEmpty,
  connectionsRow,
  connectionsCount,
  connOverlay,
  connDialog,
  connHeader,
  connTitle,
  connBody,
} from "./ConnectionsCard.css";

// Every precedence-ish relation on one card: queue membership, dependency
// edges (with the add picker), and detour hosts. Groups render only when they
// apply; the card disappears entirely for items with nothing to connect.
export function ConnectionsCard() {
  const { item } = useItem();
  const userId = useCalendarUserId();
  const planner = usePlannerView();
  // Loop checks and the picker need every row; the picker offers active
  // items only.
  const allPlanner = useAllPlanner();
  const queues = useQueues();
  const dependencies = useDependencies();
  const { updateDependencyArray } = useCalendarActions();
  const { queueByPlannerId } = useCalendarLookups();
  const [error, setError] = useState<string | null>(null);

  const queue = queueByPlannerId.get(item.id);

  const plannerById = useMemo(
    () => new Map(planner.map((p) => [p.id, p])),
    [planner],
  );

  const hosts = useMemo(() => {
    if (item.parentId != null) return [];
    return planner
      .filter((p) => p.linkedItemId === item.id)
      .map((placeholder) => {
        const rootId = getRootParentId(planner, placeholder.id);
        const host = rootId ? planner.find((p) => p.id === rootId) : undefined;
        return { placeholder, host };
      })
      .filter(
        (
          x,
        ): x is {
          placeholder: (typeof planner)[number];
          host: NonNullable<typeof x.host>;
        } => !!x.host,
      );
  }, [planner, item.id, item.parentId]);

  const dependsOn = useMemo(
    () =>
      dependencies
        .filter((d) => d.successorId === item.id)
        .map((d) => ({
          edge: d,
          predecessor: plannerById.get(d.predecessorId),
        }))
        .filter(
          (
            x,
          ): x is {
            edge: PlannerDependency;
            predecessor: NonNullable<typeof x.predecessor>;
          } => !!x.predecessor,
        ),
    [dependencies, item.id, plannerById],
  );

  const requiredBy = useMemo(
    () =>
      dependencies
        .filter((d) => d.predecessorId === item.id)
        .map((d) => ({ edge: d, successor: plannerById.get(d.successorId) }))
        .filter(
          (
            x,
          ): x is {
            edge: PlannerDependency;
            successor: NonNullable<typeof x.successor>;
          } => !!x.successor,
        ),
    [dependencies, item.id, plannerById],
  );

  // Ids already linked either way — hidden from the picker.
  const linkedIds = useMemo(() => {
    const linked = new Set<string>();
    for (const d of dependencies) {
      if (d.successorId === item.id) linked.add(d.predecessorId);
      if (d.predecessorId === item.id) linked.add(d.successorId);
    }
    return linked;
  }, [dependencies, item.id]);

  const [pickerOpen, setPickerOpen] = useState(false);

  const handleAdd = (predecessorId: string | null) => {
    if (!predecessorId) return;
    // Commit-time hard check — the picker ghosts prohibited options, but the
    // add must stand on its own.
    const refusal = wouldCreateCycleAddingNodeDependency(
      allPlanner,
      queues,
      dependencies,
      predecessorId,
      item.id,
    );
    if (refusal === "same-root") {
      setError("Same goal — order is set by the list.");
      return;
    }
    if (refusal) {
      setError(
        describeCycleRefusal("link", refusal, allPlanner, queues),
      );
      return;
    }
    setError(null);
    const now = new Date().toISOString();
    updateDependencyArray(
      (prev) =>
        appendDependencyEdge(prev, predecessorId, item.id, userId, now),
      historyMessages.dependency.add(
        planner.find((p) => p.id === predecessorId)?.title,
      ),
    );
  };

  const handleRemove = (edgeId: string) => {
    setError(null);
    updateDependencyArray(
      (prev) => removeDependencyEdge(prev, edgeId),
      historyMessages.dependency.remove(
        dependencyEdgeLabel(edgeId, dependencies, planner),
      ),
    );
  };

  // Dependencies exist between any non-plan nodes whose structural roots are
  // triaged — subtasks included (node-level edges).
  const canHaveDependencies = isValidDependencyEndpoint(plannerById, item.id);

  const [manageOpen, setManageOpen] = useState(false);
  const isMobile = useIsMobile();

  if (!canHaveDependencies && !queue && hosts.length === 0) return null;

  const count =
    (queue ? 1 : 0) + dependsOn.length + requiredBy.length + hosts.length;

  const groups = (
    <>
      {queue && (
        <>
          <span className={depGroupLabel}>In queue</span>
          <div className={depRow}>
            <Link href="/queues" className={depTitleLink}>
              {queue.title || "Untitled queue"}
            </Link>
          </div>
        </>
      )}

      {canHaveDependencies && (
        <>
          <div className={depGroupHeader}>
            <span className={depGroupHeaderLabel}>Depends on</span>
            <button
              type="button"
              className={depAddBtn}
              onClick={() => setPickerOpen(true)}
            >
              <Plus size={11} strokeWidth={2.4} />
              Add
            </button>
          </div>
          {dependsOn.length === 0 ? (
            <div className={depEmpty}>No prerequisites.</div>
          ) : (
            dependsOn.map(({ edge, predecessor }) => (
              <div key={edge.id} className={depRow}>
                <TypeBadge size="sm">{predecessor.plannerType}</TypeBadge>
                <Link
                  href={`/items/${predecessor.id}`}
                  className={depTitleLink}
                >
                  {predecessor.title || "Untitled"}
                </Link>
                <button
                  type="button"
                  className={depRemove}
                  onClick={() => handleRemove(edge.id)}
                  aria-label={`Remove dependency on ${predecessor.title || "item"}`}
                >
                  <X size={12} strokeWidth={2.2} />
                </button>
              </div>
            ))
          )}
          {error && <div className={cardError}>{error}</div>}

          {requiredBy.length > 0 && (
            <>
              <span className={depGroupLabel}>Required by</span>
              {requiredBy.map(({ edge, successor }) => (
                <div key={edge.id} className={depRow}>
                  <TypeBadge size="sm">{successor.plannerType}</TypeBadge>
                  <Link
                    href={`/items/${successor.id}`}
                    className={depTitleLink}
                  >
                    {successor.title || "Untitled"}
                  </Link>
                </div>
              ))}
            </>
          )}
        </>
      )}

      {hosts.length > 0 && (
        <>
          <span className={depGroupLabel}>Linked into</span>
          <div className={whyText}>
            This item&apos;s work is spliced into the sequence of:
          </div>
          {hosts.map(({ placeholder, host }) => (
            <div key={placeholder.id} className={depRow}>
              <TypeBadge size="sm">{host.plannerType}</TypeBadge>
              <Link href={`/items/${host.id}`} className={depTitleLink}>
                {host.title || "Untitled"}
              </Link>
            </div>
          ))}
        </>
      )}
    </>
  );

  return (
    <div className={card}>
      <button
        type="button"
        className={connectionsRow}
        onClick={() => setManageOpen(true)}
        aria-haspopup="dialog"
      >
        <span className={cardSectionTitle}>Connections</span>
        <span className={connectionsCount}>{count}</span>
        <ChevronRight size={13} strokeWidth={2.2} />
      </button>

      {isMobile ? (
        <BottomSheet
          open={manageOpen}
          onOpenChange={(next) => {
            if (!next) setManageOpen(false);
          }}
          title="Connections"
        >
          {groups}
        </BottomSheet>
      ) : (
        <Dialog.Root
          open={manageOpen}
          onOpenChange={(next) => {
            if (!next) setManageOpen(false);
          }}
        >
          <Dialog.Portal>
            <Dialog.Overlay className={connOverlay} />
            <Dialog.Content className={connDialog} aria-describedby={undefined}>
              <div className={connHeader}>
                <Dialog.Title className={connTitle}>Connections</Dialog.Title>
                <Link href="/graph" className={cardLink}>
                  Graph →
                </Link>
              </div>
              <div className={connBody}>{groups}</div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      <DependencyPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        anchor={item}
        planner={allPlanner}
        queues={queues}
        dependencies={dependencies}
        linkedIds={linkedIds}
        onPick={handleAdd}
      />
    </div>
  );
}
