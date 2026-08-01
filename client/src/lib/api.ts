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
