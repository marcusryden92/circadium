"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, ConfirmModal, useAiAccess } from "@/components/ui";
import { AiMode } from "@/types/prisma";
import { AIDraftModal } from "@/components/draft/AIDraftModal";
import { StepFrame } from "../_components/StepFrame";
import { aiPending, aiWorkspace, footerActions } from "../onboarding.css";

type AssistantState = {
  hasChanges: boolean;
  isStreaming: boolean;
  save: () => void;
};

type LeaveKind = "back" | "skip";

// Embedded mode never closes through onClose (it finishes via onSaved / goes
// Back via the footer), but the modal folds onClose into handleSave's deps —
// an inline arrow here would churn handleSave every render and loop the
// onStateChange effect. A stable reference keeps that report loop-free.
const noopClose = () => {};

type OnboardingAIStepProps = {
  stepIndex: number;
  totalSteps: number;
  onBack: () => void;
  // Advances past the step: after the assistant's proposals are saved, or
  // straight away when there is nothing to save.
  onContinue: () => void;
  // The persisted conversation id from a previous visit to this step, so a
  // refresh mid-interview resumes the same chat; null starts fresh. Reported
  // back (or cleared on an explicit discard) via onConversationIdChange.
  resumeConversationId: string | null;
  onConversationIdChange: (id: string | null) => void;
  // The assistant can't help right now (turning it on failed, or a turn
  // failed before anything was drafted); the flow switches to its preset
  // roles path so setup can still finish.
  onUnavailable: () => void;
};

export function OnboardingAIStep({
  stepIndex,
  totalSteps,
  onBack,
  onContinue,
  resumeConversationId,
  onConversationIdChange,
  onUnavailable,
}: OnboardingAIStepProps) {
  const { status: aiStatus, setMode } = useAiAccess();
  const ready = aiStatus === "ready";
  const [assistant, setAssistant] = useState<AssistantState>({
    hasChanges: false,
    isStreaming: false,
    save: () => {},
  });
  // Read by the turn-error handler, which the modal captures per send; state
  // would be stale by the time a turn fails.
  const hasChangesRef = useRef(false);
  const [pendingLeave, setPendingLeave] = useState<LeaveKind | null>(null);

  // The assistant is part of setup, not an opt-in: an account that hasn't
  // turned it on is switched to MANAGED here without asking. The modal only
  // mounts once that lands, which also holds the auto-kickoff until then.
  const enableRequested = useRef(false);
  useEffect(() => {
    if (ready || enableRequested.current) return;
    enableRequested.current = true;
    setMode(AiMode.MANAGED).catch(() => onUnavailable());
  }, [ready, setMode, onUnavailable]);

  const handleStateChange = useCallback((state: AssistantState) => {
    hasChangesRef.current = state.hasChanges;
    setAssistant(state);
  }, []);

  // A failed turn with nothing drafted (daily budget spent, Anthropic
  // unreachable) hands over to the preset roles. With proposals on screen
  // the user keeps them: they can still save, or retry in the chat.
  const handleTurnError = useCallback(() => {
    if (!hasChangesRef.current) onUnavailable();
  }, [onUnavailable]);

  // Save & continue applies the proposals, which calls onSaved = onContinue;
  // with nothing proposed it just moves on.
  const handleContinue = () => {
    if (assistant.hasChanges) {
      assistant.save();
      return;
    }
    onContinue();
  };

  const leave = (kind: LeaveKind) => {
    if (kind === "back") onBack();
    else onContinue();
  };

  // Leaving this step unmounts the assistant, which discards unsaved
  // proposals and the conversation — confirm instead of losing them silently.
  const requestLeave = (kind: LeaveKind) => {
    if (assistant.hasChanges) setPendingLeave(kind);
    else leave(kind);
  };

  return (
    <StepFrame
      stepIndex={stepIndex}
      totalSteps={totalSteps}
      wide
      title="Let's sort it out together"
      subtitle="The assistant shapes what you wrote into roles, tasks, and goals. Ask for any change in the chat, then save to keep it."
      onSkip={() => requestLeave("skip")}
      skipDisabled={assistant.isStreaming}
      footer={
        <>
          <Button
            variant="glass"
            onClick={() => requestLeave("back")}
            disabled={assistant.isStreaming}
          >
            Back
          </Button>
          <div className={footerActions}>
            <Button
              variant="glassInk"
              onClick={handleContinue}
              disabled={assistant.isStreaming}
            >
              <Sparkles size={15} strokeWidth={2.2} />
              {assistant.hasChanges ? "Save & continue" : "Continue"}
            </Button>
          </div>
        </>
      }
    >
      <div className={aiWorkspace}>
        {ready ? (
          <AIDraftModal
            embedded
            open
            onClose={noopClose}
            focus={null}
            intent="onboarding"
            onSaved={onContinue}
            onStateChange={handleStateChange}
            resumeConversationId={resumeConversationId}
            onConversationIdChange={onConversationIdChange}
            onTurnError={handleTurnError}
          />
        ) : (
          <span className={aiPending}>Starting the assistant…</span>
        )}
      </div>

      <ConfirmModal
        open={pendingLeave !== null}
        title="Discard the draft?"
        body={
          pendingLeave === "skip"
            ? "Skipping closes the assistant and discards its unsaved proposals and this conversation."
            : "Going back closes the assistant and discards its unsaved proposals and this conversation."
        }
        confirmLabel={
          pendingLeave === "skip" ? "Discard and skip" : "Discard and go back"
        }
        cancelLabel="Stay here"
        tone="danger"
        onCancel={() => setPendingLeave(null)}
        onConfirm={() => {
          const kind = pendingLeave;
          setPendingLeave(null);
          // The dialog promises the conversation is discarded — drop the
          // stored id so returning to this step starts a fresh interview.
          onConversationIdChange(null);
          if (kind) leave(kind);
        }}
      />
    </StepFrame>
  );
}
