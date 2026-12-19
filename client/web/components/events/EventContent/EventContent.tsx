import { useRef, useState } from "react";
import { useSelector } from "react-redux";
import { ArrowRight, Check, Trash2 } from "lucide-react";

import { useAllPlanner } from "@/hooks/useCalendarData";
import { useIsMobile } from "@/hooks/useIsMobile";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import type { RootState } from "@circadium/shared/state/store";

import EventPopover from "../EventPopover";
import EventWrapper from "../EventWrapper";
import { RecurrenceScopeModal } from "../RecurrenceScopeModal";
import { useTileCompletion } from "./_hooks/useTileCompletion";
import { useTileEdits } from "./_hooks/useTileEdits";
import { describeEventTile } from "./_utils/describeEventTile";
import { actionGroup, hoverActions, iconButton } from "./EventContent.css";

interface EventContentProps {
  event: TileEvent;
}

const EventContent: React.FC<EventContentProps> = ({ event }) => {
  // Tiles exist only for rows the engine emitted, which includes the
  // completed history of archived goals, so the row behind a tile is looked
  // up among every row.
  const planner = useAllPlanner();
  const completionRows = useSelector(
    (s: RootState) => s.occurrenceCompletions.rows,
  );
  const isMobile = useIsMobile();

  const elementRef = useRef<HTMLDivElement>(null);
  const [elementHeight, setElementHeight] = useState(0);
  const [elementWidth, setElementWidth] = useState(0);
  const [eventRect, setEventRect] = useState<DOMRect | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [showPopover, setShowPopover] = useState(false);

  const tile = describeEventTile(event, planner, completionRows);
  const { isCompleted, toggleCompleted, relogWindow } = useTileCompletion(
    event,
    tile,
  );
  const edits = useTileEdits(event, tile.recurring, () =>
    setShowPopover(false),
  );

  if (!event.start || !event.end) return null;

  const startTime = new Date(event.start);
  const endTime = new Date(event.end);
  const onComplete = () => toggleCompleted({ start: startTime, end: endTime });

  const canPostpone =
    !isCompleted &&
    !tile.isPlanTile &&
    dateTimeService.floorToSeconds(new Date()) >
      dateTimeService.floorToSeconds(startTime);

  const canEditEnd = !isCompleted && tile.timesEditable;
  // Task and goal starts are engine-placed; only plans anchor their own start.
  const canEditStart = canEditEnd && tile.isPlanTile;
  // A completed flexible occurrence has no row times to edit, but the window
  // it was logged at can be moved.
  const onEditStartTime = canEditStart
    ? edits.onEditStartTime
    : relogWindow
      ? (start: Date) => relogWindow({ start, end: endTime })
      : undefined;
  const onEditEndTime = canEditEnd
    ? edits.onEditEndTime
    : relogWindow
      ? (end: Date) => relogWindow({ start: startTime, end })
      : undefined;

  // Touch taps fire an emulated mouseenter, so without the mobile gate these
  // would appear on tap and linger; mobile gets the bottom sheet instead.
  const showHoverActions =
    !isMobile &&
    isHovered &&
    elementHeight > 34 &&
    elementWidth > 90 &&
    !event.extendedProps.isTemplateItem;

  return (
    <EventWrapper
      event={event}
      elementRef={elementRef}
      elementHeight={elementHeight}
      elementWidth={elementWidth}
      setElementHeight={setElementHeight}
      setElementWidth={setElementWidth}
      setOnHover={setIsHovered}
      setEventRect={setEventRect}
      isCompleted={isCompleted}
      showPopover={showPopover}
      setShowPopover={setShowPopover}
    >
      {showHoverActions && (
        <div className={hoverActions}>
          <button
            onClick={edits.onDelete}
            className={iconButton}
            aria-label="Delete"
          >
            <Trash2 size={14} strokeWidth={2} />
          </button>
          <div className={actionGroup}>
            {(tile.isTaskOrGoal || tile.isCheckablePlan) && (
              <button
                onClick={onComplete}
                className={iconButton}
                aria-label={tile.isPlanTile ? "Mark done" : "Complete"}
              >
                <Check size={14} strokeWidth={2.2} />
              </button>
            )}
            {tile.isTaskOrGoal && (
              <button
                disabled={!canPostpone}
                onClick={edits.onPostpone}
                className={iconButton}
                aria-label="Postpone"
              >
                <ArrowRight size={14} strokeWidth={2} />
              </button>
            )}
          </div>
        </div>
      )}

      {showPopover && eventRect && (
        <EventPopover
          event={event}
          eventRect={eventRect}
          startTime={startTime}
          endTime={endTime}
          isCompleted={isCompleted}
          displayPostponeButton={canPostpone}
          onClose={() => setShowPopover(false)}
          onDelete={edits.onDelete}
          onComplete={onComplete}
          onPostpone={edits.onPostpone}
          onEditStartTime={onEditStartTime}
          onEditEndTime={onEditEndTime}
          setShowPopover={setShowPopover}
        />
      )}

      {tile.recurring && edits.scopePrompt && (
        <RecurrenceScopeModal
          open
          mode={edits.scopePrompt.mode}
          planTitle={tile.recurring.plan.title}
          onThisOccurrence={() => edits.resolveScopePrompt("this")}
          onAllOccurrences={() => edits.resolveScopePrompt("every")}
          onCancel={edits.cancelScopePrompt}
        />
      )}
    </EventWrapper>
  );
};

export default EventContent;
