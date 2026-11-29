import { ApiError, NETWORK_ERROR } from "@circadium/shared/api/apiError";
import type { Send } from "@/api/transport";
import type { SessionStorage } from "@/session/storage";

export type SessionState =
  | { status: "restoring" }
  | { status: "signedOut" }
  | { status: "signedIn"; userId: string; generation: number }
  /** A sign-in is stored, but the API could not confirm it. */
  | { status: "unavailable" };

/** What the API answers a mobile sign-in or refresh with. */
export type TokenPair = {
  accessToken: string;
  accessTokenExpiresAt: string;
  refreshToken: string;
  refreshTokenExpiresAt: string;
};

export type SignInOutcome =
  | "signed-in"
  | "two-factor-required"
  | "verification-sent";

type SignInResponse = {
  status: "AUTHENTICATED" | "TWO_FACTOR_REQUIRED" | "EMAIL_VERIFICATION_SENT";
  tokens?: TokenPair;
};

/** The account changed while a call was under way; its answer is void. */
export class SessionChangedError extends Error {
  constructor() {
    super("The session changed.");
    this.name = "SessionChangedError";
  }
}

type StoredSession = {
  refreshToken: string;
  userId: string;
  refreshTokenExpiresAt: string;
};

type AccessToken = { value: string; expiresAt: number };

type RefreshResult = {
  outcome: "refreshed" | "ended" | "unavailable";
  /** The newest refresh token of this sign-in, whoever is signed in by then. */
  newestRefreshToken: string | null;
};

export const REFRESH_AHEAD_MS = 2 * 60_000;
export const RETRY_MIN_MS = 15_000;
export const RETRY_MAX_MS = 5 * 60_000;
export const SIGN_OUT_WAIT_MS = 5_000;
export const LOGOUT_TIMEOUT_MS = 5_000;

export type SessionDeps = {
  send: Send;
  storage: SessionStorage;
  now: () => number;
  /** Gets a fixed sentence; never a token, a response or a caught error. */
  warn: (message: string) => void;
};

export type Session = ReturnType<typeof createSession>;

/**
 * Holds the sign-in: the refresh token in secure storage, the access token in
 * memory only. The API treats a refresh token presented twice as stolen and
 * revokes the whole sign-in, so everything here serves presenting each one
 * once: refreshes share one request, and the replacement is stored before the
 * access token that came with it is used.
 */
export function createSession(deps: SessionDeps) {
  const { send, storage, now, warn } = deps;

  let state: SessionState = { status: "restoring" };
  // Bumped whenever the account behind the session changes, so that whatever
  // started under the previous one can tell its answer is stale.
  let generation = 0;
  let held: StoredSession | null = null;
  let access: AccessToken | null = null;
  let inFlight: { generation: number; result: Promise<RefreshResult> } | null =
    null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryDelayMs = RETRY_MIN_MS;
  let throttledUntil = 0;
  // Nothing is scheduled in the background: suspension would cut a refresh off
  // from its answer, which leaves a spent token behind.
  let foreground = true;
  const listeners = new Set<() => void>();

  // Storage calls run one after another: a sign-out's clear must land after a
  // write that a refresh had already begun.
  let storageQueue: Promise<unknown> = Promise.resolve();
  function queueStorage<T>(work: () => Promise<T>): Promise<T> {
    const result = storageQueue.then(work);
    storageQueue = result.catch(() => undefined);
    return result;
  }

  function setState(next: SessionState): void {
    state = next;
    for (const listener of [...listeners]) listener();
  }

  function bumpGeneration(): void {
    generation += 1;
    held = null;
    access = null;
    throttledUntil = 0;
    retryDelayMs = RETRY_MIN_MS;
    clearTimeout(timer);
    timer = undefined;
  }

  /** With `owner`, skipped once another sign-in has taken over the entry. */
  async function clearStorage(owner?: number): Promise<void> {
    try {
      await queueStorage(async () => {
        if (owner !== undefined && owner !== generation) return;
        await storage.clear();
      });
    } catch {
      warn("The stored sign-in could not be removed.");
    }
  }

  async function persist(session: StoredSession, owner: number): Promise<void> {
    try {
      await queueStorage(() => storage.write(JSON.stringify(session)));
    } catch {
      warn("The sign-in could not be stored; it lasts until the app closes.");
      // What is stored is spent, and presenting it on the next launch would
      // read as theft.
      await clearStorage(owner);
    }
  }

  function endSession(): Promise<void> {
    bumpGeneration();
    const cleared = clearStorage();
    setState({ status: "signedOut" });
    return cleared;
  }

  function scheduleIn(delayMs: number): void {
    clearTimeout(timer);
    timer = undefined;
    if (!foreground) return;
    timer = setTimeout(() => void refresh(), delayMs);
  }

  function scheduleAhead(): void {
    if (!access) return;
    // The floor keeps a phone whose clock runs far ahead from refreshing in a
    // loop.
    scheduleIn(
      Math.max(RETRY_MIN_MS, access.expiresAt - REFRESH_AHEAD_MS - now()),
    );
  }

  function refresh(): Promise<RefreshResult> {
    if (inFlight?.generation === generation) return inFlight.result;
    const current = {
      generation,
      result: performRefresh(generation, held).finally(() => {
        if (inFlight === current) inFlight = null;
      }),
    };
    inFlight = current;
    return current.result;
  }

  async function performRefresh(
    owner: number,
    session: StoredSession | null,
  ): Promise<RefreshResult> {
    if (!session) return { outcome: "ended", newestRefreshToken: null };
    const unchanged = { newestRefreshToken: session.refreshToken };
    if (now() < throttledUntil) {
      becomeUnavailable();
      return { outcome: "unavailable", ...unchanged };
    }

    let next: ReturnType<typeof readTokens>;
    try {
      next = readTokens(
        await send<TokenPair>("/auth/refresh", {
          body: { refreshToken: session.refreshToken },
        }),
      );
    } catch (error) {
      if (owner !== generation) return { outcome: "ended", ...unchanged };
      if (error instanceof ApiError && error.status === 401) {
        await endSession();
        return { outcome: "ended", newestRefreshToken: null };
      }
      if (error instanceof ApiError && error.status === 429) {
        throttledUntil = now() + (error.retryAfterSeconds ?? 0) * 1000;
      }
      becomeUnavailable();
      return { outcome: "unavailable", ...unchanged };
    }

    if (!next) {
      if (owner !== generation) return { outcome: "ended", ...unchanged };
      becomeUnavailable();
      return { outcome: "unavailable", ...unchanged };
    }
    const newest = { newestRefreshToken: next.refreshToken };
    if (owner !== generation) return { outcome: "ended", ...newest };

    // Held before the write, so a sign-out during it revokes the live token.
    held = {
      refreshToken: next.refreshToken,
      refreshTokenExpiresAt: next.refreshTokenExpiresAt,
      userId: session.userId,
    };
    await persist(held, owner);
    if (owner !== generation) return { outcome: "ended", ...newest };
    publish(next.access, session.userId);
    return { outcome: "refreshed", ...newest };
  }

  function becomeUnavailable(): void {
    scheduleIn(Math.max(retryDelayMs, throttledUntil - now()));
    retryDelayMs = Math.min(retryDelayMs * 2, RETRY_MAX_MS);
    // A session already on screen keeps showing its data.
    if (state.status === "restoring") setState({ status: "unavailable" });
  }

  function publish(token: AccessToken, userId: string): void {
    access = token;
    throttledUntil = 0;
    retryDelayMs = RETRY_MIN_MS;
    scheduleAhead();
    if (state.status !== "signedIn" || state.generation !== generation) {
      setState({ status: "signedIn", userId, generation });
    }
  }

  async function restore(): Promise<void> {
    if (state.status === "signedIn" || state.status === "signedOut") return;
    const owner = generation;
    if (!held) {
      let raw: string | null;
      try {
        raw = await queueStorage(() => storage.read());
      } catch {
        if (owner !== generation) return;
        warn("The stored sign-in could not be read.");
        setState({ status: "unavailable" });
        return;
      }
      if (owner !== generation) return;
      // A second restore may have been reading at the same time, and the token
      // it read may be spent by now; only the first one's counts.
      if (!held) {
        const stored = parseStored(raw);
        if (!stored) {
          if (raw !== null) await endSession();
          else setState({ status: "signedOut" });
          return;
        }
        held = stored;
      }
    }
    await refresh();
  }

  async function signedIn(tokens: TokenPair): Promise<void> {
    const next = readTokens(tokens);
    const userId = next && subjectOf(next.access.value);
    if (!next || !userId) throw new Error("Unexpected sign-in response.");
    bumpGeneration();
    const owner = generation;
    held = {
      refreshToken: next.refreshToken,
      refreshTokenExpiresAt: next.refreshTokenExpiresAt,
      userId,
    };
    await persist(held, owner);
    if (owner !== generation) throw new SessionChangedError();
    publish(next.access, userId);
  }

  async function submitCredentials(
    path: "/auth/login" | "/auth/2fa",
    body: Record<string, string>,
  ): Promise<SignInOutcome> {
    const owner = generation;
    const response = await send<SignInResponse | undefined>(path, {
      body: { ...body, client: "mobile" },
    });
    switch (response?.status) {
      case "TWO_FACTOR_REQUIRED":
        return "two-factor-required";
      case "EMAIL_VERIFICATION_SENT":
        return "verification-sent";
      case "AUTHENTICATED": {
        if (!response.tokens) break;
        if (owner !== generation) {
          await logout(response.tokens.refreshToken);
          throw new SessionChangedError();
        }
        await signedIn(response.tokens);
        return "signed-in";
      }
    }
    throw new Error("Unexpected sign-in response.");
  }

  async function logout(refreshToken: string): Promise<void> {
    try {
      await send("/auth/logout", {
        body: { refreshToken },
        timeoutMs: LOGOUT_TIMEOUT_MS,
      });
    } catch {
      // Offline: the API's side lives until it expires.
    }
  }

  /** Signed out as soon as it is called; the promise covers telling the API. */
  async function signOut(): Promise<void> {
    const token = held?.refreshToken ?? null;
    const pending =
      inFlight?.generation === generation ? inFlight.result : null;
    await endSession();
    // A refresh under way spends the captured token; its answer holds the one
    // that is live.
    const last = pending && (await within(pending, SIGN_OUT_WAIT_MS));
    const newest = last?.newestRefreshToken ?? token;
    if (newest !== null) await logout(newest);
  }

  function assertSignedIn(owner: number): void {
    if (owner !== generation || state.status !== "signedIn") {
      throw new SessionChangedError();
    }
  }

  return {
    getState: () => state,
    generation: () => generation,

    subscribe: (listener: () => void): (() => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** Picks up the stored sign-in. Also the retry after `unavailable`. */
    restore,

    signIn: (input: { email: string; password: string }) =>
      submitCredentials("/auth/login", {
        email: input.email,
        password: input.password,
      }),

    /** The API checks the password again, so it is sent with the code. */
    verifyTwoFactorCode: (input: {
      email: string;
      password: string;
      code: string;
    }) =>
      submitCredentials("/auth/2fa", {
        email: input.email,
        password: input.password,
        code: input.code,
      }),

    /** The seam every way of signing in ends at. */
    signedIn,
    signOut,

    /** A token good for at least the refresh margin, where possible. */
    async accessToken(): Promise<string> {
      const owner = generation;
      assertSignedIn(owner);
      if (access && access.expiresAt - now() > REFRESH_AHEAD_MS) {
        return access.value;
      }
      const { outcome } = await refresh();
      assertSignedIn(owner);
      // A token just issued is good even if this phone's clock disagrees.
      if (access && (outcome === "refreshed" || access.expiresAt > now())) {
        return access.value;
      }
      throw unreachable();
    },

    /**
     * Called with a token the API answered 401 to. Several calls can be
     * rejected at once; those that come after the first one's refresh get its
     * token instead of spending another.
     */
    async replaceRejectedToken(rejected: string): Promise<string> {
      const owner = generation;
      assertSignedIn(owner);
      if (access?.value === rejected) await refresh();
      assertSignedIn(owner);
      if (!access || access.value === rejected) throw unreachable();
      return access.value;
    },

    onForeground(): void {
      foreground = true;
      if (state.status === "unavailable") void restore();
      if (state.status !== "signedIn") return;
      if (access && access.expiresAt - now() > REFRESH_AHEAD_MS) {
        scheduleAhead();
      } else {
        void refresh();
      }
    },

    onBackground(): void {
      foreground = false;
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

function unreachable(): ApiError {
  return new ApiError({
    status: 0,
    code: NETWORK_ERROR,
    message: "Could not reach the server.",
  });
}

async function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), ms);
  });
  try {
    return await Promise.race([work, limit]);
  } finally {
    clearTimeout(timer);
  }
}

function readTokens(tokens: Partial<TokenPair> | undefined): {
  access: AccessToken;
  refreshToken: string;
  refreshTokenExpiresAt: string;
} | null {
  const expiresAt = Date.parse(tokens?.accessTokenExpiresAt ?? "");
  if (
    !tokens?.accessToken ||
    !tokens.refreshToken ||
    !tokens.refreshTokenExpiresAt ||
    Number.isNaN(expiresAt)
  ) {
    return null;
  }
  return {
    access: { value: tokens.accessToken, expiresAt },
    refreshToken: tokens.refreshToken,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt,
  };
}

/**
 * The user id inside the access token. Not verified: it only labels the local
 * session, and the API decides what the token may do.
 */
function subjectOf(accessToken: string): string | null {
  try {
    const payload = accessToken.split(".")[1];
    const claims = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { sub?: unknown };
    return typeof claims.sub === "string" && claims.sub ? claims.sub : null;
  } catch {
    return null;
  }
}

function parseStored(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredSession> | null;
    if (
      typeof value?.refreshToken === "string" &&
      typeof value.userId === "string" &&
      typeof value.refreshTokenExpiresAt === "string"
    ) {
      return {
        refreshToken: value.refreshToken,
        userId: value.userId,
        refreshTokenExpiresAt: value.refreshTokenExpiresAt,
      };
    }
  } catch {
    // Unparseable: treated like no stored sign-in.
  }
  return null;
}
