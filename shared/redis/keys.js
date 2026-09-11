import { getEnv } from "../config/env.js";
let _region = "";
export function initRegionPrefix() {
    _region = getEnv().REGION;
}
export function regionKey(key) {
    if (!_region || _region === "default")
        return key;
    return `{${_region}}:${key}`;
}
export function regionPrefix() {
    return _region && _region !== "default" ? `{${_region}}:` : "";
}
