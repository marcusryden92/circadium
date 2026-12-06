import { useEffect, useLayoutEffect, useState } from "react";

type Options = {
  // Reports `transitionsReady` only after the first painted frame, so a
  // restored value does not animate in from its default on mount.
  suppressFirstTransition?: boolean;
  // Layout effects restore the value before first paint; the sidebar reads
  // it in a passive effect instead.
  layout?: boolean;
};

// A boolean persisted to localStorage as "1" / "0". The stored value is read
// after mount (not during render) so server and client markup agree.
export function usePersistedFlag(
  key: string,
  { suppressFirstTransition = false, layout = true }: Options = {},
): [boolean, (next: boolean | ((prev: boolean) => boolean)) => void, boolean] {
  const useStorageEffect = layout ? useLayoutEffect : useEffect;
  const [value, setValue] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [transitionsReady, setTransitionsReady] = useState(false);

  useStorageEffect(() => {
    try {
      if (window.localStorage.getItem(key) === "1") setValue(true);
    } catch {
      // localStorage may be unavailable (private mode, disabled cookies)
    }
    setHydrated(true);
    if (!suppressFirstTransition) return;
    const id = requestAnimationFrame(() => setTransitionsReady(true));
    return () => cancelAnimationFrame(id);
  }, [key, suppressFirstTransition]);

  useStorageEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(key, value ? "1" : "0");
    } catch {
      // localStorage may be unavailable (private mode, quota exceeded)
    }
  }, [key, value, hydrated]);

  return [value, setValue, transitionsReady];
}
