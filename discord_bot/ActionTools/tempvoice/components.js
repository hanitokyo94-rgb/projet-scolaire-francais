'use strict';
const {
    ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ContainerBuilder, TextDisplayBuilder,
    MessageFlags,
} = require('discord.js');
const { resolveEmoji } = require('../ticket/utils');
const { buildDiscordMessagePayload, appendToContainer } = require('../components-v2-renderer');
const {
    TEMP_VOICE_CONTROL_BUTTONS,
    TEMP_VOICE_MUSIC_BUTTONS,
    BUTTON_DEFAULTS,
} = require('../../../shared/config/temp-voice-defaults.js');

// Single source of truth for which buttons exist AND in which order they render
// is the shared defaults module — it mirrors the dashboard grid (ACTION_BUTTON_ROWS)
// so the sent panel matches the dashboard preview row-for-row.
const CONTROL_KEYS = [...TEMP_VOICE_CONTROL_BUTTONS];
const MUSIC_CONTROL_KEYS = [...TEMP_VOICE_MUSIC_BUTTONS];

const STYLE_BY_KEY = {
    rename: ButtonStyle.Primary,
    limit: ButtonStyle.Primary,
    privacy: ButtonStyle.Secondary,
    text_chat: ButtonStyle.Secondary,
    region: ButtonStyle.Primary,
    bitrate: ButtonStyle.Primary,
    status: ButtonStyle.Secondary,
    nsfw: ButtonStyle.Secondary,
    ghost: ButtonStyle.Secondary,
    lock: ButtonStyle.Secondary,
    unlock: ButtonStyle.Secondary,
    trust: ButtonStyle.Success,
    untrust: ButtonStyle.Secondary,
    invite: ButtonStyle.Success,
    uninvite: ButtonStyle.Danger,
    knock: ButtonStyle.Primary,
    kick: ButtonStyle.Danger,
    block: ButtonStyle.Danger,
    unblock: ButtonStyle.Success,
    claim: ButtonStyle.Success,
    transfer: ButtonStyle.Primary,
    delete: ButtonStyle.Danger,
    reset: ButtonStyle.Primary,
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

// Unicode emoji must be pictographic clusters only (ZWJ/VS16 allowed).
// discord.js silently accepts strings like "👤+" as an emoji *name* which the
// Discord API then rejects for the WHOLE panel — so validate strictly here.
const UNICODE_EMOJI_RE = /^(?:[\p{Extended_Pictographic}\p{Emoji_Component}‍️])+$/u;

// Resolve the configured emoji into something ButtonBuilder.setEmoji accepts.
// Returns null when nothing valid could be resolved so callers can fall back
// to a text label (Discord requires a label OR an emoji per button).
function safeEmoji(raw) {
    if (!raw) return null;
    const resolved = resolveEmoji(raw);
    if (resolved && typeof resolved === 'object' && resolved.id) return resolved;
    const str = String(raw).trim();
    if (!str || str.length > 24) return null;
    return UNICODE_EMOJI_RE.test(str) ? str : null;
}

function makeButton(key, cfg, channelId) {
    cfg = cfg || {};
    const btn = new ButtonBuilder()
        .setCustomId(`tv_${key}_${channelId}`)
        .setStyle(STYLE_BY_KEY[key] || ButtonStyle.Secondary);

    let emojiApplied = false;
    const emoji = safeEmoji(cfg.emoji);
    if (emoji) {
        try { btn.setEmoji(emoji); emojiApplied = true; } catch (e) { /* invalid emoji — fall back to label */ }
    }

    // Honor the dashboard's "showText" toggle: when false the button renders
    // emoji-only. A label is still forced when no emoji could be applied,
    // because Discord rejects buttons without at least one of the two.
    const wantText = cfg.showText !== false;
    if (wantText || !emojiApplied) {
        const label = String(cfg.label || (BUTTON_DEFAULTS[key] && BUTTON_DEFAULTS[key].label) || key)
            .trim().slice(0, 80) || key;
        btn.setLabel(label);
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

// Buttons exactly as configured (enabled, dashboard order, music last).
function buildButtons(config, channelId) {
    const buttons = config.buttons || {};
    const enabledControl = CONTROL_KEYS.filter(k => buttons[k]?.enabled);
    const enabledMusic = MUSIC_CONTROL_KEYS.filter(k => buttons[k]?.enabled);
    return [
        ...enabledControl.map(k => makeButton(k, buttons[k], channelId)),
        ...enabledMusic.map(k => makeButton(k, buttons[k], channelId)),
    ];
}

// The per-room control panel sent inside each temp voice channel's text chat.
function buildControlPanel(config, channel, ownerId) {
    const allBtns = buildButtons(config, channel.id);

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
    const rows = chunkRows(buildButtons(config, 'fixed'));

    const title = embed.title || '🎤 الرومات الصوتية المؤقتة';
    let desc = embed.description || 'ادخل القناة الصوتية لإنشاء روم خاص بك، ثم تحكم به من اللوحة بالأسفل.';
    if (config.joinToCreateChannelId) {
        desc += `\n\n**قناة الانضمام:** <#${config.joinToCreateChannelId}>`;
    }

    const vars = {
        joinChannel: config.joinToCreateChannelId ? `<#${config.joinToCreateChannelId}>` : '',
    };

    const messageData = embed.componentsV2 || {
        mode: embed.mode || (embed.isComponentsV2 === false ? 'classic' : 'v2'),
        title: title,
        description: desc,
        content: embed.content,
        color: embed.color,
        thumbnailUrl: embed.thumbnail,
        imageUrl: embed.banner || embed.image,
        footerText: embed.footer,
    };
    if (embed.mode && !messageData.mode) {
        messageData.mode = embed.mode;
    }

    const payload = buildDiscordMessagePayload(messageData, vars, title);
    return appendToContainer(payload, rows);
}

module.exports = { buildControlPanel, buildInfoPanel, buildButtons, hexToInt, makeButton, CONTROL_KEYS, MUSIC_CONTROL_KEYS };
