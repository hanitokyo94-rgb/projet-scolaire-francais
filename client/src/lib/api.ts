import axios from "axios";
import { authHeaders } from "@/lib/auth";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  config.headers = config.headers || ({} as any);
  Object.assign(config.headers, authHeaders());
  return config;
});

let loginGraceEndTime = 0;
const LOGIN_GRACE_MS = 5000;
let pendingRequests: Array<() => void> = [];

if (typeof window !== "undefined") {
  window.addEventListener("login_success", () => {
    loginGraceEndTime = Date.now() + LOGIN_GRACE_MS;
  });

  window.addEventListener("session_ready", () => {
    const requests = [...pendingRequests];
    pendingRequests = [];
    requests.forEach((cb) => cb());
  });

  const raw = localStorage.getItem("auth_session");
  if (raw) {
    loginGraceEndTime = Date.now() + LOGIN_GRACE_MS;
    const requests = [...pendingRequests];
    pendingRequests = [];
    requests.forEach((cb) => cb());
  }
}

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const isOnLoginPage = typeof window !== "undefined" && window.location.pathname.startsWith("/login");
      const isInGracePeriod = Date.now() < loginGraceEndTime;
      // Don't redirect if already on login page or within grace period
      if (!isOnLoginPage && !isInGracePeriod) {
        window.location.href = "/login";
      }
    }
    return Promise.reject(error);
  }
);

export function apiPath(endpoint: string): string {
  if (endpoint.startsWith("/api/")) return endpoint.slice(4);
  return endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
}

/** Extract a human-readable message from an unknown thrown value (axios error, Error, or other). */
export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    return err.response?.data?.error || err.response?.data?.message || err.message;
  }
  if (err instanceof Error) return err.message;
  return String(err);
}

/** Extract the machine error code the API returns as `response.data.error`, if present. */
export function getApiErrorCode(err: unknown): string | undefined {
  if (axios.isAxiosError(err)) return err.response?.data?.error;
  return undefined;
}
