# Circadium mobile

Expo app (pnpm package `mobile`). Paths are relative to `client/mobile/`. It runs in
Expo Go on a phone against the Java API; there is no dev build, so only native modules
that ship inside Expo Go work, and config plugins have no effect.

## Rules

- **The SDK is dictated by the store build of Expo Go** (58). Do not bump it until a store
  build supports the target. Native packages go in through `expo install`, never by hand.
- **React is 19.3.0 here and newer in web.** React Native's renderer is built as 19.3.0;
  web stays on the patched 19.3.1 (the root `devDependencies` keep that copy hoisted).
  Metro resolves every `react` import to this app's copy, and `jest.config.js` maps it the
  same way. Both move with the SDK.
- **Jest is 30 here and 29 in the siblings**, because `jest-expo` 58 is built for 30.
- `@circadium/shared` is bundled as raw TS. The engine, the assistant, the thunks and the
  editing half of calendar-core stay out of the bundle: `no-restricted-imports` in
  `eslint.config.mjs`. Lint is not transitive, so run `check-bundle` after
  importing a new shared entry.
- Colors and scales come from `@circadium/shared/theme/tokens` through `useTheme`. React
  Native has no `color-mix`, `oklch` or relative colors: fills go through `theme/color.ts`,
  and a color from the API goes through `usableColor` first.
- No web target: the API's CORS list does not allow `Authorization`.

## Commands (from `client/`)

- `pnpm --filter mobile start` -- dev server for Expo Go.
- `pnpm --filter mobile {type-check,lint,test}`.
- `pnpm --filter mobile check-bundle` -- exports the iOS bundle and fails if the engine, the
  assistant or editing code is in it.
- `npx expo export --platform ios --output-dir <temp>` from `client/mobile/` -- bundling proof
  without a device.

The API address is the bundle host on port 8080 in development; `EXPO_PUBLIC_API_URL` in
`.env.local` overrides it and is required outside development (`--no-dev` included).

## Map

```
src/
├── app/                  # expo-router: _layout (session gate), sign-in, (signed-in)/
├── api/
│   ├── baseUrl.ts        # API address
│   ├── transport.ts      # send(): one request, no session; ApiError from shared
│   ├── client.ts         # apiRequest(): bearer, refresh-and-retry on 401, generation check
│   └── calendar.ts       # GET /calendar/bootstrap and /external-calendars
├── session/
│   ├── session.ts        # the session state machine; plain TS, injected transport/storage/clock
│   ├── storage.ts        # SecureStore entry, one per API URL
│   ├── services.ts       # wires the above for the app
│   └── SessionProvider.tsx  # context, AppState wiring, useServices / useSessionState
├── calendar/
│   ├── CalendarScreen.tsx     # data provider; loading and error screens
│   ├── useCalendarSource.tsx  # the read path: fetch, hold, refetch on foreground
│   ├── CalendarView.tsx       # position state; header, strip, gutter and pager
│   ├── Pager.tsx, DayHeaderStrip.tsx, HourGutter.tsx, HeaderBar.tsx
│   ├── DayPage.tsx, NativeTile.tsx, NowLine.tsx   # one page
│   ├── paging.ts, gridMetrics.ts, pageLayout.ts   # geometry, pure
│   ├── nativeTileStyle.ts, tileText.ts            # what a tile looks like and says, pure
│   └── clock.ts, useForeground.ts                 # now, today, zone, return to foreground
├── components/           # SignInForm, DeviceChecks (__DEV__ only), Screen, Field, Button
└── theme/                # useTheme, color (mixing without CSS), todayTint
__tests__/                # support/: harness.ts fakes the API at the fetch level, calendarFixtures.ts rows
```

## Calendar (read-only)

- Nothing is laid out here: `buildCalendarEvents` and `@circadium/shared/calendar-core/grid`
  and `/layout` place every tile, as on web. No minute arithmetic on instants; a template is
  never expanded again. Days step with `addDays`.
- Components read data through `useCalendarSource` only. Data is in memory and replaced whole.
  The bootstrap failing with nothing held is an error screen; imported calendars failing is a
  notice and never hides the rest.
- The pager's width and opening page are fixed while it is mounted. Today, a view switch,
  rotation and a zone change mount a new one (`useMountedPager`), and the header strip counts
  from the same page. Paging changes `position.index` only.
- Held midnights belong to the zone they were made in: `useZone` re-anchors on a change.
- Only `NowLine` ticks by the minute.
- Layers inside a page carry an explicit `zIndex`. A plain absolute View is no stacking
  context in React Native, and its children's `zIndex` would compete with the whole page's.
- Single-sided tile lines are Views (`TileEdges`), not borders.

## Session

- The refresh token is only in SecureStore, the access token only in memory; neither, nor
  a password, is ever logged (`warn` takes fixed sentences).
- The API revokes a whole sign-in when a refresh token is presented twice. So refreshes are
  single-flight, the new token is stored before its access token is used, nothing refreshes
  in the background, and a sign-out waits for a refresh under way.
- `generation` changes on sign-in, sign-out and session end. Work started under an older one
  fails with `SessionChangedError`; the signed-in screens are keyed on it.
- Public endpoints (`/auth/login`, `2fa`, `refresh`, `logout`) go through `send` without a
  header: the API reads `Authorization` there too and answers 401 to a stale token.
- `session.signedIn(tokens)` is where any other way of signing in ends.
