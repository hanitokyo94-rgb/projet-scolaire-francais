import crypto from "crypto";
import dotenv from "dotenv";
import { repos } from "../../shared/repos/registry.js";
import {
  setSession as redisSetSession,
  getSession as redisGetSession,
  deleteSession as redisDeleteSession,
} from "../db/redis/session-store.js";

dotenv.config({ override: true });

export interface User {
  id: string;
  username: string;
  globalName?: string;
  email: string;
  avatar?: string;
  banner?: string;
  discordId: string;
  discordToken?: string;
  refreshToken?: string;
  discordSecret?: string;
  githubId?: string;
  githubToken?: string;
  sessionToken?: string;
  createdAt: string;
}

export function sanitizeUser(user: User): Partial<User> {
  const { discordToken, refreshToken, discordSecret, githubToken, sessionToken, ...safeUser } = user;
  return safeUser;
}

/** Persist a session: sessionToken → { discordId, accessToken } (Redis-backed). */
export async function storeSession(
  sessionToken: string,
  discordId: string,
  accessToken?: string
): Promise<void> {
  await redisSetSession(sessionToken, { discordId, accessToken });
}

export async function loadUsers(): Promise<User[]> {
  try {
    const users = await repos.userRepo.getAll();
    return (users ?? []) as User[];
  } catch {
    return [];
  }
}

export async function findUserByDiscordId(discordId: string): Promise<User | undefined> {
  try {
    const user = await repos.userRepo.getByDiscordId(discordId);
    return user as User | undefined;
  } catch {
    return undefined;
  }
}

export async function createUser(
  discordId: string,
  username: string,
  email: string,
  avatar?: string,
  banner?: string,
  discordToken?: string,
  refreshToken?: string,
  globalName?: string
): Promise<User> {
  const existing = (await repos.userRepo.getByDiscordId(discordId)) as User | null;

  if (existing) {
    let changed = false;
    if (discordToken && existing.discordToken !== discordToken) { existing.discordToken = discordToken; changed = true; }
    if (refreshToken && existing.refreshToken !== refreshToken) { existing.refreshToken = refreshToken; changed = true; }
    if (avatar && existing.avatar !== avatar) { existing.avatar = avatar; changed = true; }
    if (banner && existing.banner !== banner) { existing.banner = banner; changed = true; }
    if (username && existing.username !== username) { existing.username = username; changed = true; }
    if (globalName && existing.globalName !== globalName) { existing.globalName = globalName; changed = true; }
    // SECURITY: never persist the OAuth client secret on user records. Scrub any
    // legacy value so it stops leaking into serialized sessions/responses.
    if ((existing as any).discordSecret) { delete (existing as any).discordSecret; changed = true; }
    if (changed) await repos.userRepo.save(existing);
    return existing;
  }

  const user: User & { balance?: number; currency?: string; totalTransactions?: number } = {
    id: crypto.randomUUID(),
    discordId,
    username,
    globalName,
    email,
    avatar,
    banner,
    discordToken,
    refreshToken,
    createdAt: new Date().toISOString(),
    balance: 0,
    currency: "USD",
    totalTransactions: 0,
  };

  await repos.userRepo.save(user);
  return user;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// ── Preview OAuth mock ───────────────────────────────────────────────────────
// Sandbox/preview environments never have real Discord application credentials
// (the client secret lives in Vault and is injected by k8s). With OAUTH_MOCK=1
// the OAuth callbacks skip the token exchange and log in as a deterministic
// preview identity; everything downstream — user record, redis session,
// one-time ticket — runs the exact production path. Never set OAUTH_MOCK in a
// deployment that serves real users.

export function isOAuthMockEnabled(): boolean {
  return process.env.OAUTH_MOCK === "1";
}

export function getMockDiscordUser() {
  return {
    id: "1268500000000000001",
    username: "preview-user",
    global_name: "Preview User",
    display_name: "Preview User",
    email: "preview-user@droxbot.online",
    // Avatar « locale » : la clé locale:preview-rose est résolue côté client
    // vers /avatar-preview-rose.png (la rose dédiée du compte de démo) au
    // lieu d'un hash CDN Discord.
    avatar: "local:preview-rose" as string | null,
    banner: null as string | null,
  };
}

export async function createMockLogin(): Promise<{ user: User; sessionToken: string }> {
  const mock = getMockDiscordUser();
  const user = await createUser(
    mock.id,
    mock.username,
    mock.email,
    mock.avatar ?? undefined,
    mock.banner ?? undefined,
    "mock-access-token",
    undefined,
    mock.global_name,
  );
  const sessionToken = generateSessionToken();
  await storeSession(sessionToken, user.discordId, "mock-access-token");
  return { user, sessionToken };
}

export async function storeDiscordToken(sessionToken: string, accessToken: string): Promise<void> {
  const existing = await redisGetSession(sessionToken);
  if (existing) {
    await redisSetSession(sessionToken, { ...existing, accessToken });
  }
}

export async function refreshDiscordToken(discordId: string, oldToken: string): Promise<string | undefined> {
  try {
    const res = await fetch('https://discord.com/api/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID!,
        client_secret: process.env.DISCORD_CLIENT_SECRET!,
        grant_type: 'refresh_token',
        refresh_token: oldToken,
      }),
    });

    if (!res.ok) return undefined;

    const data = await res.json();
    return data.access_token;
  } catch {
    return undefined;
  }
}

export async function clearSession(sessionToken: string): Promise<void> {
  await redisDeleteSession(sessionToken);
}

const DISCORD_API_URL = "https://discord.com/api/v10";
const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const activeGuildsFetches = new Map<string, Promise<any[]>>();
const GUILDS_CACHE_TTL = 30_000; // 30 seconds

export async function fetchUserGuilds(discordToken: string): Promise<any[]> {
  const cached = guildsCache.get(discordToken);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let activeFetch = activeGuildsFetches.get(discordToken);
  if (!activeFetch) {
    activeFetch = (async () => {
      try {
        const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
          headers: { Authorization: `Bearer ${discordToken}` },
        });
        if (!res.ok) {
          throw new Error(`Discord API responded with status ${res.status}`);
        }
        const data = await res.json() as any[];
        guildsCache.set(discordToken, { data, expiresAt: Date.now() + GUILDS_CACHE_TTL });
        return data;
      } catch (err) {
        activeGuildsFetches.delete(discordToken);
        throw err;
      } finally {
        activeGuildsFetches.delete(discordToken);
      }
    })();
    activeGuildsFetches.set(discordToken, activeFetch);
  }

  return activeFetch;
}

let botGuildsCache: { data: string[]; expiresAt: number } | null = null;
let activeBotGuildsFetch: Promise<string[]> | null = null;
const BOT_GUILDS_CACHE_TTL = 60_000; // 60 seconds

export async function fetchBotGuildIds(): Promise<string[]> {
  if (botGuildsCache && botGuildsCache.expiresAt > Date.now()) {
    return botGuildsCache.data;
  }
  if (!activeBotGuildsFetch) {
    activeBotGuildsFetch = (async () => {
      try {
        const token = process.env.DISCORD_BOT_TOKEN;
        if (!token) return [];
        const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
          headers: { Authorization: `Bot ${token}` },
        });
        if (!res.ok) return [];
        const data = await res.json() as any[];
        const ids = data.map((g: any) => g.id);
        botGuildsCache = { data: ids, expiresAt: Date.now() + BOT_GUILDS_CACHE_TTL };
        return ids;
      } catch {
        return [];
      } finally {
        activeBotGuildsFetch = null;
      }
    })();
  }
  return activeBotGuildsFetch;
}

export async function getSessionUser(sessionToken: string): Promise<User | undefined> {
  const session = await redisGetSession(sessionToken);
  if (session?.discordId) {
    const user = (await repos.userRepo.getByDiscordId(session.discordId)) as User | null;
    if (user) return user;
  }
  return undefined;
}

export async function getDiscordToken(sessionToken: string): Promise<string | undefined> {
  const session = await redisGetSession(sessionToken);
  return session?.accessToken;
}

export async function updateUserToken(discordId: string, discordToken: string): Promise<User | undefined> {
  const user = (await repos.userRepo.getByDiscordId(discordId)) as User | null;
  if (user) {
    user.discordToken = discordToken;
    await repos.userRepo.save(user);
  }
  return user ?? undefined;
}

export async function linkGithubToUser(
  userId: string,
  githubId: string,
  username: string,
  email: string,
  avatar?: string,
  githubToken?: string
): Promise<User | undefined> {
  const user = (await repos.userRepo.getById(userId)) as User | null;
  if (!user) return undefined;
  const updated = { ...user, githubId, githubToken, avatar: user.avatar || avatar };
  await repos.userRepo.save(updated);
  return updated;
}

export async function findUserByGithubId(githubId: string): Promise<User | undefined> {
  try {
    const user = await repos.userRepo.getByGithubId(githubId);
    return user as User | undefined;
  } catch {
    return undefined;
  }
}

export async function createGithubUser(
  githubId: string,
  username: string,
  email: string,
  avatar?: string,
  githubToken?: string
): Promise<User> {
  const existing = await findUserByGithubId(githubId);
  if (existing) {
    if (githubToken) {
      existing.githubToken = githubToken;
      await repos.userRepo.save(existing);
    }
    return existing;
  }

  const user: User = {
    id: crypto.randomUUID(),
    discordId: `gh_${githubId}`,
    githubId,
    username,
    email,
    avatar,
    githubToken,
    createdAt: new Date().toISOString(),
  };
  await repos.userRepo.save(user);
  return user;
}
