import { Button } from "@/components/ui";
import type { RemindOffset } from "@circadium/shared/domain/plannerPromptAnswers";
import type { LifecycleBarModel } from "../../_data/types";
import {
  bar,
  barText,
  barActions,
  primaryButton,
  quietLink,
} from "./LifecycleBar.css";

type Props = {
  model: LifecycleBarModel;
  onCatchUp: () => void;
  onPark: (plannerId: string) => void;
  onKeepActive: (plannerId: string) => void;
  onStopAsking: (plannerId: string) => void;
  onResume: (plannerId: string) => void;
  onRemindLater: (plannerId: string, offset: RemindOffset) => void;
};

function QuietLink({
  onClick,
  children,
}: {
  onClick: () => void;
  children: string;
}) {
  return (
    <button type="button" className={quietLink} onClick={onClick}>
      {children}
    </button>
  );
}

export function LifecycleBar({
  model,
  onCatchUp,
  onPark,
  onKeepActive,
  onStopAsking,
  onResume,
  onRemindLater,
}: Props) {
  return (
    <div className={bar} role="status">
      <p className={barText}>{model.text}</p>
      <div className={barActions}>
        {model.kind === "catchUp" && (
          <Button size="sm" className={primaryButton} onClick={onCatchUp}>
            Catch up
          </Button>
        )}

        {model.kind === "park" && (
          <>
            <Button
              size="sm"
              className={primaryButton}
              onClick={() => onPark(model.plannerId)}
            >
              Park
            </Button>
            <QuietLink onClick={() => onKeepActive(model.plannerId)}>
              No
            </QuietLink>
            <QuietLink onClick={() => onStopAsking(model.plannerId)}>
              Don&apos;t ask again
            </QuietLink>
          </>
        )}

        {model.kind === "pausedReminder" && (
          <>
            <Button
              size="sm"
              className={primaryButton}
              onClick={() => onResume(model.plannerId)}
            >
              Resume
            </Button>
            <QuietLink onClick={() => onRemindLater(model.plannerId, "week")}>
              Next week
            </QuietLink>
            <QuietLink onClick={() => onRemindLater(model.plannerId, "month")}>
              Next month
            </QuietLink>
            <QuietLink onClick={() => onPark(model.plannerId)}>
              Park it
            </QuietLink>
          </>
        )}
      </div>
    </div>
  );
}
