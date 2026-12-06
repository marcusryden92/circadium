"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { useCalendarEvents } from "@/hooks/useCalendarData";
import { usePlannerView } from "@/hooks/usePlannerView";
import { getTaskTreeIds } from "@circadium/shared/domain/goalPageHandlers";
import { bucketEventsByDay, eventsForItem } from "@/utils/calendarUtils";
import { dateTimeService } from "@circadium/shared/engine/utils/dateTimeService";
import { plannerHasFlexibleRecurrence } from "@circadium/shared/domain/planRecurrence";
import { formatDurationCompact, relativeDayLabel } from "@/utils/timeFormatting";
import { pluralize } from "@/utils/pluralize";
import { Button } from "@/components/ui";
import { useItem } from "../_components/ItemContext";
import { RecurringInstances } from "../_components/RecurringCompletion";
import { notScheduledNote } from "../_utils/itemLifecycle";
import type { SimpleEvent } from "@/types/prisma";
import {
  root,
  sectionLabel,
  dayGroup,
  dayHeader,
  dayHeaderDate,
  dayHeaderRelative,
  eventRow,
  eventTime,
  eventTitle,
  eventDuration,
  emptyState,
} from "./page.css";

export default function ItemSchedulePage() {
  const { item } = useItem();
  const calendar = useCalendarEvents();
  const planner = usePlannerView();
  const [showPast, setShowPast] = useState(false);

  const itemEvents = useMemo(
    () => eventsForItem(calendar, planner, item),
    [calendar, planner, item],
  );

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const upcoming: SimpleEvent[] = [];
    const past: SimpleEvent[] = [];
    for (const e of itemEvents) {
      if (new Date(e.end).getTime() >= now) upcoming.push(e);
      else past.push(e);
    }
    return { upcoming, past };
  }, [itemEvents]);

  const upcomingBuckets = useMemo(
    () => bucketEventsByDay(upcoming),
    [upcoming],
  );
  const pastBuckets = useMemo(
    () => bucketEventsByDay([...past].reverse()),
    [past],
  );

  const isGoalWithSubtasks = useMemo(
    () =>
      item.plannerType === "goal" &&
      getTaskTreeIds(planner, item.id).length > 1,
    [planner, item.id, item.plannerType],
  );

  // A flexibly recurring task/goal has no single scheduled block — it recurs
  // per period. Its schedule surface is the per-period instance list (status +
  // completion), not the raw event stream.
  const isRecurring = plannerHasFlexibleRecurrence(item);

  const renderBucket = (bucket: { dayKey: string; date: Date; events: SimpleEvent[] }) => {
    const rel = relativeDayLabel(bucket.date);
    return (
      <div key={bucket.dayKey} className={dayGroup}>
        <div className={dayHeader}>
          <span className={dayHeaderDate}>
            {format(bucket.date, "EEE, MMM d")}
          </span>
          {rel && <span className={dayHeaderRelative}>{rel}</span>}
        </div>
        {bucket.events.map((e) => (
          <div key={e.id} className={eventRow}>
            <span className={eventTime}>
              {format(new Date(e.start), "HH:mm")}{" — "}
              {format(new Date(e.end), "HH:mm")}
            </span>
            <span className={eventTitle} title={e.title}>
              {isGoalWithSubtasks ? e.title : item.title}
            </span>
            <span className={eventDuration}>
              {formatDurationCompact(
                dateTimeService.getDuration(e.start, e.end),
              )}
            </span>
          </div>
        ))}
      </div>
    );
  };

  // A set-aside item has nothing on the calendar, and none of its periods
  // counts while it is set aside, so the tab says so instead of listing
  // periods to check off.
  const setAsideNote = notScheduledNote(item);
  if (setAsideNote) {
    return (
      <div className={root}>
        <section>
          <div className={sectionLabel}>Upcoming</div>
          <div className={emptyState}>{setAsideNote}</div>
        </section>
      </div>
    );
  }

  if (isRecurring) {
    return (
      <div className={root}>
        <section>
          <div className={sectionLabel}>Instances</div>
          <RecurringInstances item={item} />
        </section>
      </div>
    );
  }

  return (
    <div className={root}>
      <section>
        <div className={sectionLabel}>Upcoming</div>
        {upcomingBuckets.length === 0 ? (
          <div className={emptyState}>Not scheduled yet.</div>
        ) : (
          upcomingBuckets.map(renderBucket)
        )}
      </section>

      {past.length > 0 && (
        <section>
          <div className={sectionLabel}>Past</div>
          {showPast ? (
            pastBuckets.map(renderBucket)
          ) : (
            <Button
              variant="outlined"
              size="sm"
              onClick={() => setShowPast(true)}
            >
              Show {past.length} past {pluralize(past.length, "event")}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
