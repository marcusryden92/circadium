import { ArrowUpFromLine, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import type { Planner } from "@/types/prisma";
import type { SubtaskEditor } from "../_hooks/useSubtaskEditor";
import { drawerFooter, footerActionGroup } from "../EditDrawer.css";

export function DrawerFooter({
  task,
  editor,
}: {
  task: Planner;
  editor: SubtaskEditor;
}) {
  return (
    <div className={drawerFooter}>
      <div className={footerActionGroup}>
        <Button
          variant="glass"
          size="sm"
          onClick={editor.handleDuplicate}
          aria-label="Duplicate subtask"
          title="Duplicate subtask"
        >
          <Copy size={12} strokeWidth={2.2} />
        </Button>
        {task.plannerType !== "plan" && (
          <Button
            variant="glass"
            size="sm"
            onClick={() => editor.setShowPromoteConfirm(true)}
            aria-label="Promote to top level"
            title="Promote to top level"
          >
            <ArrowUpFromLine size={12} strokeWidth={2.2} />
          </Button>
        )}
      </div>
      <Button
        variant="glass"
        size="sm"
        onClick={() => editor.setShowDeleteConfirm(true)}
        aria-label="Delete subtask"
        title="Delete subtask"
      >
        <Trash2 size={12} strokeWidth={2.2} />
      </Button>
    </div>
  );
}
