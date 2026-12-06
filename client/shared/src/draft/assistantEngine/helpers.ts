import Anthropic from "@anthropic-ai/sdk";

export function parseGoalIds(input: unknown): string[] {
  const goalIds = (input as { goalIds?: unknown } | null)?.goalIds;
  if (!Array.isArray(goalIds)) return [];
  return goalIds.filter((id): id is string => typeof id === "string");
}

export function parseStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

const UNAVAILABLE = "The assistant isn't available right now — try again later.";
const BUSY = "The assistant is busy right now — try again in a moment.";

// The refusal body our own server raises carries a `code`; the SDK exposes the
// parsed body as `err.error`.
function refusalCode(body: unknown): string | undefined {
  const code = (body as { code?: unknown } | null | undefined)?.code;
  return typeof code === "string" ? code : undefined;
}

// Surface failures in words that point at the fix rather than raw SDK
// messages.
export function describeAssistantError(err: unknown): string {
  if (err instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach the server — check your connection and try again.";
  }
  if (err instanceof Anthropic.APIError) {
    switch (refusalCode(err.error)) {
      case "ai_budget_user":
        return "You've reached today's assistant limit. It resets at midnight UTC.";
      case "ai_budget_global":
      case "ai_not_configured":
      case "ai_upstream_auth":
      case "ai_upstream_unavailable":
        return UNAVAILABLE;
      case "ai_disabled":
        return "The assistant is turned off — turn it on under Settings → AI assistant.";
      case "ai_rate_limited":
        return BUSY;
    }
    if (err.status === 401) {
      return "Your session ended — sign in again.";
    }
    if (err.status === 429) return BUSY;
    if (typeof err.status === "number" && err.status >= 500) {
      return "The assistant is overloaded right now — try again in a moment.";
    }
    return `${err.status}: ${err.message}`;
  }
  return err instanceof Error ? err.message : "Unknown error";
}
