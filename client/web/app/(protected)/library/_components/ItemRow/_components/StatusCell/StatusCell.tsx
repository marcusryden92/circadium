import { Caption } from "@/components/ui";
import { cellProgressPct } from "../../../../page.css";

export function StatusCell({
  goalProgress,
  label,
}: {
  goalProgress?: number;
  label: string;
}) {
  if (goalProgress != null && goalProgress > 0 && goalProgress < 1) {
    return (
      <Caption className={cellProgressPct}>
        {Math.round(goalProgress * 100)}%
      </Caption>
    );
  }
  return <Caption>{label}</Caption>;
}
