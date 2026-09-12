export interface User {
  id: string;
  username: string;
  email: string;
  avatar?: string;
  banner?: string;
  discordId: string;
  discordToken?: string;
  githubId?: string;
  githubToken?: string;
  createdAt: string;
}

export interface Session {
  user: User;
  token: string;
  selectedGuildId?: string;
}

export interface Guild {
  id: string;
  name: string;
  icon?: string;
  botMember: boolean;
}

const SESSION_KEY = "auth_session";

// Sync cache: read from localStorage immediately when module loads,
// so token is available before any API call fires.
let sessionCache: Session | null = (() => {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
})();

export function setSession(session: Session) {
  sessionCache = session;
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {}
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("login_success"));
  }
}

export function getSession(): Session | null {
  return sessionCache;
}

export function clearSession() {
  sessionCache = null;
  localStorage.removeItem(SESSION_KEY);
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

export function isAuthenticated(): boolean {
  return getSession() !== null;
}

export function updateSelectedGuild(guildId: string) {
  const session = getSession();
  if (session) {
    session.selectedGuildId = guildId;
    setSession(session);
  }
}

export function authHeaders(): Record<string, string> {
  const session = getSession();
  if (session?.token) {
    return { Authorization: `Bearer ${session.token}` };
  }
  return {};
}

/**
 * Re-sync the cached session user with the server (fires once on app load).
 * Older cached sessions were persisted before the backend exposed `avatar`
 * on the user object, so avatars stayed missing until the next full login.
 * Merging the fresh /api/auth/session user into the cache fixes that without
 * forcing a re-login; setSession re-dispatches `login_success` so the sidebar
 * and header re-render with the avatar in place.
 */
export async function refreshSessionUser(): Promise<void> {
  const session = getSession();
  if (!session?.token) return;
  try {
    const res = await fetch("/api/auth/session", {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data?.authenticated && data.user && data.token) {
      const merged: Session = {
        ...session,
        user: { ...session.user, ...data.user },
        token: data.token,
      };
      // Only rewrite storage when something actually changed — avoids an
      // event/render loop on every load.
      if (JSON.stringify(merged.user) !== JSON.stringify(session.user) || merged.token !== session.token) {
        setSession(merged);
      }
    }
  } catch {
    // Network hiccup — keep the cached session as-is.
  }
}
