"use client";

import type { ServerActionStatus } from "@/hooks/useServerAction";
import { modalErrorText } from "./ModalErrorText.css";

/**
 * A failed confirm-modal action, shown inside the modal: the card's own
 * status line sits behind the overlay while the modal is open.
 */
export function ModalErrorText({ status }: { status: ServerActionStatus }) {
  if (status?.tone !== "error") return null;
  return (
    <span className={modalErrorText} aria-live="polite">
      {status.text}
    </span>
  );
}
