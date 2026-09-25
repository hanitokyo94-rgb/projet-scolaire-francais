import type { Express, Request, Response } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeIslamicConfig } from "../../shared/config/islamic-defaults.js";

// Islamic system (Adan / Adkar / Quran) — per-guild settings storage.
// One jsonb document per guild (namespace "islamic_settings"); the bot is
// pushed ISLAMIC_UPDATE over IPC right after a save so schedule changes
// apply immediately without a restart.
const NS = "islamic_settings";

const memoryCache = new Map<string, { data: any; expiry: number }>();
function getCached(key: string) {
  const item = memoryCache.get(key);
  if (item && item.expiry > Date.now()) return item.data;
  return null;
}
function setCached(key: string, data: any, ttlSeconds = 86400) {
  memoryCache.set(key, { data, expiry: Date.now() + ttlSeconds * 1000 });
}

export function registerIslamicRoutes(app: Express): void {
  // ─── Proxy Endpoints (Caches public APIs to guarantee 0ms latency and 0 downtime) ───

  app.get("/api/islamic/proxy/surah/:number", async (req: Request, res: Response) => {
    try {
      const num = parseInt(req.params.number, 10) || 1;
      const cacheKey = `surah:${num}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const r = await fetch(`https://api.alquran.cloud/v1/surah/${num}/quran-uthmani`);
      if (!r.ok) throw new Error(`AlQuran Cloud returned ${r.status}`);
      const json = await r.json();
      if (json?.data) {
        setCached(cacheKey, json.data, 86400 * 7); // 7 days
        return res.json(json.data);
      }
      throw new Error("Invalid response format");
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

  app.get("/api/islamic/proxy/tafsir/:number", async (req: Request, res: Response) => {
    try {
      const num = parseInt(req.params.number, 10) || 1;
      const cacheKey = `tafsir:${num}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const r = await fetch(`https://quranenc.com/api/v1/translation/sura/arabic_moyassar/${num}`);
      if (!r.ok) throw new Error(`QuranEnc returned ${r.status}`);
      const json = await r.json();
      if (Array.isArray(json?.result)) {
        setCached(cacheKey, json.result, 86400 * 7);
        return res.json(json.result);
      }
      throw new Error("Invalid tafsir response");
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

  app.get("/api/islamic/proxy/reciters", async (_req: Request, res: Response) => {
    try {
      const cacheKey = "reciters:all:v2";
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const r = await fetch("https://api.quran.com/api/v4/resources/recitations?language=ar");
      if (!r.ok) throw new Error(`Quran.com returned ${r.status}`);
      const json = await r.json();
      if (Array.isArray(json?.recitations)) {
        const mapped = json.recitations.map((item: any) => ({
          id: item.id,
          reciter_name: item.reciter_name,
          arabic_name: item.translated_name?.name || item.reciter_name,
          style: item.style || null,
        }));
        setCached(cacheKey, mapped, 86400 * 30);
        return res.json(mapped);
      }
      throw new Error("Invalid reciters response");
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

  app.get("/api/islamic/proxy/audio/:reciterId/:surahNumber", async (req: Request, res: Response) => {
    try {
      const { reciterId, surahNumber } = req.params;
      const cacheKey = `audio:${reciterId}:${surahNumber}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const r = await fetch(`https://api.quran.com/api/v4/chapter_recitations/${reciterId}/${surahNumber}`);
      if (!r.ok) throw new Error(`Quran.com audio returned ${r.status}`);
      const json = await r.json();
      if (json?.audio_file) {
        if (json.audio_file.audio_url && json.audio_file.audio_url.startsWith("http://")) {
          json.audio_file.audio_url = json.audio_file.audio_url.replace(/^http:\/\//, "https://");
        }
        setCached(cacheKey, json.audio_file, 86400 * 14);
        return res.json(json.audio_file);
      }
      throw new Error("Invalid audio response");
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

  app.get("/api/islamic/proxy/stream", async (req: Request, res: Response) => {
    try {
      const url = req.query.url as string;
      if (!url || (!url.startsWith("https://") && !url.startsWith("http://"))) {
        return res.status(400).json({ error: "Invalid url parameter" });
      }

      const headers: Record<string, string> = {};
      if (req.headers.range) {
        headers["Range"] = req.headers.range;
      }

      const upstream = await fetch(url, { headers });
      if (!upstream.ok && upstream.status !== 206) {
        return res.status(upstream.status).end();
      }

      res.status(upstream.status);
      const passHeaders = [
        "content-type",
        "content-length",
        "content-range",
        "accept-ranges",
        "cache-control",
      ];
      passHeaders.forEach((h) => {
        const val = upstream.headers.get(h);
        if (val) res.setHeader(h, val);
      });

      if (upstream.body) {
        const { Readable } = await import("stream");
        // @ts-ignore
        Readable.fromWeb(upstream.body).pipe(res);
      } else {
        res.end();
      }
    } catch (e: any) {
      if (!res.headersSent) res.status(502).json({ error: e.message });
    }
  });

  app.get("/api/islamic/proxy/prayer-times", async (req: Request, res: Response) => {
    try {
      const { latitude, longitude, date, method, timezone } = req.query;
      if (!latitude || !longitude) {
        return res.status(400).json({ error: "latitude and longitude required" });
      }

      const dateStr = (date as string) || (() => {
        const now = new Date();
        return `${String(now.getDate()).padStart(2, "0")}-${String(now.getMonth() + 1).padStart(2, "0")}-${now.getFullYear()}`;
      })();

      const cacheKey = `prayer:${latitude}:${longitude}:${dateStr}:${method}:${timezone}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const tzParam = timezone ? `&timezonestring=${encodeURIComponent(String(timezone))}` : "";
      const methodParam = encodeURIComponent(String(method || "UmmAlQura"));
      const url = `https://api.aladhan.com/v1/timings/${dateStr}?latitude=${latitude}&longitude=${longitude}&method=${methodParam}${tzParam}`;

      const r = await fetch(url);
      if (!r.ok) throw new Error(`Aladhan API returned ${r.status}`);
      const json = await r.json();
      if (json?.data?.timings) {
        setCached(cacheKey, json.data.timings, 3600 * 4); // 4 hours
        return res.json(json.data.timings);
      }
      throw new Error("Invalid Aladhan response");
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

  app.get(
    "/api/islamic/:guildId",
    requireAuth,
    requireGuildAccess,
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const stored = await repos.jsonDocumentRepo.getOrDefault(NS, guildId, {});
        res.json(mergeIslamicConfig(stored));
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/islamic/:guildId/test-adan",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEST_ADAN_BROADCAST", guildId });
        }
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/islamic/:guildId/test-adkar",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const type = req.body?.type || "morning";
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEST_ADKAR_BROADCAST", guildId, adkarType: type });
        }
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/islamic/:guildId/test-ayah",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "TEST_AYAH_BROADCAST", guildId });
        }
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );

  app.post(
    "/api/islamic/:guildId/update",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const settings = req.body?.settings ?? req.body;
        const config = mergeIslamicConfig({
          ...settings,
          updatedAt: new Date().toISOString(),
        });
        await repos.jsonDocumentRepo.save(NS, guildId, config);
        await auditGuildAction(req, guildId, "Updated Islamic system settings", {
          adan: config.adan.enabled,
          adkar: config.adkar.autoPostEnabled,
          quran: config.quran.ayahOfDayEnabled,
        });
        // Live-push to the bot: drops its config cache instantly.
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({ type: "ISLAMIC_UPDATE", guildId });
        }
        res.json({ success: true, config });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    },
  );
}
