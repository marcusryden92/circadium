"use client";

import { useCallback, useState, useTransition } from "react";

import { describeApiError } from "@/lib/api/errorMessage";
import { ensureFreshSession } from "@/lib/session/refresh";

export type ServerActionStatus =
  | { tone: "error" | "success"; text: string }
  | null;

export type RunOptions = {
  successMessage?: string;
};

/**
 * Wraps an async mutation with a transition, a try/catch and a status line.
 * Callers get `run`, which triggers the work and resolves with its result
 * (undefined when it threw), a `status` for inline feedback, and `isPending`
 * for disabled-button states. A throw is shown as `describeApiError`'s
 * sentence, so no caller words an API failure itself.
 */
export function useServerAction<Args extends unknown[], R = unknown>(
  action: (...args: Args) => Promise<R>,
) {
  const [isPending, startTransition] = useTransition();
  const [status, setStatus] = useState<ServerActionStatus>(null);

  const run = useCallback(
    (...args: Args) => {
      return new Promise<R | undefined>((resolve) => {
        startTransition(async () => {
          try {
            // A server action cannot refresh the access cookie itself, and a
            // tab just woken from sleep may not have caught up yet.
            await ensureFreshSession();
            const result = await action(...args);
            resolve(result);
          } catch (err) {
            setStatus({ tone: "error", text: describeApiError(err) });
            resolve(undefined);
          }
        });
      });
    },
    [action],
  );

  /**
   * For an action that resolves with the sentence to show when it succeeds:
   * runs it, shows that sentence, and resolves whether it succeeded.
   */
  const runReporting = useCallback(
    async (...args: Args): Promise<boolean> => {
      const result = await run(...args);
      if (typeof result !== "string") return false;
      setStatus({ tone: "success", text: result });
      return true;
    },
    [run],
  );

  const setSuccess = useCallback((text: string) => {
    setStatus({ tone: "success", text });
  }, []);

  const setError = useCallback((text: string) => {
    setStatus({ tone: "error", text });
  }, []);

  const clear = useCallback(() => setStatus(null), []);

  return { run, runReporting, status, isPending, setSuccess, setError, clear };
}
