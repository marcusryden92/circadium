"use client";

import { useState } from "react";
import { Button, ConfirmModal, Field, Input, PasswordInput } from "@/components/ui";
import { requestAccountDeletion } from "@/lib/api/auth";
import { useServerAction } from "@/hooks/useServerAction";
import { normalizeEmail } from "@/utils/normalizeEmail";
import { ModalErrorText } from "../ModalErrorText";
import { StatusLine } from "../StatusLine";
import {
  card,
  cardTitle,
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
  return `Confirmation email sent to ${normalizeEmail(values.confirmEmail)}.`;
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
            <Field
              label={`Type your email to confirm${email ? ` (${email})` : ""}`}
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
