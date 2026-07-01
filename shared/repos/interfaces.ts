import type { GuildId, UserId } from "./types.js";
export type { GuildId, UserId };

export interface IUserRepo {
  getAll(): Promise<unknown[]>;
  getById(id: string): Promise<unknown | null>;
  getByDiscordId(discordId: string): Promise<unknown | null>;
  getByGithubId(githubId: string): Promise<unknown | null>;
  save(user: unknown): Promise<void>;
  saveMany(users: unknown[]): Promise<void>;
}

export interface IGuildSettingsRepo {
  getAll(): Promise<Record<GuildId, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, settings: unknown): Promise<void>;
  delete(guildId: GuildId): Promise<void>;
}

export interface ITicketRepo {
  getAll(): Promise<Record<string, unknown>>;
  getById(id: string): Promise<unknown | null>;
  getByGuildId(guildId: GuildId): Promise<Record<string, unknown>>;
  save(id: string, ticket: unknown): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ILevelRepo {
  getAll(): Promise<Record<GuildId, Record<UserId, unknown>>>;
  getByGuildId(guildId: GuildId): Promise<Record<UserId, unknown> | null>;
  getByUserId(guildId: GuildId, userId: UserId): Promise<unknown | null>;
  save(guildId: GuildId, userId: UserId, data: unknown): Promise<void>;
  saveGuild(guildId: GuildId, data: Record<UserId, unknown>): Promise<void>;
}

export interface IProtectionRepo {
  getAll(): Promise<Record<GuildId, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, config: unknown): Promise<void>;
}

export interface IWelcomeRepo {
  getAll(): Promise<Record<GuildId, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, config: unknown): Promise<void>;
}

export interface ISubscriptionRepo {
  getAll(): Promise<{ subscriptions: unknown[] }>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(sub: unknown): Promise<void>;
  remove(guildId: GuildId): Promise<void>;
}

export interface ICustomActionRepo {
  getAll(): Promise<Record<GuildId, unknown[]>>;
  getByGuildId(guildId: GuildId): Promise<unknown[]>;
  save(guildId: GuildId, actions: unknown[]): Promise<void>;
}

export interface IAutoroleRepo {
  getAll(): Promise<Record<GuildId, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, config: unknown): Promise<void>;
}

export interface IWarnRepo {
  getAll(): Promise<Record<GuildId, unknown[]>>;
  getByGuildId(guildId: GuildId): Promise<unknown[]>;
  add(guildId: GuildId, warn: unknown): Promise<void>;
  save(guildId: GuildId, warns: unknown[]): Promise<void>;
}

export interface IRedeemCodeRepo {
  getAll(): Promise<Record<string, unknown>>;
  getByCode(code: string): Promise<unknown | null>;
  save(code: string, data: unknown): Promise<void>;
}

export interface ICharacterPersonaRepo {
  getAll(): Promise<Record<string, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown[]>;
  getById(id: string): Promise<unknown | null>;
  save(id: string, data: unknown): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface IStreamingSubscriptionRepo {
  getAll(): Promise<unknown[]>;
  getByGuildId(guildId: GuildId): Promise<unknown[]>;
  save(sub: unknown): Promise<void>;
  remove(id: string): Promise<void>;
}

export interface IAIConversationRepo {
  getById(id: string): Promise<unknown | null>;
  getByGuildUser(guildId: GuildId, userId: UserId): Promise<unknown[]>;
  save(id: string, conv: unknown): Promise<void>;
  delete(id: string): Promise<void>;
  getMessages(conversationId: string): Promise<unknown[]>;
  addMessage(conversationId: string, message: unknown): Promise<void>;
}

export interface IServerMemoryRepo {
  get(guildId: GuildId, key: string): Promise<unknown | null>;
  save(guildId: GuildId, key: string, data: unknown): Promise<void>;
  delete(guildId: GuildId, key: string): Promise<void>;
}

export interface IUsageRepo {
  get(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, data: unknown): Promise<void>;
}

export interface ITempVoiceConfigRepo {
  getAll(): Promise<Record<GuildId, unknown>>;
  getByGuildId(guildId: GuildId): Promise<unknown | null>;
  save(guildId: GuildId, config: unknown): Promise<void>;
  delete(guildId: GuildId): Promise<void>;
}

export interface ITransactionRepo {
  getAll(): Promise<unknown[]>;
  getByUserId(userId: string): Promise<unknown[]>;
  add(txn: unknown): Promise<void>;
}
