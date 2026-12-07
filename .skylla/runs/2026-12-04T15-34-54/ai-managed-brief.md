# Brief: remove BYOK, the Java API owns the Anthropic key

Read this whole file before starting. It is the contract between two workers who run in
parallel and cannot see each other's code: `ai-server` (Java, `server/`) and `ai-client`
(TS, `client/`). Do not change the contract; if it cannot work, report back instead.

## Goal

Today the AI assistant is BYOK: the tool-use loop runs in the browser
(`client/shared/src/draft/assistantEngine/`), and calls api.anthropic.com directly with the
user's own key from a device vault (`client/web/lib/aiKey.ts`). After this change:

- BYOK is gone entirely (vault, key entry UI, `BYOK` enum value, all wording).
- The tool-use loop STAYS in the shared TS engine, in the browser.
- The Anthropic HTTP call goes through a new authenticated streaming endpoint on the Java
  API, which holds the app's `ANTHROPIC_API_KEY`. The key never reaches a client.
- `User.aiMode` is `MANAGED | OFF` (null = undecided, gates like OFF). `MANAGED` means on.
- The model picker stays (`User.aiModel`, lineup `claude-opus-4-8`, `claude-sonnet-5`).

## Wire contract

### `POST {API}/ai/v1/messages`

The Anthropic SDK is constructed with `baseURL = {API}/ai`, so it posts here by itself.

Request:
- Auth is the normal API auth: the web's access cookie (`credentials: "include"`) or a bearer
  token. Not public.
- Body: an Anthropic Messages API request, JSON, exactly as the SDK builds it, with
  `stream: true`.
- The web client sends ONLY `Content-Type: application/json` and `Accept` headers (its fetch
  wrapper strips the SDK's `x-api-key`, `anthropic-*` and `x-stainless-*` headers). The server
  ignores every client header for the upstream call and sets `x-api-key`,
  `anthropic-version: 2023-06-01` and `content-type` itself.

Success: `200`, `Content-Type: text/event-stream`, the upstream SSE bytes passed through
unmodified and unbuffered (flush per chunk; must not be gzip-buffered).

Refusals raised by our server use the API's usual RFC 7807 ProblemDetail body with a `code`
property, and carry the response header `x-should-retry: false` (exposed through CORS
`Access-Control-Expose-Headers`, so the SDK does not retry them):

| Status | code | When |
|---|---|---|
| 401 | (existing) | no valid session; the web refreshes and retries once |
| 403 | `ai_disabled` | the account's `aiMode` is not `MANAGED` |
| 400 | `ai_invalid_request` | body fails validation (see server section) |
| 413 | `ai_request_too_large` | body over the size cap |
| 429 | `ai_rate_limited` | per-user request throttle or concurrent-stream cap |
| 429 | `ai_budget_user` | the user's daily budget is spent; body also has `resetsAt` (ISO instant) |
| 429 | `ai_budget_global` | the app-wide monthly ceiling is reached |
| 503 | `ai_not_configured` | no `ANTHROPIC_API_KEY` on this deployment |
| 502 | `ai_upstream_auth` | Anthropic rejected OUR key (upstream 401/403). Never surface as 401 |

Upstream errors other than auth (400, 429, 500, 529 ...) pass through with Anthropic's own
status and JSON error body, so the SDK's typed errors (`RateLimitError`, overloaded, etc.)
keep working. The SDK exposes a refusal's parsed body as `err.error`, so the client reads
`err.error?.code`.

### `PUT /account/ai-mode`

Accepts `{"mode": "MANAGED"}` or `{"mode": "OFF"}`. Anything else (including `BYOK`) is 400
`invalid_mode`. `PUT /account/ai-model` and `GET /auth/session` keep their shapes; `aiMode`
in the session is now `MANAGED | OFF | null`.

## Repo rules (both workers)

- No emojis anywhere. Comments explain why, never what, and never narrate a change
  ("now uses the proxy", "BYOK removed") or reference a plan or roadmap step.
- No summary, changelog or migration-notes markdown files.
- Spell out "category"; the location surface is "Locations".
- You work in your own git worktree on your own branch. Never check out `main` or any other
  branch. Commit on your branch when done: one commit per coherent change, subject written as
  a plain sentence stating what is now true (see `git log --oneline -8` for the style).
- Stay in your half: `ai-server` edits only `server/` (plus `.github/workflows/server-ci.yml`
  if truly needed); `ai-client` edits only `client/`. Reading the other half is fine.
- The machine is small. Do not run full lint or full test suites; run only what is listed in
  your section. Write code incrementally so a context compaction cannot lose work.
- Final report: what changed (files), what you ran and its result, anything you could not do
  or are unsure about. Report failures as failures.

## ai-server (Java, `server/`)

Read `server/CLAUDE.md` first (it is your map). Design it the way the existing code does the
Google Maps integration (`external/maps`, optional key, 503 when absent, fakes in
`TestcontainersConfiguration`) and the travel API budget (`calendar/TravelApiBudgetService`).

1. Enum and migration (new `V3__*.sql`, you own all migrations):
   - `UPDATE` existing `BYOK` rows to `MANAGED`, then rebuild the Postgres `"AiMode"` type
     without `BYOK` (rename old type, create new, `ALTER COLUMN ... USING`, drop old).
   - `AiMode.java` becomes `MANAGED, OFF`. `ProfileController` per the contract above.
   - Grep for every other `BYOK` in `server/` (tests, seed, fixtures, corpus, docs). The
     account import (`account/`) must not fail on an older export file carrying
     `aiMode: "BYOK"`: map it to `MANAGED`.
2. The proxy endpoint, in a new `ai` package (with `package-info.java`); the upstream call
   behind an interface so tests swap a fake:
   - Settings under `circadium.ai` (`ANTHROPIC_API_KEY` optional in every profile; base URL;
     caps and budgets below, each overridable by an env var). The key must never be logged,
     returned, or included in an exception message. Never log request or response bodies.
   - Validate the body before spending anything: size cap (default 2 MB) -> 413; must parse
     as a JSON object; `stream` must be `true`; `model` must be in the lineup
     (`ProfileController.AI_MODELS`, keep one source of truth); `max_tokens` present and
     <= cap (default 16000, the engine's `MAX_TOKENS`); top-level keys restricted to an
     allowlist (look at what `client/shared/src/draft/assistantEngine/runAssistantTurn.ts`
     sends around its `client.messages.stream(` call, and allow those plus `temperature`,
     `metadata`, `stop_sequences`); every entry in `tools` must be a client tool (no `type`
     or `type: "custom"`), so Anthropic's separately billed server tools cannot be invoked.
   - Order of checks: auth -> `ai_disabled` -> configured -> validation -> throttle ->
     budgets -> upstream.
   - Per-user throttle (default 60 requests/min) and a cap on concurrent streams per user
     (default 2), in memory, like the Places search throttle.
   - Streaming: pass upstream bytes through and flush as they arrive; when the client
     disconnects, cancel the upstream request. No database connection may be held while a
     stream is open (the Hikari pool is 10 and staging/prod go through PgBouncer: check
     `open-in-view` is off, do the budget check in a short transaction before the call and
     the usage write in a short transaction after). No session state on connections.
     Make sure SSE is not caught by `server.compression`, and that async/request timeouts
     allow a stream of several minutes.
3. Metering and budgets:
   - While passing the stream through, read usage from the SSE events: `message_start`
     (`usage.input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`) and
     `message_delta` (`usage.output_tokens`, cumulative). Parsing must never break or delay
     the pass-through; a parse failure records what is known.
   - Budget unit = one input-token equivalent:
     `(input + 1.25 * cache_write + 0.1 * cache_read + 5 * output) * modelMultiplier`,
     multiplier from config per model id (defaults: `claude-sonnet-5` 1.0,
     `claude-opus-4-8` 1.67; unknown 1.0).
   - Per-user daily budget (UTC day, default 4,000,000 units, `AI_USER_DAILY_UNITS`) and an
     app-wide monthly ceiling (UTC month, default 40,000,000 units,
     `AI_GLOBAL_MONTHLY_UNITS`). A request is refused when the budget is already spent
     (the last request of the day may overshoot; the concurrent-stream cap bounds that).
     The monthly total must survive account deletion (do not derive it only from rows that
     cascade with the user). Java-era snake_case table names. Usage is recorded for aborted
     and failed-midway streams too, with whatever usage was seen.
4. CORS: expose `x-should-retry`. A cross-origin POST with a JSON body from the web origin
   must work with credentials.
5. Tests (integration, with the fake upstream): pass-through of a recorded SSE stream and
   the usage row it produces; each refusal in the table; the upstream-auth mapping; an
   upstream error passing through; budget exhaustion (user and global); the migration
   outcome for a `BYOK` row if practical; `ai-mode` accepting only `MANAGED`/`OFF`. Assert
   that `users.dataVersion` never moves.
6. Docs: `server/CLAUDE.md` (a section for the endpoint, the config keys, the profile
   bullet, the package list). `application.yml`.
7. Verify: `.\mvnw.cmd -q compile` always. If Docker Desktop is running
   (`docker info`), run your new and touched test classes with `-Dtest=...`; do not run the
   full `verify` (the orchestrator does). If Docker is not running, say so in the report.

## ai-client (TS, `client/`)

Do NOT read `client/web/CLAUDE.md` in full (it is 213 KB). Use Grep on it to find the lines
you must update and Read only those ranges. Run pnpm from `client/` only. If your worktree
has no `client/node_modules`, run `pnpm install --frozen-lockfile` there once.

Conventions you need: web code imports with the `@/` alias; code in `client/shared` is
imported as `@circadium/shared/<path>` at the use site (no web-side re-export files);
styling is Vanilla Extract in co-located `*.css.ts` files (no Tailwind); every server call
goes through `client/web/lib/api/`; forms use Zod schemas.

1. Start with `Grep -i "byok|aiKey|getApiKey|saveKey|removeKey|keyHint|needs-key|vault|dangerouslyAllowBrowser|own key|api key"`
   over `client/` (excluding `node_modules`, `.next`) and work through every hit.
2. Shared (`client/shared/src`):
   - `contracts/enums.ts`: `AiMode` is `MANAGED | OFF`.
   - `draft/assistantEngine/types.ts`: `AnthropicClientFactory` becomes `() => Anthropic`;
     `RunAssistantTurnArgs` loses `apiKey` and `baseURL`. Update `runAssistantTurn.ts` and
     the comments that describe BYOK (state what is true now: the host supplies a client
     whose transport is the Circadium API).
   - `draft/assistantEngine/helpers.ts` error wording: nothing may say "your API key" or
     "your Anthropic account". Map our refusal codes (read `err.error?.code` on an
     `APIError`): `ai_budget_user` (today's limit reached, resets at midnight UTC),
     `ai_budget_global` and `ai_not_configured` and `ai_upstream_auth` (the assistant is
     unavailable right now), `ai_disabled` (turned off; Settings -> AI assistant),
     `ai_rate_limited` and upstream rate limit/overload (busy, try again in a moment),
     401 (session ended, sign in again), connection errors (check your connection).
3. Web (`client/web`):
   - Delete `lib/aiKey.ts` and `__tests__/lib/aiKey.test.ts`.
   - `utils/draft/assistantEngine/anthropicClient.ts`: export a factory with no arguments
     that builds the SDK client with `baseURL: ${apiUrl()}/ai` (`apiUrl` from
     `lib/session/config`), a placeholder `apiKey` (the SDK requires a value; the server
     replaces it), `dangerouslyAllowBrowser: true` with a comment on why that is safe here
     (no secret exists in the browser), and a custom `fetch` that: sends
     `credentials: "include"`; replaces the headers with only `Content-Type` and `Accept`;
     on a 401 runs the same session refresh `lib/api/client.ts` uses and retries once.
     Read `lib/api/client.ts` and `lib/session/refresh` to reuse, not reimplement, the
     refresh.
   - `components/ui/shell/AiAccessContext.tsx`: status is `"ready" | "off"`
     (`ready` = mode `MANAGED`); remove `keyHint`, `saveKey`, `removeKey`, `getApiKey`;
     keep `mode`, `setMode`, `model`, `setModel`.
   - `components/draft/AssistantGate/`: no key entry. It explains the assistant and offers
     one action that turns it on (`setMode(AiMode.MANAGED)`); the onboarding variant keeps
     its "skip" path that records `OFF`. Remove styles that only the key form used.
   - `components/draft/AIDraftModal/AIDraftModal.tsx` and `hooks/useAIDraftState` (if it
     touches the key): send without a key, gate on status `ready`.
   - `app/(protected)/settings/_components/AISection/`: an on/off control and the model
     picker; remove key hint, replace and remove actions.
   - `app/(protected)/onboarding/_steps/OnboardingAIStep.tsx`, `tutorials/_lib/tutorials.ts`,
     `lib/api/profile.ts`, `next.config.mjs` comments, any analytics event names about keys.
   - `app/privacy/`: if the policy describes the key staying on the device or requests going
     straight from the browser to Anthropic, correct it to what is true now: assistant
     requests go through Circadium's server to Anthropic using Circadium's own Anthropic
     account. Change only those statements and list them in your report.
   - Copy tone: plain, short, matching the surrounding copy. Do not promise unlimited use;
     the gate/settings may say that a daily usage limit applies.
4. Tests: fix `__tests__/lib/session/session.test.ts`, `__tests__/draft/assistantEngine.test.ts`
   and anything else using `BYOK`; add a small test for the error-wording mapping and, if it
   is practical without heavy mocking, for the fetch wrapper (headers stripped, credentials
   included, one retry after a 401).
5. Docs: update the BYOK statements in `client/web/CLAUDE.md` (Stack bullet, Code style
   bullet, directory map entries for `AssistantGate`, `AiAccessContext.tsx`, `lib/aiKey.ts`,
   `utils/draft/assistantEngine/`, `__tests__/lib/`, the shared `draft/` entry, the
   "BYOK access model" paragraph, the data-flow block's `runAssistantTurn` description and
   args, and the "loop runs in the browser" contract bullet). Describe the present state
   only. Use Grep with line numbers and edit those lines; do not rewrite other sections.
6. Verify (from `client/`): TypeScript over web and shared (find the scripts in the
   package.json files; `tsc --noEmit`), eslint on the files you changed only, and jest for
   the test files you touched or added only. After your work, a repo-wide grep for
   `byok|aiKey` under `client/` (case-insensitive, excluding `node_modules`/`.next`) must
   return nothing.
