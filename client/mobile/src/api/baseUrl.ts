import Constants from "expo-constants";

const DEV_API_PORT = 8080;

/**
 * In development the API runs on the machine that serves the bundle, so its
 * host comes from there and a changed DHCP address needs no edit. Throws when
 * there is nothing to derive it from: a guessed address would be sent a
 * password.
 */
export function resolveApiUrl(input: {
  override: string | undefined;
  hostUri: string | undefined;
  isDev: boolean;
}): string {
  const override = input.override?.trim();
  if (override) {
    if (!/^https?:\/\/[^/\s]/.test(override)) {
      throw new Error("EXPO_PUBLIC_API_URL must be an http(s) URL.");
    }
    return override.replace(/\/+$/, "");
  }
  if (!input.isDev) {
    throw new Error("EXPO_PUBLIC_API_URL is required outside development.");
  }
  const host = input.hostUri?.split("/")[0].replace(/:\d+$/, "");
  if (!host) {
    throw new Error(
      "The bundle host is unknown. Set EXPO_PUBLIC_API_URL instead.",
    );
  }
  return `http://${host}:${DEV_API_PORT}`;
}

export function apiUrl(): string {
  return resolveApiUrl({
    override: process.env.EXPO_PUBLIC_API_URL as string | undefined,
    hostUri: Constants.expoConfig?.hostUri,
    isDev: __DEV__,
  });
}
