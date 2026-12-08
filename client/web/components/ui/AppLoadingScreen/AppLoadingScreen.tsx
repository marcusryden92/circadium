"use client";

import { useEffect, useState } from "react";
import clsx from "clsx";
import { useIsCalendarLoaded } from "@/hooks/useCalendarData";
import { Loader } from "@/components/ui/Loader";
import { overlay, overlayHidden } from "./AppLoadingScreen.css";

// isLoaded flips true only once the session has resolved (the fetch is gated on
// userId) and the initial calendar snapshot has hydrated Redux, so it is the
// single "everything is loaded" signal for the whole app shell.
export function AppLoadingScreen() {
  const isLoaded = useIsCalendarLoaded();

  // If Redux was retained from a prior navigation, skip straight to gone so
  // there is no flash of the overlay on a warm remount.
  const [phase, setPhase] = useState<"visible" | "fading" | "gone">(() =>
    isLoaded ? "gone" : "visible",
  );

  useEffect(() => {
    if (phase === "visible" && isLoaded) setPhase("fading");
  }, [phase, isLoaded]);

  if (phase === "gone") return null;

  return (
    <div
      className={clsx(overlay, phase === "fading" && overlayHidden)}
      role="status"
      aria-busy="true"
      aria-label="Loading Circadium"
      aria-hidden={phase === "fading"}
      onTransitionEnd={(e) => {
        if (e.propertyName === "opacity" && phase === "fading") {
          setPhase("gone");
        }
      }}
    >
      <Loader size="15vh" aria-hidden />
    </div>
  );
}
