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

export function setSession(session: Session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function getSession(): Session | null {
  const session = localStorage.getItem(SESSION_KEY);
  return session ? JSON.parse(session) : null;
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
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

export function authHeaders() {
  const session = getSession();
  return { Authorization: `Bearer ${session?.token || ""}` };
}
