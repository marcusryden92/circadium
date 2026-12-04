"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, useAiAccess } from "@/components/ui";
import { AiMode } from "@/types/prisma";
import {
  wrap,
  panel,
  iconBadge,
  title,
  bodyText,
  errorText,
  noteText,
  optOutRow,
} from "./AssistantGate.css";

// Rendered wherever the assistant UI would be when AI isn't turned on: the
// user opted out (or never decided). Every entry point funnels into this one
// panel instead of being individually disabled.
export function AssistantGate({
  onOptOut,
  optOutLabel = "Skip AI for now",
}: {
  onOptOut?: () => void;
  optOutLabel?: string;
}) {
  const { status, setMode } = useAiAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (status === "ready") return null;

  const handleTurnOn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await setMode(AiMode.MANAGED);
    } catch {
      setError("Couldn't turn the assistant on — try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={wrap}>
      <div className={panel}>
        <span className={iconBadge}>
          <Sparkles size={18} strokeWidth={2.2} />
        </span>
        <h2 className={title}>Turn on the AI assistant</h2>
        <p className={bodyText}>
          The assistant plans goals, weekly schedules, and categories with you.
          Your requests are sent through Circadium to Anthropic, and a daily
          usage limit applies.
        </p>

        <Button variant="glassInk" onClick={handleTurnOn} disabled={busy}>
          {busy ? "Turning on…" : "Turn on the assistant"}
        </Button>
        {error && <span className={errorText}>{error}</span>}
        <span className={noteText}>
          You can turn it off any time under Settings → AI assistant.
        </span>

        {onOptOut && (
          <div className={optOutRow}>
            <Button variant="ghost" size="sm" onClick={onOptOut} disabled={busy}>
              {optOutLabel}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
