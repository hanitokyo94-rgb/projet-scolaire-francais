import crypto from "crypto";
import dotenv from "dotenv";
import { repos } from "../../shared/repos/registry.js";

dotenv.config();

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

// In-memory token store: sessionToken → accessToken
const tokenStore: Map<string, string> = new Map();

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
    if (process.env.DISCORD_CLIENT_SECRET && existing.discordSecret !== process.env.DISCORD_CLIENT_SECRET) {
      existing.discordSecret = process.env.DISCORD_CLIENT_SECRET;
      changed = true;
    }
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
    discordSecret: process.env.DISCORD_CLIENT_SECRET,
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

export function storeDiscordToken(sessionToken: string, accessToken: string): void {
  tokenStore.set(sessionToken, accessToken);
}

export function getDiscordToken(sessionToken: string): string | undefined {
  return tokenStore.get(sessionToken);
}

export async function getSessionUser(sessionToken: string): Promise<User | undefined> {
  const discordToken = tokenStore.get(sessionToken);
  if (discordToken) {
    const users = await loadUsers();
    const found = users.find((u) => u.discordToken === discordToken);
    if (found) return found;
  }
  // Fallback: search by sessionToken field stored in the user record
  const users = await loadUsers();
  const user = users.find((u) => (u as any).sessionToken === sessionToken);
  if (user) {
    if (user.discordToken) tokenStore.set(sessionToken, user.discordToken);
    return user;
  }
  return undefined;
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
