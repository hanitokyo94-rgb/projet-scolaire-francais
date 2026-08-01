import { getSession } from "@/lib/auth";

export function authHeaders() {
  const s = getSession();
  return {
    Authorization: `Bearer ${s?.token ?? ""}`,
    "Content-Type": "application/json",
  };
}

export async function apiFetch(path: string, opts: RequestInit = {}) {
  const res = await fetch(path, {
    headers: { ...authHeaders(), ...opts.headers },
    ...opts,
  });
  if (!res.ok) {
    let errorText = "API request failed";
    try {
      const errJson = await res.json();
      errorText = errJson.error || errJson.message || errorText;
    } catch {
      try {
        errorText = await res.text();
      } catch {}
    }
    throw new Error(errorText);
  }
  return res.json();
}
