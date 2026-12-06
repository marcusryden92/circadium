"use client";

import { ConfirmModal } from "@/components/ui";
import { joinWithAnd } from "@/utils/joinList";
import type { PermanentDeleteManifest } from "../../_lib/permanentDeleteManifest";
import { body, section, sectionHead, list } from "./PermanentDeleteModal.css";

function Section({ title, lines }: { title: string; lines: string[] }) {
  if (lines.length === 0) return null;
  return (
    <div className={section}>
      <div className={sectionHead}>{title}</div>
      <ul className={list}>
        {lines.map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

// The one confirm of the item lifecycle: everything Delete permanently is
// about to change, item by item, computed before anything is written.
export function PermanentDeleteModal({
  manifest,
  onCancel,
  onConfirm,
}: {
  manifest: PermanentDeleteManifest | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const count = manifest?.items.length ?? 0;
  const title =
    count === 1
      ? `Delete ${manifest!.items[0]} permanently?`
      : `Delete ${count} items permanently?`;

  return (
    <ConfirmModal
      open={manifest !== null}
      title={title}
      body={
        manifest && (
          <div className={body}>
            <div>
              {count === 1
                ? `${manifest.items[0]} and everything under it will be deleted for good. It cannot be restored from Trash.`
                : `${joinWithAnd(manifest.items)} and everything under them will be deleted for good. They cannot be restored from Trash.`}
            </div>
            {manifest.alsoDeleted.length > 0 && (
              <div>
                Also deleted, as they sit inside: {joinWithAnd(manifest.alsoDeleted)}.
              </div>
            )}
            <Section
              title="Order kept by a new dependency"
              lines={manifest.repointed}
            />
            <Section
              title="Dependencies removed without a replacement"
              lines={manifest.refused}
            />
            <Section
              title="Dependencies removed with the deleted items"
              lines={manifest.removed}
            />
            <Section title="Queue places given up" lines={manifest.queuePlaces} />
            <Section title="Detour links cleared" lines={manifest.clearedLinks} />
          </div>
        )
      }
      confirmLabel="Delete permanently"
      cancelLabel="Cancel"
      tone="danger"
      confirmDisabled={count === 0}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
