// The one place that talks to the FastAPI backend.
// Every API error is { error: { code, message } }; ApiError.message is safe to show to users.
import { storage, TOKEN_KEY } from "../utils/storage";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");

// Render's free tier can take ~50s to wake up, so allow a generous timeout.
const TIMEOUT_MS = 60000;

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// The token is read from secure storage once and then kept in memory.
let token = null;
export const getToken = () => token;
export async function loadToken() {
  token = await storage.get(TOKEN_KEY);
  return token;
}
export async function saveToken(value) {
  token = value;
  if (value) await storage.set(TOKEN_KEY, value);
  else await storage.remove(TOKEN_KEY);
}

let unauthorizedHandler = null;
// Called when the server rejects the session (expired token, or the CDC rejected the account).
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

export function buildUrl(path, query) {
  const params = Object.entries(query || {})
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`);
  return API_URL + path + (params.length ? `?${params.join("&")}` : "");
}

const isFormData = (body) => typeof FormData !== "undefined" && body instanceof FormData;

export async function request(path, { method = "GET", body, query, raw = false, signal } = {}) {
  if (!API_URL) {
    throw new ApiError("The server address isn't set. Add EXPO_PUBLIC_API_URL to .env and restart.", 0, "no_api_url");
  }
  const sentToken = token;
  const headers = { Accept: "application/json" };
  const form = isFormData(body);
  if (body !== undefined && !form) headers["Content-Type"] = "application/json";
  if (sentToken) headers.Authorization = `Bearer ${sentToken}`;

  // Our own controller adds a timeout on top of the caller's signal.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, TIMEOUT_MS);
  const onAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) controller.abort();
    else signal.addEventListener("abort", onAbort);
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      signal: controller.signal,
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (timedOut) throw new ApiError("The server is taking too long to answer. Try again in a moment.", 0, "timeout");
    if (error?.name === "AbortError") throw error;
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0, "network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    const code = data?.error?.code;
    // Sign out only if the rejected token is still the current one (not after a fresh login).
    const sessionRejected = response.status === 401 || code === "account_rejected";
    if (sessionRejected && sentToken && sentToken === token && unauthorizedHandler) {
      unauthorizedHandler(data?.error?.message);
    }
    throw new ApiError(data?.error?.message || `Request failed (${response.status})`, response.status, code);
  }

  if (raw) return response;
  if (response.status === 204) return null;
  return response.json();
}

export const http = {
  get: (path, options) => request(path, { ...options, method: "GET" }),
  post: (path, body, options) => request(path, { ...options, method: "POST", body }),
  patch: (path, body, options) => request(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => request(path, { ...options, method: "DELETE" }),
};

// Uploaded files come back as /uploads/...; prefix them with the API host.
export function assetUrl(path) {
  if (!path) return null;
  return /^https?:\/\//.test(path) ? path : API_URL + path;
}
