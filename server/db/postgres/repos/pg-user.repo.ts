import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { users } from "../schema/identity.js";
import { userBalances } from "../schema/subscriptions.js";
import type { IUserRepo } from "../../../../shared/repos/interfaces.js";

export class PgUserRepo implements IUserRepo {
  private get db() {
    return getDb();
  }

  private mapRow(row: any): Record<string, unknown> | null {
    if (!row) return null;
    const u = row.users || row;
    const b = row.user_balances || row.userBalances;
    const mapped: Record<string, any> = {
      id: u.id,
      discordId: u.discordId,
      username: u.username,
      displayName: u.displayName,
      avatarHash: u.avatarHash,
      // Expose the canonical `avatar` field the client builds the Discord CDN
      // URL from (cdn.discordapp.com/avatars/<id>/<avatar>.png). Without this
      // the session payload had only `avatarHash` and every avatar fell back
      // to initials after login.
      avatar: u.avatarHash,
      emailEnc: u.emailEnc,
      createdAt: u.createdAt,
      updatedAt: u.updatedAt,
      lastSeenAt: u.lastSeenAt,
      deletedAt: u.deletedAt,
      tourFinished: u.tourFinished,
      theme: u.theme,
      language: u.language,
      balance: b ? (b.balance === "&%" || Number(b.balance) < 0 ? "&%" : Number(b.balance)) : 0,
      currency: b ? b.currency : "USD",
    };
    if (u.discordId && u.discordId.startsWith("gh_")) {
      mapped.githubId = u.discordId.slice(3);
    }
    return mapped;
  }

  async getAll(): Promise<unknown[]> {
    const rows = await this.db
      .select()
      .from(users)
      .leftJoin(userBalances, eq(users.id, userBalances.userId));
    return rows.map((r) => this.mapRow(r)!);
  }

  async getById(id: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(users)
      .leftJoin(userBalances, eq(users.id, userBalances.userId))
      .where(eq(users.id, id))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async getByDiscordId(discordId: string): Promise<unknown | null> {
    const rows = await this.db
      .select()
      .from(users)
      .leftJoin(userBalances, eq(users.id, userBalances.userId))
      .where(eq(users.discordId, discordId))
      .limit(1);
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async getByGithubId(githubId: string): Promise<unknown | null> {
    return this.getByDiscordId(`gh_${githubId}`);
  }

  async save(user: unknown): Promise<void> {
    const u = user as Record<string, unknown>;
    const discordId = (u.discordId ?? u.discord_id) as string;

    await this.db
      .insert(users)
      .values({
        id: u.id as string,
        discordId,
        username: u.username as string,
        displayName: (u.globalName ?? u.displayName ?? u.display_name) as string | undefined,
        avatarHash: (u.avatar ?? u.avatarHash) as string | undefined,
        emailEnc: (u.email ?? u.emailEnc) as string | undefined,
        lastSeenAt: u.lastSeenAt ? new Date(u.lastSeenAt as string) : new Date(),
        tourFinished: u.tourFinished as boolean | undefined,
        theme: u.theme as string | undefined,
        language: u.language as string | undefined,
      } as any)
      .onConflictDoUpdate({
        target: users.discordId,
        set: {
          username: u.username as string,
          displayName: (u.globalName ?? u.displayName ?? u.display_name) as string | undefined,
          avatarHash: (u.avatar ?? u.avatarHash) as string | undefined,
          emailEnc: (u.email ?? u.emailEnc) as string | undefined,
          lastSeenAt: new Date(),
          updatedAt: new Date(),
          tourFinished: u.tourFinished as boolean | undefined,
          theme: u.theme as string | undefined,
          language: u.language as string | undefined,
        } as any,
      });

    const userRows = await this.db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.discordId, discordId))
      .limit(1);
    const internalUserId = userRows[0]?.id;

    if (internalUserId && (u.balance !== undefined || u.currency !== undefined)) {
      const balanceVal = u.balance === "&%" ? "-1" : String(u.balance ?? "0");
      const currencyVal = String(u.currency ?? "USD");
      await this.db
        .insert(userBalances)
        .values({
          userId: internalUserId,
          balance: balanceVal,
          currency: currencyVal,
        } as any)
        .onConflictDoUpdate({
          target: userBalances.userId,
          set: {
            balance: balanceVal,
            currency: currencyVal,
            updatedAt: new Date(),
          } as any,
        });
    }
  }

  async saveMany(userList: unknown[]): Promise<void> {
    for (const u of userList) {
      await this.save(u);
    }
  }
}

