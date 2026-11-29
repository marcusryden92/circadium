import * as SecureStore from "expo-secure-store";
import { createSecureSessionStorage, sessionStorageKey } from "@/session/storage";

jest.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: "device-only",
  getItemAsync: jest.fn(() => Promise.resolve(null)),
  setItemAsync: jest.fn(() => Promise.resolve()),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

describe("sessionStorageKey", () => {
  it("differs per API URL", () => {
    const urls = [
      "http://192.168.1.5:8080",
      "http://192.168.1.50:8080",
      "https://192.168.1.5:8080",
      "https://api.staging.circadium.app",
      "https://api.circadium.app",
      "https://api.circadium.app/a_2f_b",
      "https://api.circadium.app/a/b",
    ];
    expect(new Set(urls.map(sessionStorageKey)).size).toBe(urls.length);
  });

  it("uses only characters SecureStore accepts", () => {
    expect(sessionStorageKey("http://[fe80::1%25en0]:8080/x_y")).toMatch(
      /^[A-Za-z0-9._-]+$/,
    );
  });
});

it("keeps the entry on this device", async () => {
  const storage = createSecureSessionStorage("http://a:1");
  await storage.write("value");
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    sessionStorageKey("http://a:1"),
    "value",
    { keychainAccessible: "device-only" },
  );
});
