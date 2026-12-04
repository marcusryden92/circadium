import { Caption, Combobox, FieldStack } from "@/components/ui";
import type { SubtaskEditor } from "../_hooks/useSubtaskEditor";
import {
  drawerSection,
  sectionHead,
  sectionHeadLabel,
  sectionHeadRule,
} from "../EditDrawer.css";

export function ConnectionsSection({ editor }: { editor: SubtaskEditor }) {
  return (
    <div className={drawerSection}>
      <div className={sectionHead}>
        <span className={sectionHeadLabel}>Connections</span>
        <span className={sectionHeadRule} aria-hidden />
      </div>

      <FieldStack size="sm" label="Link external item">
        <Combobox
          value={null}
          options={editor.linkTargets.options}
          onChange={editor.setLinkedItem}
          placeholder="Link a goal or task…"
          ariaLabel="Link external item"
        />
        <Caption>
          Splice another goal or task&apos;s work into this position in the
          sequence.
        </Caption>
      </FieldStack>
    </div>
  );
}
