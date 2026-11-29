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
  `eslint.config.mjs`. Lint is not transitive, so check an exported source map when
  importing a new shared entry.
- Colors and scales come from `@circadium/shared/theme/tokens` through `useTheme`.
- No web target: the API's CORS list does not allow `Authorization`.

## Commands (from `client/`)

- `pnpm --filter mobile start` -- dev server for Expo Go.
- `pnpm --filter mobile {type-check,lint,test}`.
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
│   └── calendar.ts       # GET /calendar/bootstrap
├── session/
│   ├── session.ts        # the session state machine; plain TS, injected transport/storage/clock
│   ├── storage.ts        # SecureStore entry, one per API URL
│   ├── services.ts       # wires the above for the app
│   └── SessionProvider.tsx  # context, AppState wiring, useServices / useSessionState
├── calendar/             # CalendarScreen, useCalendarBootstrap
├── components/           # SignInForm, DeviceChecks (__DEV__ only), Screen, Field, Button
└── theme/useTheme.ts
__tests__/                # support/harness.ts fakes the API at the fetch level
```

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
