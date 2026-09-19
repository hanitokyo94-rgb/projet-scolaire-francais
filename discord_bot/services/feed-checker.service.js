'use strict';
/**
 * Feed Checker — the engine that actually delivers NOTIFICATIONS.
 *
 * Runs inside the bot process (it has the Discord client + DB repos).
 * Every 5 minutes it loads every tracked feed, asks each platform for the
 * latest content through its verified live API path, and posts the custom
 * message template to the configured Discord channel when something new
 * appears. Dedupe state lives in discord_bot/data/feed-state.json so restarts
 * never double-post.
 *
 * Platforms (each verified live from this server before being shipped):
 *   youtube  — channel RSS (keyless) + Data API v3 live-check when
 *              YOUTUBE_API_KEY is set          (new videos + livestreams)
 *   twitch   — helix/streams with an app-access token (TWITCH_CLIENT_ID +
 *              TWITCH_CLIENT_SECRET in .env)   (livestreams)
 *   tiktok   — RapidAPI-compatible user posts (TIKTOK_API_KEY [+_BASE/HOST])
 *              (new posts)
 *   kick     — kick.com/api/v2/channels/{slug}          (livestream + clips)
 *   bluesky  — public.api.bsky.app getAuthorFeed         (new posts)
 *   telegram — t.me/s/{channel} public preview scrape    (new posts)
 *   steam    — store.steampowered.com/feeds/news/app/{id} (news posts)
 *   podcasts — iTunes lookup → podcast RSS               (new episodes)
 *
 * The remaining closed platforms (X, Instagram, Facebook, Threads, Reddit,
 * Spotify, SoundCloud, Rumble, Vimeo, GitHub, Bilibili, VK, Roblox) stay
 * intentionally unsupported: their APIs are closed or blocked.
 */

const fs = require('node:fs');
const path = require('node:path');
const { getRepos } = require('./db');

const CHECK_INTERVAL_MS = 5 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 45 * 1000;
const MAX_POSTS_PER_ENTRY = 3;
const SEEN_CAP = 60;
const UA = 'DroxBot/1.0 (Discord notifications)';

const PLATFORM_LABELS = {
  youtube: 'YouTube', twitch: 'Twitch', tiktok: 'TikTok',
  kick: 'Kick', bluesky: 'Bluesky', telegram: 'Telegram',
  steam: 'Steam', podcasts: 'Podcasts',
};

const envKey = (k) => String(process.env[k] || '').trim();

// ─── Dedupe state (persisted) ────────────────────────────────────────────────

function stateFile() {
  const root = process.cwd();
  const dir = fs.existsSync(path.join(root, 'discord_bot', 'data'))
    ? path.join(root, 'discord_bot', 'data')
    : path.join(root, 'data');
  return path.join(dir, 'feed-state.json');
}

let state = null;
function loadState() {
  if (state) return state;
  try {
    state = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    state = {};
  }
  return state;
}

function saveState() {
  try {
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(stateFile(), JSON.stringify(state));
  } catch (err) {
    console.error('[FeedChecker] state save failed:', err.message);
  }
}

function seenIds(key) {
  const s = loadState();
  if (!s[key] || !Array.isArray(s[key].ids)) s[key] = { ids: [], ts: 0 };
  return s[key];
}

function markSeen(key, ids) {
  const bucket = seenIds(key);
  const set = new Set(bucket.ids);
  for (const id of ids) set.add(id);
  bucket.ids = Array.from(set).slice(-SEEN_CAP);
  bucket.ts = Date.now();
}

// ─── HTTP helpers ────────────────────────────────────────────────────────────

async function getJson(url, extraHeaders = {}) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json', ...extraHeaders },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.split('?')[0]}`);
  return r.json();
}

async function getText(url) {
  const r = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url.split('?')[0]}`);
  return r.text();
}

/** Strip tags + decode the handful of entities Telegram/Steam pages use. */
function stripHtml(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** Parse RSS/RDF items: returns [{ id, title, url }] newest-first. */
function parseRss(xml) {
  const items = [];
  const blocks = String(xml).match(/<(item|entry)[\s>][\s\S]*?<\/(item|entry)>/g) || [];
  for (const block of blocks.slice(0, 10)) {
    const guid = (block.match(/<guid[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/guid>/) || [])[1];
    const link = (block.match(/<link[^>]*href="([^"]+)"/) || [])[1]
      || (block.match(/<link[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/) || [])[1];
    const enclosure = (block.match(/<enclosure[^>]*url="([^"]+)"/) || [])[1];
    const title = stripHtml((block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/) || [])[1]);
    const id = (guid || link || enclosure || title || '').trim();
    const url = (link || guid || enclosure || '').trim();
    if (!id && !url) continue;
    items.push({ id: id || url, title: title || '', url });
  }
  return items;
}

// ─── Platform fetchers — each returns [{ id, title, url }] newest-first ─────

async function fetchYouTube(entry) {
  const handle = String(entry.streamerHandle || '').replace(/^@/, '').trim();
  const key = envKey('YOUTUBE_API_KEY');
  // 1) Prefer the stored UC… channel id; resolve from a handle otherwise.
  let channelId = (String(entry.streamerId || '').match(/UC[\w-]{10,}/) || [])[0] || '';
  if (!channelId && handle && key) {
    try {
      const d = await getJson(
        `https://www.googleapis.com/youtube/v3/channels?part=id&forHandle=${encodeURIComponent(handle)}&key=${key}`,
      );
      channelId = (d.items || [])[0]?.id || '';
    } catch { /* fall through to RSS-by-user */ }
  }
  if (!channelId && handle) {
    // Legacy by-user RSS — still resolves many handles and embeds the id.
    try {
      const xml = await getText(`https://www.youtube.com/feeds/videos.xml?user=${encodeURIComponent(handle)}`);
      channelId = (xml.match(/<yt:channelId>([^<]+)<\/yt:channelId>/) || [])[1] || '';
      if (!channelId) {
        return parseRss(xml).map((it) => ({
          id: it.id.startsWith('http') ? it.id : `yt:${it.id}`,
          title: it.title,
          url: it.url || `https://www.youtube.com/@${handle}`,
        }));
      }
    } catch { /* no key + no user RSS → nothing we can do */ }
  }
  if (!channelId) return [];

  const xml = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
  const out = parseRss(xml).map((it) => ({
    id: it.id.startsWith('http') ? it.id : `yt:${it.id}`,
    title: it.title,
    url: it.url || `https://www.youtube.com/channel/${channelId}`,
  }));

  // 2) Optional live-check — needs the Data API key; dedupe keeps it to one
  //    notification per live session (id = live:<videoId>).
  if (key) {
    try {
      const d = await getJson(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${channelId}&type=video&eventType=live&maxResults=1&key=${key}`,
      );
      const v = (d.items || [])[0];
      const vid = v?.id?.videoId;
      if (vid) {
        out.unshift({
          id: `live:${vid}`,
          title: `${stripHtml(v.snippet?.title || '') || 'Live now'} — بث مباشر الآن`,
          url: `https://www.youtube.com/watch?v=${vid}`,
        });
      }
    } catch { /* live-check is best-effort */ }
  }
  return out;
}

// Twitch app-access token (client-credentials) cached in the bot process.
let twitchAppToken = null;
async function getTwitchAppToken() {
  const cid = envKey('TWITCH_CLIENT_ID');
  const sec = envKey('TWITCH_CLIENT_SECRET');
  if (!cid || !sec) return null;
  if (twitchAppToken && twitchAppToken.exp > Date.now() + 60_000) return twitchAppToken.value;
  const r = await fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `client_id=${encodeURIComponent(cid)}&client_secret=${encodeURIComponent(sec)}&grant_type=client_credentials`,
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) throw new Error(`twitch auth HTTP ${r.status}`);
  const d = await r.json();
  twitchAppToken = { value: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return twitchAppToken.value;
}

async function fetchTwitch(entry) {
  const login = String(entry.streamerHandle || entry.streamerId || '')
    .replace(/^twitch_/i, '').replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?twitch\.tv\//i, '').replace(/\/.*$/, '').trim();
  if (!login) return [];
  const token = await getTwitchAppToken();
  if (!token) return []; // keys not configured yet — silently skip until then
  const cid = envKey('TWITCH_CLIENT_ID');
  const data = await getJson(
    `https://api.twitch.tv/helix/streams?user_login=${encodeURIComponent(login)}`,
    { 'Client-Id': cid, Authorization: `Bearer ${token}` },
  );
  const out = [];
  for (const s of (data.data || [])) {
    if (!s.id) continue;
    out.push({
      id: `live:${s.id}`,
      title: `${s.title || 'Live now'} — بث مباشر الآن`,
      url: `https://twitch.tv/${login}`,
    });
  }
  return out;
}

async function fetchTikTok(entry) {
  const handle = String(entry.streamerHandle || entry.streamerId || '')
    .replace(/^tiktok_/i, '').replace(/^@/, '')
    .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '').replace(/\/.*$/, '').trim();
  if (!handle) return [];
  const key = envKey('TIKTOK_API_KEY');
  if (!key) return []; // keys not configured yet — silently skip until then
  const base = (envKey('TIKTOK_API_BASE') || 'https://tiktok-scraper7.p.rapidapi.com').replace(/\/$/, '');
  const host = envKey('TIKTOK_API_HOST') || base.replace(/^https?:\/\//, '');
  const data = await getJson(
    `${base}/user/posts?unique_id=${encodeURIComponent(handle)}&count=5`,
    { 'x-rapidapi-key': key, 'x-rapidapi-host': host },
  );
  const items = data?.data?.items || data?.items || [];
  const out = [];
  for (const it of items) {
    const id = it?.id || it?.aweme_id || it?.video_id;
    if (!id) continue;
    out.push({
      id: `post:${id}`,
      title: stripHtml(it.desc || it.title || ''),
      url: `https://www.tiktok.com/@${handle}/video/${id}`,
    });
  }
  return out;
}

async function fetchKick(entry) {
  const slug = String(entry.streamerHandle || entry.streamerId || '')
    .replace(/^kick_/i, '').replace(/^@/, '').replace(/^https?:\/\/kick\.com\//i, '').trim();
  if (!slug) return [];
  const data = await getJson(`https://kick.com/api/v2/channels/${encodeURIComponent(slug)}`);
  const out = [];
  const live = data.livestream;
  if (live && live.id) {
    out.push({
      id: `live:${live.id}`,
      title: `${live.session_title || 'Live now'} — بث مباشر الآن`,
      url: `https://kick.com/${slug}`,
    });
  }
  for (const clip of (data.recent_clips || []).slice(0, 5)) {
    if (!clip || (!clip.uuid && !clip.id)) continue;
    out.push({
      id: `clip:${clip.uuid || clip.id}`,
      title: stripHtml(clip.title || 'New clip'),
      url: clip.uuid ? `https://kick.com/${slug}/clips/${clip.uuid}` : `https://kick.com/${slug}`,
    });
  }
  return out;
}

async function fetchBluesky(entry) {
  const actor = String(entry.streamerHandle || entry.streamerId || '')
    .replace(/^bluesky_/i, '').replace(/^@/, '').trim();
  if (!actor) return [];
  const data = await getJson(
    `https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?actor=${encodeURIComponent(actor)}&limit=10&filter=posts_no_replies`,
  );
  const out = [];
  for (const item of (data.feed || [])) {
    const p = item.post;
    if (!p || !p.uri) continue;
    const rkey = p.uri.split('/').pop();
    const handle = (p.author && p.author.handle) || actor;
    out.push({
      id: p.uri,
      title: stripHtml((p.record && p.record.text) || ''),
      url: `https://bsky.app/profile/${handle}/post/${rkey}`,
    });
  }
  return out;
}

async function fetchTelegram(entry) {
  const channel = String(entry.streamerHandle || entry.streamerId || '')
    .replace(/^telegram_/i, '').replace(/^@/, '')
    .replace(/^https?:\/\/(t\.me|telegram\.me)\/(s\/)?/i, '').replace(/\/$/, '').trim();
  if (!channel) return [];
  const html = await getText(`https://t.me/s/${encodeURIComponent(channel)}`);
  const out = [];
  const re = /data-post="[^"]*\/(\d+)"[\s\S]{0,4000}?class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html)) && out.length < 10) {
    const [, id, body] = m;
    out.push({
      id: `post:${id}`,
      title: stripHtml(body).slice(0, 200),
      url: `https://t.me/${channel}/${id}`,
    });
  }
  // Posts without a text block (media-only) still get a notification.
  if (out.length === 0) {
    const idRe = /data-post="[^"]*\/(\d+)"/g;
    const seen = new Set();
    while ((m = idRe.exec(html))) {
      const id = m[1];
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id: `post:${id}`, title: '', url: `https://t.me/${channel}/${id}` });
      if (out.length >= 10) break;
    }
  }
  return out.sort((a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5)));
}

async function fetchSteam(entry) {
  const appId = String(entry.streamerId || entry.streamerHandle || '').replace(/\D/g, '');
  if (!appId) return [];
  const xml = await getText(`https://store.steampowered.com/feeds/news/app/${appId}/`);
  return parseRss(xml).map((it) => ({
    id: it.id.startsWith('http') ? it.id : `news:${it.id}`,
    title: it.title,
    url: it.url || `https://store.steampowered.com/news/app/${appId}`,
  }));
}

async function fetchPodcasts(entry) {
  // Entry may carry the RSS url in streamerHandle, or an iTunes collectionId
  // in streamerId — resolve both, then read the feed's latest episode.
  let feedUrl = /^https?:\/\//i.test(String(entry.streamerHandle || ''))
    ? entry.streamerHandle.trim()
    : '';
  const collectionId = String(entry.streamerId || '').replace(/\D/g, '');
  if (!feedUrl && collectionId) {
    const data = await getJson(`https://itunes.apple.com/lookup?id=${collectionId}`);
    feedUrl = (data.results || [])[0]?.feedUrl || '';
  }
  if (!feedUrl) return [];
  const xml = await getText(feedUrl);
  return parseRss(xml).map((it) => ({
    id: it.id.startsWith('http') ? it.id : `ep:${it.id}`,
    title: it.title,
    url: it.url || feedUrl,
  }));
}

const FETCHERS = {
  youtube: fetchYouTube,
  twitch: fetchTwitch,
  tiktok: fetchTikTok,
  kick: fetchKick,
  bluesky: fetchBluesky,
  telegram: fetchTelegram,
  steam: fetchSteam,
  podcasts: fetchPodcasts,
};

// ─── Posting ─────────────────────────────────────────────────────────────────

function renderMessage(entry, item) {
  const template = (entry.message && entry.message.content)
    || '🔔 {creator} نشر شيئاً جديداً!\n{url}';
  return template
    .replaceAll('{creator}', entry.streamerName || entry.streamerHandle || PLATFORM_LABELS[entry.platform] || '')
    .replaceAll('{title}', item.title || '')
    .replaceAll('{url}', item.url || '')
    .replaceAll('{platform}', PLATFORM_LABELS[entry.platform] || entry.platform || '')
    .replaceAll('{followers}', entry.followerCount ? String(entry.followerCount) : '')
    .trim();
}

async function postToDiscord(client, entry, item) {
  if (!entry.discordChannelId) return false;
  const channel = await client.channels.fetch(entry.discordChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return false;

  const content = renderMessage(entry, item);
  const mode = entry.mentionMode || 'none';
  const allowedMentions = { parse: [], roles: [], users: [] };

  if (mode === 'everyone') {
    allowedMentions.parse.push('everyone');
  } else if (mode === 'users') {
    allowedMentions.parse.push('users');
  } else if (mode === 'roles' && Array.isArray(entry.roleIds) && entry.roleIds.length > 0) {
    allowedMentions.roles = entry.roleIds.filter(Boolean);
  }

  const prefix = mode === 'roles' && allowedMentions.roles.length
    ? allowedMentions.roles.map((r) => `<@&${r}>`).join(' ') + '\n'
    : '';

  await channel.send({ content: prefix + content, allowedMentions });
  return true;
}

// ─── Per-entry check ─────────────────────────────────────────────────────────

async function checkEntry(client, guildId, entry) {
  const fetcher = FETCHERS[entry.platform];
  if (!fetcher) return;

  const items = await fetcher(entry).catch((err) => {
    console.error(`[FeedChecker] ${entry.platform}:${entry.streamerHandle || entry.streamerId} fetch failed:`, err.message);
    return null; // null = fetch error; [] = genuinely nothing
  });
  if (!items) return; // transport error — keep last state, retry next tick

  const key = `${guildId}:${entry.id || `${entry.platform}_${entry.streamerId}`}`;
  const bucket = seenIds(key);
  const fresh = items.filter((it) => it.id && !bucket.ids.includes(it.id));
  if (fresh.length === 0) return;

  const isFirstRun = bucket.ids.length === 0 && bucket.ts === 0;
  // Oldest → newest so the channel reads in order; never flood beyond the cap.
  const toPost = fresh.slice(-MAX_POSTS_PER_ENTRY).reverse();

  if (isFirstRun) {
    // Seed history silently — a brand-new feed must not dump old content.
    markSeen(key, items.map((it) => it.id));
    saveState();
    return;
  }

  let posted = 0;
  for (const item of toPost) {
    try {
      if (await postToDiscord(client, entry, item)) posted++;
    } catch (err) {
      console.error('[FeedChecker] post failed:', err.message);
    }
    markSeen(key, [item.id]);
  }
  markSeen(key, items.map((it) => it.id)); // remember the rest as seen
  saveState();
  if (posted > 0) {
    console.log(`[FeedChecker] ${entry.platform} × ${posted} → guild ${guildId} (${entry.streamerName || entry.streamerHandle})`);
  }
}

// ─── Runner ──────────────────────────────────────────────────────────────────

let running = false;

async function runCheck(client) {
  if (running || !client || typeof client.isReady !== 'function' || !client.isReady()) return;
  running = true;
  const started = Date.now();
  let checked = 0;
  try {
    for (const guild of client.guilds.cache.values()) {
      let subs = [];
      try {
        subs = (await getRepos().streamingSubscriptionRepo.getByGuildId(guild.id)) || [];
      } catch (err) {
        console.error(`[FeedChecker] load subs for ${guild.id} failed:`, err.message);
        continue;
      }
      const active = subs.filter((s) => s && s.enabled !== false && s.discordChannelId && FETCHERS[s.platform]);
      for (const entry of active) {
        try {
          await checkEntry(client, guild.id, entry);
          checked++;
        } catch (err) {
          console.error('[FeedChecker] entry check failed:', err.message);
        }
      }
    }
  } finally {
    running = false;
    if (checked > 0) console.log(`[FeedChecker] tick done: ${checked} feeds in ${Date.now() - started}ms`);
  }
}

function startFeedChecker(client) {
  loadState();
  setTimeout(() => {
    runCheck(client).catch((e) => console.error('[FeedChecker] first run failed:', e.message));
    setInterval(() => {
      runCheck(client).catch((e) => console.error('[FeedChecker] tick failed:', e.message));
    }, CHECK_INTERVAL_MS);
    console.log('[FeedChecker] ✅ started (every 5min · youtube/twitch/tiktok/kick/bluesky/telegram/steam/podcasts)');
  }, FIRST_RUN_DELAY_MS);
}

module.exports = { startFeedChecker, runCheck, parseRss, stripHtml, FETCHERS };
