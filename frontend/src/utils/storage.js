// Small values kept between launches, in the OS keychain/keystore (expo-secure-store).
// The JWT lives here. Every call swallows errors: a broken keystore must never crash the app.
import * as SecureStore from "expo-secure-store";

// SecureStore keys may only contain letters, digits, ".", "-" and "_".
const PREFIX = "cdc-connect.";

export const TOKEN_KEY = "token";
export const USER_KEY = "user";

export const storage = {
  async get(key, fallback = null) {
    try {
      const raw = await SecureStore.getItemAsync(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  async set(key, value) {
    try {
      await SecureStore.setItemAsync(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage unavailable */
    }
  },
  async remove(key) {
    try {
      await SecureStore.deleteItemAsync(PREFIX + key);
    } catch {
      /* storage unavailable */
    }
  },
};
