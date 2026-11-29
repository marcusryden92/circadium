import { useEffect, useRef } from "react";
import { AppState } from "react-native";

/** Calls back when the app returns from the background. */
export function useForeground(onForeground: () => void) {
  const latest = useRef(onForeground);
  useEffect(() => {
    latest.current = onForeground;
  });

  useEffect(() => {
    // `inactive` (control center, a call banner) never left the foreground.
    let wasInBackground = AppState.currentState === "background";
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "background") wasInBackground = true;
      if (next === "active" && wasInBackground) {
        wasInBackground = false;
        latest.current();
      }
    });
    return () => subscription.remove();
  }, []);
}
