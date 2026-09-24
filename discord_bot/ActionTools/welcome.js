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
    MediaGalleryBuilder,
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

/**
 * Design box shared with the dashboard preview: every size configured in px
 * (avatar, fonts) is expressed against a 700-unit-wide card, then scaled to
 * the real canvas. Preview and sent image therefore match 1:1.
 */
const CARD_REF_W = 700;
const CARD_MAX_DIM = 1600;

/**
 * Resolve the custom background to a loadable source: local uploads dir,
 * remote URL, or object storage (S3/R2) — uploaded backgrounds may live only
 * in the bucket, in which case the local file never exists.
 */
async function loadBackgroundSource(cfg) {
    const p = cfg?.backgroundPath;
    if (!p) return null;
    try {
        if (/^https?:\/\//i.test(p)) {
            const res = await fetch(p);
            if (!res.ok) return null;
            return Buffer.from(await res.arrayBuffer());
        }
        const localPath = path.join(global.PROJECT_ROOT || path.join(__dirname, '..', '..'), 'uploads', 'welcome', path.basename(p));
        if (fs.existsSync(localPath)) return localPath;
        if (process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY) {
            try {
                const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
                const bucket = process.env.S3_BUCKET;
                let endpoint = process.env.S3_ENDPOINT;
                if (endpoint && bucket && endpoint.endsWith(`/${bucket}`)) endpoint = endpoint.slice(0, -(bucket.length + 1));
                const client = new S3Client({
                    region: process.env.S3_REGION || 'auto',
                    ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
                    credentials: { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY },
                });
                const obj = await client.send(new GetObjectCommand({ Bucket: bucket, Key: `uploads/welcome/${path.basename(p)}` }));
                return Buffer.from(await obj.Body.transformToByteArray());
            } catch (e) {
                console.error('[Welcome] bg S3 fetch failed:', e.message);
            }
        }
        return null;
    } catch {
        return null;
    }
}

async function generateWelcomeImage(member, cfg) {
    if (!canvas) return null;
    const { createCanvas, loadImage } = canvas;

    // Load background first — the canvas adopts its aspect ratio so the
    // uploaded image is displayed COMPLETELY (no crop), exactly like the
    // dashboard preview frame.
    let bgImage = null;
    try {
        const bgSrc = await loadBackgroundSource(cfg);
        if (bgSrc) bgImage = await loadImage(bgSrc);
    } catch {}

    let W = 1400, H = 600; // default card 2:1 (default gradient template)
    if (bgImage) {
        const bw = bgImage.naturalWidth || bgImage.width || CARD_REF_W;
        const bh = bgImage.naturalHeight || bgImage.height || Math.round(CARD_REF_W / 2);
        W = Math.min(bw, CARD_MAX_DIM);
        H = Math.round((W * bh) / bw);
        if (H > CARD_MAX_DIM) {
            H = CARD_MAX_DIM;
            W = Math.max(200, Math.round((H * bw) / bh));
        }
    }
    // design-px → canvas-px scale (preview uses the same math against 700)
    const k = W / CARD_REF_W;

    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    if (bgImage) {
        ctx.drawImage(bgImage, 0, 0, W, H);
    } else {
        drawDefaultBg(ctx, W, H);
    }

    // Semi-transparent overlay — the preview renders the very same layer.
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, W, H);

    // Position (percentage → pixel)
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

    // Avatar — circle or square based on setting (size scales with the card,
    // never a fixed pixel value, so it can't look "tiny" on big backgrounds)
    const RADIUS = Math.max(12, Math.round(((cfg.avatarSize || 80) * k) / 2));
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
            ctx.arc(avatarPx.x, avatarPx.y, RADIUS + Math.max(2, Math.round(3 * k)), 0, Math.PI * 2);
        }
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(2, Math.round(3 * k));
        ctx.stroke();
        ctx.restore();
    } catch {
        ctx.beginPath();
        ctx.arc(avatarPx.x, avatarPx.y, RADIUS, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
    }

    // Username
    const nameFontSize = Math.max(10, Math.round((cfg.nameFontSize || 26) * k));
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${nameFontSize}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(member.user.username, namePx.x, namePx.y);

    // Welcome text
    const textFontSize = Math.max(8, Math.round((cfg.textFontSize || 18) * k));
    const welcomeText = (cfg.welcomeText || 'Welcome to the server!')
        .replace('{server}', member.guild.name)
        .replace('{count}', member.guild.memberCount.toString());
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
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

                // Welcome card image — generated ONCE here so EVERY message
                // mode below can reference it (classic embed image slot / V2
                // media gallery / plain attachment). It used to be declared
                // inside this if-block, so classic & V2 sends crashed with
                // "imgBuf is not defined" and NO welcome was ever delivered.
                let imgBuf = null;
                if (cfg.image?.enabled) {
                    try { imgBuf = await generateWelcomeImage(member, cfg.image); }
                    catch (e) { console.error('[Welcome] image generation failed:', e.message); }
                    if (imgBuf) {
                        const { AttachmentBuilder } = require('discord.js');
                        const attachment = new AttachmentBuilder(imgBuf, { name: 'welcome.png' });
                        payload.files = [attachment];
                    }
                }

                // Legacy rows (no explicit mode): treat as V2 ONLY when
                // isComponentsV2 is EXPLICITLY true — old type='embed' rows
                // predate V2 and must render as classic embeds.
                const msgMode = cfg.welcomeMsg.mode || (cfg.welcomeMsg.type === 'text' ? 'text_only' : cfg.welcomeMsg.type === 'image' ? 'image_only' : (cfg.welcomeMsg.isComponentsV2 === true ? 'v2' : 'classic'));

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
                    // Welcome card image inside the embed (not a stray attachment)
                    if (imgBuf && !cfg.welcomeMsg.imageUrl) {
                        payload.embeds[0].image = { url: 'attachment://welcome.png' };
                    } else if (cfg.welcomeMsg.imageUrl) {
                        payload.embeds[0].image = { url: cfg.welcomeMsg.imageUrl };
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
                        // V2 messages only DISPLAY attachments referenced from a
                        // component — append the welcome card as a media gallery
                        // unless the design already includes it.
                        if (imgBuf) {
                            const serialized = JSON.stringify(payload.components || []);
                            if (!serialized.includes('attachment://welcome.png')) {
                                const container = (payload.components || []).find((cmp) => cmp?.type === 17);
                                if (container) {
                                    container.components = [...(container.components || []), { type: 12, items: [{ media: { url: 'attachment://welcome.png' } }] }];
                                }
                            }
                        }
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

                        // Welcome card image inside the container (media gallery)
                        if (imgBuf) {
                            welcomeContainer.addMediaGalleryComponents(
                                new MediaGalleryBuilder().addItems((item) => item.setURL('attachment://welcome.png'))
                            );
                        }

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
        const msgMode = cfg.goodbyeMsg.mode || (cfg.goodbyeMsg.type === 'text' ? 'text_only' : cfg.goodbyeMsg.type === 'image' ? 'image_only' : (cfg.goodbyeMsg.isComponentsV2 === true ? 'v2' : 'classic'));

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
        const msgMode = bm.mode || (bm.type === 'text' ? 'text_only' : bm.type === 'image' ? 'image_only' : (bm.isComponentsV2 === true ? 'v2' : 'classic'));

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

    // Log each missing channel only ONCE per key — the monitor runs every
    // second, so re-logging permanently spams the output (~86400 lines/day
    // per missing channel). Re-arm automatically once the channel returns.
    const missingLogged = new Set();
    const warnMissingOnce = (key, message) => {
        if (missingLogged.has(key)) return;
        missingLogged.add(key);
        console.warn(message);
    };
    const clearMissing = (key) => missingLogged.delete(key);

    _monitorInterval = setInterval(async () => {
        try {
            const all = await loadAll();
            for (const [guildId, cfg] of Object.entries(all)) {
                if (!cfg.enabled) continue;
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;

                // Verify welcome channel still exists
                const wChId = cfg.welcomeMsg?.channelId || cfg.channelId;
                if (wChId) {
                    if (!guild.channels.cache.has(wChId)) {
                        warnMissingOnce(`w:${guildId}:${wChId}`, `[Welcome] Welcome channel ${wChId} not found in guild ${guildId}`);
                    } else clearMissing(`w:${guildId}:${wChId}`);
                }
                // Verify goodbye channel still exists
                const gChId = cfg.goodbyeMsg?.channelId || cfg.channelId;
                if (gChId) {
                    if (!guild.channels.cache.has(gChId)) {
                        warnMissingOnce(`g:${guildId}:${gChId}`, `[Welcome] Goodbye channel ${gChId} not found in guild ${guildId}`);
                    } else clearMissing(`g:${guildId}:${gChId}`);
                }

                // Verify greet channel still exists
                if (cfg.greet?.enabled && cfg.greet.channelId) {
                    if (!guild.channels.cache.has(cfg.greet.channelId)) {
                        warnMissingOnce(`gr:${guildId}:${cfg.greet.channelId}`, `[Welcome] Greet channel ${cfg.greet.channelId} not found in guild ${guildId}`);
                    } else clearMissing(`gr:${guildId}:${cfg.greet.channelId}`);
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
