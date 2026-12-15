// The single HTTP layer used by every service in src/api/services. Built on Axios.
//
// Response envelope from the Express backend:
//   success: { "data": <payload> }
//   error:   { "error": { "code": "VALIDATION_ERROR", "message": "...", "details": { field: "message" } } }
//
// Every call goes to the Express backend at API_BASE_URL (see src/config.js).

import axios from "axios";
import { API_BASE_URL } from "../config";

const TOKEN_KEY = "circufund_token";

export class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details || null;
  }
}

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

// No default Content-Type on purpose: Axios sets application/json for plain object bodies,
// and for FormData (file uploads) the browser must add "multipart/form-data; boundary=...".
// Forcing application/json would turn an upload into JSON and the backend would get no file.
const http = axios.create({
  baseURL: API_BASE_URL,
});

// Attach the saved sign-in token to every request.
http.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

/** Drop empty filters so they are not sent as query parameters. */
function cleanQuery(query) {
  const out = {};
  Object.entries(query || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "all") out[key] = String(value);
  });
  return out;
}

async function request(method, path, { query, body } = {}) {
  const hadToken = Boolean(tokenStore.get());
  let response;
  try {
    response = await http.request({ method, url: path, params: cleanQuery(query), data: body });
  } catch (error) {
    if (!error.response) {
      throw new ApiError(0, "NETWORK_ERROR", "Cannot reach the CircuFund server. Check your connection and try again.");
    }
    const { status, data } = error.response;
    const err = (data && data.error) || {};
    if (status === 401 && hadToken) window.dispatchEvent(new Event("cf:unauthorized"));
    throw new ApiError(status, err.code || "UNKNOWN_ERROR", err.message || "Something went wrong.", err.details);
  }

  // Let open screens refresh after any change (notification bell, lists, summaries).
  if (method !== "GET") window.dispatchEvent(new Event("cf:data-changed"));

  const payload = response.status === 204 ? null : response.data;
  return payload && Object.prototype.hasOwnProperty.call(payload, "data") ? payload.data : payload;
}

export const api = {
  get: (path, options) => request("GET", path, options),
  post: (path, body, options) => request("POST", path, { ...options, body }),
  put: (path, body, options) => request("PUT", path, { ...options, body }),
  patch: (path, body, options) => request("PATCH", path, { ...options, body }),
  delete: (path, options) => request("DELETE", path, options),
  raw: request,
};

// Every call goes to the Express backend at API_BASE_URL (see src/config.js).