import { and, eq, sql } from "drizzle-orm";
import { getDb } from "../client.js";
import { redeemCodes } from "../schema/domain.js";
import { creditCodeRedemptions } from "../schema/billing.js";
export class PgRedeemCodeRepo {
    get db() {
        return getDb();
    }
    mapRow(row) {
        if (!row)
            return null;
        return {
            ...row.value,
            code: row.code,
            type: row.type ?? "subscription",
            maxRedemptions: row.maxRedemptions,
            redeemedCount: row.redeemedCount,
            expiresAt: row.expiresAt,
        };
    }
    async getAll() {
        const rows = await this.db.select().from(redeemCodes);
        return Object.fromEntries(rows.map((r) => [r.code, this.mapRow(r)]));
    }
    async getByCode(code) {
        const rows = await this.db
            .select()
            .from(redeemCodes)
            .where(eq(redeemCodes.code, code))
            .limit(1);
        return this.mapRow(rows[0]);
    }
    async save(code, data) {
        const d = data;
        const valueData = { ...d };
        delete valueData.code;
        delete valueData.type;
        delete valueData.maxRedemptions;
        delete valueData.redeemedCount;
        delete valueData.expiresAt;
        await this.db
            .insert(redeemCodes)
            .values({
            code,
            type: d.type ?? "subscription",
            value: valueData,
            maxRedemptions: typeof d.maxRedemptions === "number" ? d.maxRedemptions : undefined,
            redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
            expiresAt: d.expiresAt ? new Date(d.expiresAt) : undefined,
        })
            .onConflictDoUpdate({
            target: redeemCodes.code,
            set: {
                type: d.type ?? "subscription",
                value: valueData,
                maxRedemptions: typeof d.maxRedemptions === "number" ? d.maxRedemptions : undefined,
                redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
                expiresAt: d.expiresAt ? new Date(d.expiresAt) : undefined,
            },
        });
    }
    async validateCreditCode(code, ctx) {
        const fail = (reason) => ({
            valid: false,
            reason,
        });
        const rc = await this.getByCode(code);
        if (!rc)
            return fail("not_found");
        const row = rc;
        if (row.type !== "credit")
            return fail("invalid_type");
        const now = Date.now();
        if (row.expiresAt && new Date(row.expiresAt).getTime() < now)
            return fail("expired");
        if (row.startsAt && new Date(row.startsAt).getTime() > now)
            return fail("not_started");
        if (row.maxRedemptions != null && (row.redeemedCount ?? 0) >= row.maxRedemptions) {
            return fail("max_uses_reached");
        }
        const creditAmount = Number(row.creditAmount ?? 0);
        if (creditAmount <= 0)
            return fail("invalid_amount");
        if (row.allowedPlans && Array.isArray(row.allowedPlans)) {
            if (ctx.currentPlan && !row.allowedPlans.includes(ctx.currentPlan)) {
                return fail("plan_not_allowed");
            }
        }
        if (row.oncePerUser && ctx.userId) {
            const used = await this.db
                .select({ id: creditCodeRedemptions.id })
                .from(creditCodeRedemptions)
                .where(and(eq(creditCodeRedemptions.code, code), eq(creditCodeRedemptions.userId, ctx.userId)))
                .limit(1);
            if (used.length)
                return fail("already_used_by_user");
        }
        if (row.oncePerGuild && ctx.guildId) {
            const used = await this.db
                .select({ id: creditCodeRedemptions.id })
                .from(creditCodeRedemptions)
                .where(and(eq(creditCodeRedemptions.code, code), eq(creditCodeRedemptions.guildId, ctx.guildId)))
                .limit(1);
            if (used.length)
                return fail("already_used_by_guild");
        }
        return {
            valid: true,
            code,
            creditAmount,
        };
    }
    async recordCreditRedemption(code, ctx) {
        await this.db.transaction(async (tx) => {
            // 1. Atomically lock and increment redeemedCount ONLY IF below maxRedemptions
            const [claimed] = await tx
                .update(redeemCodes)
                .set({ redeemedCount: sql `COALESCE(${redeemCodes.redeemedCount}, 0) + 1` })
                .where(and(eq(redeemCodes.code, code), sql `(${redeemCodes.maxRedemptions} IS NULL OR COALESCE(${redeemCodes.redeemedCount}, 0) < ${redeemCodes.maxRedemptions})`))
                .returning();
            if (!claimed) {
                throw new Error("max_uses_reached");
            }
            // 2. Atomically verify oncePerUser inside transaction
            if (ctx.userId) {
                const [usedUser] = await tx
                    .select({ id: creditCodeRedemptions.id })
                    .from(creditCodeRedemptions)
                    .where(and(eq(creditCodeRedemptions.code, code), eq(creditCodeRedemptions.userId, ctx.userId)))
                    .limit(1);
                if (usedUser)
                    throw new Error("already_used_by_user");
            }
            // 3. Atomically verify oncePerGuild inside transaction
            if (ctx.guildId) {
                const [usedGuild] = await tx
                    .select({ id: creditCodeRedemptions.id })
                    .from(creditCodeRedemptions)
                    .where(and(eq(creditCodeRedemptions.code, code), eq(creditCodeRedemptions.guildId, ctx.guildId)))
                    .limit(1);
                if (usedGuild)
                    throw new Error("already_used_by_guild");
            }
            await tx.insert(creditCodeRedemptions).values({
                code,
                userId: ctx.userId ?? null,
                guildId: ctx.guildId ?? null,
            });
        });
    }
    async listCreditRedemptions(code) {
        return this.db
            .select()
            .from(creditCodeRedemptions)
            .where(eq(creditCodeRedemptions.code, code));
    }
    async claimSubscriptionCode(code, userId) {
        return this.db.transaction(async (tx) => {
            const [row] = await tx
                .select()
                .from(redeemCodes)
                .where(eq(redeemCodes.code, code))
                .for("update");
            if (!row)
                return null;
            const val = (row.value || {});
            if (val.used === true)
                return null;
            const now = new Date();
            val.used = true;
            val.usedBy = userId;
            val.usedAt = now.toISOString();
            await tx
                .update(redeemCodes)
                .set({
                value: val,
                redeemedCount: sql `COALESCE(${redeemCodes.redeemedCount}, 0) + 1`,
            })
                .where(eq(redeemCodes.code, code));
            return {
                ...val,
                code: row.code,
                type: row.type ?? "subscription",
                maxRedemptions: row.maxRedemptions,
                redeemedCount: (row.redeemedCount || 0) + 1,
                expiresAt: row.expiresAt,
            };
        });
    }
}
