import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { discountCodes, discountRedemptions } from "../schema/billing.js";
/**
 * Discount codes applied at checkout (subscription/top-up). Distinct from
 * credit codes (redeemCodes type "credit"), which add balance from the Billing
 * page. validate() is read-only; recordRedemption() atomically logs the use and
 * bumps usedCount so once-per and maxUses can't be raced.
 */
export class PgDiscountCodeRepo {
    get db() {
        return getDb();
    }
    mapRow(r) {
        if (!r)
            return null;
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
    async getByCode(code) {
        const rows = await this.db
            .select()
            .from(discountCodes)
            .where(eq(discountCodes.code, code))
            .limit(1);
        return this.mapRow(rows[0]);
    }
    async getAll() {
        const rows = await this.db.select().from(discountCodes);
        return rows.map((r) => this.mapRow(r));
    }
    async validate(code, ctx) {
        const fail = (reason) => ({
            valid: false,
            reason,
            originalAmount: ctx.amount,
            discountAmount: 0,
            finalAmount: ctx.amount,
        });
        const dc = await this.getByCode(code);
        if (!dc)
            return fail("not_found");
        if (!dc.active)
            return fail("inactive");
        const now = Date.now();
        if (dc.startsAt && new Date(dc.startsAt).getTime() > now)
            return fail("not_started");
        if (dc.expiresAt && new Date(dc.expiresAt).getTime() < now)
            return fail("expired");
        if (dc.scope !== "all" && dc.scope !== ctx.scope)
            return fail("scope_mismatch");
        if (dc.maxUses != null && dc.usedCount >= dc.maxUses)
            return fail("max_uses_reached");
        if (dc.oncePerUser && ctx.userId) {
            const used = await this.db
                .select({ id: discountRedemptions.id })
                .from(discountRedemptions)
                .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.userId, ctx.userId)))
                .limit(1);
            if (used.length)
                return fail("already_used_by_user");
        }
        if (dc.oncePerGuild && ctx.guildId) {
            const used = await this.db
                .select({ id: discountRedemptions.id })
                .from(discountRedemptions)
                .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.guildId, ctx.guildId)))
                .limit(1);
            if (used.length)
                return fail("already_used_by_guild");
        }
        const discountAmount = dc.kind === "percent"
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
    async recordRedemption(code, ctx) {
        await this.db.transaction(async (tx) => {
            // 1. Atomically lock and increment usedCount ONLY IF below maxUses
            const [updated] = await tx
                .update(discountCodes)
                .set({ usedCount: sql `COALESCE(${discountCodes.usedCount}, 0) + 1` })
                .where(and(eq(discountCodes.code, code), sql `(${discountCodes.maxUses} IS NULL OR COALESCE(${discountCodes.usedCount}, 0) < ${discountCodes.maxUses})`))
                .returning();
            if (!updated) {
                throw new Error("max_uses_reached");
            }
            // 2. Atomically verify oncePerUser inside transaction
            if (ctx.userId) {
                const [usedUser] = await tx
                    .select({ id: discountRedemptions.id })
                    .from(discountRedemptions)
                    .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.userId, ctx.userId)))
                    .limit(1);
                if (usedUser)
                    throw new Error("already_used_by_user");
            }
            // 3. Atomically verify oncePerGuild inside transaction
            if (ctx.guildId) {
                const [usedGuild] = await tx
                    .select({ id: discountRedemptions.id })
                    .from(discountRedemptions)
                    .where(and(eq(discountRedemptions.code, code), eq(discountRedemptions.guildId, ctx.guildId)))
                    .limit(1);
                if (usedGuild)
                    throw new Error("already_used_by_guild");
            }
            await tx.insert(discountRedemptions).values({
                code,
                userId: ctx.userId ?? null,
                guildId: ctx.guildId ?? null,
            });
        });
    }
    async listRedemptions(code) {
        return this.db
            .select()
            .from(discountRedemptions)
            .where(eq(discountRedemptions.code, code));
    }
    async upsert(dc) {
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
        })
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
            },
        });
    }
    async remove(code) {
        await this.db.delete(discountCodes).where(eq(discountCodes.code, code));
    }
}
function round2(n) {
    return Math.round(n * 100) / 100;
}
