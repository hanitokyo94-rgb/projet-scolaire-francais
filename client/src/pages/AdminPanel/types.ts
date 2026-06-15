export interface AIModel {
  id: string;
  modelId: string;
  displayName: string;
  providerId: string | null;
  apiKeyLabel: string;
  avatarUrl: string | null;
  emoji: string;
  rpm: number;
  role: "primary" | "fallback" | "disabled";
  priority: number;
  accessLevel: "public" | "vip";
  capabilities: string[];
  isEnabled: boolean;
  createdAt?: string;

  // Health and status parameters (calculated on backend)
  status?: "online" | "offline" | "degraded";
  uptimePercent?: number;
  avgResponseMs?: number;
  lastChecked?: string | null;
  history?: { success: boolean; checkedAt: string }[];
}

export interface AIProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKeys: { label: string; key: string }[];
  isActive: boolean;
  createdAt?: string;
}

export interface LavalinkNode {
  id: string;
  name: string;
  host: string;
  port: number;
  password?: string;
  secure: boolean;
  isEnabled: boolean;
  createdAt?: string;
}

export interface AdminLog {
  id: string;
  adminDiscordId: string;
  adminUsername: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  detail: any;
  ip: string | null;
  createdAt: string;
}

export interface UserBan {
  id: string;
  discordId: string;
  reason: string | null;
  bannedBy: string;
  bannedAt: string;
  expiresAt: string | null;
  active: boolean;
}

export interface GuildConfig {
  id: string;
  guildId: string;
  config: any;
  botEnabled: boolean;
  adminNote: string | null;
  updatedAt: string;
  updatedBy: string | null;
}

export interface RichGuild {
  id: string;
  name: string;
  icon: string | null;
  memberCount: number;
  botEnabled: boolean;
  adminNote: string | null;
  plan: string;
}

export interface BotUser {
  id: string;
  discordId: string;
  username: string;
  displayName: string | null;
  avatarHash: string | null;
  avatarUrl: string | null;
  initials: string;
  createdAt: string;
  lastSeenAt: string | null;
  banStatus: {
    isBanned: boolean;
    reason: string | null;
    expiresAt: string | null;
  } | null;
}
