import type { Express, Request, Response } from "express";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireDashboardPermission } from "../middleware/require-dashboard-permission.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";
import { mergeIslamicConfig } from "../../shared/config/islamic-defaults.js";

// Cache for Mushaf page buffers (7 days TTL)
const mushafImageCache = new Map<string, { buffer: Buffer; at: number }>();
const MUSHAF_CACHE_TTL = 60 * 60 * 24 * 7 * 1000; // 7 days in ms

const VALID_LAYOUTS = [
  "madinah-1405", "madinah-1422", "madinah-1439", "madinah-tajweed",
  "shuba", "warsh", "qalon", "duri", "susi",
] as const;
type MushafLayout = typeof VALID_LAYOUTS[number];

async function compositeMushafPage(
  rawBuffer: Buffer,
  bgColor: string = "#fffdf5",
  fontColor: string = "#1c1917"
): Promise<Buffer> {
  if (bgColor === "transparent") return rawBuffer;
  try {
    const img = await loadImage(rawBuffer);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext("2d");

    // 1. Draw solid paper background
    ctx.fillStyle = bgColor || "#fffdf5";
    ctx.fillRect(0, 0, img.width, img.height);

    // 2. Draw ink (recolor if non-standard font color is given)
    const needsRecolor = Boolean(
      fontColor &&
      fontColor !== "#1c1917" &&
      fontColor !== "#111827" &&
      fontColor !== "#000000"
    );

    if (needsRecolor && fontColor) {
      const inkCanvas = createCanvas(img.width, img.height);
      const inkCtx = inkCanvas.getContext("2d");
      inkCtx.drawImage(img, 0, 0);
      inkCtx.globalCompositeOperation = "source-in";
      inkCtx.fillStyle = fontColor;
      inkCtx.fillRect(0, 0, img.width, img.height);
      ctx.drawImage(inkCanvas, 0, 0);
    } else {
      ctx.drawImage(img, 0, 0);
    }

    return canvas.toBuffer("image/png");
  } catch (err: any) {
    console.warn("[Mushaf] Canvas compositing error, falling back to raw buffer:", err.message);
    return rawBuffer;
  }
}

async function generateMushafPageImage(
  page: number,
  layout: MushafLayout,
  bgColor: string = "#fffdf5",
  fontColor: string = "#1c1917"
): Promise<Buffer> {
  const key = `${layout}:${page}:${bgColor}:${fontColor}`;
  const cached = mushafImageCache.get(key);
  if (cached && Date.now() - cached.at < MUSHAF_CACHE_TTL) return cached.buffer;

  // 1. Fetch raw authentic transparent scan (or read from raw cache)
  const rawKey = `raw:${layout}:${page}`;
  let rawBuffer: Buffer | null = null;
  const rawCached = mushafImageCache.get(rawKey);
  if (rawCached && Date.now() - rawCached.at < MUSHAF_CACHE_TTL) {
    rawBuffer = rawCached.buffer;
  } else {
    const padded = String(page).padStart(3, "0");
    const candidateUrls: string[] = [];

    if (layout === "madinah-tajweed") {
      candidateUrls.push(
        `https://quran.ksu.edu.sa/tajweed_png/${page}.png`,
        `https://android.quran.com/data/width_1260/page${padded}.png`
      );
    } else {
      candidateUrls.push(
        `https://android.quran.com/data/width_1260/page${padded}.png`,
        `https://quran.ksu.edu.sa/png_big/${page}.png`,
        `https://android.quran.com/data/width_1920/page${padded}.png`
      );
    }

    for (const url of candidateUrls) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
        if (response.ok && response.headers.get("content-type")?.includes("image")) {
          const arrayBuf = await response.arrayBuffer();
          const buffer = Buffer.from(arrayBuf);
          if (buffer.length > 2000) {
            rawBuffer = buffer;
            mushafImageCache.set(rawKey, { buffer, at: Date.now() });
            break;
          }
        }
      } catch {
        // Try next CDN
      }
    }
  }

  if (rawBuffer) {
    const composited = await compositeMushafPage(rawBuffer, bgColor, fontColor);
    mushafImageCache.set(key, { buffer: composited, at: Date.now() });
    if (mushafImageCache.size > 300) {
      const oldest = Array.from(mushafImageCache.entries()).sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) mushafImageCache.delete(oldest[0]);
    }
    return composited;
  }

  // 2. Fallback to quran-image-creator if available
  try {
    const qicPkg = typeof require !== "undefined" ? require("quran-image-creator") : null;
    const creatorFn = typeof qicPkg === "function" ? qicPkg : (qicPkg?.default || qicPkg);
    if (typeof creatorFn === "function") {
      const result = await creatorFn(
        { page, layout, bgColor: bgColor || "#fffdf5", textColor: fontColor || "#1c1917" },
        "image/png",
        "buffer",
      );
      const data = result?.data || result;
      const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data);
      if (buffer.length > 500) {
        mushafImageCache.set(key, { buffer, at: Date.now() });
        return buffer;
      }
    }
  } catch (err: any) {
    console.warn("[Mushaf] quran-image-creator fallback failed:", err.message);
  }

  throw new Error(`Failed to load Mushaf page ${page} (${layout})`);
}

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
  // ─── Mushaf Page Image (quran-image-creator) ───────────────────────────────
  // Returns a PNG image of the specified Quran page (1-604) with solid paper background.
  // Layout defaults to "madinah-1405". Used by Discord bot buttons + dashboard.
  app.get("/api/islamic/mushaf/page/:page", async (req: Request, res: Response) => {
    try {
      const page = Math.max(1, Math.min(604, parseInt(req.params.page, 10) || 1));
      const layout = (req.query.layout as MushafLayout) || "madinah-1405";
      const bgColor = (req.query.bgColor as string) || (req.query.bg as string) || "#fffdf5";
      const fontColor = (req.query.fontColor as string) || (req.query.color as string) || "#1c1917";
      if (!VALID_LAYOUTS.includes(layout)) {
        return res.status(400).json({ error: "Invalid layout. Valid: " + VALID_LAYOUTS.join(", ") });
      }

      const buffer = await generateMushafPageImage(page, layout, bgColor, fontColor);
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Content-Length", buffer.length);
      res.setHeader("Cache-Control", "public, max-age=604800, immutable");
      return res.send(buffer);
    } catch (e: any) {
      console.error("[Mushaf] page generation error:", e.message);
      res.status(500).json({ error: "Failed to generate Mushaf page: " + e.message });
    }
  });

  // ─── Mushaf Page Metadata ──────────────────────────────────────────────────
  app.get("/api/islamic/mushaf/ayahs-on-page/:page", async (req: Request, res: Response) => {
    try {
      const page = Math.max(1, Math.min(604, parseInt(req.params.page, 10) || 1));
      const cacheKey = `page-meta:${page}`;
      const cached = getCached(cacheKey);
      if (cached) return res.json(cached);

      const r = await fetch(`https://api.quran.com/api/v4/verses/by_page/${page}?language=ar&words=false&translations=&fields=text_uthmani,verse_key,chapter_id,verse_number&per_page=50`);
      if (!r.ok) throw new Error(`Quran.com returned ${r.status}`);
      const json = await r.json();
      setCached(cacheKey, json, 86400 * 30);
      return res.json(json);
    } catch (e: any) {
      res.status(502).json({ error: e.message });
    }
  });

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

  // ─── Single Ayah Audio (everyayah.com — open CDN, no auth) ───────────────
  // Replacement for the AccessDenied cdn-islamic-network CDN
  const EVERYAYAH_FOLDER_MAP: Record<string, string> = {
    "7": "Alafasy_128kbps", "1": "AbdulSamad_128kbps_withbismillah",
    "2": "Husary_128kbps", "3": "Minshawi_128kbps_mujawwad",
    "4": "Minshawy_Murattal_128kbps", "5": "Mohammad_al_Tablaway_128kbps",
    "6": "Maher_AlMuaiqly_128kbps", "9": "Ghamadi_40kbps",
    "12": "Muhammad_Jibreel_128kbps", "13": "Hudhaify_128kbps",
  };
  app.get("/api/islamic/proxy/ayah-audio/:surah/:ayah", (req: Request, res: Response) => {
    const surah = String(parseInt(req.params.surah, 10) || 1).padStart(3, "0");
    const ayah = String(parseInt(req.params.ayah, 10) || 1).padStart(3, "0");
    const reciterId = String(req.query.reciter || "7");
    const folder = EVERYAYAH_FOLDER_MAP[reciterId] || "Alafasy_128kbps";
    const url = `https://everyayah.com/data/${folder}/${surah}${ayah}.mp3`;
    // Redirect directly — everyayah CDN is public and fast
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.redirect(302, url);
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

  // ─── Send Mushaf Page to Discord ───────────────────────────────────────────
  app.post(
    "/api/islamic/:guildId/send-mushaf-page",
    requireAuth,
    requireGuildAccess,
    requireDashboardPermission("manage_adan"),
    async (req: Request, res: Response) => {
      try {
        const { guildId } = req.params;
        const page = Math.max(1, Math.min(604, parseInt(req.body?.page, 10) || 1));
        const layout = (req.body?.layout as MushafLayout) || "madinah-1405";
        const channelId = req.body?.channelId || "";
        const bgColor = req.body?.bgColor || "#fffdf5";
        const fontColor = req.body?.fontColor || "#1c1917";

        if (!VALID_LAYOUTS.includes(layout)) {
          return res.status(400).json({ error: "Invalid layout" });
        }

        // Generate the image server-side with solid paper background
        const imageBuffer = await generateMushafPageImage(page, layout, bgColor, fontColor);
        const imageBase64 = imageBuffer.toString("base64");

        // Send to bot via IPC with the image data
        const botProcess = (global as any).botProcess;
        if (botProcess) {
          botProcess.send({
            type: "SEND_MUSHAF_PAGE",
            guildId,
            channelId,
            page,
            layout,
            imageBase64,
          });
        }
        res.json({ success: true, page, layout });
      } catch (error: any) {
        console.error("[Mushaf] send-mushaf-page error:", error.message);
        res.status(500).json({ error: error.message });
      }
    },
  );
}
