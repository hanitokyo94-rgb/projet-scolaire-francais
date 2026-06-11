import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { redeemCodes } from "../schema/domain.js";
import type { IRedeemCodeRepo } from "../../../../shared/repos/interfaces.js";

export class PgRedeemCodeRepo implements IRedeemCodeRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.db.select().from(redeemCodes);
    return Object.fromEntries(rows.map((r) => [r.code, r]));
  }

  async getByCode(code: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(redeemCodes)
      .where(eq(redeemCodes.code, code))
      .limit(1);
    return rows[0] ?? null;
  }

  async save(code: string, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
    await this.db
      .insert(redeemCodes)
      .values({
        code,
        type: d.type as string,
        value: (d.value ?? d) as object,
        maxRedemptions: typeof d.maxRedemptions === "number" ? d.maxRedemptions : undefined,
        redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
        expiresAt: d.expiresAt ? new Date(d.expiresAt as string) : undefined,
      })
      .onConflictDoUpdate({
        target: redeemCodes.code,
        set: {
          redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
          expiresAt: d.expiresAt ? new Date(d.expiresAt as string) : undefined,
        },
      });
  }
}
