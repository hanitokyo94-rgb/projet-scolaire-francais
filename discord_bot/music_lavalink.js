/**
 * ═══════════════════════════════════════════════════════════════
 *  LAVALINK MUSIC SYSTEM — نظام الموسيقى عبر Lavalink
 *  يستخدم Shoukaku للتواصل مع Lavalink v4
 * ═══════════════════════════════════════════════════════════════
 */

const { Shoukaku, Connectors } = require('shoukaku');

const LAVALINK_NODES = [
    { name: 'ktai',      url: 'node-1.ktai.pro:25571',               auth: process.env.LAVALINK_PASSWORD_1 || 'youshallnotpass', secure: false },
    { name: 'jirayu',    url: 'lavalink.jirayu.net:443',             auth: process.env.LAVALINK_PASSWORD_1 || 'youshallnotpass', secure: true },
    { name: 'serenetia', url: 'lavalinkv4-id.serenetia.com:443',     auth: process.env.LAVALINK_PASSWORD_2 || 'BatuManaBisa',    secure: true },
];

const SHOUKAKU_OPTIONS = {
    moveOnDisconnect: true,
    resumeTimeout: 30,
    reconnectTries: 3,
    restTimeout: 10000,
};

// قائمة التشغيل لكل سيرفر
const queues = new Map();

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

// بحث في كل الـ nodes حتى تجد نتيجة غير فارغة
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

// إعادة البحث عن الأغنية على node محدد للحصول على encoded جديد
async function resolveOnNode(node, identifier, title) {
    // نجرب SoundCloud أولاً ثم يوتيوب fallback
    const queries = [
        `scsearch:${title}`,
        `ytsearch:${title}`,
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

// تشغيل الأغنية التالية في القائمة
async function playNext(guildId) {
    const q = getQueue(guildId);
    if (!q.player || !q.tracks.length) {
        q.current = null;
        return;
    }

    const item = q.loop ? q.current : q.tracks.shift();
    if (!item) { q.current = null; return; }
    q.current = item;

    try {
        // إعادة البحث دائماً على الـ node المخزّن للقائمة أو أي node يعمل
        const shoukakuInstance = global.shoukaku;
        let encodedTrack = null;

        // جرب الـ node المخصص للقائمة أولاً
        const preferredNode = q.nodeName && shoukakuInstance
            ? shoukakuInstance.nodes.get(q.nodeName)
            : null;

        if (preferredNode && preferredNode.state === 1) {
            encodedTrack = await resolveOnNode(preferredNode, item.identifier, item.title);
        }

        // إذا فشل، جرب باقي الـ nodes
        if (!encodedTrack) {
            const nodes = getConnectedNodes();
            for (const node of nodes) {
                encodedTrack = await resolveOnNode(node, item.identifier, item.title);
                if (encodedTrack) break;
            }
        }

        if (!encodedTrack) {
            console.error('[Lavalink] playNext: no encoded track found for', item.title);
            if (q.textChannel) {
                q.textChannel.send(`⚠️ فشل تشغيل **${item.title}** — أحاول الأغنية التالية...`).catch(() => {});
            }
            return await playNext(guildId);
        }

        await q.player.playTrack({ track: { encoded: encodedTrack } });

        // ضبط الصوت — Lavalink: 0-1000 حيث 100 = 100% (الافتراضي)
        try {
            const vol = Math.round(q.volume); // q.volume is 0-100, maps directly to Lavalink 0-100
            if (typeof q.player.setGlobalVolume === 'function') {
                q.player.setGlobalVolume(vol);
            } else if (typeof q.player.setVolume === 'function') {
                q.player.setVolume(vol / 100);
            }
        } catch (volErr) {
            console.warn('[Lavalink] setVolume skipped:', volErr.message);
        }

        // تحديث لوحة التحكم إذا كانت موجودة
        try {
            const { updatePanelMessage } = require('./music_panel');
            await updatePanelMessage(q, item);
        } catch {}

    } catch (err) {
        console.error('[Lavalink] playNext error:', err.message);

        // إذا q.current ما زال مضبوطاً يعني الأغنية انطلقت وهذا خطأ جانبي — لا نكمل
        if (q.current && q.current.title === item.title) {
            console.warn('[Lavalink] Track is playing, ignoring non-fatal error.');
            return;
        }

        // خطأ حقيقي — جرب الأغنية التالية
        if (q.tracks.length > 0 && q.textChannel) {
            q.textChannel.send(`⚠️ فشل تشغيل **${item.title}** — أحاول الأغنية التالية...`).catch(() => {});
        }
        if (q.tracks.length > 0) {
            await playNext(guildId);
        } else {
            q.current = null;
        }
    }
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

    // ── 1. البحث أولاً لمعرفة أي node يعمل ──
    // نستخدم SoundCloud لأنه أكثر استقراراً على الـ nodes العامة
    const searchQuery = query.startsWith('http') ? query : `scsearch:${query}`;
    const resolved = await resolveWithFallback(searchQuery);
    if (!resolved) {
        return '❌ ما لقيت نتائج لهذا البحث. جرب اسماً آخر أو رابط يوتيوب مباشر.';
    }
    const result = resolved.result;
    const workingNodeName = resolved.node.name;

    // ── 2. إنشاء الـ Player على نفس الـ node الذي نجح في البحث ──
    try {
        if (!q.player || q.player.connection?.state?.status === 'disconnected') {
            q.player = await shoukaku.joinVoiceChannel({
                guildId: msg.guild.id,
                channelId: voiceChannel.id,
                shardId: msg.guild.shardId || 0,
                node: workingNodeName,
            });
            q.nodeName = workingNodeName;

            q.player.on('end', () => {
                playNext(msg.guild.id).catch(() => {});
            });

            q.player.on('stuck', () => {
                playNext(msg.guild.id).catch(() => {});
            });

            q.player.on('exception', (data) => {
                console.error('[Lavalink] Player exception:', data);
                if (q.textChannel) {
                    q.textChannel.send(`⚠️ خطأ في التشغيل: ${data?.exception?.message || 'غير معروف'}`).catch(() => {});
                }
                playNext(msg.guild.id).catch(() => {});
            });

            q.player.on('closed', () => {
                clearQueue(msg.guild.id);
            });
        }
    } catch (err) {
        console.error('[Lavalink] joinVoiceChannel error:', err.message);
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

    if (!q.current) {
        await playNext(msg.guild.id);
        return `🎵 **يُشغَّل الآن:** ${tracksToAdd[0].title} في **${voiceChannel.name}** 🔊`;
    } else {
        return `✅ تمت إضافة **${tracksToAdd[0].title}** إلى القائمة (المركز ${q.tracks.length})`;
    }
}

async function stopMusic(guildId) {
    const shoukaku = global.shoukaku;
    const q = queues.get(guildId);
    if (!q?.player) return '❌ البوت غير موجود في قناة صوتية.';
    q.tracks = [];
    q.current = null;
    q.loop = false;
    try {
        await q.player.stopTrack();
        await shoukaku.leaveVoiceChannel(guildId);
    } catch {}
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
        if (typeof q.player.setGlobalVolume === 'function') {
            await q.player.setGlobalVolume(Math.round((vol / 100) * 1000));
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
        const q = getQueue(msg.guild.id);
        q.player = await shoukaku.joinVoiceChannel({
            guildId: msg.guild.id,
            channelId: voiceChannel.id,
            shardId: msg.guild.shardId || 0,
        });
        q.textChannel = msg.channel;
        return `🔊 انضممت إلى **${voiceChannel.name}**!`;
    } catch (err) {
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
};
