"use client";

import type { ServerActionStatus } from "@/hooks/useServerAction";
import { placement as placementClass, tone } from "./StatusLine.css";

interface StatusLineProps {
  status: ServerActionStatus;
  /**
   * "footer" fills the rest of a card footer row in label type; "inline"
   * sits beside a button in body type.
   */
  placement?: "footer" | "inline";
}

export function StatusLine({ status, placement = "footer" }: StatusLineProps) {
  if (!status) return null;
  return (
    <span className={`${placementClass[placement]} ${tone[status.tone]}`}>
      {status.text}
    </span>
  );
}
