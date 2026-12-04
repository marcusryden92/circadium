"use client";

import Link from "next/link";
import { Locate, RotateCcw, X } from "lucide-react";
import type { RenderedEngineMessage } from "@/utils/renderEngineMessage";
import { toneColor } from "@/utils/engineTones";
import {
  engineCard,
  engineCardDismissed,
  engineCardHead,
  engineCardLink,
  engineCardContent,
  engineDismissBtn,
  engineGoToBtn,
  engineTag,
  engineCardTitle,
  engineCardBody,
  engineCardBullets,
  engineCardBullet,
} from "./EngineMessageCard.css";

export type ConsoleMessage = RenderedEngineMessage & {
  // Prebuilt item deep-link, matching the calendar popover: a root planner
  // opens its item page, a subtask opens the root's subtasks tree focused on
  // it. Null when the payload references no planner.
  drillHref: string | null;
};

type EngineMessageCardProps = {
  message: ConsoleMessage;
  dismissed: boolean;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
  // The go-to-date button renders only when this is provided.
  onGoToDate?: (iso: string) => void;
};

export function EngineMessageCard({
  message: m,
  dismissed,
  onDismiss,
  onRestore,
  onGoToDate,
}: EngineMessageCardProps) {
  const tc = toneColor(m.tone);
  return (
    <div
      className={
        dismissed ? `${engineCard} ${engineCardDismissed}` : engineCard
      }
      style={{
        borderColor: `color-mix(in srgb, ${tc} 60%, transparent)`,
      }}
    >
      {m.drillHref && (
        <Link
          href={m.drillHref}
          className={engineCardLink}
          aria-label={`Open ${m.title}`}
        >
          {m.title}
        </Link>
      )}
      {m.goToDate && onGoToDate && (
        <button
          type="button"
          className={engineGoToBtn}
          onClick={() => onGoToDate(m.goToDate!)}
          aria-label="Go to date in calendar"
          title="Go to date"
        >
          <Locate size={13} strokeWidth={2.2} />
        </button>
      )}
      {dismissed ? (
        <button
          type="button"
          className={engineDismissBtn}
          onClick={() => onRestore(m.id)}
          aria-label="Restore message"
          title="Restore"
        >
          <RotateCcw size={13} strokeWidth={2.2} />
        </button>
      ) : (
        <button
          type="button"
          className={engineDismissBtn}
          onClick={() => onDismiss(m.id)}
          aria-label="Dismiss message"
          title="Dismiss"
        >
          <X size={13} strokeWidth={2.2} />
        </button>
      )}
      <div className={engineCardContent}>
        <div className={engineCardHead}>
          <span className={engineTag} style={{ background: tc }}>
            {m.tag}
          </span>
        </div>
        <div className={engineCardTitle}>{m.title}</div>
        {m.body.length > 1 ? (
          <ul className={engineCardBullets}>
            {m.body.map((point, i) => (
              <li key={i} className={engineCardBullet}>
                {point}
              </li>
            ))}
          </ul>
        ) : (
          <div className={engineCardBody}>{m.body[0]}</div>
        )}
      </div>
    </div>
  );
}
