"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  Button,
  Combobox,
  ConfirmModal,
  Input,
  Loader,
  PageHeader,
  useTheme,
  categoryColor,
  type ComboboxOption,
} from "@/components/ui";
import { PopoverColorPicker } from "@/components/events/popover/PopoverColorPicker";
import { space } from "@/lib/theme";
import { useIsCalendarLoaded } from "@/hooks/useCalendarData";
import { categoryOptions } from "@/utils/categoryUtils";
import { pluralize } from "@/utils/pluralize";
import { queueAccentColor } from "@circadium/shared/domain/queue-handlers/queueLookups";
import { useQueueActions } from "./_hooks/useQueueActions";
import { QueueRail } from "./_components/QueueRail";
import { QueueMemberList } from "./_components/QueueMemberList";
import { countVisibleMembers } from "./_components/QueueMemberList/_utils/splitQueueRows";
import { AddMemberModal } from "./_components/AddMemberModal";
import {
  page,
  mainGrid,
  rail,
  railHead,
  railBody,
  railFooter,
  railNewButton,
  railLoading,
  railEmpty,
  deleteBody,
  mainCard,
  emptyMain,
  errorBanner,
  queueHeader,
  queueTitleInput,
  headerControls,
  headerControlLabel,
  memberSection,
  memberFooter,
  addMemberButton,
} from "./page.css";

export default function QueuesPage() {
  const isLoaded = useIsCalendarLoaded();
  const {
    planner,
    categories,
    queues,
    dependencies,
    orderedQueues,
    selected,
    effectiveSelectedId,
    deletingQueue,
    deletingId,
    setDeletingId,
    cycleError,
    selectQueue,
    handleAddMember,
    handleReorderMember,
    handleRemoveMember,
    handleCreate,
    handleRename,
    handleChangeCategory,
    handleChangeColor,
    handleReorderQueue,
    handleConfirmDelete,
  } = useQueueActions();

  const { dark } = useTheme();
  const [addOpen, setAddOpen] = useState(false);

  // What the member lists show: paused, parked, archived and trashed members
  // keep their places but are not counted.
  const memberCounts = useMemo(
    () =>
      countVisibleMembers(queues, new Map(planner.map((p) => [p.id, p]))),
    [queues, planner],
  );
  const memberCount = useMemo(
    () => [...memberCounts.values()].reduce((sum, n) => sum + n, 0),
    [memberCounts],
  );

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const categoryComboOptions = useMemo<ComboboxOption<string | null>[]>(
    () =>
      categoryOptions(categories).map((c) => ({
        value: c.id,
        label: (
          <span style={{ paddingLeft: c.depth * space["3"] }}>{c.name}</span>
        ),
      })),
    [categories],
  );

  return (
    <div className={page}>
      <PageHeader
        title="Queues"
        summary={
          <>
            {orderedQueues.length}{" "}
            {pluralize(orderedQueues.length, "queue")} · {memberCount}{" "}
            {pluralize(memberCount, "item")} in line
          </>
        }
      />

      {cycleError && <div className={errorBanner}>{cycleError}</div>}

      <div className={mainGrid}>
        <aside className={rail}>
          <div className={railHead}>Queues</div>
          <div className={railBody}>
            {!isLoaded ? (
              <div className={railLoading}>
                <Loader size="md" label="Loading queues" />
              </div>
            ) : orderedQueues.length === 0 ? (
              <div className={railEmpty}>
                No queues yet — create one to line up work.
              </div>
            ) : (
              <QueueRail
                queues={orderedQueues}
                selectedId={effectiveSelectedId}
                memberCounts={memberCounts}
                onSelect={selectQueue}
                onReorder={handleReorderQueue}
              />
            )}
          </div>
          <div className={railFooter}>
            <Button
              variant="ghost"
              size="sm"
              className={railNewButton}
              onClick={handleCreate}
              disabled={!isLoaded}
            >
              <Plus size={13} strokeWidth={2.4} />
              New queue
            </Button>
          </div>
        </aside>

        <section className={mainCard}>
          {!isLoaded ? (
            <div className={emptyMain}>
              <Loader size="md" label="Loading queues" />
            </div>
          ) : selected ? (
            <>
              <div className={queueHeader}>
                <Input
                  variant="titleInline"
                  className={queueTitleInput}
                  value={selected.title}
                  placeholder="Queue name"
                  onChange={(e) => handleRename(e.target.value)}
                  aria-label="Queue name"
                />
                <div className={headerControls}>
                  <PopoverColorPicker
                    currentColor={
                      queueAccentColor(selected, categoryById, (category) =>
                        categoryColor(category, dark ? "dark" : "light"),
                      )
                    }
                    onChange={handleChangeColor}
                  />
                  <span className={headerControlLabel}>Category</span>
                  <Combobox
                    value={selected.categoryId}
                    options={categoryComboOptions}
                    onChange={handleChangeCategory}
                    ariaLabel="Queue category"
                    placeholder="No category"
                    maxWidth={180}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeletingId(selected.id)}
                    aria-label="Delete queue"
                  >
                    <Trash2 size={14} strokeWidth={2} />
                  </Button>
                </div>
              </div>
              <div className={memberSection}>
                <QueueMemberList
                  queue={selected}
                  planner={planner}
                  categories={categories}
                  onReorder={handleReorderMember}
                  onRemove={handleRemoveMember}
                />
              </div>
              <div className={memberFooter}>
                <Button
                  variant="ghost"
                  size="sm"
                  className={addMemberButton}
                  onClick={() => setAddOpen(true)}
                >
                  <Plus size={13} strokeWidth={2.4} />
                  Add item
                </Button>
              </div>
            </>
          ) : (
            <div className={emptyMain}>
              Create a queue to line up tasks and goals — they will be
              scheduled in order, each starting after the one before it ends.
            </div>
          )}
        </section>
      </div>

      {selected && (
        <AddMemberModal
          open={addOpen}
          onClose={() => setAddOpen(false)}
          queue={selected}
          queues={queues}
          dependencies={dependencies}
          planner={planner}
          onPick={handleAddMember}
        />
      )}

      <ConfirmModal
        open={!!deletingId}
        title="Delete queue?"
        tone="danger"
        confirmLabel="Delete"
        body={
          <p className={deleteBody}>
            Delete &ldquo;{deletingQueue?.title ?? "this queue"}&rdquo;? The
            items in it are kept — they just stop being scheduled in sequence.
          </p>
        }
        onCancel={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
