import * as SecureStore from "expo-secure-store";

export type SessionStorage = {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  clear(): Promise<void>;
};

/**
 * One entry per API, so a token from one is never sent to another. SecureStore
 * keys allow few characters; every other one is escaped, the escape character
 * included, so two URLs cannot share a key.
 */
export function sessionStorageKey(apiUrl: string): string {
  const escaped = apiUrl.replace(
    /[^A-Za-z0-9.-]/g,
    (char) => `_${char.charCodeAt(0).toString(16)}_`,
  );
  return `circadium.session.${escaped}`;
}

export function createSecureSessionStorage(apiUrl: string): SessionStorage {
  const key = sessionStorageKey(apiUrl);
  const options: SecureStore.SecureStoreOptions = {
    // A refresh can finish while the phone is locked, and failing to store the
    // rotated token then would cost the sign-in. Stays out of backups.
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  };
  return {
    read: () => SecureStore.getItemAsync(key, options),
    write: (value) => SecureStore.setItemAsync(key, value, options),
    clear: () => SecureStore.deleteItemAsync(key, options),
  };
}
