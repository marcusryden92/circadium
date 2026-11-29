import { createApiRequest } from "@/api/client";
import { createSend } from "@/api/transport";
import { createSession, type TokenPair } from "@/session/session";
import type { SessionStorage } from "@/session/storage";

export const BASE_URL = "http://api.test:8080";
export const START = Date.parse("2026-11-29T10:00:00Z");

export type Call = {
  path: string;
  method: string;
  headers: Record<string, string>;
  credentials: string | undefined;
  init: Record<string, unknown>;
  body: Record<string, unknown> | undefined;
};

type Reply = Response | Promise<Response>;
type Handler = (call: Call) => Reply;

export function json(
  status: number,
  body?: unknown,
  headers?: Record<string, string>,
): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers,
  });
}

export function offline(): Promise<Response> {
  return Promise.reject(new TypeError("Network request failed"));
}

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function accessTokenFor(userId: string, serial: string): string {
  const payload = Buffer.from(
    JSON.stringify({ sub: userId, serial }),
  ).toString("base64url");
  return `header.${payload}.signature`;
}

/** Serial n: access token `a<n>`'s JWT, refresh token `r<n>`. */
export function tokens(
  serial: number,
  options: { userId?: string; issuedAt?: number } = {},
): TokenPair & { tokenType: string } {
  const issuedAt = options.issuedAt ?? START;
  return {
    tokenType: "Bearer",
    accessToken: accessTokenFor(options.userId ?? "user-1", `a${serial}`),
    accessTokenExpiresAt: new Date(issuedAt + 15 * 60_000).toISOString(),
    refreshToken: `r${serial}`,
    refreshTokenExpiresAt: new Date(issuedAt + 30 * 86_400_000).toISOString(),
  };
}

export function bearer(serial: number, userId = "user-1"): string {
  return `Bearer ${accessTokenFor(userId, `a${serial}`)}`;
}

export function stored(serial: number, userId = "user-1"): string {
  return JSON.stringify({
    refreshToken: `r${serial}`,
    refreshTokenExpiresAt: tokens(serial).refreshTokenExpiresAt,
    userId,
  });
}

/** Lets every promise that can settle do so, without moving the clock. */
export async function flush(): Promise<void> {
  await jest.advanceTimersByTimeAsync(0);
}

export function createHarness(
  options: { stored?: string | null; baseUrl?: string } = {},
) {
  const calls: Call[] = [];
  const events: string[] = [];
  const handlers = new Map<string, Handler>();
  let value = options.stored ?? null;

  const storage: jest.Mocked<SessionStorage> = {
    read: jest.fn(() => Promise.resolve(value)),
    write: jest.fn((next: string) => {
      value = next;
      events.push("write");
      return Promise.resolve();
    }),
    clear: jest.fn(() => {
      value = null;
      events.push("clear");
      return Promise.resolve();
    }),
  };

  const fetch = jest.fn((input: unknown, init: RequestInit = {}) => {
    const path = String(input).slice(BASE_URL.length);
    const call: Call = {
      path,
      method: init.method ?? "GET",
      headers: init.headers as Record<string, string>,
      credentials: init.credentials,
      init: init as Record<string, unknown>,
      body:
        typeof init.body === "string"
          ? (JSON.parse(init.body) as Record<string, unknown>)
          : undefined,
    };
    calls.push(call);
    events.push(path);
    const handler = handlers.get(path);
    if (!handler) return Promise.resolve(json(404));
    const signal = init.signal;
    return new Promise<Response>((resolve, reject) => {
      signal?.addEventListener("abort", () => reject(new Error("aborted")));
      Promise.resolve(handler(call)).then(resolve, reject);
    });
  });

  const send = createSend({ baseUrl: BASE_URL, fetch });
  const warn = jest.fn();
  const session = createSession({
    send,
    storage,
    now: () => Date.now(),
    warn,
  });
  const apiRequest = createApiRequest({ send, session });
  session.subscribe(() => events.push(`state:${session.getState().status}`));

  return {
    session,
    apiRequest,
    send,
    storage,
    warn,
    calls,
    events,
    on(path: string, handler: Handler) {
      handlers.set(path, handler);
    },
    /** Answers successive calls in turn; the last answer repeats. */
    onSequence(path: string, ...replies: (() => Reply)[]) {
      let index = 0;
      handlers.set(path, () => {
        const reply = replies[Math.min(index, replies.length - 1)];
        index += 1;
        return reply();
      });
    },
    callsTo: (path: string) => calls.filter((call) => call.path === path),
    storedValue: () => value,
    async signIn(serial = 1, userId?: string) {
      handlers.set("/auth/login", () =>
        json(200, {
          status: "AUTHENTICATED",
          tokens: tokens(serial, { userId, issuedAt: Date.now() }),
        }),
      );
      return session.signIn({ email: "a@b.c", password: "secret-password" });
    },
  };
}
