import { eq } from "drizzle-orm";
import { getDb } from "../db/postgres/client.js";
import { guilds } from "../db/postgres/schema/guilds.js";
import { dashboardPermissionsRepo } from "../db/postgres/repos/pg-dashboard-permissions.repo.js";
import { refreshDiscordToken } from "./auth.js";
import { isGlobalAdmin } from "../middleware/require-admin.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

export interface PermissionContext {
  isOwner: boolean;
  isDiscordAdmin: boolean;
  isGlobalAdmin: boolean;
  isFullAccess: boolean;
  permissions: string[];
  discordRoleIds: string[];
}

// Cache the user's Discord member roles per (guild, user) for a short window.
const memberRolesCache = new Map<string, { roleIds: string[]; expiresAt: number }>();
const MEMBER_ROLES_TTL = 30_000;

function extractDiscordId(user: any): string | undefined {
  return user?.discordId ?? user?.discord_id ?? user?.id;
}

export async function fetchGuildOwnerId(guildId: string): Promise<string | null> {
  // Prefer the cached value in Postgres; refresh from Discord if missing.
  try {
    const db = getDb();
    const rows = await db.select().from(guilds).where(eq(guilds.id, guildId)).limit(1);
    const cached = rows[0]?.ownerId ?? null;
    if (cached) return cached;
  } catch { /* fall through to Discord */ }

  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) return null;
  try {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return null;
    const data: any = await res.json();
    const ownerId = data?.owner_id ?? null;
    if (ownerId) {
      try {
        const db = getDb();
        await db.update(guilds).set({ ownerId } as any).where(eq(guilds.id, guildId));
      } catch { /* best-effort cache update */ }
    }
    return ownerId;
  } catch {
    return null;
  }
}

async function fetchMemberRoleIds(guildId: string, discordUserId: string): Promise<string[]> {
  const key = `${guildId}:${discordUserId}`;
  const cached = memberRolesCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.roleIds;

  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) return [];
  try {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${discordUserId}`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return [];
    const data: any = await res.json();
    const roleIds: string[] = Array.isArray(data?.roles) ? data.roles : [];
    memberRolesCache.set(key, { roleIds, expiresAt: Date.now() + MEMBER_ROLES_TTL });
    return roleIds;
  } catch {
    return [];
  }
}

// Whether the user holds Discord ADMINISTRATOR (0x8) in the guild, derived from
// their OAuth guild list (cheap, already used elsewhere).
async function fetchIsDiscordAdmin(sessionToken: string | undefined, guildId: string): Promise<boolean> {
  if (!sessionToken) return false;

  let discordToken = await getDiscordToken(sessionToken);
  if (!discordToken) return false;

  // If token is expired (example: 60 days old), refresh it
  if (Date.now() > 60 * 24 * 60 * 60 * 1000) { // 60 days in ms
    const newToken = await refreshDiscordToken(extractDiscordId({ discordId: 'temp' }), discordToken); // dummy id
    if (newToken) {
      await storeSession(sessionToken, extractDiscordId({ discordId: 'temp' }), newToken);
      discordToken = newToken;
    } else {
      return false;
    }
  }

  try {
    const list = await fetchUserGuilds(discordToken);
    return list.some((g) => g.id === guildId && (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8));
  } catch {
    return false;
  }
}

export async function buildPermissionContext(req: any, guildId: string): Promise<PermissionContext> {
  const user = req.user;
  const discordId = extractDiscordId(user);
  const sessionToken = req.headers.authorization?.split(" ")[1];

  const globalAdmin = isGlobalAdmin(discordId);

  const [ownerId, isDiscordAdmin] = await Promise.all([
    fetchGuildOwnerId(guildId),
    fetchIsDiscordAdmin(sessionToken, guildId),
  ]);

  const isOwner = !!discordId && !!ownerId && discordId === ownerId;
  const isFullAccess = isOwner || isDiscordAdmin || globalAdmin;

  if (isFullAccess) {
    return {
      isOwner,
      isDiscordAdmin,
      isGlobalAdmin: globalAdmin,
      isFullAccess: true,
      permissions: [],
      discordRoleIds: [],
    };
  }

  const discordRoleIds = discordId ? await fetchMemberRoleIds(guildId, discordId) : [];
  const permissions = discordId
    ? await dashboardPermissionsRepo.getUserEffectivePermissions(guildId, discordId, discordRoleIds)
    : [];

  return {
    isOwner: false,
    isDiscordAdmin: false,
    isGlobalAdmin: false,
    isFullAccess: false,
    permissions,
    discordRoleIds,
  };
}
