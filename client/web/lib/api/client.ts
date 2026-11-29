import {
  ApiError,
  NETWORK_ERROR,
  toApiError,
} from "@circadium/shared/api/apiError";
import { apiUrl } from "@/lib/session/config";
import { ensureFreshSession, refreshSession } from "@/lib/session/refresh";

export { ApiError, NETWORK_ERROR };

export type ApiRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. Without a body the method defaults to GET. */
  body?: unknown;
  /**
   * The endpoint needs the signed-in user: the access cookie is refreshed
   * first if it is about to lapse, and once more if the API still answers 401.
   */
  authenticated?: boolean;
  signal?: AbortSignal;
};

/**
 * Calls the Java API from the browser. Cookies ride along (`credentials:
 * 'include'`), which is how the web authenticates; no token is ever handled in
 * script. Non-2xx responses throw ApiError; an empty body resolves undefined.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  if (!options.authenticated) return send<T>(path, options);

  await ensureFreshSession();
  try {
    return await send<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    // The cookie can lapse between the freshness check and the request, e.g.
    // when the tab was asleep and its timers had not caught up yet.
    if ((await refreshSession({ force: true })) !== "refreshed") throw error;
    return send<T>(path, options);
  }
}

async function send<T>(
  path: string,
  { method, body, signal }: ApiRequestOptions,
): Promise<T> {
  const hasBody = body !== undefined;
  let response: Response;
  try {
    response = await fetch(`${apiUrl()}${path}`, {
      method: method ?? (hasBody ? "POST" : "GET"),
      credentials: "include",
      cache: "no-store",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError({
      status: 0,
      code: NETWORK_ERROR,
      message: "Could not reach the server.",
      cause: error,
    });
  }

  if (!response.ok) throw await toApiError(response);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
