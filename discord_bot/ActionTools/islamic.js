'use strict';
// ─── Islamic System ActionTool (Adan / Adkar / Quran) ────────────────────────
// Reads the "islamic_settings" json document the dashboard writes and:
//   • posts Adan notifications at the computed prayer times (aladhan API,
//     cached per guild/day) — optionally pinging per-prayer roles and
//     including the Qibla direction (pure great-circle math);
//   • auto-posts morning/evening Adkar at the configured times;
//   • posts an "Ayah of the day" (alquran.cloud) at the configured time;
//   • re-reads config instantly on ISLAMIC_UPDATE (IPC) so dashboard edits
//     apply without a restart.

const { EmbedBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder } = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeIslamicConfig, PRAYER_IDS_NOTIFICATION } = require('../../shared/config/islamic-defaults');

const PRAYER_AR = {
    fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
};
const PRAYER_EMOJI = { fajr: '🌅', dhuhr: '☀️', asr: '🌇', maghrib: '🌆', isha: '🌙' };
// aladhan timings keys
const ALADHAN_KEY = {
    fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
};

const ADKAR_MORNING = [
    'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ',
    'اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا وَبِكَ نَمُوتُ وَإِلَيْكَ النُّشُورُ',
    'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)',
    'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ (10 مرات)',
    'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا (3 مرات)',
];
const ADKAR_EVENING = [
    'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ',
    'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (3 مرات)',
    'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ',
    'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة)',
];

// ─── State ───────────────────────────────────────────────────────────────────
const configCache = new Map();          // guildId → { cfg, at }
const CFG_TTL = 10_000;

// prayer times cache: `${guildId}:${lat},${lng}:${method}:${tz}:${yyyymmdd}` → timings map
const timingsCache = new Map();
// dedupe: `${guildId}:${kind}:${key}:${yyyymmdd}:${HH:MM}` → true
const sentToday = new Map();
let clientRef = null;

async function loadConfig(guildId, { force = false } = {}) {
    const hit = configCache.get(guildId);
    if (!force && hit && Date.now() - hit.at < CFG_TTL) return hit.cfg;
    let cfg = mergeIslamicConfig({});
    try {
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault('islamic_settings', guildId, {});
        cfg = mergeIslamicConfig(stored);
    } catch (e) {
        console.error('[Islamic] config load failed:', e.message);
    }
    configCache.set(guildId, { cfg, at: Date.now() });
    return cfg;
}

function invalidate(guildId) {
    configCache.delete(guildId);
    console.log(`[Islamic] cache invalidated for guild ${guildId}`);
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function nowHM(tz) {
    try {
        const fmt = new Intl.DateTimeFormat('en-GB', {
            hour: '2-digit', minute: '2-digit', hour12: false,
            timeZone: tz || undefined,
        });
        return fmt.format(new Date());
    } catch {
        const d = new Date();
        return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
}

function todayKey(tz) {
    try {
        const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined });
        return fmt.format(new Date()); // yyyy-mm-dd
    } catch {
        return new Date().toISOString().slice(0, 10);
    }
}

function alreadySent(key) {
    if (sentToday.has(key)) return true;
    sentToday.set(key, true);
    // Opportunistic cleanup — keys carry the date, so old ones can go.
    if (sentToday.size > 5000) {
        const today = todayKey();
        for (const k of sentToday.keys()) if (!k.includes(today)) sentToday.delete(k);
    }
    return false;
}

/** Qibla bearing (degrees from true north) via great-circle formula. */
function qiblaBearing(lat, lng) {
    const KAABA = { lat: 21.4224779, lng: 39.8251832 };
    const toRad = (d) => (d * Math.PI) / 180;
    const dLng = toRad(KAABA.lng - lng);
    const y = Math.sin(dLng);
    const x = Math.cos(toRad(lat)) * Math.tan(toRad(KAABA.lat)) - Math.sin(toRad(lat)) * Math.cos(dLng);
    const brng = (Math.atan2(y, x) * 180) / Math.PI;
    return (brng + 360) % 360;
}

async function fetchTimings(guildId, cfg) {
    const { adan } = cfg;
    const day = todayKey(adan.timezone);
    const key = `${guildId}:${adan.lat.toFixed(3)},${adan.lng.toFixed(3)}:${adan.method}:${adan.timezone}:${day}`;
    const hit = timingsCache.get(key);
    if (hit) return hit;
    const url = `https://api.aladhan.com/v1/timings/${day}?latitude=${adan.lat}&longitude=${adan.lng}&method=${encodeURIComponent(adan.method)}` +
        (adan.timezone ? `&timezonestring=${encodeURIComponent(adan.timezone)}` : '');
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) throw new Error(`aladhan HTTP ${res.status}`);
    const json = await res.json();
    const timings = json?.data?.timings;
    if (!timings) throw new Error('aladhan: no timings');
    timingsCache.set(key, timings);
    // keep the cache small
    if (timingsCache.size > 500) {
        const today = todayKey();
        for (const k of timingsCache.keys()) if (!k.includes(today)) timingsCache.delete(k);
    }
    return timings;
}

function cleanTime(t) {
    // "04:12 (EET)" → "04:12"
    return String(t || '').split(' ')[0].trim();
}

async function sendAdan(guild, cfg, prayerId, timeStr) {
    const { adan } = cfg;
    // notificationMode: 'none' = no Discord notification at all
    if (adan.notificationMode === 'none') return;
    const channel = guild.channels.cache.get(adan.channelId);
    if (!channel?.isTextBased()) return;
    // Role mention only when notificationMode === 'with_roles'
    const roleId = adan.notificationMode === 'with_roles' ? (adan.prayerRoleIds?.[prayerId] || '') : '';
    const mention = roleId ? `<@&${roleId}> ` : '';
    const embed = new EmbedBuilder()
        .setColor(0x10b981)
        .setTitle(`${PRAYER_EMOJI[prayerId]} حان الآن وقت صلاة ${PRAYER_AR[prayerId]}`)
        .setDescription(`${mention}**${timeStr}** — ${guild.name}\nحَيَّ عَلى الصَّلاة، حَيَّ عَلى الفَلاح`)
        .setFooter({ text: `حسب موقع: ${adan.city || adan.cityName || `${adan.lat.toFixed(2)}, ${adan.lng.toFixed(2)}`}` })
        .setTimestamp();
    if (adan.qiblaDirection) {
        embed.addFields({ name: '🧭 اتجاه القبلة', value: `${qiblaBearing(adan.lat, adan.lng).toFixed(0)}° من الشمال`, inline: true });
    }
    try {
        await channel.send({ content: mention || undefined, embeds: [embed] });
    } catch (e) {
        console.error(`[Islamic] adan send failed (${guild.id}):`, e.message);
    }
}

async function sendJumuah(guild, cfg) {
    const { adan } = cfg;
    const channel = guild.channels.cache.get(adan.channelId);
    if (!channel?.isTextBased()) return;
    const embed = new EmbedBuilder()
        .setColor(0x10b981)
        .setTitle('🕌 تذكير بصلاة الجمعة')
        .setDescription('لا تنسوا القراءة على سورة الكهف والتبكير للصلاة.\n«إِنَّ اللَّهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ»')
        .setTimestamp();
    await channel.send({ embeds: [embed] }).catch(() => {});
}

async function postAdkar(guild, cfg, kind) {
    const { adkar } = cfg;
    const channelId = kind === 'morning' ? adkar.morningChannelId : adkar.eveningChannelId;
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isTextBased()) return;
    const list = kind === 'morning' ? ADKAR_MORNING : ADKAR_EVENING;
    const custom = (adkar.customAdkar || [])
        .filter((c) => (kind === 'morning' ? c.category === 'protection' || c.category === 'praise' : c.category === 'forgiveness' || c.category === 'gratitude'))
        .map((c) => `${c.text}${c.repeat > 1 ? ` (${c.repeat} مرات)` : ''}`);
    const items = adkar.customAdkar?.length ? [...list, ...custom] : list;
    const title = kind === 'morning' ? '🌤️ أذكار الصباح' : '🌙 أذكار المساء';

    const container = new ContainerBuilder()
        .setAccentColor(0x10b981)
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
        .addSeparatorComponents((s) => s.setSpacing(1));
    // Chunk — a text display is capped at 4000 chars, container messages at ~3500.
    let buf = '';
    const chunks = [];
    for (const item of items) {
        if ((buf + item).length > 1800) { chunks.push(buf); buf = ''; }
        buf += `${item}\n\n`;
    }
    if (buf.trim()) chunks.push(buf);
    for (const chunk of chunks.slice(0, 4)) {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(chunk.trim()));
    }
    try {
        await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
    } catch (e) {
        console.error(`[Islamic] adkar send failed (${guild.id}):`, e.message);
    }
}

async function postAyahOfDay(guild, cfg) {
    const { quran } = cfg;
    const channel = guild.channels.cache.get(quran.channelId);
    if (!channel?.isTextBased()) return;
    try {
        // Fetch a random ayah (Uthmani text)
        const ayahNum = 1 + Math.floor(Math.random() * 6236);
        const res = await fetch('https://api.alquran.cloud/v1/ayah/' + ayahNum + '/quran-uthmani', { signal: AbortSignal.timeout(10_000) });
        const json = await res.json();
        const ayah = json?.data;
        if (!ayah) return;

        // Build a reliable audio URL using everyayah.com (open CDN, no auth)
        // Format: https://everyayah.com/data/<reciter_folder>/<surah3digit><ayah3digit>.mp3
        const surahPadded = String(ayah.surah?.number || 1).padStart(3, '0');
        const ayahPadded = String(ayah.numberInSurah || 1).padStart(3, '0');
        const reciterFolder = _getEveryayahFolder(quran.reciter);
        const audioUrl = `https://everyayah.com/data/${reciterFolder}/${surahPadded}${ayahPadded}.mp3`;

        // Use Components V2: Container + text display + separator + audio section
        const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

        // Try Components V2 first (modern rich layout)
        const container = new ContainerBuilder()
            .setAccentColor(0x10b981)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## 📖 آية اليوم\n\n**﴿ ' + ayah.text + ' ﴾**')
            )
            .addSeparatorComponents((s) => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `— سورة **${ayah.surah?.name || ''}** · الآية **${ayah.numberInSurah}**\n` +
                    (quran.showTranslation ? '' : '') +
                    `\n[🔊 استمع للآية](${audioUrl})`
                )
            );

        try {
            await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
        } catch (v2err) {
            // Fallback to classic embed if v2 fails
            const embed = new EmbedBuilder()
                .setColor(0x10b981)
                .setTitle('📖 آية اليوم')
                .setDescription('**﴿ ' + ayah.text + ' ﴾**\n\n— سورة ' + (ayah.surah?.name || '') + ' · الآية ' + ayah.numberInSurah)
                .addFields([{ name: '🔊 استمع للآية', value: `[اضغط للاستماع](${audioUrl})` }])
                .setTimestamp();
            await channel.send({ embeds: [embed] });
        }
    } catch (e) {
        console.error(`[Islamic] ayah-of-day failed (${guild.id}):`, e.message);
    }
}

/** Map reciter ID (quran.com) to everyayah.com folder name */
function _getEveryayahFolder(reciterId) {
    const MAP = {
        '7': 'Alafasy_128kbps',       // Mishary Alafasy
        '1': 'AbdulSamad_128kbps_withbismillah',
        '2': 'Husary_128kbps',
        '3': 'Minshawi_128kbps_mujawwad',
        '4': 'Minshawy_Murattal_128kbps',
        '5': 'Mohammad_al_Tablaway_128kbps',
        '6': 'Maher_AlMuaiqly_128kbps',
        '9': 'Ghamadi_40kbps',
        '12': 'Muhammad_Jibreel_128kbps',
        '13': 'Hudhaify_128kbps',
    };
    return MAP[String(reciterId)] || 'Alafasy_128kbps';
}


// ─── Ticker ──────────────────────────────────────────────────────────────────
async function tick() {
    if (!clientRef?.guilds) return;
    try {
        const guilds = [...clientRef.guilds.cache.values()];
        for (const guild of guilds) {
            const cfg = await loadConfig(guild.id);
            const { adan, adkar, quran } = cfg;
            const day = todayKey(adan.timezone);
            const hm = nowHM(adan.timezone);

            // ── Adan ──
            if (adan.enabled && adan.channelId && adan.lat && adan.lng) {
                // Skip if notificationMode is 'none'
                if (adan.notificationMode !== 'none') {
                try {
                    const timings = await fetchTimings(guild.id, cfg);
                    for (const prayerId of (PRAYER_IDS_NOTIFICATION || Object.keys(PRAYER_AR))) {
                        // Use manualOverride if set, otherwise use API time
                        const apiTime = cleanTime(timings[ALADHAN_KEY[prayerId]]);
                        const t = (adan.manualOverrides?.[prayerId]) || apiTime;
                        if (t && t === hm && !alreadySent(`adan:${guild.id}:${prayerId}:${day}:${t}`)) {
                            await sendAdan(guild, cfg, prayerId, t);
                        }
                    }
                    // Jumu'ah reminder — Friday ~ Duhr time
                    if (adan.jumuahReminder) {
                        const friday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: adan.timezone || undefined }).format(new Date()) === 'Fri';
                        const duhrOverride = adan.manualOverrides?.dhuhr;
                        const duhr = duhrOverride || cleanTime(timings.Dhuhr);
                        if (friday && duhr === hm && !alreadySent(`jumuah:${guild.id}:${day}`)) {
                            await sendJumuah(guild, cfg);
                        }
                    }
                } catch (e) {
                    console.error(`[Islamic] adan tick failed (${guild.id}):`, e.message);
                }
                } // end notificationMode check
            }

            // ── Adkar auto-post ──
            if (adkar.autoPostEnabled) {
                if (adkar.includeMorning && adkar.morningChannelId && adkar.morningTime === hm &&
                    !alreadySent(`adkar:m:${guild.id}:${day}`)) {
                    await postAdkar(guild, cfg, 'morning');
                }
                if (adkar.includeEvening && adkar.eveningChannelId && adkar.eveningTime === hm &&
                    !alreadySent(`adkar:e:${guild.id}:${day}`)) {
                    await postAdkar(guild, cfg, 'evening');
                }
            }

            // ── Quran ayah of the day ──
            if (quran.ayahOfDayEnabled && quran.channelId && quran.postTime === hm &&
                !alreadySent(`ayah:${guild.id}:${day}`)) {
                await postAyahOfDay(guild, cfg);
            }
        }
    } catch (e) {
        console.error('[Islamic] tick error:', e.message);
    }
}

// ─── Bootstrap ───────────────────────────────────────────────────────────────
function startIslamic(client) {
    clientRef = client;
    // every 20s — prayer times are minute-precision; dedupe prevents repeats
    setInterval(tick, 20_000);
    // fire once shortly after boot so reloads pick up quickly
    setTimeout(tick, 15_000);
    console.log('[Islamic] Adan/Adkar/Quran scheduler started');
}

module.exports = { startIslamic, invalidate };
