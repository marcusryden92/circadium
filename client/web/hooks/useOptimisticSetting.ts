"use client";

import { useCallback } from "react";
import { useServerAction } from "@/hooks/useServerAction";

type Options<T> = {
  value: T;
  // Writes a value into the store; used for the change and for the rollback.
  apply: (value: T) => void;
  save: (value: T) => Promise<unknown>;
  // Shown in `status` after a save lands; omit to stay silent on success.
  successMessage?: string;
};

/**
 * A setting that is applied to the store at once and then saved: a failed
 * save puts the previous value back and leaves its error in `status`.
 */
export function useOptimisticSetting<T>({
  value,
  apply,
  save,
  successMessage,
}: Options<T>) {
  const saveAndReturn = useCallback(
    async (next: T) => {
      await save(next);
      return next;
    },
    [save],
  );

  const { run, status, isPending, setSuccess, clear } =
    useServerAction(saveAndReturn);

  const change = async (next: T) => {
    if (next === value) return;
    const previous = value;
    apply(next);
    clear();
    const result = await run(next);
    if (result === undefined) {
      apply(previous);
      return;
    }
    if (successMessage) setSuccess(successMessage);
  };

  return { change, status, isPending };
}
