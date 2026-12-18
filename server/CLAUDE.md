# Circadium Server — Spring Boot API

The dedicated backend for Circadium. It replaces the Next.js server-action + Prisma
backend so the product can have WebSocket-driven multi-session sync, app-closed push
notifications, and a real mobile client. This is a plain Maven project built and run
independently of the `client/` pnpm workspace — the two halves share no tooling.

The migration plan is [`_notes/java-backend-steps/0.0a.java-backend-plan.md`](../_notes/java-backend-steps/0.0a.java-backend-plan.md),
with one step file per numbered item beside it. Work proceeds one item per session; read
the item's step file before starting it.

## Stack

- Spring Boot 4.1.2, Java 25 LTS (Temurin), Maven via the wrapper (`mvnw` / `mvnw.cmd`).
- Boot 4 starter names differ from Boot 3: `spring-boot-starter-webmvc` (not `-web`),
  Flyway via `spring-boot-starter-flyway` + `flyway-database-postgresql`, and modular
  `spring-boot-starter-*-test` starters instead of one `spring-boot-starter-test`.
- Data: JPA/Hibernate for CRUD, JdbcTemplate for the sync/bulk hot paths. **Flyway owns the
  schema** since the 2.6 cutover: migrations in `src/main/resources/db/migration/`
  (`V1__baseline.sql` = the schema as the last Prisma migration left it; changes are new
  `V<n>__*.sql` files), applied at boot with `baseline-on-migrate` so Prisma-era databases
  are stamped at V1 on first contact. `jpa.hibernate.ddl-auto=validate` keeps entities and
  schema honest. Integration tests build their Testcontainers schema from the same
  migrations (no init script).
- The local seed lives in `seed/DemoSeeder` (local profile, off unless
  `circadium.seed.enabled=true`): the predictable admin (`admin@circadium.app` / `password`)
  plus a compact demo dataset following the retired TS seed's conventions.
- API docs: springdoc-openapi 3.x (`/v3/api-docs`, `/swagger-ui.html`). Its version is
  pinned explicitly in the POM because the Spring Boot BOM does not manage it.

## Build and run

Run everything from `server/` (PowerShell is the default shell here):

```powershell
docker compose -f docker-compose.dev.yml up -d postgres  # local Postgres (port 5433)
.\mvnw.cmd spring-boot:run # boot locally against the docker Postgres
.\mvnw.cmd verify          # full build + tests; needs Docker Desktop running (Testcontainers)
docker compose -f docker-compose.dev.yml down            # stop Postgres; --volumes wipes it
```

`docker-compose.dev.yml` is the whole local stack: `up --build` with no service name also
runs the server as a container next to the database. Its project name is fixed
(`circadium`), so the data lives in the `circadium_postgres-data` volume.

Tests use Testcontainers with the Postgres image pinned to `postgres:16` and the
`@ServiceConnection` pattern, which auto-wires the datasource from a throwaway container
— so `verify`/`test` require Docker Desktop to be running. `compile` does not.

CI also runs an OWASP CVE gate on every server-touching push (`-Psecurity dependency-check:check`,
fails on CVSS >= 7; needs the `NVD_API_KEY` repo secret). `dependency-check-suppressions.xml`
holds the suppressions, each with its justification: fuzzy-CPE false positives, and accepted risks
(a real finding with no fixed release, pinned to one CVE and package version, with an `until` date
after which it fails the gate again).

Deploys run from `.github/workflows/server-ci.yml` after `verify`, on pushes that touch
`server/`:

| Branch | Fly app | Host | Config | GitHub secret |
|---|---|---|---|---|
| `staging` | `circadium-server-staging` | `api.staging.circadium.app` | `fly.toml` | `FLY_API_TOKEN_STAGING` |
| `main` | `circadium-server` | `api.circadium.app` | `fly.prod.toml` | `FLY_API_TOKEN_PROD` |

Each secret is a deploy token for its own app only. Both apps run one always-on machine in
`fra` and deploy blue-green: a release that fails its health check never takes over.
Migrations run at the new machine's boot (Flyway), before its health check, so a deploy
carrying a schema change migrates its own database. The failed release leaves its new
machine behind, and the next deploy refuses while two images are present: destroy that machine
first (`fly machine destroy <id> --force`). Do not restart it, because once healthy it takes
traffic beside the old machine, and the sign-in session and rate limiter are per machine. A
manual deploy from `server/` is `fly deploy --remote-only` (staging) or
`fly deploy --remote-only -c fly.prod.toml` (prod); `--image <the job's registry.fly.io image>`
in place of `--remote-only` reuses the image the job built. If Fly's Depot builder never starts
(`Waiting for depot builder... deadline_exceeded`), add `--depot=false`.

## Configuration and database

Config is environment-only across three profiles in `application.yml` (`local` is the
default; `staging`, `prod`). Secrets never live in the repo.

- The Java datasource is a JDBC URL via `DATABASE_JDBC_URL` (plus `DATABASE_USERNAME`
  / `DATABASE_PASSWORD`) — deliberately distinct from the web app's retired libpq
  `DATABASE_URL` (gone with the 2.6 cutover; the web no longer connects to the DB at all).
- Locally these fall back to the docker Postgres from this folder's
  `docker-compose.dev.yml`: `jdbc:postgresql://localhost:5433/circadium_dev`,
  user/password `circadium`/`circadium`.
- `staging`/`prod` supply the datasource vars with no defaults. Both connect through Neon's
  pooled host (PgBouncer, transaction pooling), so nothing may change session state: no
  `@Transactional(isolation = ...)` (PgJDBC applies it with `SET SESSION CHARACTERISTICS`,
  outside the transaction). Set isolation with `SET TRANSACTION ISOLATION LEVEL ...` as the
  transaction's first statement, as `calendar/CalendarBootstrapService` does. For the same
  reason the Hikari pool sets no connection-init session state; its ceiling is
  `DATABASE_POOL_SIZE` (default 10), a deliberate bound against Neon's connection budget.
- **Graceful shutdown** is on (`server.shutdown: graceful`, drain `75s`), above the 60s sync
  timeout, and Fly's `kill_timeout = "90s"` sits above the drain — so a blue-green deploy's
  SIGTERM lets an in-flight sync commit instead of being cut off.

## Calendar data

`GET /calendar/bootstrap` (`calendar/`) returns the whole calendar state; `POST /calendar/sync`
(`sync/`) applies the client's create/update/destroy diff. Both speak the records in
`calendar/CalendarContracts`, which mirror `client/shared/src/contracts` field for field.
Jackson 3 refuses a `null` or missing value for a primitive, so a field the TS marks optional
must be boxed there (the extended props' trespass flags are).

- **Optimistic concurrency.** The account's `users.dataVersion` is the sync token. A sync bumps
  it first (`WHERE dataVersion = clientKnownDataVersion`), then writes, in one transaction
  (60-second timeout). Zero rows bumped means another session saved first: 409 ProblemDetail,
  `code: "stale"`, with `freshState` (the bootstrap payload, read in a transaction of its own
  after the rollback). An empty diff answers 200 without bumping.
- **Writes** go through `sync/BulkStatements`: one statement per table and operation, rows passed
  as one array per column through `unnest`, so the parameter count is fixed whatever the batch
  size. Every write is scoped to the caller; an id that is missing or someone else's matches
  nothing rather than failing. References read back through a parent (a window's category, a
  member's queue) or holding a table-wide unique slot (a member's planner, a dependency's ends)
  must point at the caller's own rows, or the row is skipped. `sync/CalendarChangeWriter` holds
  the per-table column lists in foreign-key order.
- **Engine messages and travel events are keyed per account** (`V6__engine_message_key_per_user.sql`,
  `V7__travel_event_key_per_user.sql`). Their ids are built from content (`SCHEDULED_OK::3` is "three items
  placed"; a travel event is its two locations and local start time, `anywhere` for a side without a location),
  so two accounts can produce the same one. The primary key of both tables is `(userId, id)`, with the key
  classes `EngineMessageId` and `TravelEventId`. A table whose ids are built from content rather than minted must
  never be keyed on the id alone. `CategoryEvents` and `ExternalEvents` keep the id as their key: their ids carry
  a window id and a calendar source id, which are minted per account.
- **Compression.** Both payloads carry the whole calendar, so `server.compression` gzips JSON and
  `application/problem+json` (the stale 409) over 2 KB. Tomcat does it, so MockMvc cannot see it:
  `web/ResponseCompressionIntegrationTest` checks it over a real port.
- **Golden corpus.** `src/test/resources/sync/corpus/*.json` are diffs applied to
  `calendar/bootstrap-seed.sql`, with the response and every row afterwards (`sync/dump-state.sql`).
  They were captured from the web's own sync before it was retired (plan 1.13) and are now frozen
  Java test resources. `SyncCorpusIntegrationTest` replays them with the clock frozen at the
  capture's instant; a Java change to the sync must keep the corpus green. Regenerating it after a
  seed or diff change is now done Java-side. The stale case's recorded `freshState` is a full
  bootstrap payload, so a `BootstrapPayload` field addition must be reflected in `11-stale.json`
  and `bootstrap-expected.json` by hand (both compare NON_EXTENSIBLE). A new `Planners` column
  also lands in every corpus planner row, since the `after` dump is the whole table compared
  STRICT, and in `account/import-fixture.json` (the export round trip, NON_EXTENSIBLE).
- **Planner lifecycle columns** (`V5__planner_lifecycle.sql`). `Planners` carries the item
  lifecycle: `lifecycleState` (`ACTIVE | PAUSED | PARKED | ARCHIVED | TRASHED`, default `ACTIVE`),
  `archivedReason` (`COMPLETED | LET_GO`, ARCHIVED rows only), `pausedRemindAt` and `trashedAt`
  (ISO strings in TEXT, the table's convention for domain dates), `postponeCount` (default 0) and
  `parkPromptOptOut` (default false). The two state columns are TEXT with CHECK constraints, not
  Postgres enums: a value added to an enum type cannot be used in the transaction that adds it,
  and Flyway runs each migration in one. The constant defaults make the migration catalog-only.
  The server holds no lifecycle logic: the client stamps every field and the sync writes them like
  any other column. The contract fields are boxed and optional, since a client or an export from
  before the columns sends none; `sync/CalendarChangeWriter` and `account/DataImportService` write
  the column defaults for them. There is no server-side Trash purge: the web deletes expired Trash
  on load through the ordinary sync.

### Direct-action endpoints (plan 2.1 Group A)

Per-domain writes that deliberately live OUTSIDE the sync diff — none of them ever moves
`users.dataVersion` (asserted in their integration tests). All follow the retired Prisma server
actions' semantics exactly; the parity evidence is the integration tests pinning column-level DB
effects and response shapes.

- `GET/PUT/DELETE /calendar/occurrence-completions` (`calendar/OccurrenceCompletionController`) —
  the occurrence-completion log, one row per (plannerId, occurrenceKey). PUT upserts (update
  branch moves only start/end, keeping id + createdAt), 404 `item_not_found` unless the planner is
  the caller's; DELETE takes query params and is a no-op for a missing row. `HabitCompletions.createdAt`
  is `timestamp(3)` since this step (the last 1.13b straggler); `start`/`end` stay TEXT — the
  domain-datetime audit (2026-11-25) migrated only `SimpleEvents.start`/`end` (Flyway V2); the
  rest of the domain datetimes wait for their own normalizing pass.
- `GET/PUT /view-state` (`calendar/ViewStateController`) — the graph/mindmap canvas blobs, one row
  per user; PUT patches only the named canvas's column (`kind: graph|mindmap`), stamping
  `updatedAt` itself (that table has no DB trigger).
- `PATCH /scheduling/preferences` (`calendar/SchedulingPreferencesController`) — partial update of
  `bufferTimeMinutes`/`weekStartDay`/`defaultTransportMode` (at least one required; weekday 0-6);
  the first write creates the row with column defaults for the rest. Reads ride the bootstrap:
  `BootstrapPayload` carries `schedulingPreferences`, answering `{5, DRIVING, 1}` for an account
  with no row — deliberately not the column default 10, preserving the retired action's fallback
  (normalizing the two is post-cutover debt).

### Locations, travel times and habits (plan 2.2 Group B)

The Google-dependent location surface and the habit trackers (same out-of-band rules as Group A).
Google clients live in `external/maps` (`PlacesClient`/`RoutesClient` interfaces, REST impls over
`RestClient` with retry on 429/5xx and the exact TS field masks); `GOOGLE_MAPS_API_KEY` is one key
for both APIs and optional in every profile — absent, these endpoints answer 503
`maps_not_configured`, so a deploy never waits on the secret. Tests replace both clients with
fakes in `TestcontainersConfiguration`.

- `POST /locations/search` — Places autocomplete behind a per-user 30/min in-memory throttle
  (429 `search_throttled`; single-instance like the auth rate limiter).
- `POST /locations`, `PATCH /locations/{id}` (`calendar/LocationController`) — create resolves the
  place server-side (cap 5 → 409 `location_limit`; duplicate placeId → 409 `duplicate_place`); a
  place change refetches details and drops every cached travel time touching the location. Name
  edits, deletes and custom overrides ride the sync diff, not these endpoints.
- `POST /travel-times/fetch-missing`, `POST /travel-times/refresh-all`
  (`calendar/TravelTimeController`) — the Routes `computeRouteMatrix` flows. Freshness policy in
  `calendar/TravelRefreshPolicy` (ported thresholds: 180d TTL, 30d unroutable retry, 1h refresh
  gates, 10-pair top-up cap, monthly element cap 4500); every spend reserves first through
  `calendar/TravelApiBudgetService` — a `FOR UPDATE` on the account-global `TravelApiBudget` row,
  committed before the Google call (the TS version could double-spend under concurrency). Refusals
  answer 409 (`travel_budget` / `refresh_gate`) with the TS wording; both responses carry the
  account's fresh rows so the client needs no follow-up read. Writes preserve custom overrides and
  negative-cache unroutable pairs.
- `GET/POST /habits`, `POST/PATCH/DELETE /habits/buckets[/{id}]`, `DELETE /habits/{id}`,
  `PUT/DELETE /habits/{habitId}/items`, `POST /habits/apply` (`calendar/HabitController`) — the
  tracking layer. Links accept only top-level repeating rows (the TS recurrence-parse rule, 409
  `item_not_repeating`); the assistant batch runs in one transaction with skip-unknown semantics
  and caller-supplied bucket/habit ids; its update wire uses `PatchField {set, value}` because the
  per-field delta distinguishes absent from null.

### Feedback, admin inspector, data export/import, profile (plan 2.4 Group D)

The last direct-action surfaces (same out-of-band rules; only the import moves `dataVersion`, by
design):

- `POST /feedback/support`, `GET/POST /suggestions`, `PUT /suggestions/{id}/vote`,
  `DELETE /suggestions/{id}` (`feedback/`) — support messages (report row + optional consented
  export snapshot stored ON the row; the support-inbox notification goes through the Resend mailer
  with the reporter as reply-to and never fails the report) and the global suggestion wall
  (25-per-user cap, author's upvote rides the create, vote upsert/removal, admin cross-user delete).
- `GET/DELETE /admin/feedback-reports[/{id}[/snapshot]]` (`admin/`) — the report inspector. The
  security chain gates ALL of `/admin/**` with the API-docs rule (ADMIN role + `amr` contains
  `mfa`), in every profile including `local`.
- `GET /account/export`, `POST /account/import` (`account/`) — the GDPR pair. The export emits each
  table with the retired TS export's exact key sets and per-row key order (secrets excluded:
  no password hash, no OAuth or calendar-connection tokens); the import replays a file in one
  120-second transaction, `replace` (wipe + restore, ids preserved) or `add` (every id remapped,
  placeId-deduped locations, rebuilt external-event composite ids). Each table goes in as ONE
  multi-row `unnest` insert — `Planners.linkedItemId` and `Categories.parentId` are
  self-referencing FKs, checked at end of statement, so per-row inserts would refuse what Prisma's
  `createMany` accepted. The committed import broadcasts the new `dataVersion` over the WS.
  `account/DataTransferIntegrationTest` pins both against one fixture written in the TS export's
  shape (import it, re-export, compare section for section).
- `PATCH /account/profile`, `PUT /account/ai-mode`, `PUT /account/ai-model`,
  `POST /account/onboarding-complete` (`account/ProfileController`) — the small profile settings.
  The AI mode is `MANAGED` (the assistant is on) or `OFF`; `null` means the account has not chosen and
  gates like `OFF`. The import never restores profile settings, so an older export's `aiMode` is not
  read. The AI model lineup is mirrored from `client/shared/src/draft/assistantEngine/aiModels.ts`; the
  two lists must change together, and it is also the list the assistant proxy accepts.

## Assistant proxy (`ai/`)

The assistant's tool-use loop runs in the browser (`client/shared/src/draft/assistantEngine/`); its
Anthropic calls go through `POST /ai/v1/messages`, which holds the app's key. The web builds the SDK with
`baseURL = {API}/ai` and sends only `Content-Type` and `Accept`, with its access cookie (a bearer token
works too). Upstream gets only the validated body, `x-api-key`, `anthropic-version: 2023-06-01` and
`content-type`; no client header is forwarded. The key is never logged, returned or put in an exception
message (`AiProperties.toString` redacts it), and no request or response body is logged.

- **Order of checks:** auth (the chain) -> 403 `ai_disabled` (`users.ai_mode` is not `MANAGED`; null
  gates like `OFF`) -> 503 `ai_not_configured` -> validation (`AiRequestValidator`: 413
  `ai_request_too_large` over the size cap, else 400 `ai_invalid_request` unless the body is a JSON object
  without duplicate keys, `stream: true`, a model in `ProfileController.AI_MODELS`, `max_tokens` from 1 to
  the cap, only the top-level fields the engine sends plus `temperature`/`metadata`/`stop_sequences`, and
  client tools only (no `type`, or `type: "custom"`), so Anthropic's separately billed server tools cannot
  run) -> throttle (`AiThrottle`: 429 `ai_rate_limited` over the per-minute window or the concurrent-stream
  cap) -> budgets (`AiBudgetService`: 429 `ai_budget_global`, then 429 `ai_budget_user` with `resetsAt`)
  -> upstream. What goes upstream is the validated parse re-serialized, so Anthropic reads exactly what
  was checked.
- **Errors.** Every refusal is a ProblemDetail with `code` and `x-should-retry: false` (the SDK would
  otherwise retry 429s and 5xx on its own); CORS exposes `x-should-retry` and `retry-after-ms`. Upstream
  401/403 means Anthropic refused our key: 502 `ai_upstream_auth`, never 401, which the web would take
  for its own session ending. An upstream that cannot be reached or does not answer in time is 502
  `ai_upstream_unavailable`. Every other upstream error passes through with Anthropic's status, JSON body
  and retry headers, so the SDK's typed errors keep working.
- **Streaming.** A 200 is relayed unmodified on the request thread, flushed per read, as
  `text/event-stream`, which `server.compression` must never list (gzip buffers). No MVC async timeout
  applies; `StreamWatchdog` closes an upstream that is silent for `stream-idle-timeout` or open past
  `max-stream-duration`. A browser that hangs up is noticed on the next write (Anthropic's pings keep
  writes coming), and closing the upstream body cancels the request (HTTP/1.1, so the connection closes).
  A stream cut off upstream gets Anthropic's own `error` event appended, so the SDK raises instead of
  ending quietly. A deploy's 75-second drain cuts off a stream still open after it.
- **Metering and budgets.** `AiUsageMeter` reads `message_start` (input, cache write, cache read) and the
  cumulative `message_delta` output count as the bytes pass; a parse failure keeps what was seen. Units
  (`TokenUsage`) are `(input + 1.25 * cache_write + 0.1 * cache_read + 5 * output) * multiplier`, rounded
  up. Usage is recorded however a stream ends (complete, cut off, dropped, abandoned) into
  `ai_usage_daily` (per user and UTC day, cascades with the account) and `ai_usage_monthly` (app-wide per
  UTC month, no user reference, so a deleted account's spend still counts). A request is refused once a
  budget is already spent, so the last one may overshoot; the stream cap bounds by how much. No database
  connection is held while a stream is open: the mode read and the budget check are single statements
  before it, the two usage upserts single statements after (monthly first, so a mid-stream account
  deletion still counts). The throttle and stream cap are per instance, like the auth rate limiter.
- **Settings** under `circadium.ai` (`AiProperties`), all optional in every profile:
  `ANTHROPIC_API_KEY` (absent: 503), `ANTHROPIC_BASE_URL` (`https://api.anthropic.com`),
  `AI_MAX_REQUEST_SIZE` (`2MB`), `AI_MAX_OUTPUT_TOKENS` (16000, the engine's `MAX_TOKENS`),
  `AI_REQUESTS_PER_MINUTE` (60), `AI_MAX_CONCURRENT_STREAMS` (2), `AI_USER_DAILY_UNITS` (4,000,000),
  `AI_GLOBAL_MONTHLY_UNITS` (40,000,000). `model-multipliers` (`claude-sonnet-5` 1.0, `claude-opus-4-8`
  1.67, any other model 1.0), `connect-timeout` (10s), `response-timeout` (60s, until Anthropic's
  headers), `stream-idle-timeout` (90s) and `max-stream-duration` (10m) are set in `application.yml` only.
- Tests replace the upstream with `FakeAnthropicUpstream` (in `TestcontainersConfiguration`);
  `ai/AiProxyStreamingIntegrationTest` checks the unbuffered, uncompressed relay and the cancel on hang-up
  over a real port.

## Scheduled jobs (`jobs/`)

`@Scheduled` + ShedLock from day one (`jobs/SchedulingConfig`: Postgres `shedlock` table,
`usingDbTime`), so every job is already safe when a second instance appears. First job:
`TravelTopUpJob` (nightly 03:40 UTC) — the silent travel-time top-up the client used to trigger
once per app load. Per user with ≥2 locations: the 24h `lastTravelTopUpAt` allowance, oldest
stale pairs capped at 10, quiet stop on a spent budget. Clients see fresh rows on the next
bootstrap.

## Realtime (`ws/`)

`/ws` is a raw WebSocket (`config/WebSocketConfig`) that pushes one message, server to client:
`{"type":"dataVersion","value":N}`. A connect gets a hello carrying the account's current version
(so a reconnecting client re-checks for free), and every committed sync broadcasts the new version
to all of the user's sessions. A client that hears a version past the one it knows fetches the
bootstrap and adopts it — the stale-sync recovery, without having had to try a sync first.

- **Auth is the handshake.** `/ws` is not public, so the API chain authenticates the upgrade GET
  (bearer header for mobile, access cookie for web) before it reaches the handler;
  `ws/AuthenticatedUserHandshakeInterceptor` copies the user id onto the session. Spring's own
  `setAllowedOrigins` is set to the CORS origins — the handshake is cross-origin (web to API), and
  this is the cross-site WebSocket hijacking defence.
- **Liveness.** The one inbound frame is the client's keepalive ping, answered with
  `{"type":"pong"}` (through the concurrency decorator) so the client can tell a live socket from
  a half-open one and reconnect (no frame for a full ping interval -> reconnect, client side). The
  registry drops a session whose send throws, and a transport error closes it, so a dead socket
  does not leak.
- **The registry is local; the broadcaster is the scale seam.** `ws/WebSocketSessionRegistry` holds
  this instance's sockets (each wrapped in a `ConcurrentWebSocketSessionDecorator` so sends never
  race). `ws/DataVersionBroadcaster` is the interface a multi-instance deployment reimplements over
  Redis pub/sub; `LocalDataVersionBroadcaster` delivers straight to the registry for now.
  `sync/CalendarSyncService` calls it after the commit, never inside the transaction.
- `ws/CalendarRealtimeIntegrationTest` drives it over a real port: two sessions of one user both get
  the hello and the post-sync broadcast, and a tokenless handshake is refused.

## Security (current state)

`config/SecurityConfig` has two filter chains. The API chain is a stateless token
resource server: every request needs a valid RS256 access JWT except the endpoints in
`SecurityConfig.PUBLIC_ENDPOINTS` (`/actuator/health/**`, `/actuator/info`,
`GET /.well-known/jwks.json`, `POST /auth/{register,login,2fa,refresh,logout,verify-email,handoff,oauth/confirm}`,
`POST /auth/password-reset[/confirm]`, `/error`). New public endpoints go in that one list.
Swagger/OpenAPI is open under the `local` profile and elsewhere requires `ROLE_ADMIN`
**and** a 2FA-verified session (`amr` contains `mfa`, an `AuthorizationManager` in
`SecurityConfig`), matching the web's other admin tools so a password-only admin token can't
read the schema. The JWT's `role` claim maps to `ROLE_USER` / `ROLE_ADMIN`. The security
chain's 401 and 403 answer with the same RFC 7807 ProblemDetail body as the rest of the API
(`web/ProblemDetailAuthenticationEntryPoint` / `ProblemDetailAccessDeniedHandler`, wrapping
Spring's bearer entry point so `WWW-Authenticate` survives); a CORS reject carries one too
(`web/ProblemDetailCorsProcessor`). These run in the filter chain, before the
DispatcherServlet, so `GlobalExceptionHandler` never sees them. Besides signature, `iss`, `aud` and `exp`,
the decoder requires the token's `sid` family to still have a `sessions` row
(`auth/SessionFamilyValidator`), so sign-out, reuse detection and a password change or reset
end access tokens at once, not after 15 minutes. A sign-in that passed the emailed 2FA code
carries `amr: ["pwd","otp","mfa"]` (stored as `sessions.twoFactorVerified`, copied on
rotation); the web's admin tools require it. API responses carry
`Content-Security-Policy: default-src 'none'; frame-ancestors 'none'` (not Swagger UI).
Actuator exposes only `health` and `info` over HTTP.

Two clients, two token transports (`auth/ClientType`):

- **Mobile** sends `Authorization: Bearer` and gets tokens in JSON bodies; refresh/logout
  take the refresh token in the body.
- **Web** gets tokens as HttpOnly cookies from `auth/AuthCookies` and never sees them in a
  body (only the expiry times). Login/2FA opt in with `"client":"web"` (default `mobile`); a
  handoff code remembers which client started the provider sign-in; refresh/logout with no
  body read the refresh cookie. Access cookie: `Domain=${AUTH_COOKIE_DOMAIN}`, `Path=/`,
  SameSite=Lax, so the web server receives it too. Refresh cookie: host-only, `Path=/`,
  SameSite=Strict. Names and domain are `circadium.auth.cookies` (`AuthCookieProperties`);
  `AUTH_COOKIE_DOMAIN` is required outside `local` (blank there: host-only, not Secure).
  Deployed names carry the browser prefixes (`__Secure-circadium_access`,
  `__Host-circadium_refresh`; staging `__Secure-circadium_staging_access`,
  `__Host-circadium_staging_refresh`), so no sibling subdomain can plant a same-named refresh
  cookie; `local` keeps `circadium_access` / `circadium_refresh`, since prefixes need Secure.
  A prefixed name that the browser would drop (not Secure, or `__Host-` with a Domain) fails
  startup. Staging uses its own cookie names because prod's access cookie also reaches
  staging's subdomains. The web's `AUTH_ACCESS_COOKIE` must match the access name.
- `auth/CookieBearerTokenResolver` takes the header first, then the access cookie, but never
  the cookie on a public endpoint (Spring 401s an invalid token even where none is required,
  so a stale cookie would break login and refresh).
- `GET /auth/session` is the web's server-side session read (the protected layout and
  `getSession` render from it since the 2.6 cutover): the DB-checked user row (name, email,
  role, 2FA flag, provider sign-ins, `onboardedAt`/`aiMode`/`aiModel`) plus
  `accessTokenExpiresAt` and the `amr`-derived `twoFactorVerified`. Answers 401
  `session_ended` for a deleted account or a token issued before the last password change
  (second granularity, same-second accepted — the retired web `getSession` rule; session
  family liveness is already the decoder's job via `SessionFamilyValidator`).

CSRF: Spring's CSRF tokens are off. `config/CorsConfig` is a servlet filter (after the
correlation id, before the rate limiter and Spring Security) that allows credentialed calls
from `circadium.cors.allowed-origins` (default `WEB_BASE_URL`) and refuses, with 403, any
request carrying another `Origin`, so cross-site and sibling-subdomain pages cannot use a
browser's cookies. GET endpoints must stay free of side effects: browsers send no `Origin`
on plain GETs.

The OAuth chain (ordered first) matches only `/oauth2/authorization/**` and
`/login/oauth2/code/**`: sign-in with Google, Microsoft and Apple (`auth/oauth`, one
`SignInProvider` per provider), run by Spring Security's OAuth 2.0 client. PKCE is on for
Google and Microsoft and off for Apple, which documents no PKCE parameters (Spring 7's default
is on). It is the only place a session exists (cookie `circadium_oauth`, 10 minutes, SameSite=None
outside `local` because Apple returns with a cross-site form POST, which browsers never send Lax
cookies on), holding state/PKCE/nonce plus the caller's `client` + `challenge` for the round trip;
`OAuthLoginHandler` ends it on the callback and redirects to the configured web or mobile
completion URL with `?code=` (a 60-second one-time handoff code, stored hashed in
`oauth_handoff_codes`), `?status=verification_sent`, or `?error=`. `POST /auth/handoff` trades the
code plus the client's verifier for normal tokens. Accounts match on the NextAuth-era `accounts`
row (provider + subject; Microsoft's subject is `oid`, because its `sub` is pairwise per app
registration). An email the provider vouches for (Google's and Apple's `email_verified`) gets an
account at once; any other (every Microsoft one) gets a row in `oauth_pending_signups` and an
emailed link to `/auth/oauth/confirm`, and `POST /auth/oauth/confirm` creates the account without
signing anyone in. An email that already has an account is refused, never auto-linked (for an
unvouched email by a notice mailed to the owner, so the browser cannot probe addresses).
Provider tokens are never stored, except Apple's refresh token on its `accounts` row, which account
deletion uses to revoke the app at Apple (`AppleTokenRevoker`). Provider specifics: Microsoft uses
the `common` endpoints and `MicrosoftIssuerValidator` (the issuer must be the template with the
token's own `tid`); Apple's client secret is an ES256 JWT `AppleClientSecret` signs per request,
its callback is a POST that `CorsConfig` lets through, and the name arrives only in the first
callback's `user` form field. Settings live under `circadium.oauth`: `OAUTH_PROVIDERS` (default
`google,microsoft,apple`) lists the providers offered, and each listed one must be configured
outside `local` (startup fails otherwise; `local` switches unconfigured ones off):
`GOOGLE_CLIENT_ID`/`_SECRET`, `MICROSOFT_CLIENT_ID`/`_SECRET` (the calendar-import Entra app),
`APPLE_CLIENT_ID` (the Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (the
`.p8`). The web's `NEXT_PUBLIC_OAUTH_PROVIDERS` must list the same set. Each provider must have
`${AUTH_ISSUER}/login/oauth2/code/<provider>` registered. The in-memory session is
single-instance only, like the rate limiter.

Abuse controls on the public auth endpoints, two layers:

- `auth/RateLimitFilter` — per-IP Bucket4j buckets held in memory (Caffeine), running
  before Spring Security. Correct only while the server is a single instance. Rules match
  the decoded path with `PathPatternRequestMatcher`, as Spring Security and the handlers do;
  keying on the raw request URI let `/auth/l%6Fgin` skip the login bucket.
- `auth/LoginThrottle` — per-email lockout in `auth_lockouts` (5th failure locks 1 min,
  doubling to a 1 h cap, forgotten after 24 h), keyed whether or not the account exists.

New passwords (register, reset, change) go through `auth/PasswordPolicy`: 12+ characters
counted as code points with runs of spaces collapsed, at most 72 bytes (bcrypt), no
composition rules, and not in Have I Been Pwned's range API (`external/passwords`, k-anonymity:
only 5 hex characters of the SHA-1 leave; unreachable means accepted, with a warning).
Existing shorter passwords still sign in. Tests replace the lookup with `FakeBreachedPasswords`
(in `TestcontainersConfiguration`), so no test reaches the network.

Sensitive changes by a signed-in caller re-check the current password through
`auth/CurrentPasswordCheck`, under the login lockout: password change, account deletion
request, `POST /account/email` (emails a link to the new address and a notice to the current
one; the account moves when the link is opened, and the old address is told again) and
`POST /account/two-factor` (emails the account on every change). Provider-only accounts get
`no_password` for the email and 2FA endpoints. A password change or reset also deletes the
user's pending email-change tokens.

Security events go to `audit_log` through `auth/AuditLogger`, which writes in its own
transaction (`REQUIRES_NEW`) so rows survive the failing request that produced them.
Because `audit_log` has a cascading FK to `users`, never record an event for a user row
the current transaction has locked (email change, deletion): the separate audit
transaction would wait on that lock forever. Flows that mutate the user do their writes in
a `TransactionTemplate` block and audit (and mail) after it commits.

Mail (`external/mail`, settings under `circadium.mail`): `ResendAccountMailer` when
`RESEND_API_KEY` is set, sending on a background pool with retries and an idempotency key;
otherwise `LoggingAccountMailer`, which is only allowed under `local` (it logs tokens
there) — any other profile refuses to start without a key. `WEB_BASE_URL` (the web app's
origin, used for emailed links) is required outside `local`. Tests swap in
`RecordingAccountMailer`.

Analytics erasure (`external/analytics`, settings under `circadium.analytics.posthog`): with
`POSTHOG_PERSONAL_API_KEY` (scope `person:write`) and `POSTHOG_PROJECT_ID` set, a confirmed account
deletion erases the user's PostHog person (the web identifies people by user id) and their events,
after the commit and on a background thread, retried on 429/5xx/network errors; a failure goes to
Sentry with the user id for a manual erasure. Optional in every profile: without both values startup
logs a warning and deletion skips it. Tests swap in `RecordingAnalyticsEraser`.

The uuid token tables (`VerificationToken`, `PasswordResetToken`, `AccountDeletionToken`)
store the **SHA-256 hash** of the token (`auth/TokenHashing`), like refresh tokens and handoff
codes — the raw value exists only in the emailed link, so a database read yields nothing
usable (plan 1.15). `TwoFactorToken` stays raw: a 6-digit code has too small a space for a
stored hash to protect, and online guessing is already throttled by the login lockout. Tokens
are issued for the stored email casing, since the consumer looks them up exactly. The web on
this branch no longer touches these tables; a rollback to the retired NextAuth build on `main`
would read raw — so after such a rollback, only tokens issued by the Java build in the window
before it (≤1 h-lived) would not verify, and a reissue fixes them. This was the deliberate
trade for hashing at rest.

Existing users: change their columns with the targeted updates in `UserRepository`
(`updatePassword`, `updateVerifiedEmail`), never by saving a `User` loaded earlier. Saving
rewrites every column, `dataVersion` included, and the web's sync bumps that concurrently.

Time: `timestamp(3)` columns hold UTC wall-clock. Use `persistence/DbTime` for "now"
(millisecond-truncated) and for every `JdbcTemplate` timestamp parameter or result;
Hibernate entities handle it automatically.

Token settings live under `circadium.auth` (`auth/AuthProperties`):

- `AUTH_ISSUER` — required outside `local` (defaults to `http://localhost:8080` there).
- Signing keys: `CIRCADIUM_AUTH_SIGNINGKEYS_<n>_KID` + `CIRCADIUM_AUTH_SIGNINGKEYS_<n>_PRIVATEKEY`
  (PKCS#8 PEM). Index 0 signs; all verify and are published in the JWKS. Rotate by
  inserting the new key at index 0 and dropping the old one after an access-token lifetime.
- With no keys configured, `local` generates an ephemeral key (tokens die on restart);
  every other profile refuses to start.

Refresh tokens are opaque, stored only as SHA-256 hashes in `sessions`, rotated on every
use, and grouped by `familyId`; replaying a rotated token deletes the whole family. A
sign-in lasts `refresh-token-ttl` (30 days) from the sign-in: rotation copies the family's
`expiresAt`, so use never extends it.
Rotated rows must be kept until expiry or reuse becomes undetectable. A refresh locks the
user row before its session row (`UserRepository.findByRefreshTokenHashForShare`), so anything
that ends a user's sessions must update the user row first, in the same transaction, as the
password change (`POST /account/password`) and the reset do; otherwise a refresh in flight
survives it. The password change ends every session, the caller's included, and hands the
caller a new one in the response (cookies for web, body for mobile). In tests, use
`SecurityMockMvcRequestPostProcessors.jwt()` for endpoints that only need an authenticated
caller, and real tokens from `TokenService` when the token itself is under test.

## Package layout

All packages live under `app.circadium` (component scan root). Each has a
`package-info.java` describing its responsibility:

- `config` — security, CORS, Jackson, WebSocket, and OpenAPI configuration beans.
- `auth` — credential/OAuth/2FA/refresh controllers, token service, filters, rate limiting.
- `account` — the GDPR data export/import pair and the small profile settings (name, AI
  mode/model, onboarding completion).
- `ai` — the assistant's Anthropic proxy: request validation, per-user throttle, stream relay, usage
  metering and budgets.
- `sync` — the optimistic-concurrency sync transaction and per-table change handlers.
- `calendar` — bootstrap and per-domain direct-action endpoints.
- `feedback` — support messages and the suggestion wall.
- `ws` — WebSocket handler, per-user session registry, dataVersion publisher.
- `jobs` — scheduled jobs (push, external-calendar refresh, token cleanup), ShedLock-guarded.
- `seed` — the local development seed (`DemoSeeder`): admin account + compact demo dataset;
  local profile only, gated on `circadium.seed.enabled`.
- `external` — Google Calendar, Microsoft Graph, ICS, Google Places/Routes, Resend mail.
- `admin` — administrative endpoints (feedback inspector), gated `/admin/**` in the security
  chain (ADMIN + 2FA-verified sign-in).

## Project-wide rules (inherited from the repo root)

- No emojis in code, comments, or docs.
- Comments explain *why*, not *what*; no narration or changelog comments.
- No summary / changelog / migration-notes markdown files in the repo.
- Spell out "category" (never "cat"); the location surface is "Locations" (never "Places").
