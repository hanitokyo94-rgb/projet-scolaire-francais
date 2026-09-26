import type { Express, Request, Response } from "express";
import { createRequire } from "module";
import path from "path";
import { randomUUID } from "crypto";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { requireGlobalAdmin } from "../middleware/require-admin.js";
import type { AuthRequest } from "../middleware/auth.js";
import { repos } from "../../shared/repos/registry.js";
import {
  PC_NS_CATALOG,
  PC_NS_EQUIPPED,
  PC_NS_OWNED,
  PC_NS_USER_COLORS,
  NS_VITO_WALLET,
  STARTING_VITO,
  MAX_USER_COLORS,
  normalizeCatalog,
  resolveColorStops,
  isValidHex,
  normalizeHex,
  type PCItem,
} from "../../shared/config/profile-customization-defaults.js";

// ═════════════════════════════════════════════════════════════════════════════
//  Profile Customization — backgrounds & color skins for the /profile card.
//
//  Storage (cloud_json_documents):
//    pc_catalog      / "items"   → { items: PCItem[] }      (admin-managed)
//    pc_equipped     / <userId>  → { backgroundId, colorId, userColor }
//    pc_owned        / <userId>  → { itemIds: string[] }
//    pc_user_colors  / <userId>  → { colors: [{id,name,type,colors}] }
//    vito_wallet     / <userId>  → { balance: number }
//
//  The card renderer is loaded at runtime from discord_bot/commands/
//  profile-card.js — the EXACT same source the /profile slash command uses,
//  so admin & user previews are pixel-identical to the Discord card.
// ═════════════════════════════════════════════════════════════════════════════

// ── renderer (single source of truth: the bot's profile-card.js) ─────────────
// NOTE: the server bundle is built with esbuild format:"cjs", where
// import.meta.url is undefined — createRequire must anchor on a real CWD file.
let renderProfileCardFn: ((data: any) => Promise<Buffer>) | null = null;
async function getRenderer(): Promise<(data: any) => Promise<Buffer>> {
  if (!renderProfileCardFn) {
    const require2 = createRequire(path.join(process.cwd(), "package.json"));
    const mod = require2(path.join(process.cwd(), "discord_bot", "commands", "profile-card.js"));
    renderProfileCardFn = mod.renderProfileCard;
  }
  return renderProfileCardFn!;
}

async function renderToDataUrl(data: any): Promise<string> {
  const render = await getRenderer();
  const buf = await render(data);
  return `data:image/png;base64,${Buffer.from(buf).toString("base64")}`;
}

// ── Mee6 XP curve (mirrors discord_bot/level/index.js exactly) ───────────────
const xpForLevel = (level: number) => 5 * level * level + 50 * level + 100;
function getLevelFromXp(xp: number): number {
  let level = 0;
  let rest = xp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return level;
}

// ── URL sanitising (backgrounds may be absolute URLs or local /uploads) ──────
function absoluteMediaUrl(u?: string | null): string | null {
  const s = String(u || "").trim();
  if (!s) return null;
  if (/^https?:\/\//i.test(s)) return s;
  if (/^\/uploads\//.test(s)) {
    const origin =
      process.env.S3_PUBLIC_URL ||
      (process.env.DISCORD_REDIRECT_URI || process.env.DASHBOARD_URL || process.env.APP_URL || "").replace(/\/api\/auth\/discord.*$/i, "").replace(/\/+$/, "") ||
      `http://127.0.0.1:${process.env.PORT || 3000}`;
    return `${origin.replace(/\/$/, "")}${s}`;
  }
  return null;
}

// ── store helpers ────────────────────────────────────────────────────────────
// ── Findmebot vote verification (claim-by-vote items) ──────────────────────
const FINDMEBOT_BOT_ID   = process.env.FINDMEBOT_BOT_ID   || "1386652339179622504";
const FINDMEBOT_TOKEN    = process.env.FINDMEBOT_TOKEN    || "fmab_1386652339179622504_e46ce291f7c0c8d8044f14552dca01355ebe5fcd015cb50237c2bbfeeaf8cd4a";
const FINDMEBOT_VOTE_URL = process.env.FINDMEBOT_VOTE_URL || `https://findmeabot.space/bot/${FINDMEBOT_BOT_ID}`;
// lightweight anti-spam: one upstream check per user per 3s
const voteCheckCooldown = new Map<string, number>();

// FindmeABot vote check. Their DEPLOYED endpoint is GET /api/bots/:id/vote
// (→ { canVote, hasVoted, nextVoteAt }); the documented /check-vote path
// 404s on their site, so we try /vote first and fall back to /check-vote.
const FINDMEBOT_CHECK_URLS = [
  (process.env.FINDMEBOT_CHECK_URL || `https://www.findmeabot.space/api/bots/${FINDMEBOT_BOT_ID}/vote`),
  `https://www.findmeabot.space/api/bots/${FINDMEBOT_BOT_ID}/check-vote`,
];

async function checkUserVoted(userId: string): Promise<{ voted: boolean; unavailable?: boolean; cooldown?: boolean }> {
  const last = voteCheckCooldown.get(userId) || 0;
  if (Date.now() - last < 3_000) {
    // checked seconds ago → nothing changed; sending the user to the vote
    // page is always the right move here, so this is NOT an error
    return { voted: false, cooldown: true };
  }
  voteCheckCooldown.set(userId, Date.now());
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    for (const base of FINDMEBOT_CHECK_URLS) {
      try {
        const url = `${base}?userId=${encodeURIComponent(userId)}`;
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${FINDMEBOT_TOKEN}` },
          signal: ctrl.signal,
        });
        if (!res.ok) continue; // try the next endpoint shape
        const data: any = await res.json().catch(() => null);
        if (!data || typeof data !== "object") continue;
        return { voted: !!(data.voted === true || data.hasVoted === true || data.voted === "true" || data.hasVoted === "true") };
      } catch {
        continue; // network hiccup on this shape → next
      }
    }
    return { voted: false, unavailable: true };
  } finally {
    clearTimeout(timer);
  }
}

async function currentCatalog(): Promise<PCItem[]> {
  const doc = await repos.jsonDocumentRepo.get(PC_NS_CATALOG, "items");
  return normalizeCatalog(doc).items;
}

async function getOwnedSet(userId: string): Promise<Set<string>> {
  const doc = (await repos.jsonDocumentRepo.get(PC_NS_OWNED, userId)) as any;
  return new Set(Array.isArray(doc?.itemIds) ? doc.itemIds.map(String) : []);
}

async function addOwned(userId: string, itemId: string): Promise<void> {
  const owned = await getOwnedSet(userId);
  if (owned.has(itemId)) return;
  owned.add(itemId);
  await repos.jsonDocumentRepo.save(PC_NS_OWNED, userId, { itemIds: [...owned] });
}

async function getWalletBalance(userId: string): Promise<number> {
  const existing = await repos.jsonDocumentRepo.get(NS_VITO_WALLET, userId);
  if (existing === null || existing === undefined) {
    const balance = STARTING_VITO;
    await repos.jsonDocumentRepo.save(NS_VITO_WALLET, userId, {
      balance,
      updatedAt: new Date().toISOString(),
    });
    return balance;
  }
  return Math.max(0, Math.round(Number((existing as any)?.balance) || 0));
}

async function setWalletBalance(userId: string, balance: number): Promise<void> {
  await repos.jsonDocumentRepo.save(NS_VITO_WALLET, userId, {
    balance: Math.max(0, Math.round(balance)),
    updatedAt: new Date().toISOString(),
  });
}

interface UserColorEntry {
  id: string;
  name: string;
  type: "single" | "two" | "three";
  colors: string[];
  createdAt: string;
}

async function getUserColors(userId: string): Promise<UserColorEntry[]> {
  const doc = (await repos.jsonDocumentRepo.get(PC_NS_USER_COLORS, userId)) as any;
  return Array.isArray(doc?.colors) ? doc.colors : [];
}

// ── card data builders ───────────────────────────────────────────────────────
const SAMPLE_BADGES = [
  { unlocked: true }, { unlocked: true }, { unlocked: true },
  { unlocked: false }, { unlocked: false }, { unlocked: true },
];

function sampleCardData(overrides: { name?: string; backgroundUrl?: string | null; color?: any }) {
  return {
    name: overrides.name || "Drox Player",
    username: "player",
    status: "online",
    avatarUrl: null as string | null, // placeholder letter — sample identity
    totalXP: 12480,
    currentXP: 640,
    maxXP: 1200,
    level: 12,
    rep: 38,
    rank: 3,
    badges: SAMPLE_BADGES,
    backgroundUrl: overrides.backgroundUrl || null,
    color: overrides.color || null,
  };
}

// ═════════════════════════════════════════════════════════════════════════════
export function registerCustomizationRoutes(app: Express): void {
  type AReq = AuthRequest;
  // ─────────────────────────────────────────────── user store (requireAuth) ──

  // Active catalog for the store page.
  app.get("/api/customization/store", requireAuth, async (_req: Request, res: Response) => {
    try {
      const items = await currentCatalog();
      res.json({ items: items.filter((i) => i.enabled) });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Wallet + ownership + equipped + self-made colors, in one round trip.
  app.get("/api/customization/me", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      if (!userId) return res.status(401).json({ error: "unauthorized" });

      const [balance, owned, equipped, userColors, items] = await Promise.all([
        getWalletBalance(userId),
        getOwnedSet(userId),
        repos.jsonDocumentRepo.get(PC_NS_EQUIPPED, userId),
        getUserColors(userId),
        currentCatalog(),
      ]);

      // Free items are effectively owned by everyone.
      for (const item of items) if (item.price === 0 && item.enabled) owned.add(item.id);

      res.json({
        wallet: { balance },
        owned: [...owned],
        equipped: equipped || { backgroundId: null, colorId: null, userColor: null },
        userColors,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Buy an item with Vito. Free items are granted instantly.
  app.post("/api/customization/buy", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const { itemId } = req.body || {};
      if (!userId) return res.status(401).json({ error: "unauthorized" });
      if (!itemId) return res.status(400).json({ error: "Missing itemId" });

      const items = await currentCatalog();
      const item = items.find((i) => i.id === String(itemId) && i.enabled);
      if (!item) return res.status(404).json({ error: "Item not found" });

      const owned = await getOwnedSet(userId);
      if (owned.has(item.id)) {
        return res.json({ success: true, alreadyOwned: true, wallet: { balance: await getWalletBalance(userId) } });
      }

      if (item.price > 0) {
        const balance = await getWalletBalance(userId);
        if (balance < item.price) {
          return res.status(402).json({ error: "insufficient_vito", needed: item.price, balance });
        }
        await setWalletBalance(userId, balance - item.price);
      }

      await addOwned(userId, item.id);
      res.json({
        success: true,
        wallet: { balance: await getWalletBalance(userId) },
        owned: [...await getOwnedSet(userId)],
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Claim a vote-gated item by verifying a bot vote on findmeabot.space.
  app.post("/api/customization/claim-vote", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const { itemId } = req.body || {};
      if (!userId) return res.status(401).json({ error: "unauthorized" });
      if (!itemId) return res.status(400).json({ error: "Missing itemId" });

      const items = await currentCatalog();
      const item = items.find((i) => i.id === String(itemId) && i.enabled);
      if (!item) return res.status(404).json({ error: "Item not found" });
      if (item.acquisition !== "vote") return res.status(400).json({ error: "not_vote_item" });

      const owned = await getOwnedSet(userId);
      if (owned.has(item.id)) {
        return res.json({ success: true, alreadyOwned: true, owned: [...owned], voteUrl: FINDMEBOT_VOTE_URL });
      }

      const { voted, unavailable, cooldown } = await checkUserVoted(userId);
      if (!voted && unavailable) {
        return res.status(503).json({ error: "vote_check_unavailable", voteUrl: FINDMEBOT_VOTE_URL });
      }
      if (!voted) {
        // not voted yet (or checked within the last 3s) → the client opens
        // the vote page/sheet; never surface an error for this case
        return res.json({
          success: false,
          voted: false,
          message: cooldown ? "cooldown" : "not_voted",
          voteUrl: FINDMEBOT_VOTE_URL,
        });
      }

      await addOwned(userId, item.id);
      res.json({ success: true, voted: true, owned: [...await getOwnedSet(userId)], voteUrl: FINDMEBOT_VOTE_URL });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // The public vote page for the bot (client deep-links users here to vote).
  app.get("/api/customization/vote-url", requireAuth, async (_req: Request, res: Response) => {
    res.json({ voteUrl: FINDMEBOT_VOTE_URL });
  });

  // Equip / unequip — MERGE semantics: only the fields PRESENT in the body are
  // touched (backgroundId / colorId / userColorId / badgeId). Absent = keep the
  // currently equipped one, so equipping a color never wipes the background
  // and vice-versa; sending null explicitly clears that slot.
  // The personal page treats every enabled item as free to equip — no currency
  // gate; vote-gated items require a verified vote claim first.
  app.post("/api/customization/equip", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const body = (req.body || {}) as Record<string, unknown>;
      if (!userId) return res.status(401).json({ error: "unauthorized" });

      const items = await currentCatalog();
      const ownedSet = await getOwnedSet(userId);
      const prev: any = (await repos.jsonDocumentRepo.get(PC_NS_EQUIPPED, userId)) || {};
      const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);

      let backgroundIdOut: string | null = has("backgroundId") ? null : (prev.backgroundId ?? null);
      let colorIdOut: string | null     = has("colorId") ? null : (prev.colorId ?? null);
      let userColorOut: { name: string; type: "single" | "two" | "three"; colors: string[] } | null =
        has("userColorId") ? null : (prev.userColor ?? null);
      let badgeIdOut: string | null = has("badgeId") ? null : (prev.badgeId ?? null);

      if (has("backgroundId") && body.backgroundId) {
        const bg = items.find((i) => i.id === String(body.backgroundId) && i.kind === "background" && i.enabled);
        if (!bg) return res.status(404).json({ error: "Background not found" });
        if (bg.acquisition === "vote" && !ownedSet.has(bg.id)) {
          return res.status(403).json({ error: "claim_required", acquisition: "vote" });
        }
        backgroundIdOut = bg.id;
      }

      if (has("userColorId") && body.userColorId) {
        const uc = (await getUserColors(userId)).find((c) => c.id === String(body.userColorId));
        if (!uc) return res.status(404).json({ error: "Color not found" });
        userColorOut = { name: uc.name, type: uc.type, colors: uc.colors };
        colorIdOut = null; // catalog color and personal color are mutually exclusive
      } else if (has("colorId") && body.colorId) {
        const col = items.find((i) => i.id === String(body.colorId) && i.kind === "color" && i.enabled);
        if (!col) return res.status(404).json({ error: "Color not found" });
        if (col.acquisition === "vote" && !ownedSet.has(col.id)) {
          return res.status(403).json({ error: "claim_required", acquisition: "vote" });
        }
        colorIdOut = col.id;
        userColorOut = null;
      }

      if (has("badgeId") && body.badgeId) {
        const bd = items.find((i) => i.id === String(body.badgeId) && i.kind === "badge" && i.enabled);
        if (!bd) return res.status(404).json({ error: "Badge not found" });
        if (bd.acquisition === "vote" && !ownedSet.has(bd.id)) {
          return res.status(403).json({ error: "claim_required", acquisition: "vote" });
        }
        badgeIdOut = bd.id;
      }

      const equipped = {
        backgroundId: backgroundIdOut,
        colorId: colorIdOut,
        userColor: userColorOut,
        badgeId: badgeIdOut,
        updatedAt: new Date().toISOString(),
      };
      await repos.jsonDocumentRepo.save(PC_NS_EQUIPPED, userId, equipped);
      res.json({ success: true, equipped });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Create a personal color (the "Create Your Own Color" flow) — free.
  app.post("/api/customization/user-colors", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const { name, type, colors } = req.body || {};
      if (!userId) return res.status(401).json({ error: "unauthorized" });

      const cleanName = String(name || "").trim().slice(0, 32);
      if (!cleanName) return res.status(400).json({ error: "Missing name" });
      if (!["single", "two", "three"].includes(type)) return res.status(400).json({ error: "Invalid type" });
      const stops: string[] = Array.isArray(colors) ? colors.map(normalizeHex).filter(Boolean) : [];
      const want = type === "single" ? 1 : type === "two" ? 2 : 3;
      if (stops.length !== want) return res.status(400).json({ error: "Invalid colors" });

      const existing = await getUserColors(userId);
      if (existing.length >= MAX_USER_COLORS) {
        return res.status(400).json({ error: `Maximum ${MAX_USER_COLORS} custom colors` });
      }
      const entry: UserColorEntry = {
        id: randomUUID(),
        name: cleanName,
        type,
        colors: stops,
        createdAt: new Date().toISOString(),
      };
      await repos.jsonDocumentRepo.save(PC_NS_USER_COLORS, userId, { colors: [...existing, entry] });
      res.json({ success: true, color: entry });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Delete a personal color (auto-unequips it if currently equipped).
  app.delete("/api/customization/user-colors/:id", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const { id } = req.params;
      if (!userId) return res.status(401).json({ error: "unauthorized" });

      const existing = await getUserColors(userId);
      const target = existing.find((c) => c.id === id);
      if (!target) return res.status(404).json({ error: "Color not found" });

      await repos.jsonDocumentRepo.save(
        PC_NS_USER_COLORS,
        userId,
        { colors: existing.filter((c) => c.id !== id) },
      );

      const equipped: any = await repos.jsonDocumentRepo.get(PC_NS_EQUIPPED, userId);
      if (equipped?.userColor && equipped.userColor.name === target.name &&
          JSON.stringify(equipped.userColor.colors) === JSON.stringify(target.colors)) {
        await repos.jsonDocumentRepo.save(PC_NS_EQUIPPED, userId, {
          ...equipped,
          userColor: null,
          updatedAt: new Date().toISOString(),
        });
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Live preview of the REAL /profile card with a candidate combo applied —
  // nothing is saved; the client re-posts whenever the selection changes.
  app.post("/api/customization/preview", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      const { guildId, backgroundId, colorId, userColorId, badgeId } = req.body || {};
      if (!userId) return res.status(401).json({ error: "unauthorized" });

      // identity from the local users table (no Discord round trip)
      const u: any = (req as AReq).user;
      const name = u?.displayName || u?.username || "Player";
      const username = u?.username || "";
      const avatarUrl = u?.avatarHash
        ? `https://cdn.discordapp.com/avatars/${u.discordId}/${u.avatarHash}.png?size=256`
        : null;

      // real level stats for this guild (same shared store /profile reads);
      // without a guild context (personal page) → lively sample stats so the
      // preview shows how the skin looks on a fully-populated card
      let totalXP = 12480, level = 12, currentXP = 640, maxXP = 1200, rank: number | null = 3;
      if (guildId) {
        try {
          const all = (await repos.levelRepo.getByGuildId(String(guildId))) || {};
          const mine: any = (all as any)[userId] || {};
          totalXP = (mine.textXp || 0) + (mine.voiceXp || 0) + (mine.reactionXp || 0);
          level = getLevelFromXp(totalXP);
          let spent = 0;
          for (let i = 0; i < level; i++) spent += xpForLevel(i);
          currentXP = totalXP - spent;
          maxXP = xpForLevel(level);
          const ranking = Object.entries(all)
            .map(([uid, d]: [string, any]) => ({ uid, xp: (d.textXp || 0) + (d.voiceXp || 0) + (d.reactionXp || 0) }))
            .filter((x) => x.xp > 0)
            .sort((a, b) => b.xp - a.xp);
          const idx = ranking.findIndex((x) => x.uid === userId);
          rank = idx >= 0 ? idx + 1 : null;
        } catch { /* stats are best-effort for a preview */ }
      }

      // candidate combo
      const items = await currentCatalog();
      let backgroundUrl: string | null = null;
      if (backgroundId) {
        const bg = items.find((i) => i.id === String(backgroundId) && i.kind === "background");
        backgroundUrl = absoluteMediaUrl(bg?.url);
      }
      let badgeImage: string | null = null;
      if (badgeId) {
        const bd = items.find((i) => i.id === String(badgeId) && i.kind === "badge");
        badgeImage = absoluteMediaUrl(bd?.url);
      }
      let color: { type: any; colors: string[] } | null = null;
      if (userColorId) {
        const uc = (await getUserColors(userId)).find((c) => c.id === String(userColorId));
        if (uc) color = { type: uc.type, colors: resolveColorStops(uc) };
      } else if (colorId) {
        const it = items.find((i) => i.id === String(colorId) && i.kind === "color");
        if (it) color = { type: it.colorType, colors: resolveColorStops(it) };
      }

      const dataUrl = await renderToDataUrl({
        name, username, status: "online", avatarUrl,
        totalXP, currentXP, maxXP, level, rep: 0, rank, badges: SAMPLE_BADGES,
        backgroundUrl, color, badgeImage,
      });
      res.json({ dataUrl });
    } catch (error: any) {
      console.error("customization preview failed:", error);
      res.status(500).json({ error: error.message });
    }
  });

  // ─────────────────────────────────────────── admin manager (global admin) ──

  app.get("/api/admin/customization/items", requireAuth, requireGlobalAdmin, async (_req: Request, res: Response) => {
    try {
      res.json({ items: await currentCatalog() });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/customization/items", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const { kind, name, rarity, price, free, acquisition, url, colorType, colors } = req.body || {};
      if (!["background", "color", "badge"].includes(kind)) return res.status(400).json({ error: "Invalid kind" });

      const cleanName = String(name || "").trim().slice(0, 48);
      if (!cleanName) return res.status(400).json({ error: "Missing name" });

      const acq = (["free", "price", "vote"].includes(acquisition) ? acquisition : (free ? "free" : "price")) as PCItem["acquisition"];
      const item: PCItem = {
        id: randomUUID(),
        kind,
        name: cleanName,
        rarity: ["common", "rare", "epic", "legendary", "mythic"].includes(rarity) ? rarity : "common",
        price: acq === "free" ? 0 : Math.max(0, Math.min(1_000_000, Math.round(Number(price) || 0))),
        acquisition: acq,
        enabled: true,
        createdAt: new Date().toISOString(),
      };

      if (kind === "background" || kind === "badge") {
        const media = absoluteMediaUrl(url);
        if (!media) return res.status(400).json({ error: "A valid image URL or upload is required" });
        item.url = media;
      } else {
        if (!["single", "two", "three"].includes(colorType)) return res.status(400).json({ error: "Invalid colorType" });
        const stops: string[] = Array.isArray(colors) ? colors.map(normalizeHex).filter(Boolean) : [];
        const want = colorType === "single" ? 1 : colorType === "two" ? 2 : 3;
        if (stops.length !== want) return res.status(400).json({ error: "Invalid colors" });
        item.colorType = colorType;
        item.colors = stops;
      }

      // Persist the FULL list (seed defaults included) so seeds survive.
      const items = await currentCatalog();
      items.push(item);
      await repos.jsonDocumentRepo.save(PC_NS_CATALOG, "items", { items });
      res.json({ success: true, item, items });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/admin/customization/items/:id", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { name, rarity, price, free, enabled, url, acquisition } = req.body || {};
      const items = await currentCatalog();
      const item = items.find((i) => i.id === id);
      if (!item) return res.status(404).json({ error: "Item not found" });

      if (typeof name === "string" && name.trim()) item.name = name.trim().slice(0, 48);
      if (["common", "rare", "epic", "legendary", "mythic"].includes(rarity)) item.rarity = rarity;
      if (typeof enabled === "boolean") item.enabled = enabled;
      if (["free", "price", "vote"].includes(acquisition)) item.acquisition = acquisition;
      if (free === true) { item.price = 0; item.acquisition = "free"; }
      else if (price !== undefined) item.price = Math.max(0, Math.min(1_000_000, Math.round(Number(price) || 0)));
      if (typeof url === "string" && item.kind === "background") {
        const media = absoluteMediaUrl(url);
        if (!media) return res.status(400).json({ error: "Invalid url" });
        item.url = media;
      }

      await repos.jsonDocumentRepo.save(PC_NS_CATALOG, "items", { items });
      res.json({ success: true, item, items });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/customization/items/:id", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const items = await currentCatalog();
      const next = items.filter((i) => i.id !== id);
      if (next.length === items.length) return res.status(404).json({ error: "Item not found" });
      await repos.jsonDocumentRepo.save(PC_NS_CATALOG, "items", { items: next });
      res.json({ success: true, items: next });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin live preview — sample identity + candidate background/color/badge.
  app.post("/api/admin/customization/preview", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const { name, backgroundUrl, color, badgeUrl } = req.body || {};
      const data = sampleCardData({
        name: typeof name === "string" && name.trim() ? name.trim().slice(0, 32) : undefined,
        backgroundUrl: absoluteMediaUrl(backgroundUrl),
        color: color && Array.isArray(color.colors) ? { type: color.type, colors: resolveColorStops(color) } : null,
      });
      const dataUrl = await renderToDataUrl({ ...data, badgeImage: absoluteMediaUrl(badgeUrl) });
      res.json({ dataUrl });
    } catch (error: any) {
      console.error("admin customization preview failed:", error);
      res.status(500).json({ error: error.message });
    }
  });
}
