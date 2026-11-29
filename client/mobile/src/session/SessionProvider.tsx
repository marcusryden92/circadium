import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { createServices, type Services } from "@/session/services";
import type { SessionState } from "@/session/session";

const ServicesContext = createContext<Services | null>(null);

// One per app process: a second session would hold the same refresh token and
// present it twice. Remounting the provider must not make another.
let appServices: Services | undefined;

export function SessionProvider({
  children,
  services: provided,
}: {
  children: ReactNode;
  services?: Services;
}) {
  const [services] = useState(
    () => provided ?? (appServices ??= createServices()),
  );
  const { session } = services;

  useEffect(() => {
    void session.restore();
    // `inactive` (control center, a call banner) does not suspend the app.
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") session.onForeground();
      if (next === "background") session.onBackground();
    });
    return () => subscription.remove();
  }, [session]);

  return <ServicesContext value={services}>{children}</ServicesContext>;
}

export function useServices(): Services {
  const services = useContext(ServicesContext);
  if (!services) throw new Error("SessionProvider is missing.");
  return services;
}

export function useSessionState(): SessionState {
  const { session } = useServices();
  return useSyncExternalStore(session.subscribe, session.getState);
}
