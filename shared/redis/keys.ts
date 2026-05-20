import { getEnv } from "../config/env.js";

let _region = "";

export function initRegionPrefix(): void {
  _region = getEnv().REGION;
}

export function regionKey(key: string): string {
  if (!_region || _region === "default") return key;
  return `{${_region}}:${key}`;
}

export function regionPrefix(): string {
  return _region && _region !== "default" ? `{${_region}}:` : "";
}
