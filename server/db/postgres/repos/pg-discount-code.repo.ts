import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { discountCodes, discountRedemptions } from "../schema/billing.js";
import type {
  IDiscountCodeRepo,
  DiscountCode,
  DiscountValidationContext,
  DiscountValidationResult,
  GuildId,
} from "../../../../shared/repos/interfaces.js";

/**
 * Discount codes applied at checkout (subscription/top-up). Distinct from
 * credit codes (redeemCodes type "credit"), which add balance from the Billing
 * page. validate() is read-only; recordRedemption() atomically logs the use and
 * bumps usedCount so once-per and maxUses can't be raced.
 */
export class PgDiscountCodeRepo implements IDiscountCodeRepo {
  private get db() {
    return getDb();
  }

  private mapRow(r: any): DiscountCode | null {
    if (!r) return null;
    return {
      code: r.code,
      kind: r.kind,
      value: Number(r.value),
      scope: r.scope,
      startsAt: r.startsAt ?? null,
      expiresAt: r.expiresAt ?? null,
      maxUses: r.maxUses ?? null,
      usedCount: r.usedCount ?? 0,
      oncePerUser: r.oncePerUser ?? false,
      oncePerGuild: r.oncePerGuild ?? false,
      active: r.active ?? true,
    };
  }

  async getByCode(code: string): Promise<DiscountCode | null> {
    const rows = await this.db
      .select()
      .from(discountCodes)
      .where(eq(discountCodes.code, code))
      .limit(1);
    return this.mapRow(rows[0]);
  }

  async getAll(): Promise<DiscountCode[]> {
    const rows = await this.db.select().from(discountCodes);
    return rows.map((r: any) => this.mapRow(r)!);
  }

  async validate(
    code: string,
    ctx: DiscountValidationContext,
  ): Promise<DiscountValidationResult> {
    const fail = (reason: string): DiscountValidationResult => ({
      valid: false,
      reason,
      originalAmount: ctx.amount,
      discountAmount: 0,
      finalAmount: ctx.amount,
    });

    const dc = await this.getByCode(code);
    if (!dc) return fail("not_found");
    if (!dc.active) return fail("inactive");

    const now = Date.now();
    if (dc.startsAt && new Date(dc.startsAt).getTime() > now) return fail("not_started");
    if (dc.expiresAt && new Date(dc.expiresAt).getTime() < now) return fail("expired");
    if (dc.scope !== "all" && dc.scope !== ctx.scope) return fail("scope_mismatch");
    if (dc.maxUses != null && dc.usedCount >= dc.maxUses) return fail("max_uses_reached");

    if (dc.oncePerUser && ctx.userId) {
      const used = await this.db
        .select({ id: discountRedemptions.id })
        .from(discountRedemptions)
        .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.userId, ctx.userId)))
        .limit(1);
      if (used.length) return fail("already_used_by_user");
    }
    if (dc.oncePerGuild && ctx.guildId) {
      const used = await this.db
        .select({ id: discountRedemptions.id })
        .from(discountRedemptions)
        .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.guildId, ctx.guildId)))
        .limit(1);
      if (used.length) return fail("already_used_by_guild");
    }

    const discountAmount =
      dc.kind === "percent"
        ? Math.min(ctx.amount, (ctx.amount * dc.value) / 100)
        : Math.min(ctx.amount, dc.value);
    const finalAmount = Math.max(0, ctx.amount - discountAmount);

    return {
      valid: true,
      code: dc.code,
      originalAmount: ctx.amount,
      discountAmount: round2(discountAmount),
      finalAmount: round2(finalAmount),
    };
  }

  async recordRedemption(
    code: string,
    ctx: { userId?: string; guildId?: GuildId },
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx.insert(discountRedemptions).values({
        code,
        userId: ctx.userId ?? null,
        guildId: ctx.guildId ?? null,
      } as any);
      await tx
        .update(discountCodes)
        .set({ usedCount: sql`${discountCodes.usedCount} + 1` } as any)
        .where(eq(discountCodes.code, code));
    });
  }

  async listRedemptions(code: string): Promise<unknown[]> {
    return this.db
      .select()
      .from(discountRedemptions)
      .where(eq(discountRedemptions.code, code));
  }

  async upsert(dc: DiscountCode): Promise<void> {
    await this.db
      .insert(discountCodes)
      .values({
        code: dc.code,
        kind: dc.kind,
        value: String(dc.value),
        scope: dc.scope,
        startsAt: dc.startsAt ? new Date(dc.startsAt) : null,
        expiresAt: dc.expiresAt ? new Date(dc.expiresAt) : null,
        maxUses: dc.maxUses ?? null,
        oncePerUser: dc.oncePerUser,
        oncePerGuild: dc.oncePerGuild,
        active: dc.active,
      } as any)
      .onConflictDoUpdate({
        target: discountCodes.code,
        set: {
          kind: dc.kind,
          value: String(dc.value),
          scope: dc.scope,
          startsAt: dc.startsAt ? new Date(dc.startsAt) : null,
          expiresAt: dc.expiresAt ? new Date(dc.expiresAt) : null,
          maxUses: dc.maxUses ?? null,
          oncePerUser: dc.oncePerUser,
          oncePerGuild: dc.oncePerGuild,
          active: dc.active,
        } as any,
      });
  }

  async remove(code: string): Promise<void> {
    await this.db.delete(discountCodes).where(eq(discountCodes.code, code));
  }
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
