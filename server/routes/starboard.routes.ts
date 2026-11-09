// Starboard settings + stats routes — mirrors suggestions.routes.ts.
// Settings live in the jsonDocumentRepo namespace "starboard_settings"
// (shared/config/starboard-defaults.ts); stats come from the bot's
// "starboard" data namespace via the same repo.
import type { Express, Request, Response } from "express";
import { repos } from "../../shared/repos/registry.js";
import {
  mergeStarboardSettings,
} from "../../shared/config/starboard-defaults";

const SETTINGS_NS = "starboard_settings";
const DATA_NS = "starboard";

export function registerStarboardRoutes(app: Express): void {
  // Read per-guild starboard settings
  app.get(
    "/api/servers/:guildId/starboard/settings",
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const raw = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
        const settings = mergeStarboardSettings(raw);
        // Return the settings object DIRECTLY (same shape as suggestions) —
        // useGuildConfig normalizes the response body itself, so wrapping it
        // in { ok, settings } makes the hook read the wrong fields.
        res.json(settings);
      } catch (err) {
        console.error("[StarboardRoutes] GET settings failed:", err);
        res.status(500).json({ ok: false, error: "failed_to_load_starboard_settings" });
      }
    },
  );

  // Update per-guild starboard settings (dashboard saves)
  app.post(
    "/api/servers/:guildId/starboard/settings",
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const incoming = (req.body?.settings ?? req.body) as Record<string, unknown>;
        const settings = mergeStarboardSettings(incoming);

        // Basic sanity: starboard channel must be set when enabling
        if (settings.enabled && !settings.channels.starboard) {
          return res.status(400).json({
            ok: false,
            error: "starboard_channel_required",
          });
        }

        await repos.jsonDocumentRepo.save(SETTINGS_NS, guildId, settings);
        res.json({ ok: true, settings });
      } catch (err) {
        console.error("[StarboardRoutes] POST settings failed:", err);
        res.status(500).json({ ok: false, error: "failed_to_save_starboard_settings" });
      }
    },
  );

  // Live stats for the dashboard (top starred messages + counters)
  app.get(
    "/api/servers/:guildId/starboard/stats",
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const raw = (await repos.jsonDocumentRepo.getOrDefault(DATA_NS, guildId, {})) as {
          records?: Record<string, any>;
        };
        const records = Object.entries(raw.records ?? {}).map(([messageId, rec]) => ({
          messageId,
          ...(rec as Record<string, any>),
        })) as Array<Record<string, any> & { messageId: string }>;
        records.sort(
          (a, b) =>
            (Number(b.stars) || 0) - (Number(a.stars) || 0) ||
            String(b.starredAt ?? "").localeCompare(String(a.starredAt ?? "")),
        );
        const totalStars = records.reduce((s, r) => s + (Number(r.stars) || 0), 0);
        const uniqueAuthors = new Set(records.map((r) => r.authorId).filter(Boolean)).size;

        res.json({
          ok: true,
          stats: {
            total: records.length,
            totalStars,
            uniqueAuthors,
            top: records.slice(0, 10),
          },
        });
      } catch (err) {
        console.error("[StarboardRoutes] GET stats failed:", err);
        res.status(500).json({ ok: false, error: "failed_to_load_starboard_stats" });
      }
    },
  );
}
