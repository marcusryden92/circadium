"use client";

import { ReactNode, useRef } from "react";
import { Provider } from "react-redux";
import { makeStore, type AppStore } from "@circadium/shared/state/store";
// Side effect: injects the web worker factory into the shared engine client so
// off-main-thread regen is available before any store-dispatched engine run.
import "@/lib/engineWorker";

export default function StoreProvider({ children }: { children: ReactNode }) {
  // One store per mount.
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore();
  }
  return <Provider store={storeRef.current}>{children}</Provider>;
}
