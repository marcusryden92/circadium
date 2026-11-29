import {
  ApiError,
  NETWORK_ERROR,
  toApiError,
} from "@circadium/shared/api/apiError";

export type SendOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. Without a body the method defaults to GET. */
  body?: unknown;
  /**
   * Never set for a public endpoint: the API reads the header there too, and
   * a stale token then fails a request that needed none.
   */
  bearer?: string;
  signal?: AbortSignal;
  /** Counts as no answer once it passes. */
  timeoutMs?: number;
};

export type Send = <T>(path: string, options?: SendOptions) => Promise<T>;

/** Long enough for a cold API, short enough that a dead Wi-Fi shows as one. */
const DEFAULT_TIMEOUT_MS = 30_000;

/**
 * One request to the API, with no session logic. Non-2xx answers throw
 * ApiError, as does no answer at all (status 0); an empty body resolves
 * undefined.
 */
export function createSend(deps: {
  baseUrl: string;
  fetch: typeof fetch;
}): Send {
  return async function send<T>(
    path: string,
    options: SendOptions = {},
  ): Promise<T> {
    const { method, body, bearer, signal } = options;
    const hasBody = body !== undefined;
    const headers: Record<string, string> = { Accept: "application/json" };
    if (hasBody) headers["Content-Type"] = "application/json";
    if (bearer !== undefined) headers.Authorization = `Bearer ${bearer}`;

    const abort = new AbortController();
    const onAbort = () => abort.abort();
    if (signal?.aborted) abort.abort();
    signal?.addEventListener("abort", onAbort);
    const timer = setTimeout(onAbort, options.timeoutMs ?? DEFAULT_TIMEOUT_MS);

    try {
      const response = await deps.fetch(`${deps.baseUrl}${path}`, {
        method: method ?? (hasBody ? "POST" : "GET"),
        // The native cookie jar must not hold or send anything.
        credentials: "omit",
        headers,
        body: hasBody ? JSON.stringify(body) : undefined,
        signal: abort.signal,
      });
      if (!response.ok) throw await toApiError(response);
      const text = await response.text();
      return (text ? JSON.parse(text) : undefined) as T;
    } catch (error) {
      if (error instanceof ApiError || signal?.aborted) throw error;
      throw new ApiError({
        status: 0,
        code: NETWORK_ERROR,
        message: "Could not reach the server.",
        cause: error,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  };
}
