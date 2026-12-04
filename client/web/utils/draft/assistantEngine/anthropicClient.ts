"use client";

import Anthropic from "@anthropic-ai/sdk";
import { apiUrl } from "@/lib/session/config";
import { ensureFreshSession, refreshSession } from "@/lib/session/refresh";

// The SDK refuses to construct without a key; the Circadium API discards it
// and sets its own.
const PLACEHOLDER_API_KEY = "circadium-managed";

// Only these two survive: the SDK's x-api-key, anthropic-* and x-stainless-*
// headers would trip CORS preflight for nothing, since the server ignores them.
function bodylessHeaders(init: RequestInit | undefined): Headers {
  const headers = new Headers();
  headers.set("Content-Type", "application/json");
  const accept = new Headers(init?.headers).get("Accept");
  headers.set("Accept", accept ?? "application/json");
  return headers;
}

export async function assistantFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<Response> {
  const send = () =>
    fetch(input, {
      ...init,
      credentials: "include",
      headers: bodylessHeaders(init),
    });

  await ensureFreshSession();
  const response = await send();
  if (response.status !== 401) return response;
  // The cookie can lapse between the freshness check and the request.
  if ((await refreshSession({ force: true })) !== "refreshed") return response;
  return send();
}

export function createAssistantAnthropicClient(): Anthropic {
  return new Anthropic({
    apiKey: PLACEHOLDER_API_KEY,
    baseURL: `${apiUrl()}/ai`,
    // Safe here: the browser holds no secret. The key lives on the server and
    // the request is authenticated by the session cookie.
    dangerouslyAllowBrowser: true,
    fetch: assistantFetch,
  });
}
