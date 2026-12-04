import type { Planner } from "@/types/prisma";
import type { SubtaskEditor } from "../_hooks/useSubtaskEditor";
import {
  drawerSection,
  sectionHead,
  sectionHeadLabel,
  sectionHeadRule,
  notesInput,
} from "../EditDrawer.css";

export function NotesSection({
  task,
  editor,
}: {
  task: Planner;
  editor: SubtaskEditor;
}) {
  return (
    <div className={drawerSection}>
      <div className={sectionHead}>
        <span className={sectionHeadLabel}>Notes</span>
        <span className={sectionHeadRule} aria-hidden />
      </div>
      <textarea
        className={notesInput}
        value={editor.notesDraft ?? task.notes ?? ""}
        placeholder="Anything worth keeping with this subtask…"
        onChange={(e) => editor.setNotesDraft(e.target.value)}
        onBlur={editor.commitNotes}
        rows={3}
        aria-label="Notes"
      />
    </div>
  );
}
