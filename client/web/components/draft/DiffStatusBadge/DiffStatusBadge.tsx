import type { DiffStatus } from "@circadium/shared/draft/diffDraftTree";
import { statusBadge } from "@/components/draft/JsonTreeView/JsonTreeView.css";
import { statusLabel } from "@/components/draft/diffLabels";

// The new / edit / gone badge of the review pane. An unchanged row has none.
export function DiffStatusBadge({ status }: { status: DiffStatus }) {
  if (status === "unchanged") return null;
  return <span className={statusBadge[status]}>{statusLabel(status)}</span>;
}
