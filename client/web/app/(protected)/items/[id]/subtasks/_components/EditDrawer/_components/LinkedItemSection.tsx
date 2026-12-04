import { Link2, Link2Off } from "lucide-react";
import { space, vars } from "@/lib/theme";
import { Button, Caption, FieldStack } from "@/components/ui";
import type { Planner } from "@/types/prisma";
import {
  drawerSection,
  sectionHead,
  sectionHeadLabel,
  sectionHeadRule,
} from "../EditDrawer.css";

interface LinkedItemSectionProps {
  linkedTarget: Planner | undefined;
  onUnlink: () => void;
}

export function LinkedItemSection({
  linkedTarget,
  onUnlink,
}: LinkedItemSectionProps) {
  return (
    <div className={drawerSection}>
      <div className={sectionHead}>
        <span className={sectionHeadLabel}>Connections</span>
        <span className={sectionHeadRule} aria-hidden />
      </div>
      <FieldStack size="sm" label="Linked item">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: space["2"],
          }}
        >
          <Link2
            size={13}
            strokeWidth={2}
            style={{ color: vars.swatches.violet }}
          />
          <span style={{ flex: 1, fontWeight: 500 }}>
            {linkedTarget?.title || "Untitled"}
          </span>
          <Button
            variant="glass"
            size="sm"
            onClick={onUnlink}
            aria-label="Unlink"
            title="Unlink"
          >
            <Link2Off size={12} strokeWidth={2.2} />
          </Button>
        </div>
        <Caption>
          This subtask redirects the schedule into the linked item; its own
          duration and subtasks are ignored.
        </Caption>
        {linkedTarget && !linkedTarget.isReady && (
          <Caption style={{ color: vars.status.warning }}>
            The linked item is not marked ready — its work is silently skipped
            until it is.
          </Caption>
        )}
      </FieldStack>
    </div>
  );
}
