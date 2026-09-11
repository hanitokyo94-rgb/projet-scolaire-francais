import type { Response, NextFunction } from "express";
import { getSessionUser, getDiscordToken, sanitizeUser, fetchUserGuilds } from "../lib/auth.js";
import { getSettings, getUsageData, saveSettings } from "../lib/getjson.js";
import crypto from "crypto";
import { getDb } from "../db/postgres/client.js";
import { guilds } from "../db/postgres/schema/guilds.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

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

  getSessionUser(token)
    .then((user) => {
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

  // SECURITY: default_server is a mock/dev guild. Still requires a valid authenticated session
  // to prevent unauthenticated data access. The user must be logged in even for mock data.
  if (guildId === "default_server") {
    if (!req.user) { res.status(401).json({ message: "Unauthorized" }); return; }
    return next();
  }

  const authHeader = req.headers.authorization;
  const token = authHeader?.split(" ")[1];
  if (!token) { res.status(401).json({ message: "Unauthorized" }); return; }
  const discordToken = await getDiscordToken(token);
  if (!discordToken) { res.status(403).json({ message: "Forbidden - No Discord token" }); return; }

  try {
    const rawGuilds = await fetchUserGuilds(discordToken);
    const matchedGuild = rawGuilds.find((g: any) => g.id === guildId);
    const isAdmin = matchedGuild && (BigInt(matchedGuild.permissions) & BigInt(0x8)) === BigInt(0x8);
    if (!isAdmin) {
      if (await hasDashboardAssignment(req, guildId)) {
        await ensureGuildExists(guildId, matchedGuild?.name, matchedGuild?.icon);
        return next();
      }
      res.status(403).json({ message: "Forbidden - No admin access" });
      return;
    }
    await ensureGuildExists(guildId, matchedGuild?.name, matchedGuild?.icon);
    next();
  } catch {
    res.status(500).json({ message: "Error verifying guild access" });
  }
}

// SECURITY: strict Discord-administrator check for an arbitrary guild (no
// dashboard-assignment fallback). Used to validate transfer destinations and
// other request-body guild references that route middleware doesn't cover.
export async function userHasGuildAdminAccess(req: any, guildId: string): Promise<boolean> {
  try {
    if (!guildId || guildId === "default_server") return false;
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return false;
    const discordToken = await getDiscordToken(token);
    if (!discordToken) return false;
    const rawGuilds = await fetchUserGuilds(discordToken);
    const matched = rawGuilds.find((g: any) => g.id === guildId);
    return !!(matched && (BigInt(matched.permissions) & BigInt(0x8)) === BigInt(0x8));
  } catch {
    return false;
  }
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
