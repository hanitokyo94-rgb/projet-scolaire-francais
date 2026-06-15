import { eq } from "drizzle-orm";
import { getDb } from "../client.js";
import { users } from "../schema/identity.js";
import type { IUserRepo } from "../../../../shared/repos/interfaces.js";

export class PgUserRepo implements IUserRepo {
  private get db() {
    return getDb();
  }

  async getAll(): Promise<unknown[]> {
    return this.db.select().from(users);
  }

  async getById(id: string): Promise<unknown | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return rows[0] ?? null;
  }

  async getByDiscordId(discordId: string): Promise<unknown | null> {
    const rows = await this.db.select().from(users).where(eq(users.discordId, discordId)).limit(1);
    return rows[0] ?? null;
  }

  async getByGithubId(_githubId: string): Promise<unknown | null> {
    // GitHub IDs are not stored in postgres users table directly;
    // they would be in user_tokens — returning null for now
    return null;
  }

  async save(user: unknown): Promise<void> {
    const u = user as Record<string, unknown>;
    await this.db
      .insert(users)
      .values({
        id: u.id as string,
        discordId: (u.discordId ?? u.discord_id) as string,
        username: u.username as string,
        displayName: (u.globalName ?? u.displayName ?? u.display_name) as string | undefined,
        avatarHash: (u.avatar ?? u.avatarHash) as string | undefined,
        emailEnc: (u.email ?? u.emailEnc) as string | undefined,
        lastSeenAt: u.lastSeenAt ? new Date(u.lastSeenAt as string) : new Date(),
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
        } as any,
      });
  }

  async saveMany(userList: unknown[]): Promise<void> {
    for (const u of userList) {
      await this.save(u);
    }
  }
}
