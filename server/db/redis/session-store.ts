import { getDb } from "../postgres/client.js";
import { sessions, users } from "../postgres/schema/identity.js";
import { eq } from "drizzle-orm";
import { getLogger } from "../../../shared/log/index.js";

const log = getLogger();

export interface SessionRecord {
  discordId: string;
  accessToken?: string;
}

// Sessions live 30 days; refreshed on each successful read.
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30;

let dbOk = true;

// In-memory fallback used only when PostgreSQL is unreachable, mirroring the
// original failover approach so auth keeps working in degraded mode.
interface FallbackEntry {
  record: SessionRecord;
  expiresAt: number;
}
const fallbackStore = new Map<string, FallbackEntry>();

function fallbackSet(token: string, record: SessionRecord): void {
  fallbackStore.set(token, { record, expiresAt: Date.now() + SESSION_TTL_SECONDS * 1000 });
}

function fallbackGet(token: string): SessionRecord | undefined {
  const entry = fallbackStore.get(token);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    fallbackStore.delete(token);
    return undefined;
  }
  return entry.record;
}

export async function setSession(token: string, record: SessionRecord): Promise<void> {
  fallbackSet(token, record);
  
  // Retry logic for user lookup (handles timing issues with DB commits)
  const maxRetries = 3;
  const retryDelayMs = 100;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const db = getDb();
      
      // Find the user's UUID in the Postgres users table using their discordId
      const rows = await db.select().from(users).where(eq(users.discordId, record.discordId)).limit(1);
      const user = rows[0];
      if (!user) {
        if (attempt < maxRetries) {
          log.warn(`User not found for discordId: ${record.discordId}, retrying (${attempt}/${maxRetries})...`);
          await new Promise(resolve => setTimeout(resolve, retryDelayMs * attempt));
          continue;
        }
        log.error(`User not found for discordId: ${record.discordId} after ${maxRetries} attempts when storing session.`);
        dbOk = false;
        return;
      }

      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
      
      await db
        .insert(sessions)
        .values({
          id: token,
          userId: user.id,
          accessToken: record.accessToken || null,
          expiresAt,
        } as any)
        .onConflictDoUpdate({
          target: sessions.id,
          set: {
            userId: user.id,
            accessToken: record.accessToken || null,
            expiresAt,
          } as any,
        });

      dbOk = true;
      return;
    } catch (err: any) {
      dbOk = false;
      log.warn({ err: err?.message }, "session_store_postgres_failover_memory");
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, retryDelayMs * attempt));
      }
    }
  }
}

export async function getSession(token: string): Promise<SessionRecord | undefined> {
  // Auth is on the hot path for every dashboard request. Under Postgres
  // connection contention (small max_connections shared across processes /
  // deployments) single-shot lookups intermittently fail and would log users
  // out — and a 401 mid-edit interrupts dashboard SAVES. Retry three times
  // with short backoff before falling back to memory.
  const backoffMs = [0, 200, 500];
  for (let attempt = 0; attempt < backoffMs.length; attempt++) {
    if (backoffMs[attempt] > 0) {
      await new Promise((resolve) => setTimeout(resolve, backoffMs[attempt]));
    }
    try {
      const db = getDb();

      // Join sessions and users table to get the user's discordId directly
      const rows = await db
        .select({
          sessionId: sessions.id,
          expiresAt: sessions.expiresAt,
          accessToken: sessions.accessToken,
          discordId: users.discordId,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(eq(sessions.id, token))
        .limit(1);

      const session = rows[0];
      if (!session) return fallbackGet(token);

      // Safety check for expired sessions
      if (session.expiresAt && new Date(session.expiresAt) <= new Date()) {
        await db.delete(sessions).where(eq(sessions.id, token)).catch(() => {});
        return fallbackGet(token);
      }

      // Sliding expiration: refresh TTL on access.
      const newExpiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
      await db
        .update(sessions)
        .set({ expiresAt: newExpiresAt } as any)
        .where(eq(sessions.id, token))
        .catch(() => {});

      dbOk = true;
      return {
        discordId: session.discordId,
        accessToken: session.accessToken || undefined,
      };
    } catch (err: any) {
      dbOk = false;
      log.warn({ err: err?.message, attempt }, "session_store_postgres_failover_memory");
    }
  }
  return fallbackGet(token);
}

export async function deleteSession(token: string): Promise<void> {
  fallbackStore.delete(token);
  try {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.id, token));
    dbOk = true;
  } catch (err: any) {
    dbOk = false;
    log.warn({ err: err?.message }, "session_store_postgres_failover_memory");
  }
}

export function resetSessionRedisOk(): void {
  dbOk = true;
}
