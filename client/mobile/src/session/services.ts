import { apiUrl } from "@/api/baseUrl";
import { createApiRequest, type ApiRequest } from "@/api/client";
import { createSend, type Send } from "@/api/transport";
import { createSession, type Session } from "@/session/session";
import { createSecureSessionStorage } from "@/session/storage";

export type Services = {
  apiUrl: string;
  /** Public endpoints only; everything else goes through apiRequest. */
  send: Send;
  session: Session;
  apiRequest: ApiRequest;
};

/** Throws when there is no API address; the app cannot start without one. */
export function createServices(): Services {
  const baseUrl = apiUrl();
  const send = createSend({
    baseUrl,
    fetch: (input, init) => fetch(input, init),
  });
  const session = createSession({
    send,
    storage: createSecureSessionStorage(baseUrl),
    now: () => Date.now(),
    warn: (message) => console.warn(message),
  });
  return {
    apiUrl: baseUrl,
    send,
    session,
    apiRequest: createApiRequest({ send, session }),
  };
}
