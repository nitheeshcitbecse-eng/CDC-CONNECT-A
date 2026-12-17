// The one place that talks to the FastAPI backend.
// Every API error is { error: { code, message } }; ApiError.message is safe to show to users.
import { storage, TOKEN_KEY } from "../utils/storage";

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");

// Render's free tier can take ~50s to wake up, so allow a generous timeout.
const TIMEOUT_MS = 60000;
// Uploads also need time for the file itself on a slow mobile connection.
const UPLOAD_TIMEOUT_MS = 120000;

const NO_API_URL = "The server address isn't set. Add EXPO_PUBLIC_API_URL to .env and restart.";
const TIMEOUT_MESSAGE = "The server is taking too long to answer. Try again in a moment.";
const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again.";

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

// The ApiError for a failed response (data: its parsed JSON body, if any).
function errorFromResponse(status, data, sentToken) {
  const code = data?.error?.code;
  // Sign out only if the rejected token is still the current one (not after a fresh login).
  const sessionRejected = status === 401 || code === "account_rejected";
  if (sessionRejected && sentToken && sentToken === token && unauthorizedHandler) {
    unauthorizedHandler(data?.error?.message);
  }
  return new ApiError(data?.error?.message || `Request failed (${status})`, status, code);
}

export async function request(path, { method = "GET", body, query, raw = false, signal } = {}) {
  if (!API_URL) throw new ApiError(NO_API_URL, 0, "no_api_url");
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
    if (timedOut) throw new ApiError(TIMEOUT_MESSAGE, 0, "timeout");
    if (error?.name === "AbortError") throw error;
    throw new ApiError(NETWORK_MESSAGE, 0, "network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw errorFromResponse(response.status, data, sentToken);
  }

  if (raw) return response;
  if (response.status === 204) return null;
  return response.json();
}

// POST a FormData with upload progress (fetch can't report it; XMLHttpRequest can).
// onProgress(fraction) gets 0..1 as the file is sent. Resolves with the JSON body.
export function upload(path, form, { onProgress } = {}) {
  if (!API_URL) return Promise.reject(new ApiError(NO_API_URL, 0, "no_api_url"));
  const sentToken = token;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", buildUrl(path));
    xhr.timeout = UPLOAD_TIMEOUT_MS;
    xhr.setRequestHeader("Accept", "application/json");
    if (sentToken) xhr.setRequestHeader("Authorization", `Bearer ${sentToken}`);
    if (onProgress && xhr.upload) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) onProgress(Math.min(1, event.loaded / event.total));
      };
    }
    xhr.onload = () => {
      let data = null;
      try {
        data = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        data = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(data);
      else reject(errorFromResponse(xhr.status, data, sentToken));
    };
    xhr.onerror = () => reject(new ApiError(NETWORK_MESSAGE, 0, "network"));
    xhr.ontimeout = () => reject(new ApiError(TIMEOUT_MESSAGE, 0, "timeout"));
    xhr.send(form);
  });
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
