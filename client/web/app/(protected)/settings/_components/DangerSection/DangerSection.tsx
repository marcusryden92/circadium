"use client";

import { useState } from "react";
import {
  Button,
  ConfirmModal,
  Field,
  Input,
  PasswordInput,
  StatusLine,
} from "@/components/ui";
import { SPAM_HINT } from "@/components/auth/spamHint";
import { requestAccountDeletion } from "@/lib/api/auth";
import { useServerAction } from "@/hooks/useServerAction";
import { normalizeEmail } from "@/utils/normalizeEmail";
import { ModalErrorText } from "../ModalErrorText";
import {
  isPrivateRelayEmail,
  PRIVATE_RELAY_NOTE,
} from "../../_utils/accountEmail";
import {
  card,
  cardTitle,
  copyAddress,
  copyRow,
  dangerNote,
  footerRow,
  modalColumn,
  modalText,
} from "../../page.css";

/** Step one of two: Java emails a link, and only that link deletes. */
async function sendDeletionEmail(values: {
  confirmEmail: string;
  password?: string;
}): Promise<string> {
  await requestAccountDeletion(values);
  const sentTo = isPrivateRelayEmail(values.confirmEmail)
    ? "Confirmation email sent. Apple forwards it to your inbox."
    : `Confirmation email sent to ${normalizeEmail(values.confirmEmail)}.`;
  return `${sentTo} ${SPAM_HINT}`;
}

/**
 * Typing the address is the deliberate step, so a known address gets no copy
 * button. A Hide My Email address is random and unknown to its owner, so it does.
 */
function RelayAddressCopy({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={modalColumn}>
      <div className={copyRow}>
        <span className={copyAddress}>{email}</span>
        <Button variant="glass" size="sm" onClick={copy}>
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p className={modalText}>{PRIVATE_RELAY_NOTE}</p>
    </div>
  );
}

interface DangerSectionProps {
  user: {
    email?: string;
    isOAuth?: boolean;
  };
}

export function DangerSection({ user }: DangerSectionProps) {
  const [open, setOpen] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const { runReporting, status, isPending, clear } =
    useServerAction(sendDeletionEmail);

  const email = normalizeEmail(user.email ?? "");
  const relay = isPrivateRelayEmail(email);
  const requirePassword = !user.isOAuth;
  const emailMatches = email.length > 0 && normalizeEmail(confirmEmail) === email;
  const canRequest =
    emailMatches && (!requirePassword || password.length > 0) && !isPending;

  const closeModal = () => {
    if (isPending) return;
    setOpen(false);
    setConfirmEmail("");
    setPassword("");
    clear();
  };

  const handleConfirm = async () => {
    if (!canRequest) return;
    clear();
    const sent = await runReporting({
      confirmEmail,
      password: requirePassword ? password : undefined,
    });
    if (!sent) return;
    setOpen(false);
    setConfirmEmail("");
    setPassword("");
  };

  return (
    <div className={card}>
      <span className={cardTitle}>Account deletion</span>
      <div className={dangerNote}>
        This will permanently remove your account and every piece of data tied
        to it — planners, categories, locations, templates, calendar events,
        and travel times. You&apos;ll receive a confirmation email; the account
        is only deleted after you click the link inside.
      </div>
      <div className={footerRow}>
        <StatusLine status={status} />
        <Button
          variant="danger"
          size="sm"
          onClick={() => {
            clear();
            setOpen(true);
          }}
          disabled={isPending}
        >
          Delete account
        </Button>
      </div>

      <ConfirmModal
        open={open}
        title="Send deletion confirmation email?"
        tone="danger"
        confirmLabel={isPending ? "Sending…" : "Send confirmation email"}
        cancelLabel="Cancel"
        confirmDisabled={!canRequest}
        onCancel={closeModal}
        onConfirm={handleConfirm}
        body={
          <div className={modalColumn}>
            <p className={modalText}>
              We&apos;ll email you a link that finalizes the deletion. The link
              expires in 30 minutes. Nothing is deleted until you click it.
            </p>
            {relay && <RelayAddressCopy email={email} />}
            <Field
              label={
                relay
                  ? "Paste the address to confirm"
                  : `Type your email to confirm${email ? ` (${email})` : ""}`
              }
            >
              <Input
                type="email"
                autoComplete="off"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                disabled={isPending}
                placeholder={email || "your@email.com"}
              />
            </Field>
            {requirePassword && (
              <Field label="Password">
                <PasswordInput
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isPending}
                />
              </Field>
            )}
            <ModalErrorText status={status} />
          </div>
        }
      />
    </div>
  );
}
