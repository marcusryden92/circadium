"use client";

import { useMemo, type Dispatch, type SetStateAction } from "react";
import clsx from "clsx";
import {
  Button,
  DateTimePicker,
  Input,
  PriorityPicker,
} from "@/components/ui";
import type { Planner, Category } from "@/types/prisma";
import type { WeekDayIntegers } from "@/types/calendarTypes";
import { CategoryPicker } from "../CategoryPicker";
import { TYPE_OPTIONS } from "../../_constants";
import type { TriageDraft } from "../../_utils/triageDraft";
import {
  spacer,
  itemTitle,
  typeGrid,
  typeCard,
  typeCardActive,
  typeCardDanger,
  typeCardFocused,
  typeCardLabel,
  typeCardSub,
  typeCardKbd,
  fieldGrid,
  field,
  fieldWide,
  fieldLabel,
  fieldInput,
  actionRow,
  actionSpacer,
  errorText,
} from "../../page.css";

// The handler contents, minus the surrounding box: desktop wraps this in the
// glass card, mobile drops it straight into the bottom sheet.
export function TriageCard({
  item,
  draft,
  setDraft,
  typeCursor,
  setTypeCursor,
  categories,
  weekStartDay,
  canNest,
  nestError,
  onSkip,
  onTrash,
  onSave,
  onOpenNest,
}: {
  item: Planner;
  draft: TriageDraft;
  setDraft: Dispatch<SetStateAction<TriageDraft>>;
  typeCursor: number;
  setTypeCursor: (n: number) => void;
  categories: Category[];
  weekStartDay: WeekDayIntegers;
  canNest: boolean;
  nestError: string | null;
  onSkip: () => void;
  onTrash: () => void;
  onSave: (markReady: boolean) => void;
  onOpenNest: () => void;
}) {
  const selectedCategory: Category | null = useMemo(() => {
    if (!draft.categoryId) return null;
    return categories.find((c) => c.id === draft.categoryId) ?? null;
  }, [categories, draft.categoryId]);

  return (
    <>
      <h2 className={itemTitle}>{item.title}</h2>

      <div className={typeGrid}>
        {TYPE_OPTIONS.map((opt, idx) => {
          const active = draft.type === opt.key;
          const focused = typeCursor === idx;
          return (
            <button
              key={opt.key}
              type="button"
              className={clsx(
                typeCard,
                active && typeCardActive,
                focused && typeCardFocused,
              )}
              onClick={() => {
                setDraft((d) => ({ ...d, type: opt.key }));
                setTypeCursor(idx);
              }}
            >
              <span className={typeCardLabel}>{opt.label}</span>
              <span className={typeCardSub}>{opt.sub}</span>
              <span className={typeCardKbd}>key · {opt.hint}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={clsx(
            typeCard,
            typeCardDanger,
            typeCursor === TYPE_OPTIONS.length && typeCardFocused,
          )}
          onClick={onTrash}
          title="Delete this item"
        >
          <span className={typeCardLabel}>trash</span>
          <span className={typeCardSub}>not worth doing</span>
          <span className={typeCardKbd}>key · x</span>
        </button>
      </div>

      <div className={fieldGrid}>
        <div className={field}>
          <span className={fieldLabel}>duration</span>
          {draft.type === "goal" ? (
            <span className={fieldInput} style={{ opacity: 0.4 }}>
              —
            </span>
          ) : (
            <Input
              variant="bare"
              className={fieldInput}
              type="number"
              min={1}
              value={draft.duration}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  duration: Number(e.target.value) || 0,
                }))
              }
              onFocus={(e) => e.target.select()}
            />
          )}
        </div>

        {draft.type === "plan" ? (
          <div className={field}>
            <span className={fieldLabel}>scheduled</span>
            <DateTimePicker
              variant="bare"
              value={draft.starts}
              onChange={(starts) => setDraft((d) => ({ ...d, starts }))}
              weekStartsOn={weekStartDay}
              ariaLabel="Scheduled time"
            />
          </div>
        ) : (
          <div className={field}>
            <span className={fieldLabel}>deadline</span>
            <DateTimePicker
              mode="date"
              variant="bare"
              value={draft.deadline}
              onChange={(deadline) => setDraft((d) => ({ ...d, deadline }))}
              weekStartsOn={weekStartDay}
              ariaLabel="Deadline"
            />
          </div>
        )}

        <div className={field}>
          <span className={fieldLabel}>category</span>
          <CategoryPicker
            categories={categories}
            value={draft.categoryId}
            onChange={(categoryId) => setDraft((d) => ({ ...d, categoryId }))}
            selected={selectedCategory}
          />
        </div>

        {/* Plans are fixed-time and never scored, so priority has no effect. */}
        <div className={clsx(field, fieldWide)}>
          <span className={fieldLabel}>priority</span>
          {draft.type === "plan" ? (
            <span className={fieldInput} style={{ opacity: 0.4 }}>
              —
            </span>
          ) : (
            <PriorityPicker
              value={draft.priority}
              onChange={(priority) => setDraft((d) => ({ ...d, priority }))}
            />
          )}
        </div>
      </div>

      <div className={actionRow}>
        <Button variant="glass" size="sm" onClick={onSkip}>
          Skip
        </Button>
        <Button variant="glass" size="sm" onClick={() => onSave(false)}>
          Save, not ready
        </Button>
        <span className={`${spacer} ${actionSpacer}`} />
        {canNest && (
          <Button variant="glass" size="sm" onClick={onOpenNest}>
            File under existing goal
          </Button>
        )}
        <Button variant="solid" size="sm" onClick={() => onSave(true)}>
          {draft.type === "goal" ? "Save" : "Save & mark ready"}
        </Button>
      </div>

      {nestError && <div className={errorText}>{nestError}</div>}
    </>
  );
}
