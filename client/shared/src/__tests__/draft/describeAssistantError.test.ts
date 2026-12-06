import Anthropic from "@anthropic-ai/sdk";
import { describeAssistantError } from "../../draft/assistantEngine/helpers";

function apiError(status: number, body?: { code?: string }) {
  return Anthropic.APIError.generate(
    status,
    body,
    "message",
    new Headers(),
  );
}

describe("describeAssistantError", () => {
  it("maps the daily budget refusal", () => {
    expect(describeAssistantError(apiError(429, { code: "ai_budget_user" }))).toMatch(
      /today's assistant limit.*midnight UTC/,
    );
  });

  it.each(["ai_budget_global", "ai_not_configured", "ai_upstream_auth", "ai_upstream_unavailable"])(
    "reports %s as unavailable",
    (code) => {
      expect(describeAssistantError(apiError(503, { code }))).toMatch(
        /isn't available right now/,
      );
    },
  );

  it("points a disabled assistant at Settings", () => {
    expect(describeAssistantError(apiError(403, { code: "ai_disabled" }))).toMatch(
      /Settings → AI assistant/,
    );
  });

  it("tells a rate-limited user to try again", () => {
    expect(describeAssistantError(apiError(429, { code: "ai_rate_limited" }))).toMatch(
      /busy/,
    );
    expect(describeAssistantError(apiError(429, undefined))).toMatch(/busy/);
  });

  it("treats a 401 as an ended session", () => {
    expect(describeAssistantError(apiError(401, undefined))).toMatch(/sign in again/);
  });

  it("describes an overloaded upstream", () => {
    expect(describeAssistantError(apiError(529, undefined))).toMatch(/overloaded/);
  });

  it("never mentions an API key or an Anthropic account", () => {
    const messages = [
      apiError(401, undefined),
      apiError(403, { code: "ai_disabled" }),
      apiError(429, undefined),
      apiError(502, { code: "ai_upstream_auth" }),
    ].map(describeAssistantError);
    for (const m of messages) expect(m).not.toMatch(/api key|your anthropic/i);
  });

  it("falls back to the error message", () => {
    expect(describeAssistantError(new Error("boom"))).toBe("boom");
    expect(describeAssistantError("x")).toBe("Unknown error");
  });
});
