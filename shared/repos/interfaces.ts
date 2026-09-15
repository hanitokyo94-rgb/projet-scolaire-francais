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

export interface CreditCodeValidationContext {
  userId?: string;
  guildId?: GuildId;
  currentPlan?: string;
}

export interface CreditCodeValidationResult {
  valid: boolean;
  reason?: string;
  creditAmount?: number;
  code?: string;
}

export interface IRedeemCodeRepo {
  getAll(): Promise<Record<string, unknown>>;
  getByCode(code: string): Promise<unknown | null>;
  save(code: string, data: unknown): Promise<void>;
  /** Validate a credit code (type="credit") before redemption. */
  validateCreditCode(code: string, ctx: CreditCodeValidationContext): Promise<CreditCodeValidationResult>;
  /** Atomically record a credit code redemption + bump redeemedCount. */
  recordCreditRedemption(code: string, ctx: { userId?: string; guildId?: GuildId }): Promise<void>;
  /** List all redemptions for a credit code (from creditCodeRedemptions table). */
  listCreditRedemptions(code: string): Promise<unknown[]>;
  /** Atomically lock and claim a subscription code (prevents race conditions). */
  claimSubscriptionCode(code: string, userId: string): Promise<Record<string, unknown> | null>;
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
  getByGuild(guildId: GuildId, limit?: number): Promise<unknown[]>;
  /** Per-user usage events (newest first) — powers the user dashboard. */
  getByUser(userId: UserId, limit?: number): Promise<unknown[]>;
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
  getByGuildId(guildId: GuildId, opts?: { type?: string; limit?: number }): Promise<unknown[]>;
  add(txn: unknown): Promise<void>;
}

// ─────────────────────────────────────────
// Billing / credit domain (Phase 2)
// ─────────────────────────────────────────

export type LedgerType = "credit" | "debit" | "refund" | "gift" | "redeem" | "subscription";

/** Metadata attached to a balance movement; becomes a ledger (transactions) row. */
export interface BalanceMovementMeta {
  type: LedgerType;
  /** Unique key preventing double credit/debit (e.g. `${messageId}:${iteration}`). */
  idempotencyKey?: string;
  description?: string;
  reference?: string;
  /** Dashboard user when applicable; omitted for bot guild-scoped debits. */
  userId?: string;
}

export interface GuildBalance {
  guildId: GuildId;
  balance: number;
  currency: string;
  version: number;
  updatedAt?: string | Date | null;
}

export interface IGuildBalanceRepo {
  getByGuildId(guildId: GuildId): Promise<GuildBalance | null>;
  /** Idempotent: creates a zero-balance wallet if none exists, returns it. */
  ensure(guildId: GuildId): Promise<GuildBalance>;
  /** Atomically add credit + write a ledger row. Returns the new balance. */
  credit(guildId: GuildId, amount: number, meta: BalanceMovementMeta): Promise<GuildBalance>;
  /**
   * Atomically subtract credit + write a ledger row. Throws
   * InsufficientCreditsError when the balance cannot cover `amount`.
   */
  debit(guildId: GuildId, amount: number, meta: BalanceMovementMeta): Promise<GuildBalance>;
}

export interface PlanEntitlements {
  code: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  creditGrant: number;
  sortOrder: number;
  active: boolean;
  features: Record<string, unknown>;
}

export interface OpCost {
  key: string;
  costUsd: number;
  label?: string | null;
  active: boolean;
}

export interface ModelTier {
  tier: string;
  multiplier: number;
  label?: string | null;
  primaryModelId?: string | null;
  fallbackModelId?: string | null;
  modelIds?: string[];
  sortOrder: number;
}

export interface TopupPackage {
  id: string;
  amountUsd: number;
  bonusUsd: number;
  label?: string | null;
  active: boolean;
  sortOrder: number;
}

/** Single source of truth for all admin-editable pricing config (cached). */
export interface IPricingConfigRepo {
  getPlans(): Promise<PlanEntitlements[]>;
  getPlan(code: string): Promise<PlanEntitlements | null>;
  getOpCosts(): Promise<OpCost[]>;
  getOpCost(key: string): Promise<OpCost | null>;
  getModelTiers(): Promise<ModelTier[]>;
  getTopupPackages(): Promise<TopupPackage[]>;
  /** Whole billing key-value config (tax/currency/trial/thresholds). */
  getBillingConfig(): Promise<Record<string, string>>;
  /** Invalidate all cached pricing after an admin edit. */
  invalidate(): Promise<void>;
  updatePlan(code: string, updates: Partial<PlanEntitlements>): Promise<void>;
  updateOpCost(key: string, updates: Partial<OpCost>): Promise<void>;
  updateModelTier(tier: string, updates: Partial<ModelTier>): Promise<void>;
  updateBillingConfig(entries: Record<string, string>, updatedBy?: string): Promise<void>;
}

export interface DiscountCode {
  code: string;
  kind: "percent" | "fixed";
  value: number;
  scope: "subscription" | "topup" | "all";
  startsAt?: string | Date | null;
  expiresAt?: string | Date | null;
  maxUses?: number | null;
  usedCount: number;
  oncePerUser: boolean;
  oncePerGuild: boolean;
  active: boolean;
}

export interface DiscountValidationContext {
  scope: "subscription" | "topup";
  amount: number;
  userId?: string;
  guildId?: GuildId;
}

export interface DiscountValidationResult {
  valid: boolean;
  reason?: string;
  code?: string;
  originalAmount: number;
  discountAmount: number;
  finalAmount: number;
}

export interface IDiscountCodeRepo {
  getByCode(code: string): Promise<DiscountCode | null>;
  validate(code: string, ctx: DiscountValidationContext): Promise<DiscountValidationResult>;
  /** Atomically record a redemption + bump usedCount. */
  recordRedemption(code: string, ctx: { userId?: string; guildId?: GuildId }): Promise<void>;
  listRedemptions(code: string): Promise<unknown[]>;
  getAll(): Promise<DiscountCode[]>;
  upsert(code: DiscountCode): Promise<void>;
  remove(code: string): Promise<void>;
}

export interface ITopupPackageRepo {
  getAll(): Promise<TopupPackage[]>;
  getById(id: string): Promise<TopupPackage | null>;
  upsert(pkg: Partial<TopupPackage> & { id?: string }): Promise<TopupPackage>;
  remove(id: string): Promise<void>;
}

export interface DataTransferRecord {
  id: string;
  fromGuildId: string;
  toGuildId: string;
  userId?: string | null;
  transferredAt: Date;
}

export interface IDataTransferRepo {
  getLastTransfer(fromGuildId: string): Promise<DataTransferRecord | null>;
  recordTransfer(fromGuildId: string, toGuildId: string, userId?: string | null): Promise<DataTransferRecord>;
  getHistory(guildId: string): Promise<DataTransferRecord[]>;
}

