const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Load .env file
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf8');
  envContent.split('\n').forEach(line => {
    if (line.trim() && !line.startsWith('#')) {
      const [key, ...value] = line.split('=');
      if (key && value.length > 0) {
        const trimmedKey = key.trim();
        if (trimmedKey !== 'PORT' || !process.env.PORT) {
          process.env[trimmedKey] = value.join('=').trim();
        }
      }
    }
  });
}

const distPath = path.join(__dirname, 'dist', 'public');
const indexPath = path.join(distPath, 'index.html');

const mimeTypes = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};

// Discord OAuth config
const DISCORD_CLIENT_ID = process.env.VITE_DISCORD_CLIENT_ID || process.env.DISCORD_CLIENT_ID || '1268503538523181101';
const DISCORD_CLIENT_SECRET = process.env.DISCORD_CLIENT_SECRET || '';
const DISCORD_REDIRECT_URI = process.env.VITE_DISCORD_REDIRECT_URI || process.env.DISCORD_REDIRECT_URI || 'http://localhost:12000/api/auth/discord/callback';
const SITE_ORIGIN = (() => {
  try { return new URL(DISCORD_REDIRECT_URI).origin; } catch { return null; }
})();

const DISCORD_API = 'https://discord.com/api';

// Admin allowlist (from env var, comma-separated)
const ADMIN_DISCORD_IDS = new Set(
  (process.env.ADMIN_DISCORD_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean)
);

// All permissions the sidebar/nav filter expects — keep in sync with
// client/src/components/sidebar/navData.tsx (requiredPerm values)
const ALL_PERMISSIONS = [
  'view_overview',
  'manage_welcome',
  'manage_autorole',
  'manage_tempvoice',
  'manage_color_roles',
  'manage_leveling',
  'manage_protection',
  'manage_moderation',
  'manage_tickets',
  'manage_applications',
  'manage_custom_actions',
  'manage_commands',
  'manage_auto_systems',
  'manage_music',
  'manage_ai',
  'manage_character_ai',
  'manage_notifications',
  'manage_scheduler',
  'manage_streak',
  'manage_suggestions',
  'manage_rollback',
  'manage_usage',
  'manage_permissions',
  'manage_logs',
  'manage_bot_profile',
  'manage_image_library',
  'manage_server_memory',
  'manage_subscriptions',
  'manage_billing',
  'manage_settings',
];

function isGlobalAdmin(discordId) {
  return !!discordId && ADMIN_DISCORD_IDS.has(discordId);
}

// ──────────────────────────────────────────────────────────────
// Persistent file-based storage
// ──────────────────────────────────────────────────────────────
const STORAGE_DIR = path.join(__dirname, 'data');
const SESSIONS_FILE = path.join(STORAGE_DIR, 'sessions.json');
const USER_PREFS_FILE = path.join(STORAGE_DIR, 'user-preferences.json');
const GUILD_SETTINGS_FILE = path.join(STORAGE_DIR, 'guild-settings.json');

if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });

// Atomic JSON read/write helpers
function readJSON(filePath, fallback) {
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(filePath, data) {
  const tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

// Persisted user preferences (theme, language, contentWidth, ...)
const userPreferences = readJSON(USER_PREFS_FILE, {});

// Persisted guild settings (guildId -> { ... })
const guildSettings = readJSON(GUILD_SETTINGS_FILE, {});

// Persisted sessions (Map: token -> { user, discordAccessToken, expiresAt })
const sessions = new Map();
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// Load persisted sessions at startup
(function loadSessions() {
  const persisted = readJSON(SESSIONS_FILE, {});
  const now = Date.now();
  let count = 0;
  for (const [token, entry] of Object.entries(persisted)) {
    if (entry && entry.expiresAt > now) {
      sessions.set(token, entry);
      count++;
    }
  }
  if (count > 0) console.log(`[storage] Loaded ${count} sessions from disk.`);
})();

// Debounced save — batches multiple writes into one disk write
let saveTimer = null;
function persistSessions() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const obj = {};
    for (const [token, entry] of sessions.entries()) {
      if (entry.expiresAt > Date.now()) obj[token] = entry;
    }
    try {
      writeJSON(SESSIONS_FILE, obj);
    } catch (e) {
      console.error('[storage] Failed to persist sessions:', e.message);
    }
  }, 1000);
}

function persistUserPrefs() {
  try { writeJSON(USER_PREFS_FILE, userPreferences); } catch (e) {
    console.error('[storage] Failed to persist user prefs:', e.message);
  }
}

function persistGuildSettings() {
  try { writeJSON(GUILD_SETTINGS_FILE, guildSettings); } catch (e) {
    console.error('[storage] Failed to persist guild settings:', e.message);
  }
}

// One-time OAuth landing tickets (60s TTL) — replaces "?session=" in URL
const AUTH_TICKET_TTL_MS = 60_000;
const authTickets = new Map();

function registerAuthTicket(ticket, sessionToken) {
  const now = Date.now();
  for (const [k, v] of authTickets) if (v.expiresAt <= now) authTickets.delete(k);
  authTickets.set(ticket, { sessionToken, expiresAt: now + AUTH_TICKET_TTL_MS });
}

function consumeAuthTicket(ticket) {
  const entry = authTickets.get(ticket);
  if (!entry) return undefined;
  authTickets.delete(ticket);
  return entry.expiresAt > Date.now() ? entry.sessionToken : undefined;
}

function createSession(user, discordAccessToken) {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { user, discordAccessToken, expiresAt: Date.now() + SESSION_TTL_MS });
  persistSessions();
  return token;
}

function getSession(token) {
  if (!token) return null;
  const entry = sessions.get(token);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(token);
    persistSessions();
    return null;
  }
  return entry;
}

function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    username: user.username,
    email: user.email || '',
    avatar: user.avatar || null,
    banner: user.banner || null,
    discordId: user.id,
    createdAt: user.createdAt || new Date().toISOString(),
  };
}

// Parse JSON body
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try { resolve(JSON.parse(body)); }
      catch (e) { reject(e); }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function sendRedirect(res, location) {
  res.writeHead(302, { Location: location });
  res.end();
}

// Exchange Discord OAuth code for token
async function exchangeDiscordCode(code) {
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    client_secret: DISCORD_CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: DISCORD_REDIRECT_URI,
    scope: 'identify email guilds',
  });

  const response = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: params.toString(),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Discord token exchange failed (${response.status}): ${error}`);
  }

  return response.json();
}

// Get Discord user info
async function getDiscordUser(accessToken) {
  const response = await fetch(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) throw new Error('Failed to fetch Discord user');
  return response.json();
}

// Get Discord guilds
async function getDiscordGuilds(accessToken) {
  const response = await fetch(`${DISCORD_API}/users/@me/guilds`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return [];
  return response.json();
}

// Get bot guilds (servers the bot is in)
async function getBotGuildIds() {
  const botToken = process.env.DISCORD_BOT_TOKEN;
  if (!botToken) return [];
  try {
    const response = await fetch(`${DISCORD_API}/users/@me/guilds`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!response.ok) return [];
    const guilds = await response.json();
    return Array.isArray(guilds) ? guilds.map(g => g.id) : [];
  } catch { return []; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const pathname = url.pathname;
  const method = req.method;

  // ── CORS headers for API requests ──
  if (pathname.startsWith('/api/')) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
  }

  // ──────────────────────────────────────────────────────────────
  // API Routes — ALL must return JSON, never HTML
  // ──────────────────────────────────────────────────────────────

  // POST /api/auth/discord/exchange — SPA exchanges OAuth code for session
  if (pathname === '/api/auth/discord/exchange' && method === 'POST') {
    try {
      const { code } = await parseBody(req);
      if (!code || typeof code !== 'string') {
        return sendJson(res, 400, { message: 'Missing code parameter' });
      }
      const tokenData = await exchangeDiscordCode(code);
      const user = await getDiscordUser(tokenData.access_token);
      const sessionToken = createSession(user, tokenData.access_token);
      return sendJson(res, 200, { user: sanitizeUser(user), token: sessionToken });
    } catch (error) {
      console.error('[exchange]', error.message);
      return sendJson(res, 500, { message: error.message || 'Authentication failed' });
    }
  }

  // POST /api/auth/discord/callback — alternative SPA path
  if (pathname === '/api/auth/discord/callback' && method === 'POST') {
    try {
      const { code } = await parseBody(req);
      if (!code) return sendJson(res, 400, { message: 'No authorization code provided' });
      const tokenData = await exchangeDiscordCode(code);
      const user = await getDiscordUser(tokenData.access_token);
      const sessionToken = createSession(user, tokenData.access_token);
      return sendJson(res, 200, {
        user: sanitizeUser(user),
        token: sessionToken,
        selectedGuildId: undefined,
      });
    } catch (error) {
      console.error('[callback POST]', error.message);
      return sendJson(res, 500, { message: error.message || 'Authentication failed' });
    }
  }

  // GET /api/auth/discord/callback — Discord redirects here with ?code=...
  // Exchanges the code and redirects to /?ticket=<one-time-ticket>
  if (pathname === '/api/auth/discord/callback' && method === 'GET') {
    const code = url.searchParams.get('code');
    const errParam = url.searchParams.get('error');
    if (errParam) {
      return sendRedirect(res, `${SITE_ORIGIN || '/'}?error=${encodeURIComponent(errParam)}`);
    }
    if (!code) return sendJson(res, 400, { message: 'Missing code parameter' });
    try {
      const tokenData = await exchangeDiscordCode(code);
      const user = await getDiscordUser(tokenData.access_token);
      const sessionToken = createSession(user, tokenData.access_token);
      const ticket = crypto.randomBytes(32).toString('hex');
      registerAuthTicket(ticket, sessionToken);
      return sendRedirect(res, `${SITE_ORIGIN || '/'}?ticket=${ticket}`);
    } catch (error) {
      console.error('[callback GET]', error.message);
      return sendRedirect(res, `${SITE_ORIGIN || '/'}?error=auth_failed`);
    }
  }

  // POST /api/auth/session/ticket — SPA exchanges one-time ticket for session
  if (pathname === '/api/auth/session/ticket' && method === 'POST') {
    try {
      const { ticket } = await parseBody(req);
      if (!ticket || typeof ticket !== 'string') {
        return sendJson(res, 400, { message: 'Missing ticket' });
      }
      const sessionToken = consumeAuthTicket(ticket);
      if (!sessionToken) return sendJson(res, 401, { message: 'Invalid or expired ticket' });
      const entry = getSession(sessionToken);
      if (!entry) return sendJson(res, 401, { message: 'Session expired' });
      return sendJson(res, 200, { user: sanitizeUser(entry.user), token: sessionToken });
    } catch (error) {
      console.error('[ticket]', error.message);
      return sendJson(res, 500, { message: 'Authentication failed' });
    }
  }

  // GET /api/auth/session — refresh session user from cached token
  if (pathname === '/api/auth/session' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (!token) return sendJson(res, 200, { authenticated: false });
    const entry = getSession(token);
    if (!entry) return sendJson(res, 200, { authenticated: false });
    return sendJson(res, 200, { authenticated: true, user: sanitizeUser(entry.user), token });
  }

  // GET /api/auth — alias for /api/auth/session
  if (pathname === '/api/auth' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (!token) return sendJson(res, 200, { authenticated: false });
    const entry = getSession(token);
    if (!entry) return sendJson(res, 200, { authenticated: false });
    return sendJson(res, 200, { authenticated: true, user: sanitizeUser(entry.user), token });
  }

  // GET /api/user — current user (requires auth)
  if (pathname === '/api/user' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, sanitizeUser(entry.user));
  }

  // GET /api/me — alias
  if (pathname === '/api/me' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, sanitizeUser(entry.user));
  }

  // GET /api/me/balance — user balance (stub: 0)
  if (pathname === '/api/me/balance' && method === 'GET') {
    return sendJson(res, 200, { balance: 0 });
  }

  // GET /api/guilds — list user's mutual guilds with the bot
  if (pathname === '/api/guilds' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { error: 'Unauthorized' });
    try {
      const [userGuilds, botGuildIds] = await Promise.all([
        getDiscordGuilds(entry.discordAccessToken),
        getBotGuildIds(),
      ]);
      const result = (Array.isArray(userGuilds) ? userGuilds : [])
        .filter(g => {
          try { return (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8); }
          catch { return false; }
        })
        .map(g => ({
          id: g.id,
          name: g.name,
          icon: g.icon,
          owner: g.owner,
          hasBot: botGuildIds.includes(g.id),
          botMember: botGuildIds.includes(g.id),
        }));
      return sendJson(res, 200, result);
    } catch (error) {
      console.error('[guilds]', error.message);
      return sendJson(res, 200, []);
    }
  }

  // GET /api/public/bot-guilds — public list of bot guilds
  if (pathname === '/api/public/bot-guilds' && method === 'GET') {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    if (!botToken) return sendJson(res, 200, []);
    try {
      const r = await fetch(`${DISCORD_API}/users/@me/guilds?with_counts=true`, {
        headers: { Authorization: `Bot ${botToken}` },
      });
      if (!r.ok) return sendJson(res, 200, []);
      const guilds = await r.json();
      const result = (Array.isArray(guilds) ? guilds : [])
        .filter(g => (g.approximate_member_count || 0) >= 0)
        .sort((a, b) => (b.approximate_member_count || 0) - (a.approximate_member_count || 0))
        .map(g => ({
          id: g.id, name: g.name,
          icon: g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png` : null,
          memberCount: g.approximate_member_count || 0,
        }));
      return sendJson(res, 200, result);
    } catch { return sendJson(res, 200, []); }
  }

  // POST /api/auth/logout — clear session
  if (pathname === '/api/auth/logout' && method === 'POST') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    if (token) {
      sessions.delete(token);
      persistSessions();
    }
    return sendJson(res, 200, { success: true });
  }

  // GET /api/verify-session
  if (pathname === '/api/verify-session' && method === 'GET') {
    const token = url.searchParams.get('token');
    const entry = getSession(token);
    if (entry) return sendJson(res, 200, { valid: true, user: sanitizeUser(entry.user) });
    return sendJson(res, 200, { valid: false, message: 'Session not found' });
  }

  // ──────────────────────────────────────────────────────────────
  // Admin endpoints
  // ──────────────────────────────────────────────────────────────

  // GET /api/admin/me — check if current user is in ADMIN_DISCORD_IDS
  if (pathname === '/api/admin/me' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const user = entry.user;
    const isAdmin = isGlobalAdmin(user.id);
    return sendJson(res, 200, {
      discordId: user.id,
      username: user.username,
      avatar: user.avatar,
      isAdmin,
    });
  }

  // GET /api/admin/premium-gates — admin reads the gates config
  // (must be ABOVE the /api/admin/* catch-all)
  if (pathname === '/api/admin/premium-gates' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const cfg = readJSON(path.join(STORAGE_DIR, 'premium-gates.json'), {
      version: 2,
      pages: {},
      features: {},
      limits: {},
      events: [],
      locks: [],
      defaultMaxBadge: { label: 'MAX', color: 'purple', lockIcon: false, pulse: false },
    });
    return sendJson(res, 200, { config: cfg });
  }

  // PUT /api/admin/premium-gates — admin saves the gates config
  // (must be ABOVE the /api/admin/* catch-all)
  if (pathname === '/api/admin/premium-gates' && method === 'PUT') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) {
      return sendJson(res, 403, { message: 'Forbidden — admin only' });
    }
    const body = await parseBody(req).catch(() => ({}));
    const cfg = body.config || body;
    cfg.version = 2;
    if (!Array.isArray(cfg.locks)) cfg.locks = [];
    if (!cfg.defaultMaxBadge) cfg.defaultMaxBadge = { label: 'MAX', color: 'purple' };
    try {
      writeJSON(path.join(STORAGE_DIR, 'premium-gates.json'), cfg);
      console.log('[premium-gates] Saved config by', entry.user.id, '—', Object.keys(cfg.pages || {}).length, 'pages,', (cfg.locks || []).length, 'locks');
    } catch (e) {
      console.error('[premium-gates] Failed to save:', e.message);
      return sendJson(res, 500, { message: 'Failed to save premium gates config' });
    }
    return sendJson(res, 200, { config: cfg });
  }

  // ──────────────────────────────────────────────────────────────
  // News (admin announcements shown in the sidebar / mobile center)
  // ──────────────────────────────────────────────────────────────
  const NEWS_FILE = path.join(STORAGE_DIR, 'news.json');
  const NEWS_VIEWS_FILE = path.join(STORAGE_DIR, 'news-views.json');

  function readNews() {
    return readJSON(NEWS_FILE, []);
  }
  function writeNews(items) {
    writeJSON(NEWS_FILE, items);
  }
  /** Returns a Set of news IDs the given user has already seen. */
  function readUserNewsViews(userId) {
    const all = readJSON(NEWS_VIEWS_FILE, {});
    return new Set(all[userId] || []);
  }
  /** Marks a news ID as seen by the given user — persists to disk. */
  function markNewsSeen(userId, newsId) {
    if (!userId || !newsId) return;
    const all = readJSON(NEWS_VIEWS_FILE, {});
    if (!Array.isArray(all[userId])) all[userId] = [];
    if (!all[userId].includes(newsId)) {
      all[userId].push(newsId);
      writeJSON(NEWS_VIEWS_FILE, all);
    }
  }

  // GET /api/admin/news — list all news items (admin)
  if (pathname === '/api/admin/news' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, readNews());
  }

  // POST /api/admin/news — create a new news item
  if (pathname === '/api/admin/news' && method === 'POST') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const body = await parseBody(req).catch(() => ({}));
    const items = readNews();
    const item = {
      id: `news_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      title: String(body.title || '').slice(0, 200),
      description: String(body.description || '').slice(0, 1000),
      imageUrl: body.imageUrl ? String(body.imageUrl).slice(0, 500) : undefined,
      ctaLabel: body.ctaLabel ? String(body.ctaLabel).slice(0, 30) : undefined,
      ctaUrl: body.ctaUrl ? String(body.ctaUrl).slice(0, 500) : undefined,
      createdAt: new Date().toISOString(),
      expiresAt: body.expiresAt ? String(body.expiresAt) : undefined,
      views: [],
      viewCount: 0,
      active: body.active !== false,
    };
    items.unshift(item);
    writeNews(items);
    console.log('[news] Created by', entry.user.id, ':', item.title);
    return sendJson(res, 200, item);
  }

  // PUT /api/admin/news/:id — update an existing news item
  if (/^\/api\/admin\/news\/[^/]+$/.test(pathname) && method === 'PUT') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const newsId = pathname.split('/').pop();
    const body = await parseBody(req).catch(() => ({}));
    const items = readNews();
    const idx = items.findIndex((i) => i.id === newsId);
    if (idx < 0) return sendJson(res, 404, { message: 'News not found' });
    items[idx] = {
      ...items[idx],
      title: body.title !== undefined ? String(body.title).slice(0, 200) : items[idx].title,
      description: body.description !== undefined ? String(body.description).slice(0, 1000) : items[idx].description,
      imageUrl: body.imageUrl !== undefined ? (body.imageUrl ? String(body.imageUrl).slice(0, 500) : undefined) : items[idx].imageUrl,
      ctaLabel: body.ctaLabel !== undefined ? (body.ctaLabel ? String(body.ctaLabel).slice(0, 30) : undefined) : items[idx].ctaLabel,
      ctaUrl: body.ctaUrl !== undefined ? (body.ctaUrl ? String(body.ctaUrl).slice(0, 500) : undefined) : items[idx].ctaUrl,
      expiresAt: body.expiresAt !== undefined ? (body.expiresAt ? String(body.expiresAt) : undefined) : items[idx].expiresAt,
      active: body.active !== undefined ? !!body.active : items[idx].active,
    };
    writeNews(items);
    return sendJson(res, 200, items[idx]);
  }

  // DELETE /api/admin/news/:id — remove a news item
  if (/^\/api\/admin\/news\/[^/]+$/.test(pathname) && method === 'DELETE') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const newsId = pathname.split('/').pop();
    const items = readNews();
    const next = items.filter((i) => i.id !== newsId);
    writeNews(next);
    console.log('[news] Deleted by', entry.user.id, ':', newsId);
    return sendJson(res, 200, { ok: true });
  }

  // GET /api/news — public endpoint: returns active + unviewed news for the current user
  // (used by the sidebar InfoCard widget — only news the user hasn't seen yet)
  if (pathname === '/api/news' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 200, []);
    const all = readNews();
    const seen = readUserNewsViews(entry.user.id);
    const now = Date.now();
    const visible = all.filter((i) => {
      if (!i.active) return false;
      if (seen.has(i.id)) return false;
      if (i.expiresAt && Date.parse(i.expiresAt) <= now) return false;
      return true;
    });
    return sendJson(res, 200, visible);
  }

  // POST /api/news/:id/view — mark a news item as seen by the current user
  // (called automatically when the InfoCard is dismissed or its CTA clicked)
  if (/^\/api\/news\/[^/]+\/view$/.test(pathname) && method === 'POST') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    // Path is /api/news/<id>/view — extract the id (2nd segment)
    const segments = pathname.split('/').filter(Boolean);
    const newsId = segments[2]; // ['api','news','<id>','view'][2]
    // Mark as seen for this user
    markNewsSeen(entry.user.id, newsId);
    // Increment view count on the news item itself
    const items = readNews();
    const idx = items.findIndex((i) => i.id === newsId);
    if (idx >= 0) {
      if (!Array.isArray(items[idx].views)) items[idx].views = [];
      if (!items[idx].views.includes(entry.user.id)) {
        items[idx].views.push(entry.user.id);
        items[idx].viewCount = (items[idx].viewCount || 0) + 1;
        writeNews(items);
      }
    }
    return sendJson(res, 200, { ok: true });
  }

  // GET /api/admin/news/:id/analytics — view analytics for a single news item
  if (/^\/api\/admin\/news\/[^/]+\/analytics$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    // Path is /api/admin/news/<id>/analytics — extract the id (4th segment)
    const segments = pathname.split('/').filter(Boolean);
    const newsId = segments[3]; // ['api','admin','news','<id>','analytics'][3]
    const items = readNews();
    const item = items.find((i) => i.id === newsId);
    if (!item) return sendJson(res, 404, { message: 'News not found' });
    return sendJson(res, 200, {
      id: item.id,
      title: item.title,
      viewCount: item.viewCount || 0,
      uniqueViewers: (item.views || []).length,
      viewerIds: item.views || [],
      createdAt: item.createdAt,
      expiresAt: item.expiresAt,
    });
  }

  // ──────────────────────────────────────────────────────────────
  // Header Banners — thin rectangular overlay shown ABOVE the dashboard
  // header. Admin chooses which locations to show it on (dashboard /
  // landing / docs / blog / user / admin / all). Background image + text
  // + click-through URL.
  // ──────────────────────────────────────────────────────────────
  const BANNERS_FILE = path.join(STORAGE_DIR, 'header-banners.json');

  function readBanners() {
    return readJSON(BANNERS_FILE, []);
  }
  function writeBanners(items) {
    writeJSON(BANNERS_FILE, items);
  }

  // GET /api/header-banners — public, returns active banners for a given
  // location (query param: ?location=dashboard|landing|docs|blog|user|admin).
  // Banners targeting "all" always match.
  if (pathname === '/api/header-banners' && method === 'GET') {
    const location = (url.searchParams.get('location') || '').toLowerCase();
    const all = readBanners();
    const now = Date.now();
    const visible = all.filter((b) => {
      if (!b.active) return false;
      if (b.expiresAt && Date.parse(b.expiresAt) <= now) return false;
      if (!b.locations || b.locations.length === 0) return false;
      if (b.locations.includes('all')) return true;
      if (!location) return false;
      return b.locations.includes(location);
    });
    return sendJson(res, 200, visible);
  }

  // GET /api/admin/header-banners — list all banners (admin)
  if (pathname === '/api/admin/header-banners' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, readBanners());
  }

  // POST /api/admin/header-banners — create a new banner
  if (pathname === '/api/admin/header-banners' && method === 'POST') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const body = await parseBody(req).catch(() => ({}));
    const items = readBanners();
    const banner = {
      id: `banner_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      text: String(body.text || '').slice(0, 500),
      subtext: body.subtext ? String(body.subtext).slice(0, 300) : undefined,
      imageUrl: body.imageUrl ? String(body.imageUrl).slice(0, 500) : undefined,
      clickUrl: body.clickUrl ? String(body.clickUrl).slice(0, 500) : undefined,
      locations: Array.isArray(body.locations) ? body.locations.filter((l) =>
        ['all', 'landing', 'dashboard', 'user', 'admin', 'docs', 'blog'].includes(l)
      ) : ['all'],
      textColor: body.textColor ? String(body.textColor).slice(0, 30) : '#ffffff',
      textAlign: ['center', 'start', 'end'].includes(body.textAlign) ? body.textAlign : 'center',
      height: Number(body.height) || 44,
      createdAt: new Date().toISOString(),
      expiresAt: body.expiresAt ? String(body.expiresAt) : undefined,
      active: body.active !== false,
    };
    items.unshift(banner);
    writeBanners(items);
    console.log('[header-banners] Created by', entry.user.id, ':', banner.text.slice(0, 40));
    return sendJson(res, 200, banner);
  }

  // PUT /api/admin/header-banners/:id — update a banner
  if (/^\/api\/admin\/header-banners\/[^/]+$/.test(pathname) && method === 'PUT') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const bannerId = pathname.split('/').pop();
    const body = await parseBody(req).catch(() => ({}));
    const items = readBanners();
    const idx = items.findIndex((i) => i.id === bannerId);
    if (idx < 0) return sendJson(res, 404, { message: 'Banner not found' });
    items[idx] = {
      ...items[idx],
      text: body.text !== undefined ? String(body.text).slice(0, 500) : items[idx].text,
      subtext: body.subtext !== undefined ? (body.subtext ? String(body.subtext).slice(0, 300) : undefined) : items[idx].subtext,
      imageUrl: body.imageUrl !== undefined ? (body.imageUrl ? String(body.imageUrl).slice(0, 500) : undefined) : items[idx].imageUrl,
      clickUrl: body.clickUrl !== undefined ? (body.clickUrl ? String(body.clickUrl).slice(0, 500) : undefined) : items[idx].clickUrl,
      locations: Array.isArray(body.locations) ? body.locations.filter((l) =>
        ['all', 'landing', 'dashboard', 'user', 'admin', 'docs', 'blog'].includes(l)
      ) : items[idx].locations,
      textColor: body.textColor !== undefined ? String(body.textColor).slice(0, 30) : items[idx].textColor,
      textAlign: body.textAlign !== undefined && ['center', 'start', 'end'].includes(body.textAlign) ? body.textAlign : items[idx].textAlign,
      height: body.height !== undefined ? (Number(body.height) || 44) : items[idx].height,
      expiresAt: body.expiresAt !== undefined ? (body.expiresAt ? String(body.expiresAt) : undefined) : items[idx].expiresAt,
      active: body.active !== undefined ? !!body.active : items[idx].active,
    };
    writeBanners(items);
    return sendJson(res, 200, items[idx]);
  }

  // DELETE /api/admin/header-banners/:id — remove a banner
  if (/^\/api\/admin\/header-banners\/[^/]+$/.test(pathname) && method === 'DELETE') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    if (!isGlobalAdmin(entry.user.id)) return sendJson(res, 403, { message: 'Forbidden — admin only' });
    const bannerId = pathname.split('/').pop();
    const items = readBanners();
    const next = items.filter((i) => i.id !== bannerId);
    writeBanners(next);
    console.log('[header-banners] Deleted by', entry.user.id, ':', bannerId);
    return sendJson(res, 200, { ok: true });
  }

  // GET /api/admin/* — admin panel endpoints (return empty data so the UI loads)
  if (pathname.startsWith('/api/admin/') && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    // Non-admins still get 200 with empty data — admin check happens client-side
    // via /api/admin/me; this avoids the page crashing on missing endpoints.
    const lastSegment = pathname.split('/').pop();
    // Collection-style endpoints return []; object-style endpoints return {}
    const collectionSegments = [
      'users', 'guilds', 'bans', 'logs', 'codes', 'plans', 'providers', 'models',
      'tiers', 'packages', 'gates', 'lavalink', 'discount-codes', 'model-tiers',
      'op-costs', 'topup-packages', 'jobs',
      'ai-models', 'ai-providers',
    ];
    // Also treat any path ending in /<plural-noun> as collection
    const isPluralCollection = /s$/.test(lastSegment) && !lastSegment.endsWith('config');
    const isCollection = collectionSegments.includes(lastSegment) || isPluralCollection;
    return sendJson(res, 200, isCollection ? [] : {});
  }

  if (pathname.startsWith('/api/admin/') && (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE')) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    try { await parseBody(req); } catch {}
    return sendJson(res, 200, { ok: true });
  }

  // ──────────────────────────────────────────────────────────────
  // Guild-scoped endpoints
  // ──────────────────────────────────────────────────────────────

  // GET /api/guilds/:guildId/permissions/my — the critical endpoint the
  // sidebar's `filterNavByPermissions` reads to decide which categories to show.
  if (/^\/api\/guilds\/[^/]+\/permissions\/my$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const userId = entry.user.id;
    // Try to fetch the guild to see if user is the owner
    let isOwner = false;
    try {
      const botToken = process.env.DISCORD_BOT_TOKEN;
      if (botToken) {
        const guildIdMatch = pathname.match(/^\/api\/guilds\/([^/]+)\/permissions\/my$/);
        const guildId = guildIdMatch ? guildIdMatch[1] : null;
        if (guildId) {
          const r = await fetch(`${DISCORD_API}/guilds/${guildId}`, {
            headers: { Authorization: `Bot ${botToken}` },
          });
          if (r.ok) {
            const guild = await r.json();
            isOwner = String(guild.owner_id) === String(userId);
          }
        }
      }
    } catch (e) {
      console.error('[permissions/my]', e.message);
    }
    return sendJson(res, 200, {
      isOwner,
      isDiscordAdmin: isOwner,
      isGlobalAdmin: isGlobalAdmin(userId),
      isFullAccess: true, // give the user every permission so the full sidebar loads
      permissions: ALL_PERMISSIONS,
    });
  }

  // GET /api/guilds/:guildId/admins — list of server admins (Header avatars)
  if (/^\/api\/guilds\/[^/]+\/admins$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, [{
      id: entry.user.id,
      username: entry.user.username,
      avatar: entry.user.avatar,
    }]);
  }

  // GET /api/guilds/:guildId — guild detail (roles, members, etc.)
  if (/^\/api\/guilds\/[^/]+$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    return sendJson(res, 200, {
      id: '',
      name: '',
      icon: null,
      roles: [],
      members: [],
      channels: [],
      emoji: [],
    });
  }

  // GET /api/guilds/:guildId/config — handled below with persistence

  // POST/PUT/PATCH /api/guilds/:guildId/config — save guild config (persisted)
  if (/^\/api\/guilds\/[^/]+\/config$/.test(pathname) && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const body = await parseBody(req).catch(() => ({}));
    const guildIdMatch = pathname.match(/^\/api\/guilds\/([^/]+)\/config$/);
    const guildId = guildIdMatch ? guildIdMatch[1] : 'unknown';
    guildSettings[guildId] = { ...(guildSettings[guildId] || {}), ...body };
    persistGuildSettings();
    return sendJson(res, 200, { ok: true, config: guildSettings[guildId] });
  }

  // GET /api/guilds/:guildId/config — return persisted guild config
  if (/^\/api\/guilds\/[^/]+\/config$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const guildIdMatch = pathname.match(/^\/api\/guilds\/([^/]+)\/config$/);
    const guildId = guildIdMatch ? guildIdMatch[1] : 'unknown';
    return sendJson(res, 200, guildSettings[guildId] || {});
  }

  // Generic GET /api/guilds/:guildId/<something> — return empty object/array
  // so individual feature pages don't crash
  if (/^\/api\/guilds\/[^/]+\/[^/]+/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    // Array for collection-like endpoints, object otherwise
    const lastSegment = pathname.split('/').pop();
    const collectionSegments = ['admins', 'roles', 'channels', 'members', 'logs', 'tickets'];
    return sendJson(res, 200, collectionSegments.includes(lastSegment) ? [] : {});
  }

  // POST/PUT/PATCH/DELETE /api/guilds/:guildId/* — accept and return ok
  if (/^\/api\/guilds\/[^/]+/.test(pathname) && (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE')) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    try { await parseBody(req); } catch {}
    return sendJson(res, 200, { ok: true });
  }

  // ──────────────────────────────────────────────────────────────
  // Subscriptions / billing / premium-gates / plans
  // ──────────────────────────────────────────────────────────────

  // GET /api/subscriptions/:guildId — sidebar's MAX gate reads subscription.status
  if (/^\/api\/subscriptions\/[^/]+$/.test(pathname) && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    // Return object wrapper, NOT an array — the sidebar reads `.subscription`
    return sendJson(res, 200, { subscription: null });
  }

  // GET /api/premium-gates/effective — usePremiumGates hook
  if (pathname === '/api/premium-gates/effective' && method === 'GET') {
    return sendJson(res, 200, { gates: readJSON(path.join(STORAGE_DIR, 'premium-gates.json'), null), activeEvent: null });
  }

  // GET /api/plans — list of subscription plans
  if (pathname === '/api/plans' && method === 'GET') {
    return sendJson(res, 200, {
      plans: [
        { code: 'FREE', name: 'Free', monthlyPrice: 0, yearlyPrice: 0, features: [] },
        { code: 'PRO', name: 'Pro', monthlyPrice: 5, yearlyPrice: 50, features: [] },
        { code: 'MAX', name: 'Max', monthlyPrice: 15, yearlyPrice: 150, features: [] },
      ],
    });
  }

  // GET /api/billing/plans — alias
  if (pathname === '/api/billing/plans' && method === 'GET') {
    return sendJson(res, 200, { plans: [] });
  }

  // GET /api/billing/model-tiers
  if (pathname === '/api/billing/model-tiers' && method === 'GET') {
    return sendJson(res, 200, { tiers: [] });
  }

  // GET /api/mybilling — user's billing & subscription history
  if (pathname === '/api/mybilling' && method === 'GET') {
    return sendJson(res, 200, { subscriptions: [], transactions: [] });
  }

  // GET /api/transactions — user transactions
  if (pathname === '/api/transactions' && method === 'GET') {
    return sendJson(res, 200, []);
  }

  // GET /api/topup/packages — topup packages list
  if (pathname === '/api/topup/packages' && method === 'GET') {
    return sendJson(res, 200, { packages: [] });
  }

  // GET /api/topup/paypal/config
  if (pathname === '/api/topup/paypal/config' && method === 'GET') {
    return sendJson(res, 200, { clientId: null, enabled: false });
  }

  // GET /api/usage — user usage stats
  if (pathname === '/api/usage' && method === 'GET') {
    return sendJson(res, 200, { credits: 0, used: 0, limit: 0 });
  }

  // GET /api/usage/:guildId — guild usage
  if (/^\/api\/usage\/[^/]+$/.test(pathname) && method === 'GET') {
    return sendJson(res, 200, { credits: 0, used: 0, limit: 0 });
  }

  // POST /api/user/preferences — save user settings (theme, language, etc.)
  if (pathname === '/api/user/preferences' && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    if (!entry) return sendJson(res, 401, { message: 'Unauthorized' });
    const body = await parseBody(req).catch(() => ({}));
    const userId = entry.user.id;
    userPreferences[userId] = { ...(userPreferences[userId] || {}), ...body };
    persistUserPrefs();
    return sendJson(res, 200, { ok: true, preferences: userPreferences[userId] });
  }

  // GET /api/user/preferences
  if (pathname === '/api/user/preferences' && method === 'GET') {
    const authHeader = req.headers.authorization;
    const token = authHeader?.split(' ')[1];
    const entry = getSession(token);
    const userId = entry?.user?.id;
    return sendJson(res, 200, userPreferences[userId] || { theme: 'dark', language: 'ar', contentWidth: 'default' });
  }

  // ── Generic catch-all for other /api/* routes ──
  // Return empty data instead of HTML to prevent JSON parse errors
  if (pathname.startsWith('/api/')) {
    // Try to read body for POST/PUT so request doesn't hang
    if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE') {
      try { await parseBody(req); } catch {}
    }
    // Smart default: array for collection-style endpoints, object otherwise
    const isCollection = /\/(guilds|users|admins|logs|bans|plans|codes|subscriptions|transactions|articles|posts|jobs|conversations|providers|models|tiers|packages|gates|lavalink)(\/?$|\/[^/]+$)/.test(pathname);
    return sendJson(res, 200, isCollection ? [] : {});
  }
  // ──────────────────────────────────────────────────────────────
  // Static files & SPA fallback
  // ──────────────────────────────────────────────────────────────
  let filePath = path.join(distPath, pathname);

  // Security: prevent path traversal
  if (!filePath.startsWith(distPath)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    const ext = path.extname(filePath).toLowerCase();
    const contentType = mimeTypes[ext] || 'application/octet-stream';
    const isAsset = filePath.includes(path.sep + 'assets' + path.sep);
    res.setHeader('Cache-Control', isAsset ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    });
  } else {
    // SPA fallback - serve index.html
    fs.readFile(indexPath, (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  }
});



const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`[dorx] Server running on port ${PORT}`);
  console.log(`[dorx] Discord Client ID: ${DISCORD_CLIENT_ID}`);
  console.log(`[dorx] Redirect URI: ${DISCORD_REDIRECT_URI}`);
  console.log(`[dorx] Site origin: ${SITE_ORIGIN || '(unknown)'}`);
});
