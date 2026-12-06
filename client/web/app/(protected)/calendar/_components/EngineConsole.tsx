"use client";

import { useState } from "react";
import {
  EngineMessageCard,
  type ConsoleMessage,
} from "@/components/engine/EngineMessageCard/EngineMessageCard";
import { EngineControls } from "./EngineControls";
import { formatLastRun } from "@/utils/timeFormatting";
import {
  engineHeader,
  engineLastRun,
  engineSummary,
  engineList,
  engineDismissedToggle,
} from "../page.css";

type EngineConsoleProps = {
  messages: ConsoleMessage[];
  dismissedMessages: ConsoleMessage[];
  lastEngineRunAt: string | null;
  failCount: number;
  warnCount: number;
  placedCount: number;
  onDismiss: (id: string) => void;
  onRestore: (id: string) => void;
  onGoToDate: (iso: string) => void;
};

// Header + message list + tuning controls, container-agnostic: rendered
// inside the docked engine column on desktop and the mobile bottom sheet.
export function EngineConsole({
  messages,
  dismissedMessages,
  lastEngineRunAt,
  failCount,
  warnCount,
  placedCount,
  onDismiss,
  onRestore,
  onGoToDate,
}: EngineConsoleProps) {
  const [showDismissed, setShowDismissed] = useState(false);

  const renderCard = (m: ConsoleMessage, dismissed: boolean) => (
    <EngineMessageCard
      key={m.id}
      message={m}
      dismissed={dismissed}
      onDismiss={onDismiss}
      onRestore={onRestore}
      onGoToDate={onGoToDate}
    />
  );

  return (
    <>
      <div className={engineHeader}>
        <span className={engineLastRun}>
          last run · {formatLastRun(lastEngineRunAt)}
        </span>
        <div className={engineSummary}>
          {failCount} fail · {warnCount} warn · {placedCount} placed
        </div>
      </div>

      <div className={engineList}>
        {messages.map((m) => renderCard(m, false))}
        {dismissedMessages.length > 0 && (
          <button
            type="button"
            className={engineDismissedToggle}
            onClick={() => setShowDismissed((v) => !v)}
            aria-expanded={showDismissed}
          >
            {showDismissed
              ? "Hide dismissed"
              : `Show dismissed (${dismissedMessages.length})`}
          </button>
        )}
        {showDismissed && dismissedMessages.map((m) => renderCard(m, true))}
      </div>

      <EngineControls />
    </>
  );
}
