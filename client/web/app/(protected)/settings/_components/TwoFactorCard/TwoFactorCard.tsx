"use client";

import { useState } from "react";
import { ConfirmModal, Field, PasswordInput } from "@/components/ui";
import { setTwoFactor } from "@/lib/api/auth";
import { useServerAction } from "@/hooks/useServerAction";
import { ModalErrorText } from "../ModalErrorText";
import { StatusLine } from "../StatusLine";
import {
  card,
  cardTitle,
  toggleRow,
  toggleMain,
  toggleHead,
  toggleBody,
  toggleSwitch,
  toggleSwitchOn,
  toggleKnob,
  toggleKnobOn,
  footerRow,
  modalColumn,
  modalText,
} from "../../page.css";

async function saveTwoFactor(values: {
  currentPassword: string;
  enabled: boolean;
}): Promise<string> {
  await setTwoFactor(values);
  return values.enabled
    ? "Two-factor authentication enabled."
    : "Two-factor authentication disabled.";
}

interface TwoFactorCardProps {
  initialEnabled: boolean;
}

/**
 * The switch asks for the current password before it changes anything, so a
 * borrowed session cannot quietly turn the second factor off. Java emails the
 * account about every change.
 */
export function TwoFactorCard({ initialEnabled }: TwoFactorCardProps) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const { runReporting, status, isPending, clear } =
    useServerAction(saveTwoFactor);

  const next = !enabled;

  const close = () => {
    if (isPending) return;
    setConfirming(false);
    setPassword("");
  };

  const confirm = async () => {
    if (password.length === 0) return;
    clear();
    if (!(await runReporting({ currentPassword: password, enabled: next }))) return;
    setEnabled(next);
    setConfirming(false);
    setPassword("");
  };

  return (
    <div className={card}>
      <span className={cardTitle}>Two-factor authentication</span>
      <div className={toggleRow}>
        <div className={toggleMain}>
          <div className={toggleHead}>Email verification on sign-in</div>
          <div className={toggleBody}>
            {enabled
              ? "On — we email a code each time you sign in."
              : "Off — sign-in only requires your password."}
          </div>
        </div>
        <button
          type="button"
          className={`${toggleSwitch} ${enabled ? toggleSwitchOn : ""}`}
          onClick={() => {
            clear();
            setConfirming(true);
          }}
          disabled={isPending}
          aria-pressed={enabled}
          aria-label="Toggle two-factor authentication"
        >
          <span className={`${toggleKnob} ${enabled ? toggleKnobOn : ""}`} />
        </button>
      </div>
      {status && !confirming && (
        <div className={footerRow}>
          <StatusLine status={status} />
        </div>
      )}

      <ConfirmModal
        open={confirming}
        title={next ? "Turn on two-factor sign-in?" : "Turn off two-factor sign-in?"}
        tone={next ? undefined : "danger"}
        confirmLabel={isPending ? "Saving…" : next ? "Turn on" : "Turn off"}
        cancelLabel="Cancel"
        confirmDisabled={password.length === 0 || isPending}
        onCancel={close}
        onConfirm={confirm}
        body={
          <div className={modalColumn}>
            <p className={modalText}>
              {next
                ? "Each sign-in will also need a code we email you."
                : "Signing in will need only your password."}{" "}
              Enter your password to confirm.
            </p>
            <Field label="Password">
              <PasswordInput
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={isPending}
              />
            </Field>
            <ModalErrorText status={status} />
          </div>
        }
      />
    </div>
  );
}
