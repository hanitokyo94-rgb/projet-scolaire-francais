import axios from "axios";
import { authHeaders } from "@/lib/auth";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  config.headers = config.headers ?? {};
  Object.assign(config.headers, authHeaders());
  return config;
});

export function apiPath(endpoint: string): string {
  if (endpoint.startsWith("/api/")) return endpoint.slice(4);
  return endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
}
