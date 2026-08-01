import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { topupPackages } from "../schema/billing.js";
import type { ITopupPackageRepo, TopupPackage } from "../../../../shared/repos/interfaces.js";
import { cacheDel } from "../../../../shared/redis/cache.js";

/** Admin-editable top-up credit bundles. Writes invalidate the pricing cache. */
export class PgTopupPackageRepo implements ITopupPackageRepo {
  private get db() {
    return getDb();
  }

  private mapRow(r: any): TopupPackage {
    return {
      id: r.id,
      amountUsd: Number(r.amountUsd),
      bonusUsd: Number(r.bonusUsd ?? 0),
      label: r.label,
      active: r.active,
      sortOrder: r.sortOrder ?? 0,
    };
  }

  async getAll(): Promise<TopupPackage[]> {
    const rows = await this.db.select().from(topupPackages);
    return rows.map((r: any) => this.mapRow(r)).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  async getById(id: string): Promise<TopupPackage | null> {
    const rows = await this.db
      .select()
      .from(topupPackages)
      .where(eq(topupPackages.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async upsert(pkg: Partial<TopupPackage> & { id?: string }): Promise<TopupPackage> {
    if (pkg.id) {
      const [row] = await this.db
        .update(topupPackages)
        .set({
          amountUsd: pkg.amountUsd != null ? String(pkg.amountUsd) : undefined,
          bonusUsd: pkg.bonusUsd != null ? String(pkg.bonusUsd) : undefined,
          label: pkg.label,
          active: pkg.active,
          sortOrder: pkg.sortOrder,
        } as any)
        .where(eq(topupPackages.id, pkg.id))
        .returning();
      await cacheDel("pricing:topup");
      return this.mapRow(row);
    }
    const [row] = await this.db
      .insert(topupPackages)
      .values({
        amountUsd: String(pkg.amountUsd ?? "0"),
        bonusUsd: String(pkg.bonusUsd ?? "0"),
        label: pkg.label,
        active: pkg.active ?? true,
        sortOrder: pkg.sortOrder ?? 0,
      } as any)
      .returning();
    await cacheDel("pricing:topup");
    return this.mapRow(row);
  }

  async remove(id: string): Promise<void> {
    await this.db.delete(topupPackages).where(eq(topupPackages.id, id));
    await cacheDel("pricing:topup");
  }
}
