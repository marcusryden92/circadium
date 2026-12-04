import { Check } from "lucide-react";
import { checkbox } from "./CompletionCheckbox.css";

export function CompletionCheckbox({
  completed,
  onToggle,
}: {
  completed: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className={checkbox}
      data-completed={completed}
      onClick={onToggle}
      aria-label={completed ? "Mark incomplete" : "Mark complete"}
    >
      {completed && <Check size={14} strokeWidth={3} />}
    </button>
  );
}
