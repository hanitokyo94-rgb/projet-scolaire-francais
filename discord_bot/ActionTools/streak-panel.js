'use strict';
/**
 * Streak Panel — persistent Components V2 control panel posted in a Discord
 * channel from the dashboard (Streak → "لوحة ديسكورد"):
 *
 *   • Live server stats (participants, top streak) rendered into the panel
 *   • Buttons / select-menu controls (dashboard decides the layout: style)
 *   • Optional custom body designed in the dashboard with the Components V2
 *     editor (panel.design) — placeholders {server} {icon} {participants}
 *     {active} {activeToday} {topMention} {topStreak} {rooms} are substituted
 *   • Ephemeral V2 replies: streak card, leaderboard (today + all-time),
 *     shop, freeze, recovery, vault status, squads info
 *
 * The panel message is tracked (panel.messageId). Every deploy or settings
 * save EDITS that message in place — the panel is never re-sent, so it never
 * jumps to the bottom of the channel. A fresh message is only posted when the
 * tracked one was deleted or the panel channel changed. All state lives in
 * the streak_settings / streak_data documents (Postgres-backed json docs).
 */

const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder,
    SeparatorBuilder, SeparatorSpacingSize,
    StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
    MessageFlags, PermissionFlagsBits,
} = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeStreakSettings } = require('../../shared/config/streak-defaults');
const { buildComponentsV2Payload } = require('./components-v2-renderer');
const streak = require('./streak');

const ACCENT = 0x5865F2;
const PREFIX = 'stk';

/* ── control catalogue ─────────────────────────────────────────────────────── */

const CONTROLS = {
    view:        { emoji: '🔥', label: 'سلسلتي',   style: ButtonStyle.Primary,   desc: 'عرض بطاقة سلسلتك' },
    leaderboard: { emoji: '🏆', label: 'الصدارة',  style: ButtonStyle.Success,   desc: 'أعلى أعضاء السيرفر' },
    shop:        { emoji: '🛒', label: 'المتجر',   style: ButtonStyle.Secondary, desc: 'سلع النقاط والمكافآت' },
    freeze:      { emoji: '🧊', label: 'تجميد',    style: ButtonStyle.Secondary, desc: 'اشترِ تجميداً لحماية سلسلتك' },
    recovery:    { emoji: '⚡', label: 'استعادة',  style: ButtonStyle.Secondary, desc: 'استرجع سلسلة مفقودة حديثاً' },
    vault:       { emoji: '🏦', label: 'الخزنة',   style: ButtonStyle.Secondary, desc: 'رصيد نقاطك المحفوظة' },
    squads:      { emoji: '⚔️', label: 'الفرق',    style: ButtonStyle.Secondary, desc: 'فرق المنافسة الجماعية' },
};

/** The "سلسلتي" control wears the guild's chosen streak icon. */
function controlEmoji(key, settings) {
    if (key === 'view') return streak.brandEmoji(settings);
    return CONTROLS[key]?.emoji || '✨';
}

/** Which controls land in the button row / select menu for a given layout. */
function splitControls(panel) {
    const enabled = Object.keys(CONTROLS).filter((k) => panel?.controls?.[k] !== false);
    const style = panel?.style || 'mixed';
    if (style === 'buttons') return { buttons: enabled, selects: [] };
    if (style === 'select') return { buttons: [], selects: enabled };
    const primary = ['view', 'leaderboard', 'shop'];
    const buttons = enabled.filter((k) => primary.includes(k));
    const selects = enabled.filter((k) => !primary.includes(k));
    if (!buttons.length) return { buttons: [], selects: enabled };
    if (!selects.length) return { buttons: enabled, selects: [] };
    return { buttons, selects };
}

/* ── builders ──────────────────────────────────────────────────────────────── */

function footerText(settings) {
    const rooms = Array.isArray(settings.qualification?.channels) ? settings.qualification.channels : [];
    if (rooms.length) {
        const shown = rooms.slice(0, 5).map((id) => `<#${id}>`).join(' ');
        return `-# غرف الستريك: ${shown}${rooms.length > 5 ? ` و${rooms.length - 5} أخرى` : ''} · Drox Agent`;
    }
    return '-# يُحتسب النشاط في كل رومات السيرفر · Drox Agent';
}

function computeStats(data) {
    const users = Object.entries(data || {}).filter(
        ([id, u]) => !id.startsWith('__') && u && typeof u === 'object' && ((u.current || 0) > 0 || (u.best || 0) > 0)
    );
    const active = users.filter(([, u]) => (u.current || 0) > 0).length;
    const top = users.length ? users.reduce((a, b) => ((b[1].current || 0) > (a[1].current || 0) ? b : a)) : null;
    const today = new Date().toISOString().slice(0, 10);
    const activeToday = users.filter(([, u]) => u.lastDay === today).length;
    return { users, active, top, activeToday };
}

function buildStatsLine(data, settings) {
    const icon = streak.brandEmoji(settings);
    const { users, active, top, activeToday } = computeStats(data);
    if (!users.length) return `**الإحصائيات:** لا يوجد أعضاء بعد — كن أول من يبدأ سلسلة! ${icon}`;
    return [
        `**الإحصائيات:** ${users.length} عضو انضم • ${active} سلسلة نشطة • ${activeToday} نشِط اليوم`,
        `**الأعلى الآن:** <@${top[0]}> — ${icon} ${top[1].current || 0} يوم`,
    ].join('\n');
}

/** Placeholder vars available inside a custom panel design. */
function designVars(guild, settings, data) {
    const icon = streak.brandEmoji(settings);
    const { users, active, top, activeToday } = computeStats(data);
    const rooms = Array.isArray(settings.qualification?.channels) ? settings.qualification.channels : [];
    return {
        server: guild.name,
        icon,
        participants: String(users.length),
        active: String(active),
        activeToday: String(activeToday),
        topMention: top ? `<@${top[0]}>` : '—',
        topStreak: top ? String(top[1].current || 0) : '0',
        rooms: rooms.length ? rooms.slice(0, 5).map((id) => `<#${id}>`).join(' ') : 'كل الرومات',
    };
}

function chunkButtons(buttons) {
    const rows = [];
    for (let i = 0; i < buttons.length; i += 5) {
        rows.push(new ActionRowBuilder().addComponents(...buttons.slice(i, i + 5)));
    }
    return rows;
}

/** Control rows (buttons + select) as plain JSON for appending to a custom tree. */
function buildControlRowsJson(panel, settings) {
    const { buttons: btnKeys, selects: selKeys } = splitControls(panel);
    const rows = [];
    if (btnKeys.length) {
        for (const row of chunkButtons(btnKeys.map((k) => {
            const c = CONTROLS[k];
            return new ButtonBuilder().setCustomId(`${PREFIX}_${k}`).setLabel(c.label).setEmoji(controlEmoji(k, settings)).setStyle(c.style);
        }))) {
            rows.push(row.toJSON());
        }
    }
    if (selKeys.length) {
        const options = selKeys.map((k) => {
            const c = CONTROLS[k];
            return new StringSelectMenuOptionBuilder().setValue(k).setLabel(c.label).setDescription(c.desc).setEmoji(controlEmoji(k, settings));
        });
        const menu = new StringSelectMenuBuilder()
            .setCustomId(`${PREFIX}_more`)
            .setPlaceholder('اختر إجراء…')
            .addOptions(options);
        rows.push(new ActionRowBuilder().addComponents(menu).toJSON());
    }
    return rows;
}

/** Build the persistent Components V2 panel message payload. */
function buildPanel(guild, settings, data) {
    const panel = settings.panel || {};
    const icon = streak.brandEmoji(settings);

    // Custom design from the dashboard's Components V2 editor — placeholders
    // substituted, then the control buttons/selects appended automatically.
    if (panel.design && Array.isArray(panel.design.components)) {
        try {
            const payload = buildComponentsV2Payload(panel.design, designVars(guild, settings, data));
            const container = payload.components.find((c) => c?.type === 17);
            if (container) {
                container.components = [...(container.components || []), ...buildControlRowsJson(panel, settings)];
                return { components: payload.components, flags: MessageFlags.IsComponentsV2 };
            }
        } catch (e) {
            console.error('[StreakPanel] custom design failed, falling back to default:', e.message);
        }
    }

    const container = new ContainerBuilder().setAccentColor(ACCENT);

    const guildIcon = guild.iconURL?.({ size: 128, extension: 'png' }) || undefined;
    const head = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## ${icon} سلسلة النشاط — ${guild.name}`),
            new TextDisplayBuilder().setContent(
                'ابنِ سلسلتك اليومية بالبقاء نشطاً كل يوم — الرسائل والصوت والتفاعلات تُحتسب حسب إعدادات السيرفر. لا تنقطع سلسلتك!'
            ),
        );
    if (guildIcon) head.setThumbnailAccessory(new ThumbnailBuilder().setURL(guildIcon));
    container.addSectionComponents(head);

    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(buildStatsLine(data, settings)));

    const { buttons: btnKeys, selects: selKeys } = splitControls(panel);

    if (btnKeys.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
        const buttons = btnKeys.map((k) => {
            const c = CONTROLS[k];
            return new ButtonBuilder().setCustomId(`${PREFIX}_${k}`).setLabel(c.label).setEmoji(controlEmoji(k, settings)).setStyle(c.style);
        });
        for (const row of chunkButtons(buttons)) container.addActionRowComponents(row);
    }

    if (selKeys.length) {
        container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
        const options = selKeys.map((k) => {
            const c = CONTROLS[k];
            return new StringSelectMenuOptionBuilder().setValue(k).setLabel(c.label).setDescription(c.desc).setEmoji(controlEmoji(k, settings));
        });
        const menu = new StringSelectMenuBuilder()
            .setCustomId(`${PREFIX}_more`)
            .setPlaceholder('اختر إجراء…')
            .addOptions(options);
        container.addActionRowComponents(new ActionRowBuilder().addComponents(menu));
    }

    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerText(settings)));

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/* ── deploy / refresh (IPC) ────────────────────────────────────────────────── */

async function resolvePanelChannel(guild, settings) {
    const channelId = settings?.panel?.channelId;
    if (!channelId) return null;
    let channel = guild.channels.cache.get(channelId) || null;
    if (!channel) channel = await guild.channels.fetch(String(channelId).replace(/[<#>]/g, '')).catch(() => null);
    if (!channel || !channel.isTextBased?.()) return null;
    return channel;
}

/**
 * Post, replace or EDIT the persistent panel. When the tracked panel message
 * still exists in the target channel it is edited in place — the panel never
 * moves and never duplicates. Returns { ok, ... } for the API.
 */
async function deployPanel(client, guildId) {
    const guild = client.guilds.cache.get(guildId) || await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) return { ok: false, error: 'guild_not_found' };

    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('streak_settings', guildId, {});
    const settings = mergeStreakSettings(stored || {});
    if (!settings?.panel?.channelId) return { ok: false, error: 'no_channel' };

    const channel = await resolvePanelChannel(guild, settings);
    if (!channel) return { ok: false, error: 'channel_missing' };
    const me = guild.members.me;
    const perms = channel.permissionsFor?.(me);
    if (!perms?.has(PermissionFlagsBits.SendMessages) || !perms?.has(PermissionFlagsBits.ViewChannel)) {
        return { ok: false, error: 'missing_permissions' };
    }

    // Live stats come straight from the data document.
    const panelPayload = buildPanel(guild, settings, await streak.loadGuildData(guildId));

    // 1) Same channel + tracked message still alive → EDIT in place.
    if (settings.panel.messageId) {
        const existing = await channel.messages.fetch(settings.panel.messageId).catch(() => null);
        if (existing) {
            try {
                await existing.edit(panelPayload);
                stored.panel = { ...(stored.panel || {}), channelId: channel.id, messageId: existing.id, style: settings.panel.style, controls: settings.panel.controls };
                await repos.jsonDocumentRepo.save('streak_settings', guildId, stored).catch(() => {});
                streak.invalidate(guildId);
                return { ok: true, channelId: channel.id, messageId: existing.id, updated: true };
            } catch (e) {
                // Edit failed (lost perms / stale payload) → fall through to
                // the fresh-post path below so the panel still shows up.
                console.error('[StreakPanel] edit-in-place failed, re-posting:', e?.message);
            }
        }
    }

    // 3) No usable tracked message → clean up any stale one, then post a
    //    fresh panel exactly once.
    if (settings.panel.messageId) {
        const staleChannel = guild.channels.cache.get(settings.panel.channelId)
            || await guild.channels.fetch(settings.panel.channelId).catch(() => null);
        if (staleChannel?.isTextBased?.()) {
            const stale = await staleChannel.messages.fetch(settings.panel.messageId).catch(() => null);
            if (stale) await stale.delete().catch(() => {});
        }
    }
    const message = await channel.send(panelPayload);
    stored.panel = { ...(stored.panel || {}), channelId: channel.id, messageId: message.id, style: settings.panel.style, controls: settings.panel.controls };
    await repos.jsonDocumentRepo.save('streak_settings', guildId, stored);
    streak.invalidate(guildId);

    return { ok: true, channelId: channel.id, messageId: message.id, created: true };
}

/**
 * Silent in-place refresh after a dashboard save (STREAK_UPDATE): rebuilds
 * the panel from the fresh settings and EDITS the tracked message. Never
 * posts a new message — if the tracked one is gone, nothing happens here and
 * the next explicit deploy recreates it.
 */
async function refreshPanel(client, guildId) {
    try {
        const guild = client.guilds.cache.get(guildId);
        if (!guild) return;
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault('streak_settings', guildId, {});
        const settings = mergeStreakSettings(stored || {});
        if (!settings?.panel?.channelId || !settings.panel.messageId) return;
        const channel = await resolvePanelChannel(guild, settings);
        if (!channel) return;
        const existing = await channel.messages.fetch(settings.panel.messageId).catch(() => null);
        if (!existing) return;
        const panelPayload = buildPanel(guild, settings, await streak.loadGuildData(guildId));
        await existing.edit(panelPayload).catch((e) => console.error('[StreakPanel] refresh edit failed:', e?.message));
    } catch (e) {
        console.error('[StreakPanel] refresh error:', e.message);
    }
}

/* ── ephemeral V2 replies ──────────────────────────────────────────────────── */

function miniContainer({ title, description, lines = [], accent = ACCENT }) {
    const container = new ContainerBuilder().setAccentColor(accent);
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`));
    if (description) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(String(description)));
    for (const line of lines) {
        if (line) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(String(line)));
    }
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Drox Agent · <t:${Math.floor(Date.now() / 1000)}:R>`));
    return container;
}

const v2Ephemeral = (container) => ({
    components: [container],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
});

async function replyV2(interaction, container) {
    const payload = v2Ephemeral(container);
    if (interaction.deferred || interaction.replied) return interaction.editReply(payload).catch(() => {});
    return interaction.reply(payload).catch(() => {});
}

async function deferEphemeral(interaction) {
    try {
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    } catch { /* member may have left */ }
}

/* ── action views ──────────────────────────────────────────────────────────── */

async function viewStreakCard(interaction, guild) {
    await deferEphemeral(interaction);
    const settings = await streak.loadSettings(guild.id);
    const icon = streak.brandEmoji(settings);
    const view = await streak.getStreakView(guild.id, interaction.user.id);
    const u = view.user;
    if (!u || ((u.current || 0) <= 0 && (u.best || 0) <= 0 && (u.points || 0) <= 0)) {
        return replyV2(interaction, miniContainer({
            title: `${icon} سلسلتك`,
            description: 'لا توجد لديك سلسلة بعد — أرسل رسائل في غرف الستريك (بالحد الأدنى المطلوب) لتبدأ يوم 1! كل يوم نشط يزيد السلسلة ' + icon,
        }));
    }
    const wk = view.weekDays;
    const lines = [
        `**الحالية:** ${icon} ${u.current || 0} يوم • **الأطول:** 🏆 ${u.best || 0} يوم`,
        `**النقاط:** ⭐ ${u.points || 0}${(u.vaultPoints || 0) > 0 ? ` • 🏦 الخزنة: ${u.vaultPoints}` : ''} • **التجميدات:** 🧊 ${u.freezes || 0}`,
        `**اليوم:** ${view.countedToday}/${view.settings.antiFarm?.maxCountedPerDay ?? 20} رسالة محتسبة`,
        `**هذا الأسبوع:** ${wk} يوم نشاط${view.qualified ? ' ✅ مؤهل' : ''}`,
        u.badge ? '💎 صاحب شارة مخصصة' : null,
        u.multiplierUntil && Date.now() < u.multiplierUntil ? `✖️ مضاعف نقاط حتى <t:${Math.floor(u.multiplierUntil / 1000)}:R>` : null,
        (u.lostStreak >= 2) ? `💔 انكسرت سلسلة ${u.lostStreak} يوم — يمكنك استعادتها من زر ⚡ استعادة` : null,
        `-# ${view.hint}`,
    ].filter(Boolean);
    return replyV2(interaction, miniContainer({
        title: `${icon} سلسلتك — ${interaction.member?.displayName || interaction.user.username}`,
        description: lines.join('\n'),
    }));
}

async function viewLeaderboard(interaction, guild) {
    await deferEphemeral(interaction);
    const settings = await streak.loadSettings(guild.id);
    const icon = streak.brandEmoji(settings);
    const today = new Date().toISOString().slice(0, 10);

    // Daily section — streaks that advanced today (Snapchat-style daily board).
    const todayRows = await streak.getLeaderboardRows(guild.id, 'today', 5);
    // All-time section — longest current streaks.
    const rows = await streak.getLeaderboardRows(guild.id, 'current', 10);

    if (!rows.length && !todayRows.length) {
        return replyV2(interaction, miniContainer({ title: `🏆 صدارة ${icon} السلسلة`, description: 'لا توجد سلاسل بعد — كن أول من يبدأ!' }));
    }

    const medals = ['🥇', '🥈', '🥉'];
    const lines = [];
    if (todayRows.length) {
        lines.push(`**${icon} سلاسل اليوم:**`);
        for (let i = 0; i < todayRows.length; i++) {
            const r = todayRows[i];
            lines.push(`${medals[i] || `**${i + 1}.**`} <@${r.id}>${r.badge ? ' 💎' : ''} — ${icon} **${r.current}** يوم`);
        }
        lines.push('');
    }
    if (rows.length) {
        lines.push('**🔥 أطول السلاسل الحالية:**');
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            const parts = [`${medals[i] || `**${i + 1}.**`} <@${r.id}>${r.badge ? ' 💎' : ''}`, `${icon} **${r.current}** يوم`, `الأطول ${r.best}`];
            if (r.points) parts.push(`⭐ ${r.points}`);
            lines.push(parts.join(' — '));
        }
    }
    return replyV2(interaction, miniContainer({
        title: `🏆 صدارة ${icon} السلسلة`,
        description: lines.join('\n'),
    }));
}

async function viewShop(interaction, guild) {
    await deferEphemeral(interaction);
    const s = (await streak.loadSettings(guild.id)) || {};
    const items = Array.isArray(s.shop) ? s.shop : [];
    const sp = s.spendables || {};
    const spRows = [
        ['extraFreeze', '🧊', 'تجميد إضافي'],
        ['multiplierToken', '✖️', 'مضاعف نقاط (24 ساعة)'],
        ['customBadge', '💎', 'شارة مخصصة'],
        ['nicknameFlair', '🔥', 'شارة الاسم 🔥N'],
    ].filter(([k]) => sp[k]?.enabled).map(([k, e, label]) => `${e} **${label}** — **${sp[k].cost}**⭐`);
    const body = [
        items.length ? `**سلع المتجر:**\n${items.map((it) => `• **${it.name}**${it.description ? ` — ${it.description}` : ''} — **${it.cost}**⭐`).join('\n')}` : '**سلع المتجر:** لم تضف الإدارة سلعاً مخصصة بعد.',
        spRows.length ? `\n**سلع قابلة للشراء:**\n${spRows.join('\n')}` : '',
    ].filter(Boolean).join('\n');
    return replyV2(interaction, miniContainer({ title: '🛒 متجر السلسلة', description: body }));
}

/** Confirm-then-buy guard so a misclick can't spend points. */
async function confirmPurchase(interaction, guild, kind) {
    await deferEphemeral(interaction);
    const settings = await streak.loadSettings(guild.id);
    const data = await streak.loadGuildData(guild.id);
    const u = data[interaction.user.id] || {};
    if (kind === 'freeze') {
        const f = settings?.freezes || {};
        if (!f.earnWithPoints) {
            return replyV2(interaction, miniContainer({ title: '🧊 شراء تجميد', description: 'شراء التجميدات معطّل من إعدادات السيرفر.' }));
        }
        const cost = f.pointsCostPerFreeze ?? 0;
        const container = miniContainer({
            title: '🧊 شراء تجميد',
            description: [
                `السعر: **${cost}** نقطة • رصيدك: **${u.points || 0}** ⭐`,
                `تجميداتك الحالية: 🧊 **${u.freezes || 0}**/${f.maxHeld ?? 5}`,
                'التجميد يحمي سلسلتك تلقائياً عند تفويت يوم.',
            ].join('\n'),
        });
        container.addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`${PREFIX}_freeze_go`).setLabel('تأكيد الشراء').setEmoji('🧊').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`${PREFIX}_cancel`).setLabel('إلغاء').setStyle(ButtonStyle.Secondary),
            )
        );
        return replyV2(interaction, container);
    }
    // recovery
    const sp = settings?.spendables?.streakRecovery;
    if (!sp?.enabled) {
        return replyV2(interaction, miniContainer({ title: '⚡ استعادة السلسلة', description: 'الاستعادة معطّلة من إعدادات السيرفر.' }));
    }
    if ((u.current || 0) > 0) {
        return replyV2(interaction, miniContainer({ title: '⚡ استعادة السلسلة', description: 'سلسلتك نشطة — لا تحتاج استعادة!' }));
    }
    if (!u.lostStreak || !(u.lostStreak >= 2)) {
        return replyV2(interaction, miniContainer({ title: '⚡ استعادة السلسلة', description: 'لا توجد سلسلة مفقودة حديثاً لاستعادتها.' }));
    }
    const container = miniContainer({
        title: '⚡ استعادة السلسلة',
        description: [
            `سلسلتك المفقودة: 🔥 **${u.lostStreak}** يوم — السعر: **${sp.cost}** نقطة`,
            `رصيدك: **${u.points || 0}** ⭐`,
        ].join('\n'),
    });
    container.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`${PREFIX}_recovery_go`).setLabel('تأكيد الاستعادة').setEmoji('⚡').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(`${PREFIX}_cancel`).setLabel('إلغاء').setStyle(ButtonStyle.Secondary),
        )
    );
    return replyV2(interaction, container);
}

async function executePurchase(interaction, guild, kind) {
    await deferEphemeral(interaction);
    const r = kind === 'freeze' ? await streak.buyFreeze(guild, interaction.member) : await streak.recoverStreak(guild, interaction.member);
    return replyV2(interaction, miniContainer({
        title: kind === 'freeze' ? '🧊 شراء تجميد' : '⚡ استعادة السلسلة',
        description: r.ok ? r.text : r.error,
        accent: r.ok ? 0x2ECC71 : 0xE74C3C,
    }));
}

async function viewVault(interaction, guild) {
    await deferEphemeral(interaction);
    const r = await streak.vaultOp(guild, interaction.member, 'status');
    return replyV2(interaction, miniContainer({ title: '🏦 الخزنة', description: r.ok ? r.text : r.error }));
}

async function viewSquads(interaction, guild) {
    await deferEphemeral(interaction);
    const r = await streak.squadOp(guild, interaction.member, 'info');
    return replyV2(interaction, miniContainer({ title: '⚔️ الفرق', description: r.ok ? r.text : r.error }));
}

/* ── interaction router ────────────────────────────────────────────────────── */

const SELECT_ACTIONS = { freeze: confirmPurchase, recovery: confirmPurchase, vault: viewVault, squads: viewSquads, view: viewStreakCard, leaderboard: viewLeaderboard, shop: viewShop };

/** Entry point for every `stk_*` interaction. Always returns true. */
async function handleInteraction(interaction) {
    const id = interaction.customId || '';
    if (!id.startsWith(`${PREFIX}_`)) return false;
    const guild = interaction.guild;
    if (!guild) return true;

    const action = id.slice(PREFIX.length + 1);

    try {
        const settings = await streak.loadSettings(guild.id);
        if (!settings?.enabled) {
            await deferEphemeral(interaction);
            return replyV2(interaction, miniContainer({ title: '🔥 سلسلة النشاط', description: 'نظام السلسلة معطّل حالياً في هذا السيرفر.' }));
        }

        switch (action) {
            case 'view': return await viewStreakCard(interaction, guild);
            case 'lb': return await viewLeaderboard(interaction, guild);
            case 'leaderboard': return await viewLeaderboard(interaction, guild);
            case 'shop': return await viewShop(interaction, guild);
            case 'freeze': return await confirmPurchase(interaction, guild, 'freeze');
            case 'freeze_go': return await executePurchase(interaction, guild, 'freeze');
            case 'recovery': return await confirmPurchase(interaction, guild, 'recovery');
            case 'recovery_go': return await executePurchase(interaction, guild, 'recovery');
            case 'cancel': {
                if (interaction.deferred || interaction.replied) return interaction.deleteReply().catch(() => {});
                return interaction.reply({ content: 'تم الإلغاء.', ephemeral: true }).catch(() => {});
            }
            case 'more': {
                if (!interaction.isStringSelectMenu()) return true;
                const key = interaction.values?.[0];
                const handler = SELECT_ACTIONS[key];
                if (!handler) {
                    await deferEphemeral(interaction);
                    return replyV2(interaction, miniContainer({ title: '🔥 سلسلة النشاط', description: 'إجراء غير معروف.' }));
                }
                await handler(interaction, guild);
                return true;
            }
            default:
                await deferEphemeral(interaction);
                return replyV2(interaction, miniContainer({ title: '🔥 سلسلة النشاط', description: 'إجراء غير معروف.' }));
        }
    } catch (e) {
        console.error('[StreakPanel Interaction Error]', e.message);
        try {
            if (!interaction.replied && !interaction.deferred) {
                await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true });
            } else {
                await interaction.editReply({ content: `❌ خطأ: ${e.message}`, components: [] }).catch(() => {});
            }
        } catch { /* ignore */ }
        return true;
    }
}

module.exports = {
    buildPanel,
    deployPanel,
    refreshPanel,
    handleInteraction,
    splitControls,
    CONTROLS,
};
