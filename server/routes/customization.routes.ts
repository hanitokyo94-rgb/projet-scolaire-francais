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
  PC_NS_VOTES,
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
//    pc_votes        / <userId>  → { votes: [{at, source}] }  (FindmeABot webhook)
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

// ── Mee6 XP curve (mirrors discord_bot/level/global.js exactly) ──────────────
const GLOBAL_GUILD_ID = "__global__";   // the pseudo-guild the global level system stores under
const MAX_LEVEL = 100;                  // same hard cap as the global system
const xpForLevel = (level: number) => 5 * level * level + 50 * level + 100;
function getLevelFromXp(xp: number): number {
  let level = 0;
  let rest = xp;
  while (level < MAX_LEVEL && rest >= xpForLevel(level)) {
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
//
// How verification actually works with FindmeABot (verified against their
// live site on 2026-09-26):
//   · The documented GET /api/bots/:id/check-vote is NOT deployed (404).
//   · GET /api/bots/:id/vote ignores ?userId= — it reports the state of the
//     CALLER's site session (their own frontend calls it with cookies), so it
//     always returns {canVote:true,hasVoted:false} for our server-to-server
//     calls, even for users who really voted.
//   · Their REAL per-user mechanism is the bot-owner WEBHOOK: findmeabot
//     POSTs {userId, …} to the URL configured in their dashboard every time
//     someone votes, with the owner-set value in the Authorization header.
//
// So: we receive their webhook, store every vote in postgres (pc_votes), and
// checkUserVoted() consults OUR records first, then the upstream endpoints
// (kept as a fallback in case they deploy the documented check-vote later).
const FINDMEBOT_BOT_ID   = process.env.FINDMEBOT_BOT_ID   || "1386652339179622504";
const FINDMEBOT_TOKEN    = process.env.FINDMEBOT_TOKEN    || "fmab_1386652339179622504_e46ce291f7c0c8d8044f14552dca01355ebe5fcd015cb50237c2bbfeeaf8cd4a";
const FINDMEBOT_VOTE_URL = process.env.FINDMEBOT_VOTE_URL || `https://www.findmeabot.space/en/bots/${FINDMEBOT_BOT_ID}`;
const FINDMEBOT_WEBHOOK_SECRET = process.env.FINDMEBOT_WEBHOOK_SECRET || "droxvote_943482cb8e6cc90bc8c15a3e4aae5f99240f2903";
// lightweight anti-spam: one upstream check per user per 3s
const voteCheckCooldown = new Map<string, number>();

// Upstream endpoints — kept as a SECONDARY source only. The documented
// /check-vote (→ {voted, lastVotedAt}) may come online some day; /vote is
// their session-scoped one (useless per-user, but harmless to try).
const FINDMEBOT_CHECK_URLS = [
  (process.env.FINDMEBOT_CHECK_URL || `https://www.findmeabot.space/api/bots/${FINDMEBOT_BOT_ID}/check-vote`),
  `https://www.findmeabot.space/api/bots/${FINDMEBOT_BOT_ID}/vote`,
];

async function getVoteRecord(userId: string): Promise<{ votes: Array<{ at: string; source: string }> }> {
  const doc = (await repos.jsonDocumentRepo.get(PC_NS_VOTES, userId)) as any;
  return { votes: Array.isArray(doc?.votes) ? doc.votes : [] };
}

async function recordVote(userId: string, source: string): Promise<void> {
  const rec = await getVoteRecord(userId);
  rec.votes.push({ at: new Date().toISOString(), source });
  if (rec.votes.length > 10) rec.votes = rec.votes.slice(-10);
  await repos.jsonDocumentRepo.save(PC_NS_VOTES, userId, rec);
}

// Cross-user summary for the admin panel (kept in one meta doc).
async function noteVoteInMeta(userId: string): Promise<void> {
  try {
    const key = "webhook";
    const doc = (await repos.jsonDocumentRepo.get(PC_NS_VOTES, key)) as any;
    const list = Array.isArray(doc?.recent) ? doc.recent : [];
    list.unshift({ userId, at: new Date().toISOString() });
    await repos.jsonDocumentRepo.save(PC_NS_VOTES, key, {
      total: (Number(doc?.total) || 0) + 1,
      recent: list.slice(0, 20),
    });
  } catch { /* meta is best-effort */ }
}

// Pull the voter's Discord ID out of a webhook payload. FindmeABot does not
// publish the exact shape, so accept every plausible field name.
function extractDiscordId(body: any): string | null {
  if (!body || typeof body !== "object") return null;
  const candidates = [
    body.userId, body.user_id, body.voterId, body.voter_id, body.discordId,
    body.discord_id, body.voter, body.id,
    body.user?.id, body.user?.userId, body.user?.discordId, body.member?.id,
  ];
  for (const c of candidates) {
    const s = String(c ?? "").trim();
    if (/^\d{15,21}$/.test(s)) return s;
  }
  return null;
}

async function checkUserVoted(userId: string): Promise<{ voted: boolean; via?: "webhook" | "upstream"; cooldown?: boolean; unverifiable?: boolean }> {
  const last = voteCheckCooldown.get(userId) || 0;
  if (Date.now() - last < 3_000) {
    // checked seconds ago → nothing changed; sending the user to the vote
    // page is always the right move here, so this is NOT an error
    return { voted: false, cooldown: true };
  }
  voteCheckCooldown.set(userId, Date.now());

  // 1) Our own vote records (from the FindmeABot webhook / admin verify) —
  //    the authoritative source while their per-user API is not deployed.
  try {
    const rec = await getVoteRecord(userId);
    if (rec.votes.length > 0) return { voted: true, via: "webhook" };
  } catch { /* fall through to upstream */ }

  // 2) Upstream endpoints (future-proof: if they ever deploy check-vote).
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
        if (!res.ok) continue; // 404 today for check-vote → try next shape
        const data: any = await res.json().catch(() => null);
        if (!data || typeof data !== "object") continue;
        if (data.voted === true || data.hasVoted === true || data.voted === "true" || data.hasVoted === "true") {
          return { voted: true, via: "upstream" };
        }
        // a real JSON response that says "no vote" → stop asking upstream
        return { voted: false, unverifiable: true };
      } catch {
        continue; // network hiccup on this shape → next
      }
    }
    return { voted: false, unverifiable: true };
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

  // The logged-in user's GLOBAL level & XP — the same account-wide system the
  // /profile card reads, surfaced here so the site profile page can show it.
  app.get("/api/customization/my-level", requireAuth, async (req: Request, res: Response) => {
    try {
      const userId = String((req as AReq).user?.discordId || "");
      if (!userId) return res.status(401).json({ error: "unauthorized" });
      const row: any = await repos.levelRepo.getByUserId(GLOBAL_GUILD_ID, userId);
      const totalXp = Number(row?.xp) || ((Number(row?.textXp) || 0) + (Number(row?.voiceXp) || 0));
      const level = getLevelFromXp(totalXp);
      const spent = (() => { let s = 0; for (let i = 0; i < level; i++) s += xpForLevel(i); return s; })();
      const currentXP = Math.max(0, totalXp - spent);
      const maxXP = level >= MAX_LEVEL ? xpForLevel(MAX_LEVEL - 1) : xpForLevel(level);
      let rank: number | null = null;
      let totalTracked = 0;
      try {
        const all = (await repos.levelRepo.getByGuildId(GLOBAL_GUILD_ID)) || {};
        const ranking = Object.entries(all)
          .map(([uid, d]: [string, any]) => ({ uid, xp: Number(d?.xp) || ((Number(d?.textXp) || 0) + (Number(d?.voiceXp) || 0)) }))
          .filter((x) => x.xp > 0)
          .sort((a, b) => b.xp - a.xp);
        totalTracked = ranking.length;
        const idx = ranking.findIndex((x) => x.uid === userId);
        rank = idx >= 0 ? idx + 1 : null;
      } catch { /* rank is best-effort */ }
      res.json({
        level,
        totalXp,
        textXp: Number(row?.textXp) || 0,
        voiceXp: Number(row?.voiceXp) || 0,
        currentXP,
        maxXP,
        maxed: level >= MAX_LEVEL,
        rank,
        totalTracked,
      });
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

      const { voted, via, cooldown } = await checkUserVoted(userId);
      if (voted) {
        await addOwned(userId, item.id);
        res.json({ success: true, voted: true, via: via || "webhook", owned: [...await getOwnedSet(userId)], voteUrl: FINDMEBOT_VOTE_URL });
        return;
      }
      // Not voted yet (or checked seconds ago) → the client opens the vote
      // sheet. This is NEVER an error: the user gets guided to the vote page
      // with a working "Check again" loop instead of a dead-end 503.
      res.json({
        success: false,
        voted: false,
        message: cooldown ? "cooldown" : "not_voted",
        verify: "pending",
        voteUrl: FINDMEBOT_VOTE_URL,
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // ── FindmeABot vote webhook receiver (PUBLIC — secret-verified) ──────────
  // The bot owner pastes this URL in findmeabot.space → Edit Bot → Webhook
  // tab, and puts FINDMEBOT_WEBHOOK_SECRET in the Authorization field.
  // Every vote for the bot then lands here and is stored in postgres.
  app.post("/api/customization/vote-webhook", async (req: Request, res: Response) => {
    try {
      const got = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
      if (!FINDMEBOT_WEBHOOK_SECRET || got !== FINDMEBOT_WEBHOOK_SECRET) {
        return res.status(401).json({ error: "unauthorized" });
      }
      const userId = extractDiscordId(req.body);
      if (!userId) return res.status(400).json({ error: "missing_or_invalid_userId" });
      await recordVote(userId, "webhook");
      await noteVoteInMeta(userId);
      res.json({ success: true });
    } catch (error: any) {
      console.error("vote webhook failed:", error.message);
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

      // REAL GLOBAL level stats — the exact same store the /profile card reads
      // (the pseudo-guild "__global__"), so preview numbers always match what
      // Discord shows. Without any XP yet → lively sample stats so the preview
      // still shows how the skin looks on a fully-populated card.
      let totalXP = 12480, level = 12, currentXP = 640, maxXP = 1200, rank: number | null = 3;
      try {
        const all = (await repos.levelRepo.getByGuildId(GLOBAL_GUILD_ID)) || {};
        const mine: any = (all as any)[userId] || {};
        const myXp = Number(mine.xp) || ((Number(mine.textXp) || 0) + (Number(mine.voiceXp) || 0));
        if (myXp > 0) {
          totalXP = myXp;
          level = getLevelFromXp(totalXP);
          let spent = 0;
          for (let i = 0; i < level; i++) spent += xpForLevel(i);
          currentXP = Math.max(0, totalXP - spent);
          maxXP = xpForLevel(Math.min(level, MAX_LEVEL - 1));
          const ranking = Object.entries(all)
            .map(([uid, d]: [string, any]) => ({ uid, xp: Number(d?.xp) || ((Number(d?.textXp) || 0) + (Number(d?.voiceXp) || 0)) }))
            .filter((x) => x.xp > 0)
            .sort((a, b) => b.xp - a.xp);
          const idx = ranking.findIndex((x) => x.uid === userId);
          rank = idx >= 0 ? idx + 1 : null;
        }
      } catch { /* stats are best-effort for a preview */ }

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
      if (typeof url === "string" && (item.kind === "background" || item.kind === "badge")) {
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

  // ── admin: FindmeABot vote-webhook setup + manual verification ──────────
  function publicOriginFromReq(req: Request): string {
    const envOrigin =
      process.env.DASHBOARD_URL ||
      (process.env.DISCORD_REDIRECT_URI || "").replace(/\/api\/auth\/discord.*$/i, "").replace(/\/+$/, "");
    if (envOrigin) return envOrigin.replace(/\/$/, "");
    const proto = String(req.headers["x-forwarded-proto"] || "https");
    const host = String(req.headers["x-forwarded-host"] || req.headers.host || "localhost:3000");
    return `${proto}://${host}`;
  }

  // Everything the admin panel needs to configure the webhook in one call.
  app.get("/api/admin/customization/vote-webhook", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const meta: any = (await repos.jsonDocumentRepo.get(PC_NS_VOTES, "webhook")) || {};
      res.json({
        webhookUrl: `${publicOriginFromReq(req)}/api/customization/vote-webhook`,
        secret: FINDMEBOT_WEBHOOK_SECRET,
        voteUrl: FINDMEBOT_VOTE_URL,
        botId: FINDMEBOT_BOT_ID,
        total: Number(meta?.total) || 0,
        recent: Array.isArray(meta?.recent) ? meta.recent : [],
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Manually verify one user's vote (e.g. the owner voted BEFORE the webhook
  // was configured, or a vote arrived while the site was down).
  app.post("/api/admin/customization/vote-webhook/verify", requireAuth, requireGlobalAdmin, async (req: Request, res: Response) => {
    try {
      const raw = String(req.body?.userId || "").trim();
      if (!/^\d{15,21}$/.test(raw)) return res.status(400).json({ error: "invalid_userId" });
      await recordVote(raw, "admin");
      await noteVoteInMeta(raw);
      res.json({ success: true, userId: raw });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
}
