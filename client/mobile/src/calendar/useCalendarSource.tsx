import type { BuildCalendarEventsInput } from "@circadium/shared/calendar-core/model";
import type { BootstrapPayload } from "@circadium/shared/contracts";
import { normalizeWeekStartDay } from "@circadium/shared/domain/weekdays";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  fetchCalendarBootstrap,
  fetchExternalCalendars,
  type ExternalCalendars,
} from "@/api/calendar";
import { useForeground } from "@/calendar/useForeground";
import { useServices } from "@/session/SessionProvider";
import { SessionChangedError } from "@/session/session";

/** What the calendar is drawn from; only the visible range is missing. */
export type CalendarSource = Omit<BuildCalendarEventsInput, "range"> & {
  weekStartDay: number;
};

export type CalendarLoad = {
  /** Whether there is a calendar to draw, however old. */
  ready: boolean;
  loading: boolean;
  /** The latest attempt failed; earlier data stays. */
  failed: boolean;
  /** The same for the imported calendars, which never hold the rest back. */
  externalFailed: boolean;
  refetch: () => void;
};

type CalendarData = {
  bootstrap: BootstrapPayload | null;
  external: ExternalCalendars | null;
  load: CalendarLoad;
};

const CalendarDataContext = createContext<CalendarData | null>(null);

/**
 * The signed-in account's calendar, in memory only. It lives as long as the
 * signed-in screens, which remount when the account changes.
 */
export function CalendarDataProvider({ children }: { children: ReactNode }) {
  const { apiRequest } = useServices();
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [external, setExternal] = useState<ExternalCalendars | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [externalFailed, setExternalFailed] = useState(false);
  const current = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;

    // Held values are replaced whole, whatever their dataVersion says:
    // imported events change without moving it.
    async function read<T>(
      request: Promise<T>,
      setValue: (value: T) => void,
      setFailure: (failed: boolean) => void,
    ) {
      try {
        const value = await request;
        if (signal.aborted) return;
        setValue(value);
        setFailure(false);
      } catch (error) {
        if (signal.aborted || error instanceof SessionChangedError) return;
        setFailure(true);
      }
    }

    await Promise.all([
      read(fetchCalendarBootstrap(apiRequest, signal), setBootstrap, setFailed),
      read(
        fetchExternalCalendars(apiRequest, signal),
        setExternal,
        setExternalFailed,
      ),
    ]);
    if (!signal.aborted) setLoading(false);
  }, [apiRequest]);

  useEffect(() => {
    void load();
    return () => current.current?.abort();
  }, [load]);

  const refetch = useCallback(() => {
    setLoading(true);
    void load();
  }, [load]);
  useForeground(refetch);

  const value = useMemo<CalendarData>(
    () => ({
      bootstrap,
      external,
      load: {
        ready: bootstrap !== null,
        loading,
        failed,
        externalFailed,
        refetch,
      },
    }),
    [bootstrap, external, loading, failed, externalFailed, refetch],
  );
  return <CalendarDataContext value={value}>{children}</CalendarDataContext>;
}

function useCalendarData(): CalendarData {
  const data = useContext(CalendarDataContext);
  if (!data) throw new Error("CalendarDataProvider is missing.");
  return data;
}

export function useCalendarLoad(): CalendarLoad {
  return useCalendarData().load;
}

/** The same object until new data arrives. Only once `ready`. */
export function useCalendarSource(): CalendarSource {
  const { bootstrap, external } = useCalendarData();
  if (!bootstrap) throw new Error("The calendar has not loaded.");
  return useMemo(
    () => ({
      calendar: bootstrap.calendar,
      templates: bootstrap.template,
      categories: bootstrap.categories,
      categoryEvents: bootstrap.categoryEvents,
      travelEvents: bootstrap.travelEvents,
      locations: bootstrap.locations,
      externalEvents: external?.events,
      externalSources: external?.sources,
      weekStartDay: normalizeWeekStartDay(
        bootstrap.schedulingPreferences.weekStartDay,
      ),
    }),
    [bootstrap, external],
  );
}
