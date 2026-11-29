import { ApiError } from "@circadium/shared/api/apiError";
import {
  RETRY_MIN_MS,
  SIGN_OUT_WAIT_MS,
  SessionChangedError,
} from "@/session/session";
import {
  START,
  bearer,
  createHarness,
  deferred,
  flush,
  json,
  offline,
  stored,
  tokens,
} from "../support/harness";

const THIRTEEN_MINUTES = 13 * 60_000;

beforeEach(() => {
  jest.useFakeTimers({ now: START });
});

afterEach(() => {
  jest.useRealTimers();
});

/** Refreshes answer serial 2, 3, ... in turn. */
function rotateFrom(h: ReturnType<typeof createHarness>, first = 2) {
  let serial = first;
  h.on("/auth/refresh", () =>
    json(200, tokens(serial++, { issuedAt: Date.now() })),
  );
}

describe("restore", () => {
  it("is signed out with nothing stored, without a request", async () => {
    const h = createHarness();
    await h.session.restore();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.calls).toEqual([]);
  });

  it("refreshes the stored sign-in", async () => {
    const h = createHarness({ stored: stored(1) });
    rotateFrom(h);
    expect(h.session.getState().status).toBe("restoring");
    await h.session.restore();
    expect(h.session.getState()).toMatchObject({
      status: "signedIn",
      userId: "user-1",
    });
    expect(h.callsTo("/auth/refresh")[0].body).toEqual({ refreshToken: "r1" });
    expect(h.storedValue()).toBe(stored(2));
  });

  it("stores the new refresh token before publishing the access token", async () => {
    const h = createHarness({ stored: stored(1) });
    rotateFrom(h);
    await h.session.restore();
    expect(h.events).toEqual(["/auth/refresh", "write", "state:signedIn"]);
  });

  it("presents the token once when restored twice at the same time", async () => {
    const h = createHarness({ stored: stored(1) });
    rotateFrom(h);
    await Promise.all([h.session.restore(), h.session.restore()]);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
  });

  it("signs out and clears storage on 401", async () => {
    const h = createHarness({ stored: stored(1) });
    h.on("/auth/refresh", () => json(401));
    await h.session.restore();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.storedValue()).toBeNull();
  });

  it.each([
    ["no answer", offline],
    ["429", () => json(429, undefined, { "Retry-After": "40" })],
    ["503", () => json(503)],
    ["an unreadable answer", () => json(200, { tokenType: "Bearer" })],
  ])("keeps the token and waits for the API on %s", async (_name, reply) => {
    const h = createHarness({ stored: stored(1) });
    h.on("/auth/refresh", reply);
    await h.session.restore();
    expect(h.session.getState()).toEqual({ status: "unavailable" });
    expect(h.storedValue()).toBe(stored(1));
  });

  it("signs in on a later retry", async () => {
    const h = createHarness({ stored: stored(1) });
    h.onSequence("/auth/refresh", offline, () => json(200, tokens(2)));
    await h.session.restore();
    await h.session.restore();
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("retries on its own, backing off", async () => {
    const h = createHarness({ stored: stored(1) });
    h.on("/auth/refresh", offline);
    await h.session.restore();
    await jest.advanceTimersByTimeAsync(RETRY_MIN_MS);
    expect(h.callsTo("/auth/refresh")).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(RETRY_MIN_MS);
    expect(h.callsTo("/auth/refresh")).toHaveLength(2);
    await jest.advanceTimersByTimeAsync(RETRY_MIN_MS);
    expect(h.callsTo("/auth/refresh")).toHaveLength(3);
  });

  it("sends nothing until Retry-After has passed", async () => {
    const h = createHarness({ stored: stored(1) });
    h.onSequence(
      "/auth/refresh",
      () => json(429, undefined, { "Retry-After": "40" }),
      () => json(200, tokens(2)),
    );
    await h.session.restore();
    await h.session.restore();
    await jest.advanceTimersByTimeAsync(39_000);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(40_000);
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("drops a stored value it cannot read", async () => {
    const h = createHarness({ stored: "{nonsense" });
    await h.session.restore();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.storedValue()).toBeNull();
  });

  it("does not sign out when storage cannot be read", async () => {
    const h = createHarness({ stored: stored(1) });
    h.storage.read.mockRejectedValueOnce(new Error("keychain"));
    rotateFrom(h);
    await h.session.restore();
    expect(h.session.getState()).toEqual({ status: "unavailable" });
    expect(h.storage.clear).not.toHaveBeenCalled();
    await h.session.restore();
    expect(h.session.getState().status).toBe("signedIn");
  });
});

describe("signing in", () => {
  it("stores the refresh token, then is signed in", async () => {
    const h = createHarness();
    await h.session.restore();
    await expect(h.signIn()).resolves.toBe("signed-in");
    expect(h.callsTo("/auth/login")[0].body).toEqual({
      email: "a@b.c",
      password: "secret-password",
      client: "mobile",
    });
    expect(h.storedValue()).toBe(stored(1));
    expect(h.events.slice(-2)).toEqual(["write", "state:signedIn"]);
  });

  it("never stores the access token or the password", async () => {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    for (const [value] of h.storage.write.mock.calls) {
      expect(value).not.toContain(tokens(1).accessToken);
      expect(value).not.toContain("secret-password");
    }
  });

  it.each([
    ["TWO_FACTOR_REQUIRED", "two-factor-required"],
    ["EMAIL_VERIFICATION_SENT", "verification-sent"],
  ])("stays signed out on %s", async (status, outcome) => {
    const h = createHarness();
    await h.session.restore();
    h.on("/auth/login", () => json(200, { status }));
    await expect(
      h.session.signIn({ email: "a@b.c", password: "pw" }),
    ).resolves.toBe(outcome);
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.storage.write).not.toHaveBeenCalled();
  });

  it("sends the password again with the code", async () => {
    const h = createHarness();
    await h.session.restore();
    h.on("/auth/2fa", () =>
      json(200, { status: "AUTHENTICATED", tokens: tokens(1) }),
    );
    await h.session.verifyTwoFactorCode({
      email: "a@b.c",
      password: "pw",
      code: "123456",
    });
    expect(h.callsTo("/auth/2fa")[0].body).toEqual({
      email: "a@b.c",
      password: "pw",
      code: "123456",
      client: "mobile",
    });
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("does not retry a throttled sign-in", async () => {
    const h = createHarness();
    await h.session.restore();
    h.on("/auth/login", () => json(429, undefined, { "Retry-After": "30" }));
    await expect(
      h.session.signIn({ email: "a@b.c", password: "pw" }),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 30 });
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(h.callsTo("/auth/login")).toHaveLength(1);
  });

  it("works from memory when the token cannot be stored, and drops what was", async () => {
    const h = createHarness({ stored: stored(1) });
    rotateFrom(h);
    h.storage.write.mockRejectedValue(new Error("keychain: r2"));
    await h.session.restore();
    expect(h.session.getState().status).toBe("signedIn");
    expect(h.storedValue()).toBeNull();
    expect(h.warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(h.warn.mock.calls)).not.toMatch(/r[12]\b|keychain/);
    await h.session.signOut();
    expect(h.callsTo("/auth/logout")[0].body).toEqual({ refreshToken: "r2" });
  });

  it("revokes a sign-in whose answer comes after another one", async () => {
    const h = createHarness();
    await h.session.restore();
    const late = deferred<Response>();
    h.on("/auth/2fa", () => late.promise);
    const first = h.session.verifyTwoFactorCode({
      email: "a@b.c",
      password: "pw",
      code: "123456",
    });
    await h.signIn(5, "user-5");
    late.resolve(json(200, { status: "AUTHENTICATED", tokens: tokens(9) }));
    await expect(first).rejects.toBeInstanceOf(SessionChangedError);
    expect(h.callsTo("/auth/logout")[0].body).toEqual({ refreshToken: "r9" });
    expect(h.session.getState()).toMatchObject({ userId: "user-5" });
    expect(h.storedValue()).toBe(stored(5, "user-5"));
  });
});

describe("authenticated calls", () => {
  async function signedIn() {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    rotateFrom(h);
    return h;
  }

  it("carry the access token", async () => {
    const h = await signedIn();
    h.on("/x", () => json(200, { ok: true }));
    await expect(h.apiRequest("/x")).resolves.toEqual({ ok: true });
    expect(h.callsTo("/x")[0].headers.Authorization).toBe(bearer(1));
  });

  it("refresh once for concurrent 401s, and each retry once", async () => {
    const h = await signedIn();
    h.on("/x", (call) =>
      call.headers.Authorization === bearer(1) ? json(401) : json(200, "ok"),
    );
    const answers = await Promise.all([
      h.apiRequest("/x"),
      h.apiRequest("/x"),
      h.apiRequest("/x"),
    ]);
    expect(answers).toEqual(["ok", "ok", "ok"]);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
    expect(h.callsTo("/x")).toHaveLength(6);
  });

  it("reuse the new token when their 401 arrives after the refresh", async () => {
    const h = await signedIn();
    const slow = deferred<Response>();
    h.on("/slow", (call) =>
      call.headers.Authorization === bearer(1)
        ? slow.promise
        : json(200, "slow"),
    );
    h.on("/fast", (call) =>
      call.headers.Authorization === bearer(1) ? json(401) : json(200, "fast"),
    );
    const slowCall = h.apiRequest("/slow");
    await h.apiRequest("/fast");
    slow.resolve(json(401));
    await expect(slowCall).resolves.toBe("slow");
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
  });

  it("do not retry a second 401", async () => {
    const h = await signedIn();
    h.on("/x", () => json(401, { code: "session_ended" }));
    await expect(h.apiRequest("/x")).rejects.toMatchObject({ status: 401 });
    expect(h.callsTo("/x")).toHaveLength(2);
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("end the session when the refresh after a 401 is refused", async () => {
    const h = await signedIn();
    h.on("/x", () => json(401));
    h.on("/auth/refresh", () => json(401));
    await expect(h.apiRequest("/x")).rejects.toBeInstanceOf(
      SessionChangedError,
    );
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.storedValue()).toBeNull();
  });

  it("fail as unreachable, still signed in, when the refresh gets no answer", async () => {
    const h = await signedIn();
    h.on("/x", () => json(401));
    h.on("/auth/refresh", offline);
    await expect(h.apiRequest("/x")).rejects.toMatchObject({ status: 0 });
    expect(h.session.getState().status).toBe("signedIn");
    expect(h.storedValue()).toBe(stored(1));
  });

  it("refresh first when the token is about to lapse", async () => {
    const h = await signedIn();
    h.session.onBackground();
    jest.setSystemTime(START + THIRTEEN_MINUTES + 1000);
    h.on("/x", () => json(200, "ok"));
    await h.apiRequest("/x");
    expect(h.callsTo("/x").map((c) => c.headers.Authorization)).toEqual([
      bearer(2),
    ]);
  });

  it("use a token inside the margin when the refresh gets no answer", async () => {
    const h = await signedIn();
    h.session.onBackground();
    jest.setSystemTime(START + THIRTEEN_MINUTES + 1000);
    h.on("/auth/refresh", offline);
    h.on("/x", () => json(200, "ok"));
    await expect(h.apiRequest("/x")).resolves.toBe("ok");
    jest.setSystemTime(START + 16 * 60_000);
    await expect(h.apiRequest("/x")).rejects.toMatchObject({ status: 0 });
  });

  it("drop an answer that arrives after a sign-out", async () => {
    const h = await signedIn();
    const late = deferred<Response>();
    h.on("/x", () => late.promise);
    const call = h.apiRequest("/x");
    await flush();
    await h.session.signOut();
    late.resolve(json(200, "previous account"));
    await expect(call).rejects.toBeInstanceOf(SessionChangedError);
  });

  it("drop an answer that arrives after another account signed in", async () => {
    const h = await signedIn();
    const late = deferred<Response>();
    h.on("/x", () => late.promise);
    const call = h.apiRequest("/x");
    await flush();
    await h.session.signOut();
    await h.signIn(5, "user-5");
    late.resolve(json(401));
    await expect(call).rejects.toBeInstanceOf(SessionChangedError);
    expect(h.callsTo("/auth/refresh")).toHaveLength(0);
  });

  it("are refused when signed out", async () => {
    const h = createHarness();
    await h.session.restore();
    await expect(h.apiRequest("/x")).rejects.toBeInstanceOf(
      SessionChangedError,
    );
    expect(h.calls).toEqual([]);
  });
});

describe("keeping the session fresh", () => {
  async function signedIn() {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    rotateFrom(h);
    return h;
  }

  it("refreshes two minutes ahead of expiry, and again after that", async () => {
    const h = await signedIn();
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES - 1);
    expect(h.callsTo("/auth/refresh")).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(1);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES);
    expect(h.callsTo("/auth/refresh").map((c) => c.body)).toEqual([
      { refreshToken: "r1" },
      { refreshToken: "r2" },
    ]);
  });

  it("starts no refresh in the background, and one on return", async () => {
    const h = await signedIn();
    h.session.onBackground();
    await jest.advanceTimersByTimeAsync(20 * 60_000);
    expect(h.callsTo("/auth/refresh")).toHaveLength(0);
    h.session.onForeground();
    await flush();
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("schedules no retry in the background", async () => {
    const h = await signedIn();
    h.on("/auth/refresh", offline);
    h.session.onBackground();
    jest.setSystemTime(START + 20 * 60_000);
    await h.apiRequest("/x").catch(() => undefined);
    await jest.advanceTimersByTimeAsync(10 * 60_000);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
  });

  it("shares the refresh of a return with the calls made then", async () => {
    const h = await signedIn();
    h.on("/x", () => json(200, "ok"));
    h.session.onBackground();
    jest.setSystemTime(START + 20 * 60_000);
    h.session.onForeground();
    await h.apiRequest("/x");
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
  });

  it("does not refresh a good token on return", async () => {
    const h = await signedIn();
    h.session.onBackground();
    await jest.advanceTimersByTimeAsync(60_000);
    h.session.onForeground();
    await flush();
    expect(h.callsTo("/auth/refresh")).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(12 * 60_000);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
  });

  it("retries on return when the API was unreachable at launch", async () => {
    const h = createHarness({ stored: stored(1) });
    h.onSequence("/auth/refresh", offline, () => json(200, tokens(2)));
    await h.session.restore();
    h.session.onBackground();
    h.session.onForeground();
    await flush();
    expect(h.session.getState().status).toBe("signedIn");
  });

  it("keeps the session on screen through an outage", async () => {
    const h = await signedIn();
    h.on("/auth/refresh", () => json(503));
    await jest.advanceTimersByTimeAsync(30 * 60_000);
    expect(h.session.getState().status).toBe("signedIn");
    rotateFrom(h);
    await jest.advanceTimersByTimeAsync(5 * 60_000);
    expect(h.storedValue()).toContain('"r2"');
  });

  it("does not loop when this phone's clock runs ahead", async () => {
    const h = await signedIn();
    h.session.onBackground();
    jest.setSystemTime(START + 60 * 60_000);
    h.on("/auth/refresh", () => json(200, tokens(2, { issuedAt: START })));
    h.on("/x", () => json(200, "ok"));
    h.session.onForeground();
    await flush();
    await jest.advanceTimersByTimeAsync(RETRY_MIN_MS - 1);
    expect(h.callsTo("/auth/refresh")).toHaveLength(1);
    await expect(h.apiRequest("/x")).resolves.toBe("ok");
  });

  it("gives up on an answer that does not come", async () => {
    const h = createHarness({ stored: stored(1) });
    h.on("/auth/refresh", () => new Promise(() => undefined));
    const restoring = h.session.restore();
    await jest.advanceTimersByTimeAsync(30_000);
    await restoring;
    expect(h.session.getState()).toEqual({ status: "unavailable" });
  });
});

describe("signing out", () => {
  async function signedIn() {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    h.on("/auth/logout", () => json(204));
    return h;
  }

  it("clears this phone first, then tells the API", async () => {
    const h = await signedIn();
    h.events.length = 0;
    await h.session.signOut();
    expect(h.events).toEqual(["state:signedOut", "clear", "/auth/logout"]);
    expect(h.callsTo("/auth/logout")[0].body).toEqual({ refreshToken: "r1" });
    expect(h.storedValue()).toBeNull();
  });

  it("works offline", async () => {
    const h = await signedIn();
    h.on("/auth/logout", offline);
    await h.session.signOut();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.storedValue()).toBeNull();
  });

  it("does not wait long for the API", async () => {
    const h = await signedIn();
    h.on("/auth/logout", () => new Promise(() => undefined));
    const done = h.session.signOut();
    await jest.advanceTimersByTimeAsync(5_000);
    await done;
    expect(h.session.getState()).toEqual({ status: "signedOut" });
  });

  it("revokes the token a refresh under way comes back with", async () => {
    const h = await signedIn();
    const answer = deferred<Response>();
    h.on("/auth/refresh", () => answer.promise);
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES);
    const done = h.session.signOut();
    await flush();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
    expect(h.callsTo("/auth/logout")).toHaveLength(0);
    answer.resolve(json(200, tokens(2)));
    await done;
    expect(h.callsTo("/auth/logout").map((c) => c.body)).toEqual([
      { refreshToken: "r2" },
    ]);
    expect(h.storedValue()).toBeNull();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
  });

  it("stops waiting for a refresh that does not answer", async () => {
    const h = await signedIn();
    const answer = deferred<Response>();
    h.on("/auth/refresh", () => answer.promise);
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES);
    const done = h.session.signOut();
    await jest.advanceTimersByTimeAsync(SIGN_OUT_WAIT_MS);
    await done;
    expect(h.callsTo("/auth/logout")[0].body).toEqual({ refreshToken: "r1" });
    answer.resolve(json(200, tokens(2)));
    await flush();
    expect(h.storedValue()).toBeNull();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
  });

  it("leaves nothing stored when it lands during a refresh's write", async () => {
    const h = createHarness({ stored: stored(1) });
    rotateFrom(h);
    h.on("/auth/logout", () => json(204));
    const gate = deferred<void>();
    const write = h.storage.write.getMockImplementation()!;
    h.storage.write.mockImplementationOnce(async (value) => {
      await gate.promise;
      return write(value);
    });
    const restoring = h.session.restore();
    await flush();
    const done = h.session.signOut();
    gate.resolve();
    await Promise.all([restoring, done]);
    expect(h.storedValue()).toBeNull();
    expect(h.callsTo("/auth/logout")[0].body).toEqual({ refreshToken: "r2" });
    expect(h.session.getState()).toEqual({ status: "signedOut" });
  });

  it("stops the refresh timer", async () => {
    const h = await signedIn();
    await h.session.signOut();
    await jest.advanceTimersByTimeAsync(60 * 60_000);
    expect(h.callsTo("/auth/refresh")).toHaveLength(0);
  });

  it("is possible while the API is unreachable at launch", async () => {
    const h = createHarness({ stored: stored(1) });
    h.on("/auth/refresh", offline);
    await h.session.restore();
    await h.session.signOut();
    expect(h.storedValue()).toBeNull();
    expect(h.session.getState()).toEqual({ status: "signedOut" });
  });

  it("does not let a late refresh answer end the next account's session", async () => {
    const h = await signedIn();
    const answer = deferred<Response>();
    h.on("/auth/refresh", () => answer.promise);
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES);
    const done = h.session.signOut();
    await h.signIn(5, "user-5");
    answer.resolve(json(401));
    await done;
    expect(h.session.getState()).toMatchObject({ userId: "user-5" });
    expect(h.storedValue()).not.toBeNull();
  });
});

describe("the wire", () => {
  it("sends no Authorization header to a public endpoint", async () => {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    rotateFrom(h);
    h.on("/x", () => json(200));
    await jest.advanceTimersByTimeAsync(THIRTEEN_MINUTES);
    await h.apiRequest("/x");
    await h.session.signOut();
    await h.signIn(3);
    await h.session
      .verifyTwoFactorCode({ email: "a", password: "b", code: "123456" })
      .catch(() => undefined);
    const isPublic = (path: string) => path.startsWith("/auth/");
    for (const call of h.calls) {
      expect([call.path, "Authorization" in call.headers]).toEqual([
        call.path,
        !isPublic(call.path),
      ]);
    }
    expect(new Set(h.calls.map((call) => call.path))).toEqual(
      new Set(["/auth/login", "/auth/refresh", "/auth/logout", "/auth/2fa", "/x"]),
    );
  });

  it("uses no cookies and no cache option", async () => {
    const h = createHarness();
    await h.session.restore();
    await h.signIn();
    h.on("/x", () => json(200));
    await h.apiRequest("/x");
    for (const call of h.calls) {
      expect(call.credentials).toBe("omit");
      expect(call.init).not.toHaveProperty("cache");
    }
  });

  it("turns a problem body into an ApiError", async () => {
    const h = createHarness();
    h.on("/x", () =>
      json(400, { detail: "No.", code: "nope", errors: { a: "bad" } }),
    );
    const error: unknown = await h.send("/x").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: "nope",
      message: "No.",
      fieldErrors: { a: "bad" },
    });
  });
});
