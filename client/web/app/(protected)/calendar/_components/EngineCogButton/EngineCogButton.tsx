"use client";

import { Settings } from "lucide-react";
import clsx from "clsx";
import type { EngineTone } from "@/utils/engineTones";
import { toneColor } from "../EngineConsole";
import { engineCogBtn, engineCogAlertDot } from "./EngineCogButton.css";

interface EngineCogButtonProps {
  // The breakpoint guard class that picks which of the two placements shows.
  className: string;
  isMobile: boolean;
  consoleCollapsed: boolean;
  alertTone: EngineTone | null | undefined;
  onClick: () => void;
}

export function EngineCogButton({
  className,
  isMobile,
  consoleCollapsed,
  alertTone,
  onClick,
}: EngineCogButtonProps) {
  const label =
    consoleCollapsed || isMobile
      ? "Open engine console"
      : "Collapse engine console";
  return (
    <button
      type="button"
      className={clsx(engineCogBtn, className)}
      onClick={onClick}
      aria-pressed={isMobile ? undefined : !consoleCollapsed}
      aria-label={label}
      title={label}
    >
      <Settings size={isMobile ? 18 : 16} strokeWidth={1.8} />
      {alertTone && (
        <span
          className={engineCogAlertDot}
          style={{ background: toneColor(alertTone) }}
        />
      )}
    </button>
  );
}
