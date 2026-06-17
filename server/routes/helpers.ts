import type { Request, Response, NextFunction } from "express";
import { getSessionUser, storeDiscordToken, loadUsers, getDiscordToken, sanitizeUser } from "../lib/auth.js";
import { getSettings, getUsageData, saveSettings } from "../lib/getjson.js";
import crypto from "crypto";
import { getDb } from "../db/postgres/client.js";
import { guilds } from "../db/postgres/schema/guilds.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

const guildsCache = new Map<string, { data: any[]; expiresAt: number }>();
const GUILDS_CACHE_TTL = 60_000;

const ENCRYPTION_KEY = process.env.RESPONSE_ENCRYPTION_KEY || "";
export const encryptData = (data: any) => {
  if (process.env.NODE_ENV !== "production") return data;
  try {
    const text = JSON.stringify(data);
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", Buffer.from(ENCRYPTION_KEY.padEnd(32).slice(0, 32)), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return { e: encrypted.toString("hex"), i: iv.toString("hex") };
  } catch { return data; }
};

export function requireAuth(req: any, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Unauthorized - No token provided" });
    return;
  }
  const token = authHeader.split(" ")[1];

  // getSessionUser is now async — we resolve it and then proceed
  (getSessionUser(token) as unknown as Promise<any>)
    .then(async (user) => {
      if (!user) {
        // Fallback: search by discordToken / sessionToken in the user repo
        const users = await (loadUsers() as unknown as Promise<any[]>);
        user = users.find((u: any) => u.discordToken === token || u.sessionToken === token);
        if (user && user.discordToken) storeDiscordToken(token, user.discordToken);
      }
      if (!user) { res.status(401).json({ message: "Unauthorized - Invalid session" }); return; }
      req.user = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ message: "Unauthorized - Session error" });
    });
}

async function ensureGuildExists(guildId: string, name?: string, iconHash?: string | null): Promise<void> {
  try {
    const db = getDb();
    await db
      .insert(guilds)
      .values({
        id: guildId,
        name: name || `Server ${guildId}`,
        iconHash: iconHash || null,
      } as any)
      .onConflictDoNothing();
  } catch (error) {
    console.error(`[ensureGuildExists] Failed to upsert guild ${guildId}:`, error);
  }
}

export async function requireGuildAccess(req: any, res: Response, next: NextFunction): Promise<void> {
  const guildId = req.params.guildId || req.body?.guildId || (req.query?.guildId as string);
  if (!guildId) { res.status(400).json({ message: "Missing guildId" }); return; }
  if (guildId === "default_server") return next();

  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) { res.status(401).json({ message: "Unauthorized" }); return; }
  const discordToken = getDiscordToken(token);
  if (!discordToken) { res.status(403).json({ message: "Forbidden - No Discord token" }); return; }

  try {
    const cached = guildsCache.get(discordToken);
    if (cached && cached.expiresAt > Date.now()) {
      const cachedGuild = cached.data.find((g: any) => g.id === guildId);
      if (cachedGuild) {
        await ensureGuildExists(guildId, cachedGuild.name, cachedGuild.icon);
        return next();
      } else {
        // Not admin in cache, check if has dashboard assignment
        if (await hasDashboardAssignment(req, guildId)) {
          await ensureGuildExists(guildId);
          return next();
        }
        res.status(403).json({ message: "Forbidden - No admin access" });
        return;
      }
    }
    const guildsRes = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${discordToken}` },
    });
    if (!guildsRes.ok) { res.status(403).json({ message: "Forbidden" }); return; }
    const rawGuilds: any[] = await guildsRes.json();
    const matchedGuild = rawGuilds.find((g: any) => g.id === guildId);
    const isAdmin = matchedGuild && (BigInt(matchedGuild.permissions) & BigInt(0x8)) === BigInt(0x8);
    if (!isAdmin) {
      // Not a Discord admin — allow through if the owner granted them a dashboard role.
      if (await hasDashboardAssignment(req, guildId)) {
        await ensureGuildExists(guildId, matchedGuild?.name, matchedGuild?.icon);
        return next();
      }
      res.status(403).json({ message: "Forbidden - No admin access" });
      return;
    }
    guildsCache.set(discordToken, {
      data: rawGuilds.filter((g: any) => (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8)),
      expiresAt: Date.now() + GUILDS_CACHE_TTL,
    });
    await ensureGuildExists(guildId, matchedGuild?.name, matchedGuild?.icon);
    next();
  } catch { res.status(500).json({ message: "Error verifying guild access" }); }
}

// Allow dashboard access to users assigned a custom role even without Discord ADMINISTRATOR.
async function hasDashboardAssignment(req: any, guildId: string): Promise<boolean> {
  try {
    const { buildPermissionContext } = await import("../lib/dashboard-permissions.js");
    const ctx = await buildPermissionContext(req, guildId);
    return ctx.isFullAccess || ctx.permissions.length > 0;
  } catch {
    return false;
  }
}

export { getSettings, getUsageData, saveSettings, DISCORD_API_URL, sanitizeUser, getDiscordToken };
