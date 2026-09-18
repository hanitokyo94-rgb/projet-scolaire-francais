/**
 * ══════════════════════════════════════════════════
 *  Welcome System — ActionTool
 *  نظام الترحيب الكامل مع توليد صور + Greet
 * ══════════════════════════════════════════════════
 */

const fs   = require('fs');
const path = require('path');
const {
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    MessageFlags
} = require('discord.js');

const { getRepos } = require('../services/db');
const { buildComponentsV2Payload } = require('./components-v2-renderer');
const IMAGE_DIR    = path.join(global.PROJECT_ROOT || path.join(__dirname, '..', '..'), 'uploads', 'welcome');

/**
 * Build a Discord send-payload from a stored Components V2 tree.
 * Legacy `[user]` / `[server]` bracket placeholders are substituted at the
 * tree level; `{key}` placeholders go through the renderer's vars.
 */
function v2Payload(tree, member, vars = {}) {
    let message = tree;
    if (member) {
        const json = JSON.stringify(tree)
            .replace(/\[user\]/g, `<@${member.user.id}>`)
            .replace(/\[server\]/g, member.guild.name);
        message = JSON.parse(json);
    }
    return buildComponentsV2Payload(message, vars);
}

// Ensure directories exist
if (!fs.existsSync(IMAGE_DIR)) fs.mkdirSync(IMAGE_DIR, { recursive: true });

// ─── Storage helpers ───────────────────────────────────────────
async function loadAll() {
    const repos = getRepos();
    const rows = await repos.welcomeRepo.getAll();
    return Object.fromEntries(Object.entries(rows || {}).map(([guildId, value]) => [guildId, value?.config || value]));
}

async function saveAll(data) {
    const repos = getRepos();
    await Promise.all(Object.entries(data || {}).map(([guildId, config]) => repos.welcomeRepo.save(guildId, config)));
}

async function getGuildSettings(guildId) {
    const repos = getRepos();
    const value = await repos.welcomeRepo.getByGuildId(guildId);
    return value?.config || value || null;
}

// ─── Image generation using canvas ─────────────────────────────
let canvas;
try { canvas = require('canvas'); } catch { canvas = null; }

async function generateWelcomeImage(member, cfg) {
    if (!canvas) return null;
    const { createCanvas, loadImage } = canvas;

    // Load background first to detect its dimensions
    let bgImage = null;
    if (cfg.backgroundPath) {
        try {
            let bgSrc;
            if (cfg.backgroundPath.startsWith('http')) {
                bgSrc = cfg.backgroundPath;
            } else {
                const localPath = path.join(global.PROJECT_ROOT || path.join(__dirname, '..', '..'), 'uploads', 'welcome', path.basename(cfg.backgroundPath));
                bgSrc = fs.existsSync(localPath) ? localPath : null;
            }
            if (bgSrc) bgImage = await loadImage(bgSrc);
        } catch {}
    }

    const W = bgImage ? bgImage.naturalWidth || bgImage.width || 700 : 700;
    const H = bgImage ? bgImage.naturalHeight || bgImage.height || 300 : 300;
    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    if (bgImage) {
        ctx.drawImage(bgImage, 0, 0, W, H);
    } else {
        drawDefaultBg(ctx, W, H);
    }

    // Semi-transparent overlay
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);

    // Avatar position (percentage → pixel)
    const avatarPx = {
        x: Math.round((cfg.avatarPos?.x ?? 50) / 100 * W),
        y: Math.round((cfg.avatarPos?.y ?? 30) / 100 * H),
    };
    const namePx = {
        x: Math.round((cfg.namePos?.x ?? 50) / 100 * W),
        y: Math.round((cfg.namePos?.y ?? 63) / 100 * H),
    };
    const textPx = {
        x: Math.round((cfg.textPos?.x ?? 50) / 100 * W),
        y: Math.round((cfg.textPos?.y ?? 78) / 100 * H),
    };

    // Avatar — circle or square based on setting
    const RADIUS = Math.round((cfg.avatarSize || 80) / 2);
    const isSquare = cfg.avatarShape === 'square';
    const cornerR = isSquare ? Math.round(RADIUS * 0.25) : RADIUS;

    try {
        const avatarURL = member.user.displayAvatarURL({ extension: 'png', size: 256 });
        const avatar = await loadImage(avatarURL);
        ctx.save();
        ctx.beginPath();
        if (isSquare) {
            const x = avatarPx.x - RADIUS, y = avatarPx.y - RADIUS, s = RADIUS * 2;
            ctx.moveTo(x + cornerR, y);
            ctx.lineTo(x + s - cornerR, y);
            ctx.quadraticCurveTo(x + s, y, x + s, y + cornerR);
            ctx.lineTo(x + s, y + s - cornerR);
            ctx.quadraticCurveTo(x + s, y + s, x + s - cornerR, y + s);
            ctx.lineTo(x + cornerR, y + s);
            ctx.quadraticCurveTo(x, y + s, x, y + s - cornerR);
            ctx.lineTo(x, y + cornerR);
            ctx.quadraticCurveTo(x, y, x + cornerR, y);
        } else {
            ctx.arc(avatarPx.x, avatarPx.y, RADIUS, 0, Math.PI * 2);
        }
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(avatar, avatarPx.x - RADIUS, avatarPx.y - RADIUS, RADIUS * 2, RADIUS * 2);
        ctx.restore();
        // Ring / border
        ctx.save();
        ctx.beginPath();
        if (isSquare) {
            const pad = 3;
            const x = avatarPx.x - RADIUS - pad, y = avatarPx.y - RADIUS - pad, s = (RADIUS + pad) * 2;
            const cr = cornerR + pad;
            ctx.moveTo(x + cr, y);
            ctx.lineTo(x + s - cr, y);
            ctx.quadraticCurveTo(x + s, y, x + s, y + cr);
            ctx.lineTo(x + s, y + s - cr);
            ctx.quadraticCurveTo(x + s, y + s, x + s - cr, y + s);
            ctx.lineTo(x + cr, y + s);
            ctx.quadraticCurveTo(x, y + s, x, y + s - cr);
            ctx.lineTo(x, y + cr);
            ctx.quadraticCurveTo(x, y, x + cr, y);
        } else {
            ctx.arc(avatarPx.x, avatarPx.y, RADIUS + 3, 0, Math.PI * 2);
        }
        ctx.strokeStyle = '#5865F2';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
    } catch {
        ctx.beginPath();
        ctx.arc(avatarPx.x, avatarPx.y, RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = '#5865F2';
        ctx.fill();
    }

    // Username
    const nameFontSize = cfg.nameFontSize || 26;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${nameFontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(member.user.username, namePx.x, namePx.y);

    // Welcome text
    const textFontSize = cfg.textFontSize || 18;
    const welcomeText = (cfg.welcomeText || 'Welcome to the server!')
        .replace('{server}', member.guild.name)
        .replace('{count}', member.guild.memberCount.toString());
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `${textFontSize}px sans-serif`;
    ctx.fillText(welcomeText, textPx.x, textPx.y);

    return c.toBuffer('image/png');
}

function drawDefaultBg(ctx, W, H) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0,   '#1a1c2e');
    grad.addColorStop(0.5, '#2d1b69');
    grad.addColorStop(1,   '#11101d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
}

// ─── Variable substitution ──────────────────────────────────────
function sub(text, member) {
    return (text || '')
        .replace(/\{user\}/g,   `<@${member.user.id}>`)
        .replace(/\{tag\}/g,    member.user.tag)
        .replace(/\{server\}/g, member.guild.name)
        .replace(/\{count\}/g,  member.guild.memberCount.toString())
        .replace(/\[user\]/g,   `<@${member.user.id}>`)
        .replace(/\[server\]/g, member.guild.name);
}

function subBoost(text, member) {
    return (text || '')
        .replace(/\{user\}/g,   `<@${member.user.id}>`)
        .replace(/\{tag\}/g,    member.user.tag)
        .replace(/\{server\}/g, member.guild.name)
        .replace(/\{count\}/g,  member.guild.memberCount.toString())
        .replace(/\{boosts\}/g, (member.guild.premiumSubscriptionCount || 0).toString());
}

// ─── Greet auto-delete timers ───────────────────────────────────
const greetTimers = new Map(); // guildId+msgId → timeout

function scheduleDelete(msg, seconds) {
    const key = `${msg.guild?.id}:${msg.id}`;
    const t = setTimeout(() => {
        msg.delete().catch(() => {});
        greetTimers.delete(key);
    }, seconds * 1000);
    greetTimers.set(key, t);
}

// ─── Handle member join ─────────────────────────────────────────
async function handleMemberAdd(member) {
    const cfg = await getGuildSettings(member.guild.id);
    if (!cfg?.enabled) return;

    // Welcome message
    const wChId = cfg.welcomeMsg?.channelId || cfg.channelId;
    if (cfg.welcomeMsg?.enabled && wChId) {
        const channel = member.guild.channels.cache.get(wChId);
        if (channel?.isTextBased()) {
            try {
                let payload = {};

                if (cfg.image?.enabled) {
                    const imgBuf = await generateWelcomeImage(member, cfg.image);
                    if (imgBuf) {
                        const { AttachmentBuilder } = require('discord.js');
                        const attachment = new AttachmentBuilder(imgBuf, { name: 'welcome.png' });
                        payload.files = [attachment];
                    }
                }

                const msgMode = cfg.welcomeMsg.mode || (cfg.welcomeMsg.type === 'text' ? 'text_only' : cfg.welcomeMsg.type === 'image' ? 'image_only' : (cfg.welcomeMsg.isComponentsV2 === false ? 'classic' : 'v2'));

                if (msgMode === 'text_only') {
                    payload.content = sub(cfg.welcomeMsg.content || cfg.welcomeMsg.embedDescription, member);
                } else if (msgMode === 'image_only') {
                    const imageUrl = cfg.welcomeMsg.imageUrl || cfg.welcomeMsg.image || member.user.displayAvatarURL({ size: 512 });
                    payload.embeds = [{ image: { url: imageUrl } }];
                    if (cfg.welcomeMsg.content) payload.content = sub(cfg.welcomeMsg.content, member);
                } else if (msgMode === 'classic') {
                    const rawColor = cfg.welcomeMsg.embedColor || '#5865F2';
                    const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;
                    const avatarUrl = member.user.displayAvatarURL({ size: 128 });
                    const welcomeTitle = sub(cfg.welcomeMsg.embedTitle, member);
                    const welcomeDesc  = sub(cfg.welcomeMsg.embedDescription, member);
                    payload.embeds = [{
                        title: welcomeTitle,
                        description: welcomeDesc,
                        color: accentColor,
                        thumbnail: { url: avatarUrl }
                    }];
                    if (cfg.welcomeMsg.embedFooter) {
                        payload.embeds[0].footer = { text: sub(cfg.welcomeMsg.embedFooter, member) };
                    }
                } else {
                    const rawColor = cfg.welcomeMsg.embedColor || '#5865F2';
                    const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0x5865F2;
                    const avatarUrl = member.user.displayAvatarURL({ size: 128 });
                    const welcomeTitle = sub(cfg.welcomeMsg.embedTitle, member);
                    const welcomeDesc  = sub(cfg.welcomeMsg.embedDescription, member);

                    if (cfg.welcomeMsg.componentsV2) {
                        Object.assign(payload, v2Payload(cfg.welcomeMsg.componentsV2, member, {
                            user: `<@${member.user.id}>`,
                            tag: member.user.tag,
                            server: member.guild.name,
                            count: member.guild.memberCount.toString(),
                        }));
                    } else {
                        const welcomeSection = new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## ${welcomeTitle}\n${welcomeDesc}`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl));

                        const welcomeContainer = new ContainerBuilder()
                            .setAccentColor(accentColor)
                            .addSectionComponents(welcomeSection);

                        payload.components = [welcomeContainer];
                        payload.flags = MessageFlags.IsComponentsV2;
                    }
                }

                channel.send(payload).catch(console.error);
            } catch (e) { console.error('[Welcome] handleMemberAdd error:', e.message); }
        }
    }

    // Greet
    if (cfg.greet?.enabled && cfg.greet.channelId) {
        const greetCh = member.guild.channels.cache.get(cfg.greet.channelId);
        if (greetCh?.isTextBased()) {
            greetCh.send(sub(cfg.greet.message, member))
                .then(msg => scheduleDelete(msg, cfg.greet.duration || 30))
                .catch(() => {});
        }
    }
}

// ─── Handle member leave ────────────────────────────────────────
async function handleMemberRemove(member) {
    const cfg = await getGuildSettings(member.guild.id);
    if (!cfg?.enabled) return;
    const gChId = cfg.goodbyeMsg?.channelId || cfg.channelId;
    if (!cfg.goodbyeMsg?.enabled || !gChId) return;

    const channel = member.guild.channels.cache.get(gChId);
    if (!channel?.isTextBased()) return;

    try {
        let payload = {};
        const msgMode = cfg.goodbyeMsg.mode || (cfg.goodbyeMsg.type === 'text' ? 'text_only' : cfg.goodbyeMsg.type === 'image' ? 'image_only' : (cfg.goodbyeMsg.isComponentsV2 === false ? 'classic' : 'v2'));

        if (msgMode === 'text_only') {
            payload.content = sub(cfg.goodbyeMsg.content || cfg.goodbyeMsg.embedDescription, member);
        } else if (msgMode === 'image_only') {
            const imageUrl = cfg.goodbyeMsg.imageUrl || cfg.goodbyeMsg.image || member.user.displayAvatarURL({ size: 512 });
            payload.embeds = [{ image: { url: imageUrl } }];
            if (cfg.goodbyeMsg.content) payload.content = sub(cfg.goodbyeMsg.content, member);
        } else if (msgMode === 'classic') {
            const rawColor = cfg.goodbyeMsg.embedColor || '#ED4245';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0xED4245;
            const goodbyeTitle = sub(cfg.goodbyeMsg.embedTitle, member);
            const goodbyeDesc  = sub(cfg.goodbyeMsg.embedDescription, member);
            payload.embeds = [{
                title: goodbyeTitle,
                description: goodbyeDesc,
                color: accentColor
            }];
            if (cfg.goodbyeMsg.embedFooter) {
                payload.embeds[0].footer = { text: sub(cfg.goodbyeMsg.embedFooter, member) };
            }
        } else {
            const rawColor = cfg.goodbyeMsg.embedColor || '#ED4245';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0xED4245;
            const goodbyeTitle = sub(cfg.goodbyeMsg.embedTitle, member);
            const goodbyeDesc  = sub(cfg.goodbyeMsg.embedDescription, member);

            if (cfg.goodbyeMsg.componentsV2) {
                Object.assign(payload, v2Payload(cfg.goodbyeMsg.componentsV2, member, {
                    user: `<@${member.user.id}>`,
                    tag: member.user.tag,
                    server: member.guild.name,
                    count: member.guild.memberCount.toString(),
                }));
            } else {
                const goodbyeContainer = new ContainerBuilder()
                    .setAccentColor(accentColor)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${goodbyeTitle}\n${goodbyeDesc}`)
                    );

                payload.components = [goodbyeContainer];
                payload.flags = MessageFlags.IsComponentsV2;
            }
        }
        channel.send(payload).catch(console.error);
    } catch (e) { console.error('[Welcome] handleMemberRemove error:', e.message); }
}

// ─── Handle server boost ────────────────────────────────────────
async function handleBoost(oldMember, newMember) {
    // اكتشاف Boost جديد: كان premiumSince فارغاً والآن أصبح له قيمة
    const wasBooster = !!oldMember.premiumSince;
    const isBooster  = !!newMember.premiumSince;
    if (wasBooster || !isBooster) return;

    const cfg = await getGuildSettings(newMember.guild.id);
    if (!cfg?.enabled || !cfg.boostMsg?.enabled || !cfg.boostMsg.channelId) return;

    const channel = newMember.guild.channels.cache.get(cfg.boostMsg.channelId);
    if (!channel?.isTextBased()) return;

    try {
        const bm = cfg.boostMsg;
        let payload = {};
        const msgMode = bm.mode || (bm.type === 'text' ? 'text_only' : bm.type === 'image' ? 'image_only' : (bm.isComponentsV2 === false ? 'classic' : 'v2'));

        if (msgMode === 'text_only') {
            payload.content = subBoost(bm.content || bm.embedDescription, newMember);
        } else if (msgMode === 'image_only') {
            const imageUrl = bm.imageUrl || bm.image || newMember.user.displayAvatarURL({ size: 512 });
            payload.embeds = [{ image: { url: imageUrl } }];
            if (bm.content) payload.content = subBoost(bm.content, newMember);
        } else if (msgMode === 'classic') {
            const rawColor = bm.embedColor || '#FF73FA';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0xFF73FA;
            const boostTitle  = subBoost(bm.embedTitle, newMember);
            const boostDesc   = subBoost(bm.embedDescription, newMember);
            const thumbUrl    = bm.embedThumbnail || newMember.user.displayAvatarURL({ size: 128 });
            payload.embeds = [{
                title: boostTitle,
                description: boostDesc,
                color: accentColor,
                thumbnail: { url: thumbUrl }
            }];
            if (bm.embedFooter) {
                payload.embeds[0].footer = { text: subBoost(bm.embedFooter, newMember) };
            }
        } else {
            const rawColor = bm.embedColor || '#FF73FA';
            const accentColor = parseInt(rawColor.replace('#', ''), 16) || 0xFF73FA;
            const boostTitle  = subBoost(bm.embedTitle, newMember);
            const boostDesc   = subBoost(bm.embedDescription, newMember);
            const thumbUrl    = bm.embedThumbnail || newMember.user.displayAvatarURL({ size: 128 });

            if (bm.componentsV2) {
                Object.assign(payload, v2Payload(bm.componentsV2, newMember, {
                    user: `<@${newMember.user.id}>`,
                    tag: newMember.user.tag,
                    server: newMember.guild.name,
                    count: newMember.guild.memberCount.toString(),
                    boosts: (newMember.guild.premiumSubscriptionCount || 0).toString(),
                }));
            } else {
                const boostSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## ${boostTitle}\n${boostDesc}`)
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));

                const boostContainer = new ContainerBuilder()
                    .setAccentColor(accentColor)
                    .addSectionComponents(boostSection);

                if (bm.embedFooter) {
                    boostContainer
                        .addSeparatorComponents(s => s.setSpacing(1))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`-# ${subBoost(bm.embedFooter, newMember)}`)
                        );
                }

                payload.components = [boostContainer];
                payload.flags = MessageFlags.IsComponentsV2;
            }
        }

        const msg = await channel.send(payload);

        // إضافة الريـاكشنات
        if (Array.isArray(bm.reactions) && bm.reactions.length > 0) {
            for (const emoji of bm.reactions) {
                await msg.react(emoji).catch(() => {});
            }
        }
    } catch (e) { console.error('[Welcome] handleBoost error:', e.message); }
}

// ─── Monitoring loop (every second) ────────────────────────────
let _client = null;
let _monitorInterval = null;

function startMonitor(client) {
    _client = client;
    if (_monitorInterval) clearInterval(_monitorInterval);

    _monitorInterval = setInterval(async () => {
        try {
            const all = await loadAll();
            for (const [guildId, cfg] of Object.entries(all)) {
                if (!cfg.enabled) continue;
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;

                // Verify welcome channel still exists
                const wChId = cfg.welcomeMsg?.channelId || cfg.channelId;
                if (wChId && !guild.channels.cache.has(wChId)) {
                    console.warn(`[Welcome] Welcome channel ${wChId} not found in guild ${guildId}`);
                }
                // Verify goodbye channel still exists
                const gChId = cfg.goodbyeMsg?.channelId || cfg.channelId;
                if (gChId && !guild.channels.cache.has(gChId)) {
                    console.warn(`[Welcome] Goodbye channel ${gChId} not found in guild ${guildId}`);
                }

                // Verify greet channel still exists
                if (cfg.greet?.enabled && cfg.greet.channelId && !guild.channels.cache.has(cfg.greet.channelId)) {
                    console.warn(`[Welcome] Greet channel ${cfg.greet.channelId} not found in guild ${guildId}`);
                }
            }
        } catch {}
    }, 1000);

    console.log('[Welcome] Monitor started ✔️');
}

function stopMonitor() {
    if (_monitorInterval) {
        clearInterval(_monitorInterval);
        _monitorInterval = null;
    }
}

module.exports = {
    handleMemberAdd,
    handleMemberRemove,
    handleBoost,
    startMonitor,
    stopMonitor,
    getGuildSettings,
    loadAll,
    saveAll,
};
