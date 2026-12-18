"use client";

import { useFocusOnOpen } from "@/hooks/useFocusOnOpen";
import { srOnly } from "@/components/ui/_styles/srOnly";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import {
  BottomSheet,
  Button,
  Caption,
  DurationField,
  Input,
  SegmentedControl,
} from "@/components/ui";
import {
  useCalendarUserId,
  useCalendarActions,
} from "@/context/CalendarProvider";
import { useIsMobile } from "@/hooks/useIsMobile";
import { fallbackCalendarColor } from "@circadium/shared/domain/calendarColors";
import { defaultReadyForType } from "@circadium/shared/domain/plannerReadiness";
import { PRIORITY_DEFAULT } from "@circadium/shared/domain/plannerPriority";
import {
  DEFAULT_ITEM_DURATION_MINUTES,
  MIN_ITEM_DURATION_MINUTES,
  newPlannerRow,
} from "@circadium/shared/domain/plannerFactory";
import { historyMessages } from "@circadium/shared/domain/historyMessages";
import { captureEvent } from "@/utils/analytics";
import type { Planner } from "@/types/prisma";
import {
  overlay,
  dialog,
  header,
  field,
  fieldLabel,
  footer,
  sheetStack,
} from "./NewItemModal.css";

type NewItemType = "task" | "plan" | "goal";

export function NewItemModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const userId = useCalendarUserId();
  const { updatePlannerArray } = useCalendarActions();
  const inputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("");
  const [type, setType] = useState<NewItemType>("task");
  const [duration, setDuration] = useState(DEFAULT_ITEM_DURATION_MINUTES);

  useEffect(() => {
    if (open) {
      setTitle("");
      setType("task");
      setDuration(DEFAULT_ITEM_DURATION_MINUTES);
    }
  }, [open]);
  useFocusOnOpen(open, inputRef);

  const canSubmit = title.trim().length > 0;

  const create = () => {
    const trimmed = title.trim();
    if (!trimmed) return;
    const now = new Date().toISOString();
    const isGoal = type === "goal";
    const resolvedDuration = isGoal
      ? 0
      : Math.max(MIN_ITEM_DURATION_MINUTES, duration);

    const id = uuidv4();
    const newItem = newPlannerRow({
      id,
      title: trimmed,
      parentId: null,
      plannerType: type,
      isReady: defaultReadyForType(type),
      // Library-created items are managed items, not inbox jots — they skip
      // the triage queue and are immediately visible to scheduling and the
      // AI assistant.
      isTriaged: true,
      duration: resolvedDuration,
      sortOrder: 0,
      priority: PRIORITY_DEFAULT,
      userId,
      // A palette color keyed on the id, not the silent red default.
      color: fallbackCalendarColor(id),
      useParentLocation: false,
      nowIso: now,
    });
    updatePlannerArray(
      (prev: Planner[]) => [...prev, newItem],
      historyMessages.item.create(newItem.title),
    );
    captureEvent("item_created", { type });
    onOpenChange(false);
    router.push(`/items/${id}`);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || !canSubmit) return;
    e.preventDefault();
    create();
  };

  const content = (
    <>
      <div className={header}>
        <Caption>new item · goes straight to your library</Caption>
      </div>

      <Input
        ref={inputRef}
        variant="underline"
        placeholder="What is it?"
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onKeyDown={onKeyDown}
      />

      <div className={field}>
        <span className={fieldLabel}>Type</span>
        <SegmentedControl<NewItemType>
          value={type}
          onChange={setType}
          options={[
            { key: "task", label: "Task" },
            { key: "plan", label: "Plan" },
            { key: "goal", label: "Goal" },
          ]}
        />
      </div>

      {type !== "goal" && (
        <div className={field}>
          <span className={fieldLabel}>Duration</span>
          <DurationField
            minutes={duration}
            onCommit={setDuration}
            minMinutes={MIN_ITEM_DURATION_MINUTES}
          />
        </div>
      )}

      <div className={footer}>
        <Button variant="glass" size="sm" onClick={() => onOpenChange(false)}>
          Cancel
        </Button>
        <Button
          variant="solid"
          size="sm"
          onClick={create}
          disabled={!canSubmit}
        >
          Create
        </Button>
      </div>
    </>
  );

  if (isMobile) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title="New item"
        hideTitle
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className={sheetStack}>{content}</div>
      </BottomSheet>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlay} />
        <Dialog.Content
          className={dialog}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <Dialog.Title style={srOnly}>
            New item
          </Dialog.Title>
          {content}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
