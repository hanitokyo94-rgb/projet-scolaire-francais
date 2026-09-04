import type { Express, Request, Response } from "express";
import { rateLimiter } from "../middleware/rate-limiter.js";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireAdmin } from "../middleware/require-admin.js";
import { requireBotOwner } from "../middleware/auth.js";
import { connectMongo } from "../db/mongo/client.js";
import { getLogger } from "../../shared/log/index.js";

const log = getLogger();

interface AuditQuery {
  guildId?: string;
  limit?: string;
  before?: string;
}

export function registerAuditRoutes(app: Express): void {
  /**
   * GET /api/admin/audit
   * Returns last N audit log entries for a guild.
   * - Requires admin auth
   * - requireBotOwner for cross-guild queries (no guildId specified)
   */
  app.get(
    "/api/admin/audit",
    requireAuth,
    requireAdmin,
    rateLimiter({ windowMs: 60_000, maxRequests: 30, keyPrefix: "audit" }),
    async (req: Request<unknown, unknown, unknown, AuditQuery>, res: Response) => {
      try {
        const { guildId, limit: limitStr, before } = req.query;
        const limit = Math.min(parseInt(limitStr ?? "50", 10), 200);

        // Cross-guild query requires bot owner
        if (!guildId) {
          const ownerIds = (process.env.BOT_OWNER_ID ?? "")
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean);
          const user = (req as Request & { user?: { discordId?: string } }).user;
          if (!ownerIds.length || !user?.discordId || !ownerIds.includes(user.discordId)) {
            res.status(403).json({ error: "FORBIDDEN", message: "Bot owner required for cross-guild audit" });
            return;
          }
        }

        const mongoose = await connectMongo();
        const col = mongoose.connection.db.collection("audit_logs");

        const filter: Record<string, unknown> = {};
        if (guildId) filter["guildId"] = guildId;
        if (before) filter["timestamp"] = { $lt: new Date(before) };

        const entries = await col
          .find(filter)
          .sort({ timestamp: -1 })
          .limit(limit)
          .toArray();

        res.json({ entries, count: entries.length });
      } catch (err: unknown) {
        log.error({ err }, "audit_query_failed");
        res.status(500).json({ error: "INTERNAL_ERROR" });
      }
    }
  );

  /**
   * GET /api/guilds/:guildId/logs
   * Returns last N audit log entries for a specific guild.
   * - Requires user auth
   * - Requires guild admin access
   */
  app.get(
    "/api/guilds/:guildId/logs",
    requireAuth,
    requireGuildAccess,
    rateLimiter({ windowMs: 60_000, maxRequests: 45, keyPrefix: "guild-logs" }),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const limitStr = req.query.limit as string | undefined;
        const limit = Math.min(parseInt(limitStr ?? "100", 10), 500);

        const mongoose = await connectMongo();
        const col = mongoose.connection.db.collection("audit_logs");

        const entries = await col
          .find({ guildId })
          .sort({ timestamp: -1 })
          .limit(limit)
          .toArray();

        res.json(entries);
      } catch (err: unknown) {
        log.error({ err }, "guild_audit_query_failed");
        res.status(500).json({ error: "INTERNAL_ERROR" });
      }
    }
  );
}
