"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNowStrict } from "date-fns";
import { v4 as uuidv4 } from "uuid";
import { CornerDownLeft, Plus, Sparkles } from "lucide-react";
import clsx from "clsx";
import {
  BottomSheet,
  Caption,
  ConfirmModal,
  Input,
  Kbd,
  Loader,
  PageHeader,
  vars,
} from "@/components/ui";
import {
  useCalendarUserId,
  useCalendarActions,
} from "@/context/CalendarProvider";
import {
  usePlanner,
  useAllPlanner,
  useCategories,
  useQueues,
  useDependencies,
  useWeekStartDay,
  useIsCalendarLoaded,
} from "@/hooks/useCalendarData";
import { listRow } from "@/lib/theme";
import { usePlatform } from "@/hooks/usePlatform";
import { useIsMobile } from "@/hooks/useIsMobile";
import { deleteGoal } from "@circadium/shared/domain/goalPageHandlers";
import { demoteRootIntoGoal } from "@circadium/shared/domain/goal-handlers/demoteRootIntoGoal";
import { demoteTargetGoals } from "@circadium/shared/domain/goal-handlers/demoteTargetGoals";
import {
  buildCaptureJot,
  type TriageType,
} from "@circadium/shared/domain/plannerFactory";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { ageLabel } from "@/utils/timeFormatting";
import { captureEvent } from "@/utils/analytics";
import type { Planner } from "@/types/prisma";
import { TriageCard } from "./_components/TriageCard";
import { NestUnderGoalBody } from "./_components/NestUnderGoalBody";
import { useCaptureKeyboard } from "./_hooks/useCaptureKeyboard";
import { TYPE_OPTIONS } from "./_constants";
import {
  DEFAULT_TRIAGE_DRAFT,
  applyTriageDraft,
  seedTriageDraft,
  type TriageDraft,
} from "./_utils/triageDraft";
import { buildTriageQueue } from "./_utils/triageQueue";
import {
  page,
  spacer,
  mainGrid,
  queueRail,
  queueHead,
  queueTitle,
  quickAdd,
  quickAddInput,
  queueList,
  queueRow,
  queueRowActive,
  queueRowTitle,
  queueRowAge,
  queueEmpty,
  main,
  breadcrumb,
  card,
  footerHint,
  sheetHandlerBody,
  emptyMain,
  emptyMainTitle,
} from "./page.css";

export default function CapturePage() {
  const router = useRouter();
  const userId = useCalendarUserId();
  const planner = usePlanner();
  // Nesting rewrites the whole array and checks loops over it, so it works on
  // every row, hidden ones included.
  const allPlanner = useAllPlanner();
  const categories = useCategories();
  const queues = useQueues();
  const dependencies = useDependencies();
  const weekStartDay = useWeekStartDay();
  const isLoaded = useIsCalendarLoaded();
  const { updatePlannerArray, updateAll } = useCalendarActions();
  const { modKey } = usePlatform();
  const isMobile = useIsMobile();

  // Mobile presents the triage handler as a bottom sheet instead of an inline
  // pane; tapping a queue row opens it. Desktop ignores this flag.
  const [sheetOpen, setSheetOpen] = useState(false);

  const queue = useMemo(() => buildTriageQueue(planner), [planner]);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [jot, setJot] = useState("");
  const [typeCursor, setTypeCursor] = useState(0);
  const typeKeys = useMemo(() => TYPE_OPTIONS.map((o) => o.key), []);

  // Pin selection to the first queue item when nothing is selected, or when
  // the previous selection drops out (saved / trashed). Stays put across
  // re-renders while still on a valid item.
  useEffect(() => {
    if (queue.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !queue.find((q) => q.id === selectedId)) {
      setSelectedId(queue[0].id);
    }
  }, [queue, selectedId]);

  const selected = useMemo(
    () =>
      selectedId ? (queue.find((q) => q.id === selectedId) ?? null) : null,
    [queue, selectedId],
  );

  // When the queue drains to nothing (last item saved/trashed), drop the sheet
  // so it can't spring back open when the auto-pin below re-selects a freshly
  // captured item. Inert on desktop.
  useEffect(() => {
    if (!selected) setSheetOpen(false);
  }, [selected]);

  // Draft state — local edits before commit, bundled as one object so the
  // five fields move together. Reset whenever the selected item changes so
  // the right side never shows stale form values.
  const [draft, setDraft] = useState<TriageDraft>(DEFAULT_TRIAGE_DRAFT);

  // "File under existing goal" modal — a secondary path off the triage card.
  // Kept out of the draft so the fast task/plan/goal flow is untouched.
  const [nestOpen, setNestOpen] = useState(false);
  const [nestTargetId, setNestTargetId] = useState<string | null>(null);
  const [nestError, setNestError] = useState<string | null>(null);

  const closeNest = useCallback(() => {
    setNestOpen(false);
    setNestTargetId(null);
  }, []);

  useEffect(() => {
    if (!selected) return;
    setNestError(null);
    closeNest();
    setDraft(seedTriageDraft(selected));
  }, [selected, closeNest]);

  // Triaged top-level goals the current item can be nested under.
  const targetGoals = useMemo(
    () => demoteTargetGoals(planner, new Set(selectedId ? [selectedId] : [])),
    [planner, selectedId],
  );

  useEffect(() => {
    const idx = typeKeys.indexOf(draft.type);
    if (idx !== -1) setTypeCursor(idx);
  }, [draft.type, typeKeys]);

  const advanceAfterSelectedId = useCallback(
    (id: string) => {
      const idx = queue.findIndex((q) => q.id === id);
      const next = queue[idx + 1] ?? queue[idx - 1] ?? null;
      setSelectedId(next ? next.id : null);
    },
    [queue],
  );

  const handleQuickAdd = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key !== "Enter") return;
      const t = jot.trim();
      if (!t) return;
      const now = new Date().toISOString();
      const newItem = buildCaptureJot({
        id: uuidv4(),
        title: t,
        userId,
        nowIso: now,
      });
      updatePlannerArray(
        (prev: Planner[]) => [...prev, newItem],
        historyMessages.capture.jot(newItem.title),
      );
      captureEvent("item_captured");
      setJot("");
    },
    [jot, userId, updatePlannerArray],
  );

  const applyTriage = useCallback(
    (p: Planner, isReady: boolean, typeOverride?: TriageType): Planner =>
      applyTriageDraft(p, draft, isReady, typeOverride),
    [draft],
  );

  const commitSelected = useCallback(
    (markReady: boolean) => {
      if (!selected) return;
      const id = selected.id;
      // A goal can never be readied here (it needs subtasks, enforced on the
      // item detail). Tasks and plans are freely readyable — readiness is just
      // the scheduling gate, so "Save as draft" leaves a triaged item unready
      // rather than encoding draftness.
      const nextReady = draft.type === "goal" ? false : markReady;
      updatePlannerArray(
        (prev: Planner[]) =>
          prev.map((p) => (p.id === id ? applyTriage(p, nextReady) : p)),
        historyMessages.capture.save(selected.title),
      );
      advanceAfterSelectedId(id);
    },
    [
      selected,
      draft.type,
      applyTriage,
      updatePlannerArray,
      advanceAfterSelectedId,
    ],
  );

  // File-under-goal path: the jot becomes a step of the chosen goal, so it is
  // filed as a task with the draft's duration whatever type was picked — a
  // childless goal under a ready goal is a zero-minute leaf the scheduler
  // rejects, and a plan cannot be nested. Adding steps under it later retypes
  // it to a goal. Triage stamps isTriaged, which the demote helper never sets,
  // so it isn't left a scheduling-filtered orphan; the demote then overrides
  // categoryId and readiness with the goal's, exactly what filing under it
  // means.
  const commitNest = useCallback(() => {
    if (!selected || !nestTargetId) return;
    const id = selected.id;
    const triaged = allPlanner.map((p) =>
      p.id === id ? applyTriage(p, p.isReady === true, "task") : p,
    );
    const result = demoteRootIntoGoal(
      triaged,
      id,
      nestTargetId,
      queues,
      dependencies,
    );
    if (!Array.isArray(result)) {
      setNestError(result.error);
      return;
    }
    setNestError(null);
    updatePlannerArray(
      result,
      historyMessages.item.demote(
        selected.title,
        planner.find((p) => p.id === nestTargetId)?.title ?? "goal",
      ),
    );
    closeNest();
    advanceAfterSelectedId(id);
  }, [
    selected,
    nestTargetId,
    planner,
    allPlanner,
    queues,
    dependencies,
    applyTriage,
    updatePlannerArray,
    closeNest,
    advanceAfterSelectedId,
  ]);

  const skipSelected = useCallback(() => {
    if (!selected) return;
    advanceAfterSelectedId(selected.id);
  }, [selected, advanceAfterSelectedId]);

  const trashSelected = useCallback(() => {
    if (!selected) return;
    const id = selected.id;
    deleteGoal({ updateAll, taskId: id });
    advanceAfterSelectedId(id);
  }, [selected, updateAll, advanceAfterSelectedId]);

  const setDraftType = useCallback(
    (type: TriageType) => setDraft((d) => ({ ...d, type })),
    [],
  );

  useCaptureKeyboard({
    // The nest modal traps focus and owns Enter/Escape; pausing the global
    // triage keys keeps them from leaking to the card underneath. On mobile
    // the handler lives in a sheet, so the keys only apply while it's open.
    paused: nestOpen || (isMobile && !sheetOpen),
    selected,
    queue,
    setSelectedId,
    setDraftType,
    commitSelected,
    trashSelected,
    typeCursor,
    setTypeCursor,
    typeKeys,
  });

  const nestTargetTitle = nestTargetId
    ? targetGoals.find((t) => t.goal.id === nestTargetId)?.goal.title ||
      "Untitled"
    : null;

  const breadcrumbEl = selected ? (
    <div className={breadcrumb}>
      <span>
        {Math.max(
          0,
          queue.findIndex((q) => q.id === selected.id),
        ) + 1}{" "}
        of {queue.length}
      </span>
      <span>·</span>
      <span>
        captured{" "}
        {formatDistanceToNowStrict(new Date(selected.createdAt), {
          addSuffix: true,
        })}
      </span>
    </div>
  ) : null;

  const triageInner = selected ? (
    <TriageCard
      item={selected}
      draft={draft}
      setDraft={setDraft}
      typeCursor={typeCursor}
      setTypeCursor={setTypeCursor}
      categories={categories}
      weekStartDay={weekStartDay}
      canNest={targetGoals.length > 0}
      nestError={nestError}
      onSkip={skipSelected}
      onTrash={trashSelected}
      onSave={commitSelected}
      onOpenNest={() => setNestOpen(true)}
    />
  ) : null;

  return (
    <div className={page}>
      <PageHeader
        title="Capture"
        summary={
          queue.length === 0
            ? "Inbox empty"
            : `${queue.length} to triage · raw notes → schedulable items`
        }
      >
        {!isMobile && (
          <>
            <span className={spacer} />
            <Kbd keys={[modKey, "K"]} instruction="capture" />
          </>
        )}
      </PageHeader>

      <div className={mainGrid}>
        <aside className={queueRail}>
          <div className={queueHead}>
            <span className={queueTitle}>Queue</span>
            <Caption>oldest first</Caption>
          </div>

          <div className={quickAdd}>
            <Plus size={14} strokeWidth={2.4} style={{ color: vars.muted }} />
            <Input
              variant="bare"
              className={quickAddInput}
              placeholder="jot anything…"
              value={jot}
              onChange={(e) => setJot(e.target.value)}
              onKeyDown={handleQuickAdd}
            />
            <Kbd keys={<CornerDownLeft size={11} strokeWidth={2.4} />} />
          </div>

          <div className={queueList}>
            {!isLoaded ? (
              <div
                className={queueEmpty}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Loader size="md" label="Loading queue" />
              </div>
            ) : queue.length === 0 ? (
              <div className={queueEmpty}>
                <Sparkles
                  size={20}
                  strokeWidth={2}
                  style={{ margin: "0 auto 6px", opacity: 0.5 }}
                />
                Inbox zero.
                <br />
                Jot something to get started.
              </div>
            ) : (
              queue.map((item) => {
                // On mobile the highlight tracks the open sheet, not the pinned
                // selection, so no row looks "active" while the sheet is shut.
                const active =
                  item.id === selectedId && (!isMobile || sheetOpen);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={clsx(
                      listRow({ selected: active }),
                      queueRow,
                      active && queueRowActive,
                    )}
                    onClick={() => {
                      setSelectedId(item.id);
                      if (isMobile) setSheetOpen(true);
                    }}
                  >
                    <span className={queueRowTitle}>{item.title}</span>
                    <span className={queueRowAge}>
                      {ageLabel(item.createdAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {!isMobile && (
          <section className={main}>
            {!isLoaded ? (
              <div className={emptyMain}>
                <Loader size="md" label="Loading triage" />
              </div>
            ) : !selected ? (
              <div className={emptyMain}>
                <Sparkles size={24} strokeWidth={2} style={{ opacity: 0.5 }} />
                <div className={emptyMainTitle}>Nothing to triage</div>
                <div>
                  Every captured note has a type, duration, and deadline. Jot
                  something on the left, or open Library to keep working.
                </div>
              </div>
            ) : (
              <>
                {breadcrumbEl}
                <div className={card}>{triageInner}</div>
                <div className={footerHint}>
                  <Kbd
                    keys={<CornerDownLeft size={11} strokeWidth={2.4} />}
                    instruction="save & next"
                  />
                  <Kbd
                    keys={["1", "2", "3"]}
                    separator="/"
                    instruction="type"
                  />
                  <Kbd
                    keys={["←", "→"]}
                    separator="/"
                    instruction="cycle buttons"
                  />
                  <Kbd keys="x" instruction="trash" />
                  <span className={spacer} />
                  <span
                    role="button"
                    onClick={() => router.push("/library")}
                    style={{ cursor: "pointer", textDecoration: "underline" }}
                  >
                    Open Library
                  </span>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      {isMobile && (
        <BottomSheet
          open={sheetOpen && !!selected}
          onOpenChange={(next) => {
            if (!next) setSheetOpen(false);
          }}
          title={selected?.title || "Triage"}
          hideTitle
          onOpenAutoFocus={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => {
            if (nestOpen) e.preventDefault();
          }}
          onInteractOutside={(e) => {
            if (nestOpen) e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (nestOpen) e.preventDefault();
          }}
        >
          <div className={sheetHandlerBody}>
            {breadcrumbEl}
            {triageInner}
          </div>
        </BottomSheet>
      )}

      <ConfirmModal
        open={nestOpen}
        title="File under existing goal"
        body={
          <NestUnderGoalBody
            goals={targetGoals}
            itemTitle={selected?.title}
            targetTitle={nestTargetTitle}
            onSelect={setNestTargetId}
            onSubmit={commitNest}
          />
        }
        confirmLabel="File under goal"
        cancelLabel="Cancel"
        confirmDisabled={!nestTargetId}
        onCancel={closeNest}
        onConfirm={commitNest}
      />
    </div>
  );
}
