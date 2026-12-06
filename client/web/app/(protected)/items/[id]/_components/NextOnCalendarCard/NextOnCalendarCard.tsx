"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Caption } from "@/components/ui";
import { useCalendarEvents } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import { eventsForItem } from "@/utils/calendarUtils";
import { formatDurationCompact } from "@/utils/timeFormatting";
import { useItem } from "../ItemContext";
import { notScheduledNote } from "../../_utils/itemLifecycle";
import {
  card,
  cardSectionTitle,
  cardLink,
} from "../SideCard/SideCard.css";
import {
  nextCardHeaderRow,
  nextCardTitle,
  nextCardSub,
  nextCardBody,
} from "./NextOnCalendarCard.css";

export function NextOnCalendarCard() {
  const { item } = useItem();
  const calendar = useCalendarEvents();
  const planner = usePlannerView();

  const next = useMemo(
    () =>
      eventsForItem(calendar, planner, item, { startsAtOrAfter: Date.now() })[0],
    [calendar, planner, item],
  );

  return (
    <div className={card}>
      <div className={nextCardHeaderRow}>
        <span className={cardSectionTitle}>Next on calendar</span>
        <Link href="/calendar" className={cardLink}>
          View calendar →
        </Link>
      </div>
      <div className={nextCardBody}>
        {next ? (
          <>
            <div className={nextCardTitle}>
              {format(new Date(next.start), "EEE")} ·{" "}
              {format(new Date(next.start), "HH:mm")}
            </div>
            <div className={nextCardSub}>
              {next.title} ·{" "}
              {formatDurationCompact(
                dateTimeService.getDuration(next.start, next.end),
              )}
            </div>
          </>
        ) : (
          <Caption>{notScheduledNote(item) ?? "Not scheduled yet."}</Caption>
        )}
      </div>
    </div>
  );
}
