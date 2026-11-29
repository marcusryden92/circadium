import type { BootstrapPayload } from "@circadium/shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchCalendarBootstrap } from "@/api/calendar";
import { useServices } from "@/session/SessionProvider";

export type CalendarBootstrap = {
  /** The last good answer; stays while a newer one loads or fails. */
  data: BootstrapPayload | null;
  loading: boolean;
  failed: boolean;
  refetch: () => void;
};

/**
 * The signed-in account's calendar, in memory only. It lives as long as the
 * signed-in screens, which remount when the account changes.
 */
export function useCalendarBootstrap(): CalendarBootstrap {
  const { apiRequest } = useServices();
  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const current = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    try {
      const payload = await fetchCalendarBootstrap(
        apiRequest,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setData(payload);
      setFailed(false);
    } catch {
      if (controller.signal.aborted) return;
      setFailed(true);
    }
    setLoading(false);
  }, [apiRequest]);

  useEffect(() => {
    void load();
    return () => current.current?.abort();
  }, [load]);

  const refetch = useCallback(() => {
    setLoading(true);
    void load();
  }, [load]);

  return { data, loading, failed, refetch };
}
