import { resolveApiUrl } from "@/api/baseUrl";

describe("resolveApiUrl", () => {
  it("takes the host the bundle came from in development", () => {
    expect(
      resolveApiUrl({
        override: undefined,
        hostUri: "192.168.1.5:8081",
        isDev: true,
      }),
    ).toBe("http://192.168.1.5:8080");
  });

  it.each(["localhost:8081/path", "localhost"])("reads %s", (hostUri) => {
    expect(
      resolveApiUrl({ override: undefined, hostUri, isDev: true }),
    ).toBe("http://localhost:8080");
  });

  it.each([true, false])("prefers the override (dev: %s)", (isDev) => {
    expect(
      resolveApiUrl({
        override: " https://api.staging.circadium.app/ ",
        hostUri: "192.168.1.5:8081",
        isDev,
      }),
    ).toBe("https://api.staging.circadium.app");
  });

  it("refuses an override that is not an http URL", () => {
    expect(() =>
      resolveApiUrl({ override: "192.168.1.5", hostUri: undefined, isDev: true }),
    ).toThrow("EXPO_PUBLIC_API_URL");
  });

  it("throws outside development without an override", () => {
    expect(() =>
      resolveApiUrl({
        override: undefined,
        hostUri: "192.168.1.5:8081",
        isDev: false,
      }),
    ).toThrow("EXPO_PUBLIC_API_URL");
  });

  it("throws in development when the bundle host is unknown", () => {
    expect(() =>
      resolveApiUrl({ override: "", hostUri: undefined, isDev: true }),
    ).toThrow("bundle host");
  });
});
