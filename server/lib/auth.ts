import fs from "fs";
import path from "path";
import crypto from "crypto";
import dotenv from 'dotenv';

dotenv.config();
export interface User {
  id: string;
  username: string;
  globalName?: string; // Added for Discord full name
  email: string;
  avatar?: string;
  banner?: string;
  discordId: string;
  discordToken?: string;
  refreshToken?: string; // Added for Discord Refresh Token
  discordSecret?: string;
  githubId?: string;
  githubToken?: string;
  sessionToken?: string; // Added for session mapping
  createdAt: string;
}

export function sanitizeUser(user: User): Partial<User> {
  const { 
    discordToken, 
    refreshToken, 
    discordSecret, 
    githubToken, 
    sessionToken,
    ...safeUser 
  } = user;
  return safeUser;
}

const USERS_FILE = path.join(process.cwd(), "JSON", "users.json");

// Ensure JSON directory exists
function ensureJsonDir() {
  const dir = path.dirname(USERS_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function loadUsers(): User[] {
  ensureJsonDir();
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([]));
    return [];
  }
  try {
    const data = fs.readFileSync(USERS_FILE, "utf-8");
    const parsed = JSON.parse(data);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.error("Error loading users:", e);
    return [];
  }
}

function saveUsers(users: User[]) {
  ensureJsonDir();
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
}

export function findUserByDiscordId(discordId: string): User | undefined {
  const users = loadUsers();
  return users.find((u) => u.discordId === discordId);
}

export function createUser(
  discordId: string,
  username: string,
  email: string,
  avatar?: string,
  banner?: string,
  discordToken?: string,
  refreshToken?: string,
  globalName?: string
): User {
  const users = loadUsers();
  const existingUser = users.find((u) => u.discordId === discordId);

  if (existingUser) {
    let changed = false;
    if (discordToken && existingUser.discordToken !== discordToken) {
      existingUser.discordToken = discordToken;
      changed = true;
    }
    if (refreshToken && existingUser.refreshToken !== refreshToken) {
      existingUser.refreshToken = refreshToken;
      changed = true;
    }
    if (avatar && existingUser.avatar !== avatar) {
      existingUser.avatar = avatar;
      changed = true;
    }
    if (banner && existingUser.banner !== banner) {
      existingUser.banner = banner;
      changed = true;
    }
    if (username && existingUser.username !== username) {
      existingUser.username = username;
      changed = true;
    }
    if (globalName && existingUser.globalName !== globalName) {
      existingUser.globalName = globalName;
      changed = true;
    }
    // Sync discordSecret from environment if available and not set
    if (process.env.DISCORD_CLIENT_SECRET && existingUser.discordSecret !== process.env.DISCORD_CLIENT_SECRET) {
      existingUser.discordSecret = process.env.DISCORD_CLIENT_SECRET;
      changed = true;
    }

    if (changed) {
      saveUsers(users);
    }
    return existingUser;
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
    totalTransactions: 0
  };

  users.push(user);
  saveUsers(users);

  return user;
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

// In-memory storage for Discord tokens mapped by session (persisted by users.json)
const tokenStore: Map<string, string> = new Map();

// Initialize tokenStore from existing users
const initializeTokenStore = () => {
  const users = loadUsers();
  users.forEach(user => {
    if (user.discordToken) {
      // For existing users, we might not have the sessionToken, 
      // but we can generate a temporary one or rely on the login flow to re-populate
      // Since we want persistency across restarts, let's use a better approach in getSessionUser
    }
  });
};
initializeTokenStore();

export function storeDiscordToken(sessionToken: string, accessToken: string): void {
  tokenStore.set(sessionToken, accessToken);
}

export function getDiscordToken(sessionToken: string): string | undefined {
  const token = tokenStore.get(sessionToken);
  if (token) return token;
  
  // Fallback: If not in memory (after restart), try to find by checking users
  const users = loadUsers();
  // We look for any user that might have this token stored as their sessionToken
  const user = users.find(u => (u as any).sessionToken === sessionToken);
  if (user && user.discordToken) {
    // Re-populate memory store
    tokenStore.set(sessionToken, user.discordToken);
    return user.discordToken;
  }
  return undefined;
}

export function getSessionUser(sessionToken: string): User | undefined {
  // Try memory store first
  const discordToken = tokenStore.get(sessionToken);
  const users = loadUsers();
  
  if (discordToken) {
    const user = users.find(u => u.discordToken === discordToken);
    if (user) return user;
  }
  
  // Fallback: search by stored sessionToken
  const user = users.find(u => (u as any).sessionToken === sessionToken);
  if (user) {
    if (user.discordToken) {
      tokenStore.set(sessionToken, user.discordToken);
    }
    return user;
  }
  
  return undefined;
}

export function updateUserToken(discordId: string, discordToken: string): User | undefined {
  const users = loadUsers();
  const user = users.find((u) => u.discordId === discordId);
  
  if (user) {
    user.discordToken = discordToken;
    saveUsers(users);
  }
  
  return user;
}

export function linkGithubToUser(
  userId: string,
  githubId: string,
  username: string,
  email: string,
  avatar?: string,
  githubToken?: string
): User | undefined {
  const users = loadUsers();
  const userIndex = users.findIndex((u) => u.id === userId);

  if (userIndex === -1) return undefined;

  users[userIndex] = {
    ...users[userIndex],
    githubId,
    // We keep the original username/email if they exist, but we could update them if needed
    // For now, let's just store the github info
    githubToken,
    avatar: users[userIndex].avatar || avatar, // Use github avatar if user doesn't have one
  };

  saveUsers(users);
  return users[userIndex];
}

export function findUserByGithubId(githubId: string): User | undefined {
  const users = loadUsers();
  return users.find((u) => u.githubId === githubId);
}

export function createGithubUser(
  githubId: string,
  username: string,
  email: string,
  avatar?: string,
  githubToken?: string
): User {
  const users = loadUsers();
  const existingUser = users.find((u) => u.githubId === githubId);

  if (existingUser) {
    if (githubToken) {
      existingUser.githubToken = githubToken;
      saveUsers(users);
    }
    return existingUser;
  }

  const user: User = {
    id: crypto.randomUUID(),
    discordId: `gh_${githubId}`, // Placeholder for compatibility
    githubId,
    username,
    email,
    avatar,
    githubToken,
    createdAt: new Date().toISOString(),
  };

  users.push(user);
  saveUsers(users);

  return user;
}
