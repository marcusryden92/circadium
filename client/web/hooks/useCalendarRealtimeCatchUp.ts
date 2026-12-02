"use client";

import { useEffect, useRef } from "react";
import { createRealtimeClient } from "@circadium/shared/sync/realtimeClient";
import type { BootstrapPayload } from "@circadium/shared/contracts";
import { fetchCalendarBootstrap } from "@/lib/api/calendar";
import {
  calendarRealtimeEnabled,
  calendarRealtimeUrl,
} from "@/lib/calendarRealtime";

interface RealtimeCatchUpOptions {
  userId: string | undefined;
  // The sync baselines are seeded, so there is a known version to compare a
  // pushed one against.
  isInitialized: boolean;
  // Snapshot impersonation: never open the channel.
  disabled: boolean;
  // Must be referentially stable; a new identity reconnects the socket.
  getDataVersion: () => number;
  adoptFreshServerState: (fresh: BootstrapPayload) => void;
}

// Realtime catch-up: when another session commits, the Java API pushes the new
// dataVersion over a WebSocket, and a tab that's behind fetches the fresh
// snapshot and adopts it — the same wholesale path a stale sync takes.
// Correctness never depends on the socket: the HTTP sync loop is unchanged, so
// a dropped or disabled channel just means a passive tab updates on its next
// edit instead of instantly.
export function useCalendarRealtimeCatchUp({
  userId,
  isInitialized,
  disabled,
  getDataVersion,
  adoptFreshServerState,
}: RealtimeCatchUpOptions) {
  // Live flag for the client's debounced behind-check, which would otherwise
  // close over the value from the render that opened the socket.
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;

  useEffect(() => {
    if (disabled || !isInitialized || !userId) return;
    if (!calendarRealtimeEnabled()) return;
    const url = calendarRealtimeUrl();

    const client = createRealtimeClient({
      connect: ({ onOpen, onMessage, onClose }) => {
        // The access cookie rides the handshake automatically (same-site), so
        // no token is handled in script, as everywhere else.
        const socket = new WebSocket(url);
        socket.onopen = () => onOpen();
        socket.onmessage = (event) => onMessage(String(event.data));
        socket.onclose = () => onClose();
        // An error is always followed by close; let close drive the reconnect.
        socket.onerror = () => {};
        return {
          send: (data) => socket.send(data),
          close: () => socket.close(),
        };
      },
      getDataVersion,
      isDisabled: () => disabledRef.current,
      onBehind: () => {
        void (async () => {
          try {
            adoptFreshServerState(await fetchCalendarBootstrap());
          } catch (error) {
            console.warn(
              "Realtime catch-up fetch failed; the next signal or edit retries",
              error,
            );
          }
        })();
      },
    });
    client.start();

    return () => client.dispose();
  }, [disabled, isInitialized, userId, getDataVersion, adoptFreshServerState]);
}
