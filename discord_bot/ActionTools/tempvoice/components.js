'use strict';
const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder,
    MessageFlags,
} = require('discord.js');
const { resolveEmoji } = require('../ticket/utils');
const { buildComponentsV2Payload, appendToContainer } = require('../components-v2-renderer');

// Control-panel buttons in display order. Each maps to a `tv_<key>` customId.
// Music keys are last and only render when explicitly enabled.
const CONTROL_KEYS = ['lock', 'unlock', 'limit', 'rename', 'transfer', 'invite', 'kick', 'delete'];
const MUSIC_CONTROL_KEYS = ['music_play', 'music_pause', 'music_skip', 'vol_up', 'vol_down'];

const STYLE_BY_KEY = {
    lock: ButtonStyle.Secondary,
    unlock: ButtonStyle.Secondary,
    limit: ButtonStyle.Primary,
    rename: ButtonStyle.Primary,
    transfer: ButtonStyle.Primary,
    invite: ButtonStyle.Success,
    kick: ButtonStyle.Danger,
    delete: ButtonStyle.Danger,
    music_play: ButtonStyle.Success,
    music_pause: ButtonStyle.Secondary,
    music_skip: ButtonStyle.Secondary,
    vol_up: ButtonStyle.Secondary,
    vol_down: ButtonStyle.Secondary,
};

function hexToInt(hex, fallback = 0x5865F2) {
    if (typeof hex === 'number') return hex;
    if (!hex) return fallback;
    const parsed = parseInt(String(hex).replace('#', ''), 16);
    return isNaN(parsed) ? fallback : parsed;
}

function makeButton(key, cfg, channelId) {
    const btn = new ButtonBuilder()
        .setCustomId(`tv_${key}_${channelId}`)
        .setLabel(cfg.label || key)
        .setStyle(STYLE_BY_KEY[key] || ButtonStyle.Secondary);
    if (cfg.emoji) {
        try { btn.setEmoji(resolveEmoji(cfg.emoji) || cfg.emoji); } catch (e) {}
    }
    return btn;
}

// Chunk buttons into action rows (Discord max 5 per row).
function chunkRows(buttons) {
    const rows = [];
    for (let i = 0; i < buttons.length; i += 5) {
        rows.push(new ActionRowBuilder().addComponents(buttons.slice(i, i + 5)));
    }
    return rows;
}

// The per-room control panel sent inside each temp voice channel's text chat.
function buildControlPanel(config, channel, ownerId) {
    const buttons = config.buttons || {};
    const enabledControl = CONTROL_KEYS.filter(k => buttons[k]?.enabled);
    const enabledMusic = MUSIC_CONTROL_KEYS.filter(k => buttons[k]?.enabled);

    const allBtns = [
        ...enabledControl.map(k => makeButton(k, buttons[k], channel.id)),
        ...enabledMusic.map(k => makeButton(k, buttons[k], channel.id)),
    ];

    const container = new ContainerBuilder().setAccentColor(hexToInt(config.embed?.color));
    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`## 🎛️ لوحة تحكم الروم\nالمالك: <@${ownerId}>`)
    );
    container.addSeparatorComponents(s => s.setSpacing(1));
    for (const row of chunkRows(allBtns)) {
        container.addActionRowComponents(row);
    }

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

// The persistent "info" panel posted in panelChannelId explaining how to create a room.
function buildInfoPanel(config) {
    const embed = config.embed || {};

    // Control buttons (routed as 'fixed') — appended to either the stored
    // Components V2 tree or the legacy container built below.
    const buttons = config.buttons || {};
    const enabledControl = CONTROL_KEYS.filter(k => buttons[k]?.enabled);
    const enabledMusic = MUSIC_CONTROL_KEYS.filter(k => buttons[k]?.enabled);
    const allBtns = [
        ...enabledControl.map(k => makeButton(k, buttons[k], 'fixed')),
        ...enabledMusic.map(k => makeButton(k, buttons[k], 'fixed')),
    ];
    const rows = chunkRows(allBtns);

    // Dashboard-authored Components V2 tree takes precedence.
    if (embed.componentsV2) {
        const payload = buildComponentsV2Payload(embed.componentsV2, {
            joinChannel: config.joinToCreateChannelId ? `<#${config.joinToCreateChannelId}>` : '',
        });
        return appendToContainer(payload, rows);
    }

    const container = new ContainerBuilder().setAccentColor(hexToInt(embed.color));

    const title = embed.title || '🎤 الرومات الصوتية المؤقتة';
    let desc = embed.description || 'ادخل القناة الصوتية لإنشاء روم خاص بك، ثم تحكم به من اللوحة بالأسفل.';
    if (config.joinToCreateChannelId) {
        desc += `\n\n**قناة الانضمام:** <#${config.joinToCreateChannelId}>`;
    }
    const body = `## ${title}\n${desc}`;

    if (embed.thumbnail) {
        container.addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(body))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(embed.thumbnail))
        );
    } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(body));
    }

    if (embed.banner) {
        try { container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: embed.banner } })); } catch (e) {}
    }

    if (embed.footer) {
        container.addSeparatorComponents(s => s.setSpacing(1));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${embed.footer}`));
    }

    // Add control buttons directly to the info panel (routed as 'fixed')
    for (const row of rows) {
        container.addActionRowComponents(row);
    }

    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

module.exports = { buildControlPanel, buildInfoPanel, hexToInt, CONTROL_KEYS, MUSIC_CONTROL_KEYS };
