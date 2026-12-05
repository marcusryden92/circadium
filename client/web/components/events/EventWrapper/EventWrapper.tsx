import React, { ReactNode, useLayoutEffect, useMemo } from "react";
import type { TileEvent } from "@/utils/calendar-rendering/tileEvent";
import { Lock, Pin } from "lucide-react";
import { useAllPlanner } from "@/hooks/useCalendarData";
import { useIsMobile } from "@/hooks/useIsMobile";
import { timeFromDate } from "@circadium/shared/calendar-core/timeWindow";
import { plannerIdFromEventId } from "@circadium/shared/domain/planRecurrence";
import { plannerHasAllowedTimes } from "@circadium/shared/domain/allowedTimes";
import { handleDoubleClick } from "@/utils/calendarEventHandlers";
import { colorMixAlpha } from "@/lib/theme";
import { computeTemplateBorder } from "@/utils/colorUtils";
import { getEventTier } from "@circadium/shared/calendar-core/eventTier";
import {
  TRESPASS_BORDER_COLOR,
  TRESPASS_BORDER_WIDTH,
} from "../trespassBorderStyles";
import {
  tile,
  textBlock,
  titleRow,
  pin,
  title,
  timeRow,
  timeDash,
} from "./EventWrapper.css";

interface EventExtendedPropsWithTrespassing {
  trespassingStart?: boolean;
  trespassingEnd?: boolean;
  [key: string]: unknown;
}

interface EventWrapperProps {
  event: TileEvent;
  elementRef: React.RefObject<HTMLDivElement | null>;
  elementHeight: number;
  elementWidth: number;
  isCompleted: boolean;
  showPopover: boolean;
  disableInteraction?: boolean;
  setShowPopover: React.Dispatch<React.SetStateAction<boolean>>;
  setElementHeight: React.Dispatch<React.SetStateAction<number>>;
  setElementWidth: React.Dispatch<React.SetStateAction<number>>;
  setOnHover: React.Dispatch<React.SetStateAction<boolean>>;
  setEventRect: React.Dispatch<React.SetStateAction<DOMRect | null>>;
  children?: ReactNode;
}

const COMPLETED_EVENT_COLOR = "#0ebf7e";

const EventWrapper: React.FC<EventWrapperProps> = ({
  event,
  elementRef,
  elementHeight,
  elementWidth,
  isCompleted,
  showPopover,
  disableInteraction = false,
  setShowPopover,
  setElementHeight,
  setElementWidth,
  setOnHover,
  setEventRect,
  children,
}: EventWrapperProps) => {
  // Tiles exist only for rows the engine emitted, which includes the
  // completed history of archived goals, so the row behind a tile is looked
  // up among every row.
  const planner = useAllPlanner();
  const isMobile = useIsMobile();

  // Constraints inherit down the tree, so the lock reflects the whole chain.
  const hasTimeConstraints = useMemo(() => {
    if (event.extendedProps?.eventType === "template") return false;
    let node = planner.find((p) => p.id === plannerIdFromEventId(event.id));
    while (node) {
      if (node.earliestStartDate || plannerHasAllowedTimes(node)) return true;
      const parentId = node.parentId;
      node = parentId ? planner.find((p) => p.id === parentId) : undefined;
    }
    return false;
  }, [planner, event.id, event.extendedProps?.eventType]);

  // The grid resizes the tile without re-rendering this component (column
  // reflow, overlap packing), so the size states must track the element
  // live — a stale height lets the time row render into a tile too short for
  // it and clip mid-glyph.
  useLayoutEffect(() => {
    const element = elementRef.current;
    if (!element) return;
    const measure = () => {
      setElementHeight(element.offsetHeight);
      setElementWidth(element.offsetWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const element = elementRef.current;
    if (element) element.style.zIndex = showPopover ? "30" : "";
  }, [showPopover]);

  if (!event.start || !event.end) return null;

  const startTime = new Date(event.start);
  const endTime = new Date(event.end);

  const extendedProps =
    event.extendedProps as EventExtendedPropsWithTrespassing;
  const trespassingStart = extendedProps?.trespassingStart ?? false;
  const trespassingEnd = extendedProps?.trespassingEnd ?? false;
  const isPlan = extendedProps?.plannerType === "plan";
  const isTemplate = extendedProps?.eventType === "template";
  const tint = isCompleted
    ? COMPLETED_EVENT_COLOR
    : event.backgroundColor;
  const trespassPx = `${TRESPASS_BORDER_WIDTH}px`;

  const tier = getEventTier(elementHeight);
  const showTitle = tier !== "tiny";
  // Time renders on a row BELOW the title so it never crowds it horizontally.
  // Threshold reserves bottom padding so the time never kisses the tile edge —
  // if the tile is shorter than that, drop time entirely.
  const showTime =
    tier === "regular" && elementHeight >= 48 && elementWidth >= 70;
  const showPin = isPlan && tier !== "tiny";
  const glassFill = `color-mix(in srgb, ${tint} ${colorMixAlpha.denseFill}%, transparent)`;

  const border = isTemplate
    ? `2px dashed ${computeTemplateBorder(tint)}`
    : "none";

  return (
    <div
      ref={elementRef}
      className={tile[tier]}
      style={{
        background: glassFill,
        border,
        ...(trespassingStart && {
          borderTop: `${trespassPx} solid ${TRESPASS_BORDER_COLOR}`,
        }),
        ...(trespassingEnd && {
          borderBottom: `${trespassPx} solid ${TRESPASS_BORDER_COLOR}`,
        }),
      }}
      onMouseEnter={() => setOnHover(true)}
      onMouseLeave={() => setOnHover(false)}
      // No hover on touch — a single tap opens the popover (presented as a
      // bottom sheet on mobile). Desktop keeps double-click only. The popover
      // renders in this React tree but portals its DOM to body, so its clicks
      // bubble back here synthetically — the contains() check keeps a tap on
      // the sheet (dismiss, close button) from instantly reopening it.
      onClick={(e) => {
        if (!isMobile || disableInteraction) return;
        if (!elementRef.current?.contains(e.target as Node)) return;
        // A long-press just selected this tile for touch resize; iOS
        // synthesizes a click on release, which would open the bottom sheet
        // over the fresh resize handles. Tapping empty grid deselects, so a
        // normal tap on an unselected tile still opens the sheet.
        if (elementRef.current.closest("[data-tile-selected]")) return;
        handleDoubleClick(e, elementRef, setEventRect, setShowPopover);
      }}
      onDoubleClick={(e) =>
        !disableInteraction &&
        handleDoubleClick(e, elementRef, setEventRect, setShowPopover)
      }
    >
      <div className={textBlock}>
        <div className={titleRow}>
          {showPin && (
            <Pin
              size={tier === "compact" ? 9 : 11}
              strokeWidth={2.2}
              aria-hidden
              className={pin}
            />
          )}
          {showTitle && (
            <span className={title[tier === "compact" ? "compact" : "regular"]}>
              {event.title}
            </span>
          )}
        </div>
        {showTime && (
          <span className={timeRow}>
            {hasTimeConstraints && (
              <Lock
                size={9}
                strokeWidth={2.2}
                aria-label="Has time constraints"
              >
                <title>Scheduling is time-constrained</title>
              </Lock>
            )}
            <span>{timeFromDate(startTime)}</span>
            <span aria-hidden className={timeDash}>
              –
            </span>
            <span>{timeFromDate(endTime)}</span>
          </span>
        )}
      </div>

      {children}
    </div>
  );
};

export default EventWrapper;
