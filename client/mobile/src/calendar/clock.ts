import { addDays, startOfDay } from "date-fns";
import { useCallback, useEffect, useState } from "react";
import { useForeground } from "@/calendar/useForeground";

const NOW_TICK_MS = 60_000;
// Timers may fire a little early; landing before midnight would change nothing.
const MIDNIGHT_MARGIN_MS = 1_000;

/** The current time, a minute at a time. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), NOW_TICK_MS);
    return () => clearInterval(timer);
  }, []);
  useForeground(() => setNow(new Date()));
  return now;
}

/** Today's midnight. Changes when the day does, and when the zone does. */
export function useToday(): Date {
  const [today, setToday] = useState(() => startOfDay(new Date()));
  const update = useCallback(() => {
    const next = startOfDay(new Date());
    setToday((held) => (held.getTime() === next.getTime() ? held : next));
  }, []);

  useEffect(() => {
    const now = new Date();
    const midnight = addDays(startOfDay(now), 1);
    const timer = setTimeout(
      update,
      midnight.getTime() - now.getTime() + MIDNIGHT_MARGIN_MS,
    );
    return () => clearTimeout(timer);
  }, [today, update]);
  useForeground(update);
  return today;
}

// Both seasons and both switching weeks, so zones that happen to agree today
// still read as different.
const ZONE_SAMPLES = [
  Date.UTC(2026, 0, 15),
  Date.UTC(2026, 2, 20),
  Date.UTC(2026, 6, 15),
  Date.UTC(2026, 9, 28),
];

export function zoneFingerprint(): string {
  return ZONE_SAMPLES.map((time) => new Date(time).getTimezoneOffset()).join();
}

/** A different string once the phone is in a zone with other offsets. */
export function useZone(): string {
  const [zone, setZone] = useState(zoneFingerprint);
  useForeground(() => setZone(zoneFingerprint()));
  return zone;
}
