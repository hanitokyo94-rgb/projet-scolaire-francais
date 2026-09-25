/**
 * ═══════════════════════════════════════════════════════════════
 *  LAVALINK MUSIC SYSTEM — نظام الموسيقى عبر Lavalink
 *  يستخدم Shoukaku للتواصل مع Lavalink v4
 *
 *  Hardening (2026-09):
 *  - إعادة استخدام الاتصال الصوتي الموجود بدل رمي
 *    "This guild already have an existing connection" — تنظيف كامل
 *    عند تغيير القناة أو عند انتهاء الـ websocket.
 *  - قفل انضمام لكل سيرفر يمنع السباق عند طلبات /play المتزامنة.
 *  - بحث ذكي: ytsearch ثم scsearch — ولروابط يوتيوب (المكسورة على
 *    بعض الـ nodes): oEmbed لجلب العنوان ثم ytsearch به.
 *  - جولة إعادة محاولة تلقائية عند فشل البحث (node flapping).
 *  - إصلاح الصوت (كان يُرسل 1000 أي ×10 تشويش) + debounce يمنع
 *    التخطي المزدوج عند TrackException + TrackEnd.
 * ═══════════════════════════════════════════════════════════════
 */

const { Shoukaku, Connectors } = require('shoukaku');
const axios = require('axios');

const LAVALINK_NODES = [
    { name: 'ktai',      url: 'node-1.ktai.pro:25571',               auth: process.env.LAVALINK_PASSWORD_1 || 'youshallnotpass', secure: false },
    { name: 'jirayu',    url: 'lavalink.jirayu.net:443',             auth: process.env.LAVALINK_PASSWORD_1 || 'youshallnotpass', secure: true },
    { name: 'serenetia', url: 'lavalinkv4-id.serenetia.com:443',     auth: process.env.LAVALINK_PASSWORD_2 || 'BatuManaBisa',    secure: true },
];

const SHOUKAKU_OPTIONS = {
    moveOnDisconnect: true,
    resumeTimeout: 30,
    reconnectTries: 3,
    reconnectInterval: 5,
    restTimeout: 30, // بالثواني — كان 10000 (يعني 10000 ثانية!) فيتعلق الطلب للأبد
};

// Shoukaku v4 Connection.State
const CONN_STATE = { CONNECTING: 0, CONNECTED: 1, DISCONNECTING: 2, DISCONNECTED: 3 };

// قائمة التشغيل لكل سيرفر
const queues = new Map();
global.musicQueues = queues;

// قفل الانضمام لكل سيرفر — يمنع تكرار joinVoiceChannel عند طلبات متزامنة
const joinLocks = new Map();

function getQueue(guildId) {
    if (!queues.has(guildId)) {
        queues.set(guildId, {
            tracks: [],
            current: null,
            player: null,
            loop: false,
            volume: 100,
            textChannel: null,
        });
    }
    return queues.get(guildId);
}

function clearQueue(guildId) {
    queues.delete(guildId);
}

// تهيئة Shoukaku وربطه بالعميل
function initLavalink(client) {
    const shoukaku = new Shoukaku(
        new Connectors.DiscordJS(client),
        LAVALINK_NODES,
        SHOUKAKU_OPTIONS
    );

    shoukaku.on('ready', (name) => {
        console.log(`[Lavalink] ✅ Node connected: ${name}`);
    });

    shoukaku.on('disconnect', (name, count) => {
        console.warn(`[Lavalink] ⚠️ Node disconnected: ${name} (players moved: ${count})`);
    });

    shoukaku.on('error', (name, error) => {
        console.error(`[Lavalink] ❌ Node error on ${name}:`, error.message);
    });

    client.shoukaku = shoukaku;
    global.shoukaku = shoukaku;
    console.log('[Lavalink] 🎵 Music system initialized with', LAVALINK_NODES.length, 'nodes');
}

// جلب كل الـ Nodes المتصلة مرتبة تصاعدياً حسب الحمل
function getConnectedNodes() {
    const shoukaku = global.shoukaku;
    if (!shoukaku) return [];
    return [...shoukaku.nodes.values()]
        .filter(n => n.state === 1)
        .sort((a, b) => a.penalties - b.penalties);
}

// جلب أول Node متاح
function getReadyNode() {
    const nodes = getConnectedNodes();
    return nodes[0] || null;
}

// بحث على كل الـ nodes حتى تجد نتيجة غير فارغة
async function resolveWithFallback(searchQuery) {
    const nodes = getConnectedNodes();
    if (!nodes.length) return null;
    for (const node of nodes) {
        try {
            const result = await node.rest.resolve(searchQuery);
            if (result && result.loadType !== 'empty' && result.loadType !== 'error') {
                return { result, node };
            }
        } catch (err) {
            console.warn(`[Lavalink] Node ${node.name} resolve failed:`, err.message);
        }
    }
    return null;
}

// ════════════════ SEARCH LAYER ════════════════

const YT_ID_RE = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

function extractYouTubeId(query) {
    const m = YT_ID_RE.exec(query || '');
    return m ? m[1] : null;
}

// جلب عنوان الفيديو عبر YouTube oEmbed (مجاني وبدون API key)
// نحتاجه لأن تحليل روابط يوتيوب المباشر مكسور على بعض الـ nodes
async function fetchYouTubeTitle(videoId) {
    try {
        const axios = require('axios');
        const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`;
        const res = await axios.get(url, { timeout: 6000, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DorxBot/1.0)' } });
        return res.data?.title || null;
    } catch {
        return null;
    }
}

// ════════════════ SPOTIFY LAYER ════════════════
// روابط Spotify لا يفهمها Lavalink مباشرة (بدون plugin) — نوسّعها عبر
// Spotify API إلى أسماء مسارات + أغلفة، ثم تشغيلها عبر ytsearch.
// المسار الأول يُحل فوراً (اسم → track كامل مع غلاف) وبقية القائمة
// تُحل عند دورها (lazy) عبر resolveOnNode — enqueue سريع بلا انتظار.

const SPOTIFY_TOKEN = { value: null, expiry: 0 };

async function getSpotifyToken() {
    const id = process.env.SPOTIFY_CLIENT_ID || '';
    const secret = process.env.SPOTIFY_CLIENT_SECRET || '';
    if (!id || !secret) return null;
    if (SPOTIFY_TOKEN.value && Date.now() < SPOTIFY_TOKEN.expiry) return SPOTIFY_TOKEN.value;
    try {
        const { data } = await axios.post(
            'https://accounts.spotify.com/api/token',
            'grant_type=client_credentials',
            {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Authorization': 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
                },
                timeout: 8000,
            },
        );
        SPOTIFY_TOKEN.value = data.access_token;
        SPOTIFY_TOKEN.expiry = Date.now() + (data.expires_in - 60) * 1000;
        return SPOTIFY_TOKEN.value;
    } catch (e) {
        console.warn('[Lavalink] Spotify token error:', e.message);
        return null;
    }
}

// ترجع [{ title, author, durationStr, artworkUrl }] أو null إذا تعذر التوسيع
async function expandSpotifyUrl(url) {
    const match = String(url || '').match(/spotify\.com\/(track|album|playlist)\/([A-Za-z0-9]+)/);
    if (!match) return null;
    const [, type, id] = match;
    try {
        const token = await getSpotifyToken();
        if (!token) return null;
        const headers = { Authorization: `Bearer ${token}` };
        const fmt = (t, fallbackArt) => ({
            title: t.name + (Array.isArray(t.artists) && t.artists.length ? ' ' + t.artists.map(a => a.name).join(', ') : ''),
            author: (Array.isArray(t.artists) && t.artists.map(a => a.name).join(', ')) || null,
            durationStr: t.duration_ms ? formatDuration(t.duration_ms) : '?',
            artworkUrl: t.album?.images?.[0]?.url || fallbackArt || null,
        });

        if (type === 'track') {
            const { data } = await axios.get(`https://api.spotify.com/v1/tracks/${id}`, { headers, timeout: 8000 });
            return [fmt(data)];
        }

        if (type === 'album') {
            const { data } = await axios.get(`https://api.spotify.com/v1/albums/${id}`, { headers, timeout: 8000 });
            const art    = data.images?.[0]?.url || null;
            const artist = (data.artists || []).map(a => a.name).join(', ');
            return (data.tracks?.items || []).slice(0, 50).map(t => ({
                title: `${t.name} ${artist}`,
                author: artist || null,
                durationStr: t.duration_ms ? formatDuration(t.duration_ms) : '?',
                artworkUrl: art,
            }));
        }

        if (type === 'playlist') {
            let items = [];
            let next = `https://api.spotify.com/v1/playlists/${id}/tracks?limit=100`;
            while (next && items.length < 100) {
                const { data } = await axios.get(next, { headers, timeout: 8000 });
                items = items.concat(data.items || []);
                next = data.next;
            }
            return items.filter(i => i.track).slice(0, 50).map(i => fmt(i.track));
        }
    } catch (e) {
        console.warn('[Lavalink] Spotify expand error:', e.message);
    }
    return null;
}

// ════════════════ IDLE AUTO-LEAVE ════════════════
// لو انتهت القائمة ولم يُطلب شيء جديد، يغادر البوت القناة الصوتية تلقائياً
// بدل أن يبقى معلقاً فيها إلى الأبد.
const IDLE_LEAVE_MS = 90_000;

function cancelIdleLeave(guildId) {
    const q = queues.get(guildId);
    if (q?._idleTimer) { clearTimeout(q._idleTimer); q._idleTimer = null; }
}

function scheduleIdleLeave(guildId) {
    const q = queues.get(guildId);
    if (!q || q._idleTimer) return;
    q._idleTimer = setTimeout(async () => {
        const cur = queues.get(guildId);
        if (!cur?.player || cur.tracks.length || cur.current) return; // وصل شيء جديد
        const ch = cur.textChannel;
        try { await global.shoukaku?.leaveVoiceChannel(guildId); } catch {}
        clearQueue(guildId);
        if (ch) ch.send('👋 خرجت من القناة الصوتية — القائمة فاضية.').catch(() => {});
    }, IDLE_LEAVE_MS);
}

// بحث ذكي — لا يفشل أبداً إلا إذا فشلت كل المصادر فعلاً:
//  1) نص   → ytsearch على كل الـ nodes ثم scsearch
//  2) رابط → تحليل مباشر، وإذا فشل ورابط يوتيوب: oEmbed للعنوان ثم ytsearch
//  3) جولة إعادة محاولة بعد مهلة قصيرة (تغطي flap/reconnect الـ node)
async function smartResolve(query) {
    const attempt = async () => {
        if (/^https?:\/\//i.test(query)) {
            // 1) تحليل مباشر للرابط (يعمل مع SoundCloud وغيره)
            const direct = await resolveWithFallback(query);
            if (direct) return direct;

            // 2) روابط يوتيوب: العنوان عبر oEmbed ثم البحث به —
            //    ويفضَّل النتيجة المطابقة لنفس معرّف الفيديو
            const ytId = extractYouTubeId(query);
            if (ytId) {
                const title = await fetchYouTubeTitle(ytId);
                if (title) {
                    const viaSearch = await resolveWithFallback(`ytsearch:${title}`);
                    if (viaSearch) {
                        const r = viaSearch.result;
                        if (r.loadType === 'search' && Array.isArray(r.data)) {
                            const exact = r.data.find(t => t.info?.identifier === ytId);
                            if (exact) return { result: { ...r, data: [exact] }, node: viaSearch.node };
                        }
                        return viaSearch;
                    }
                }
            }
            return null;
        }

        // بحث نصي — YouTube أولاً (أرشيف أوسع بكثير للأسماء والعربية) ثم SoundCloud
        for (const src of ['ytsearch', 'scsearch']) {
            const resolved = await resolveWithFallback(`${src}:${query}`);
            if (resolved) return resolved;
        }
        return null;
    };

    const first = await attempt();
    if (first) return first;

    // جولة إعادة محاولة — تغطي لحظة انقطاع الـ node وإعادة اتصاله
    await new Promise(r => setTimeout(r, 2000));
    if (!getConnectedNodes().length) await new Promise(r => setTimeout(r, 3500));
    console.warn('[Lavalink] smartResolve: first round failed, retrying once...');
    return await attempt();
}

// إعادة البحث عن الأغنية على node محدد للحصول على encoded جديد (يوتيوب أولاً)
async function resolveOnNode(node, identifier, title) {
    const queries = [
        `ytsearch:${title}`,
        `scsearch:${title}`,
    ];

    for (const searchQ of queries) {
        try {
            const result = await node.rest.resolve(searchQ);
            if (!result || result.loadType === 'empty' || result.loadType === 'error') continue;
            const track = result.loadType === 'track'
                ? result.data
                : result.loadType === 'search'
                    ? result.data[0]
                    : result.data?.tracks?.[0];
            if (track?.encoded) return track.encoded;
        } catch {}
    }
    return null;
}

// ════════════════ CONNECTION LAYER ════════════════

// الاتصال بالقناة الصوتية — يعيد استخدام الاتصال السليم أو ينظيف ويعيد الإنشاء.
// يقتل نهائياً خطأ "This guild already have an existing connection".
async function connectVoice(shoukaku, { guildId, channelId, shardId, nodeName }) {
    const existing = shoukaku.connections?.get?.(guildId);
    if (existing) {
        const alive = existing.state === CONN_STATE.CONNECTED || existing.state === CONN_STATE.CONNECTING;
        const player = shoukaku.players?.get?.(guildId);
        if (alive && player && existing.channelId === channelId) {
            console.log('[Lavalink] reusing existing voice connection on guild', guildId);
            return player; // اتصال سليم بنفس القناة → إعادة استخدام مباشرة
        }
        // قناة مختلفة أو اتصال ميت أو player مفقود → تنظيف كامل ثم إعادة انضمام
        console.log('[Lavalink] stale/mismatched connection on guild', guildId, '— reconnecting');
        await shoukaku.leaveVoiceChannel(guildId).catch(() => {});
    }
    return await shoukaku.joinVoiceChannel({
        guildId,
        channelId,
        shardId,
        node: nodeName || undefined,
        deaf: true,
    });
}

// تسلسل عمليات الانضمام لكل سيرفر — يمنع سباق طلبين /play متزامنين
function joinLocked(guildId, factory) {
    const prev = joinLocks.get(guildId) || Promise.resolve();
    const next = prev.then(factory, factory);
    joinLocks.set(guildId, next.catch(() => {}));
    return next;
}

// ربط أحداث اللاعب — آمن للاستدعاء المتكرر (مرة واحدة لكل player)
function attachPlayerEvents(q, guildId, player) {
    if (!player || player.__dorxEvents) return;
    player.__dorxEvents = true;

    player.on('end', () => {
        playNext(guildId).catch(() => {});
    });

    player.on('stuck', () => {
        playNext(guildId).catch(() => {});
    });

    player.on('exception', (data) => {
        console.error('[Lavalink] Player exception:', data?.exception?.message || data);
        // TrackEndEvent يتبعها تلقائياً فيقدّم القائمة (الـ debounce يمنع التقدم المزدوج)
        // شبكة أمان: لو ما وصلت end خلال 1.5 ثانية نقدّم يدوياً
        setTimeout(() => {
            const qq = queues.get(guildId);
            if (qq?.player && !qq.player.track && qq.current) {
                playNext(guildId, { force: true }).catch(() => {});
            }
        }, 1500);
    });

    player.on('closed', (reason) => {
        console.warn('[Lavalink] Websocket closed:', reason?.code, reason?.reason, 'remote:', reason?.byRemote);
        // إغلاق من طرف ديسكورد (طرد البوت/حذف الروم/رفض الصلاحية) → تنظيف كامل
        // حتى ما يرجع "already have an existing connection" في المحاولة التالية.
        // إغلاق من طرف الـ node → Shoukaku يعيد الاتصال/ينقل اللاعب بنفسه.
        const fatal = reason?.byRemote === false
            || [1000, 1006, 4004, 4014, 4015].includes(reason?.code);
        if (!fatal) return;
        (async () => {
            try { await global.shoukaku?.leaveVoiceChannel(guildId); } catch {}
            clearQueue(guildId);
        })();
    });
}

// ════════════════ PLAYBACK ════════════════

// تشغيل مقطع: المسار المخزن أولاً (سريع ومطابق) ثم إعادة البحث بالعنوان
async function playTrackOn(q, item) {
    if (item.track?.encoded) {
        try {
            await q.player.playTrack({ track: { encoded: item.track.encoded } });
            return true;
        } catch (e) {
            console.warn('[Lavalink] stored encoded failed:', e.message);
        }
    }

    const shoukaku = global.shoukaku;
    const candidates = [];
    const preferred = q.nodeName && shoukaku ? shoukaku.nodes.get(q.nodeName) : null;
    if (preferred && preferred.state === 1) candidates.push(preferred);
    for (const n of getConnectedNodes()) {
        if (!candidates.includes(n)) candidates.push(n);
    }

    for (const node of candidates) {
        const encoded = await resolveOnNode(node, item.identifier, item.title);
        if (!encoded) continue;
        try {
            await q.player.playTrack({ track: { encoded } });
            return true;
        } catch (e) {
            console.warn('[Lavalink] playTrack failed:', e.message);
        }
    }
    return false;
}

// تشغيل الأغنية التالية في القائمة
async function playNext(guildId, opts = {}) {
    const q = getQueue(guildId);

    // Lavalink يرسل TrackException + TrackEnd معاً عند فشل مقطع —
    // الـ debounce يمنع التقدم المزدوج (تخطي أغنية بالغلط)
    const now = Date.now();
    if (!opts.force && now - (q._lastAdvance || 0) < 400) return;
    q._lastAdvance = now;

    if (!q.player || !q.tracks.length) {
        q.current = null;
        if (q.player) scheduleIdleLeave(guildId); // القائمة خلصت → اخرج تلقائياً بعد فترة
        return;
    }

    const fromLoop = Boolean(q.loop) && Boolean(q.current);
    const item = fromLoop ? q.current : q.tracks.shift();
    if (!item) { q.current = null; return; }
    q.current = item;

    const ok = await playTrackOn(q, item);
    if (!ok) {
        console.error('[Lavalink] playNext: could not play', item.title);
        if (fromLoop) q.loop = false; // لا نعلق في حلقة على مقطع فاشل
        q.current = null;
        if (q.textChannel) {
            q.textChannel.send(`⚠️ فشل تشغيل **${item.title}** — أحاول الأغنية التالية...`).catch(() => {});
        }
        if (q.tracks.length) {
            return playNext(guildId, { force: true });
        }
        return;
    }

    // ضبط الصوت — Lavalink v4: 0-1000 حيث 100 = 100% (الافتراضي)
    // نرسل قيمتنا 0-100 مباشرة بنفس المقياس (كان ×10 → تشويش!)
    try {
        const vol = Math.round(q.volume ?? 100);
        if (typeof q.player.setGlobalVolume === 'function') {
            await q.player.setGlobalVolume(vol);
        } else if (typeof q.player.setVolume === 'function') {
            await q.player.setVolume(vol / 100);
        }
    } catch (volErr) {
        console.warn('[Lavalink] setVolume skipped:', volErr.message);
    }

    // تحديث لوحة التحكم إذا كانت موجودة
    try {
        const { updatePanelMessage } = require('../music');
        await updatePanelMessage(q, item);
    } catch {}
}

function formatDuration(ms) {
    if (!ms || ms === 0) return '?';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec.toString().padStart(2, '0')}`;
}

// ══════════════════════════════════════════════════════════════
//  الدوال المصدّرة
// ══════════════════════════════════════════════════════════════

async function playMusic(msg, query, userId) {
    const shoukaku = global.shoukaku;
    if (!shoukaku) return '❌ نظام الموسيقى غير متاح — جرب لاحقاً.';

    if (!getConnectedNodes().length) return '❌ لا يوجد سيرفر موسيقى متاح حالياً، حاول مرة أخرى.';

    // تحقق أن المستخدم في قناة صوتية
    // الأولوية: msg.member مباشرة (أدق مصدر) ثم البحث في الـ cache بـ userId
    let voiceChannel = msg.member?.voice?.channel || null;

    if (!voiceChannel && userId) {
        try {
            const member = msg.guild.members.cache.get(userId)
                || await msg.guild.members.fetch(userId).catch(() => null);
            voiceChannel = member?.voice?.channel || null;
        } catch {}
    }

    if (!voiceChannel) {
        return '❌ **أنت لست في قناة صوتية!** اضم نفسك لقناة صوتية أولاً ثم اطلب الأغنية مجدداً.';
    }

    const q = getQueue(msg.guild.id);
    q.textChannel = msg.channel;
    cancelIdleLeave(msg.guild.id);

    // ── 0. روابط Spotify → توسيع لقائمة أسماء (الأغلفة عبر API) ──
    //   المسار الأول يُشغَّل فوراً عبر البحث بالاسم، والبقية تنضم للقائمة
    //   وتُحل عند دورها — نفس سلوك قوائم التشغيل.
    let spotifyExtras = [];
    let searchQuery  = query;
    const isSpotifyLink = /spotify\.com\/(track|album|playlist)\//.test(query);
    if (isSpotifyLink) {
        const items = await expandSpotifyUrl(query);
        if (!items || !items.length) {
            return '❌ تعذر قراءة رابط Spotify — تأكد من ضبط SPOTIFY_CLIENT_ID و SPOTIFY_CLIENT_SECRET أو استخدم اسم الأغنية مباشرة.';
        }
        searchQuery  = items[0].title;
        spotifyExtras = items.slice(1);
    }

    // ── 1. بحث ذكي (YouTube أولاً ثم SoundCloud — وللروابط oEmbed fallback) ──
    const resolved = await smartResolve(searchQuery);
    if (!resolved) {
        return '❌ ما لقيت نتائج لهذا البحث على YouTube و SoundCloud. جرب اسم ثاني أو أعد المحاولة بعد لحظات.';
    }
    const result = resolved.result;
    const workingNodeName = resolved.node.name;

    // ── 2. الاتصال بالقناة — إعادة استخدام أو إعادة إنشاء، بدون أي "already existing" ──
    try {
        const player = await joinLocked(msg.guild.id, () =>
            connectVoice(shoukaku, {
                guildId: msg.guild.id,
                channelId: voiceChannel.id,
                shardId: msg.guild.shardId || 0,
                nodeName: workingNodeName,
            })
        );
        if (!player) throw new Error('player is null');
        q.player = player;
        q.nodeName = player.node?.name || workingNodeName;
        attachPlayerEvents(q, msg.guild.id, player);
    } catch (err) {
        console.error('[Lavalink] connectVoice error:', err.message);
        return `❌ تعذر الانضمام للقناة الصوتية: ${err.message}`;
    }

    let tracksToAdd = [];

    const requesterName = msg.author?.username || msg.member?.displayName || 'مجهول';

    if (result.loadType === 'playlist') {
        tracksToAdd = result.data.tracks.map(t => ({
            track:      t,
            identifier: t.info?.identifier || null,
            title:      t.info.title,
            author:     t.info?.author     || null,
            duration:   t.info.length,
            durationStr: formatDuration(t.info.length),
            artworkUrl: t.info?.artworkUrl || null,
            requester:  requesterName,
        }));
        msg.channel.send(`🎶 تمت إضافة **${tracksToAdd.length}** أغنية من قائمة التشغيل!`).catch(() => {});
    } else {
        const track = result.loadType === 'search'
            ? result.data[0]
            : result.data;
        if (!track) return '❌ ما لقيت الأغنية.';
        tracksToAdd = [{
            track:      track,
            identifier: track.info?.identifier || null,
            title:      track.info.title,
            author:     track.info?.author     || null,
            duration:   track.info.length,
            durationStr: formatDuration(track.info.length),
            artworkUrl: track.info?.artworkUrl || null,
            requester:  requesterName,
        }];
    }

    q.tracks.push(...tracksToAdd);

    // بقايا رابط Spotify (ألبوم/قائمة تشغيل) — تنضم بعناوينها فقط وتُحل عند دورها
    if (spotifyExtras.length) {
        q.tracks.push(...spotifyExtras.map(t => ({
            track:      null,
            identifier: null,
            title:      t.title,
            author:     t.author || null,
            duration:   0,
            durationStr: t.durationStr || '?',
            artworkUrl: t.artworkUrl || null,
            requester:  requesterName,
        })));
    }

    if (!q.current) {
        await playNext(msg.guild.id, { force: true });
        const total = tracksToAdd.length + spotifyExtras.length;
        const head  = total > 1 ? ` (${total} أغنية)` : '';
        return `🎵 **يُشغَّل الآن:** ${tracksToAdd[0].title} في **${voiceChannel.name}** 🔊${head}`;
    } else {
        return `✅ تمت إضافة **${tracksToAdd[0].title}** إلى القائمة (المركز ${q.tracks.length})`;
    }
}

async function stopMusic(guildId) {
    const shoukaku = global.shoukaku;
    const q = queues.get(guildId);
    if (!q?.player && !shoukaku?.connections?.get?.(guildId)) {
        return '❌ البوت غير موجود في قناة صوتية.';
    }
    if (q) {
        q.tracks = [];
        q.current = null;
        q.loop = false;
    }
    try { await q?.player?.stopTrack(); } catch {}
    try { await shoukaku.leaveVoiceChannel(guildId); } catch {}
    clearQueue(guildId);
    return '⏹️ تم إيقاف الموسيقى ومسح القائمة.';
}

async function skipTrack(guildId) {
    const q = queues.get(guildId);
    if (!q?.player) return '❌ لا توجد موسيقى تُشغَّل.';
    const skipped = q.current?.title || 'الأغنية الحالية';
    await q.player.stopTrack().catch(() => {});
    return `⏭️ تم تخطي **${skipped}**.`;
}

async function pauseMusic(guildId) {
    const q = queues.get(guildId);
    if (!q?.player) return '❌ لا تعزف أي موسيقى.';
    await q.player.setPaused(true);
    return '⏸️ تم إيقاف الموسيقى مؤقتاً.';
}

async function resumeMusic(guildId) {
    const q = queues.get(guildId);
    if (!q?.player) return '❌ لا تعزف أي موسيقى.';
    await q.player.setPaused(false);
    return '▶️ تم استئناف الموسيقى.';
}

function showQueue(guildId) {
    const q = queues.get(guildId);
    if (!q?.current && (!q?.tracks || q.tracks.length === 0)) {
        return '📋 القائمة فارغة — ما في شيء يُشغَّل.';
    }
    const lines = [];
    if (q.current) lines.push(`▶️ **الآن:** ${q.current.title}`);
    if (q.tracks.length) {
        lines.push(`\n📋 **القائمة (${q.tracks.length} أغنية):**`);
        q.tracks.slice(0, 10).forEach((t, i) => {
            lines.push(`\`${i + 1}.\` ${t.title} — ${t.requester}`);
        });
        if (q.tracks.length > 10) lines.push(`...و ${q.tracks.length - 10} أغنية أخرى`);
    }
    return lines.join('\n');
}

async function setVolume(guildId, volume) {
    const q = queues.get(guildId);
    if (!q?.player) return '❌ لا تعزف أي موسيقى.';
    const vol = Math.min(100, Math.max(0, parseInt(volume) || 100));
    q.volume = vol;
    try {
        // Lavalink v4: 0-1000 حيث 100 = 100% — نرسل القيمة مباشرة بنفس المقياس
        // (القديم كان ×10 → 1000 أي أقصى تشويش!)
        if (typeof q.player.setGlobalVolume === 'function') {
            await q.player.setGlobalVolume(vol);
        } else if (typeof q.player.setVolume === 'function') {
            await q.player.setVolume(vol / 100);
        }
    } catch (e) {
        console.warn('[Lavalink] setVolume error:', e.message);
    }
    return `🔊 تم ضبط الصوت على ${vol}%.`;
}

function toggleLoop(guildId) {
    const q = getQueue(guildId);
    q.loop = !q.loop;
    return q.loop ? '🔁 تم تفعيل التكرار.' : '➡️ تم إلغاء التكرار.';
}

async function joinVoice(msg, channelId, userId) {
    const shoukaku = global.shoukaku;
    if (!shoukaku) return '❌ نظام الموسيقى غير متاح.';
    if (!getConnectedNodes().length) return '❌ لا يوجد سيرفر موسيقى متاح.';

    let voiceChannel = null;
    if (channelId) {
        voiceChannel = msg.guild.channels.cache.get(channelId);
    } else {
        const targetId = userId || msg.author?.id;
        const member = msg.guild.members.cache.get(targetId)
            || await msg.guild.members.fetch(targetId).catch(() => null);
        voiceChannel = member?.voice?.channel;
    }

    if (!voiceChannel) return '❌ لا توجد قناة صوتية. تأكد أنك في قناة صوتية أو حدد قناة.';

    try {
        const player = await joinLocked(msg.guild.id, () =>
            connectVoice(shoukaku, {
                guildId: msg.guild.id,
                channelId: voiceChannel.id,
                shardId: msg.guild.shardId || 0,
                nodeName: null,
            })
        );
        const q = getQueue(msg.guild.id);
        q.player = player;
        q.nodeName = player?.node?.name || q.nodeName;
        q.textChannel = msg.channel;
        attachPlayerEvents(q, msg.guild.id, player);
        return `🔊 انضممت إلى **${voiceChannel.name}**!`;
    } catch (err) {
        console.error('[Lavalink] joinVoice error:', err.message);
        return `❌ تعذر الانضمام: ${err.message}`;
    }
}

async function leaveVoice(guildId) {
    const shoukaku = global.shoukaku;
    if (!shoukaku) return '❌ نظام الموسيقى غير متاح.';
    const q = queues.get(guildId);
    if (q?.player) {
        try { await q.player.stopTrack(); } catch {}
        try { await shoukaku.leaveVoiceChannel(guildId); } catch {}
        clearQueue(guildId);
    } else {
        try { await shoukaku.leaveVoiceChannel(guildId); } catch {}
    }
    return '👋 غادرت القناة الصوتية.';
}

module.exports = {
    initLavalink,
    playMusic,
    stopMusic,
    skipTrack,
    pauseMusic,
    resumeMusic,
    showQueue,
    setVolume,
    toggleLoop,
    joinVoice,
    leaveVoice,
    getReadyNode,
    getQueue,
    queues,
    musicQueues: queues,
};
