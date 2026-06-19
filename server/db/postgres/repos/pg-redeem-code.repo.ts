import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { redeemCodes } from "../schema/domain.js";
import type { IRedeemCodeRepo } from "../../../../shared/repos/interfaces.js";

export class PgRedeemCodeRepo implements IRedeemCodeRepo {
  private get db() {
    return getDb();
  }

  private mapRow(row: any): Record<string, unknown> | null {
    if (!row) return null;
    return {
      ...(row.value as Record<string, unknown>),
      code: row.code,
      type: row.type ?? "subscription",
      maxRedemptions: row.maxRedemptions,
      redeemedCount: row.redeemedCount,
      expiresAt: row.expiresAt,
    };
  }

  async getAll(): Promise<Record<string, unknown>> {
    const rows = await this.db.select().from(redeemCodes);
    return Object.fromEntries(
      rows.map((r) => [r.code, this.mapRow(r)!])
    );
  }

  async getByCode(code: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(redeemCodes)
      .where(eq(redeemCodes.code, code))
      .limit(1);
    return this.mapRow(rows[0]);
  }

  async save(code: string, data: unknown): Promise<void> {
    const d = data as Record<string, unknown>;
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
        type: (d.type as string) ?? "subscription",
        value: valueData,
        maxRedemptions: typeof d.maxRedemptions === "number" ? d.maxRedemptions : undefined,
        redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
        expiresAt: d.expiresAt ? new Date(d.expiresAt as string) : undefined,
      } as any)
      .onConflictDoUpdate({
        target: redeemCodes.code,
        set: {
          type: (d.type as string) ?? "subscription",
          value: valueData,
          maxRedemptions: typeof d.maxRedemptions === "number" ? d.maxRedemptions : undefined,
          redeemedCount: typeof d.redeemedCount === "number" ? d.redeemedCount : 0,
          expiresAt: d.expiresAt ? new Date(d.expiresAt as string) : undefined,
        } as any,
      });
  }
}
