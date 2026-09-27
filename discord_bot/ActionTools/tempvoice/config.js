'use strict';
const { getRepos } = require('../../services/db');
const {
    TEMP_VOICE_BUTTON_KEYS,
    TEMP_VOICE_MUSIC_BUTTONS,
    BUTTON_DEFAULTS,
} = require('../../../shared/config/temp-voice-defaults.js');

// Short read cache (TTL) like the ticket module — config is read on the voice
// join hot path, so avoid a DB hit per join. Invalidated on IPC update.
const READ_CACHE_TTL = 5000;
const _cache = new Map(); // guildId -> { data, at }

// Button metadata lives in shared/config/temp-voice-defaults.ts (compiled to
// .js) — the SAME defaults the server merge and the dashboard use, so the
// panel the bot renders always matches what was configured in the dashboard.
const MUSIC_KEYS = new Set(TEMP_VOICE_MUSIC_BUTTONS);

function defaultConfig() {
    const buttons = {};
    for (const key of TEMP_VOICE_BUTTON_KEYS) {
        buttons[key] = {
            enabled: !MUSIC_KEYS.has(key),
            label: BUTTON_DEFAULTS[key].label,
            emoji: BUTTON_DEFAULTS[key].emoji,
            showText: true,
        };
    }
    return {
        enabled: false,
        joinToCreateChannelId: '',
        categoryId: '',
        panelChannelId: '',
        panelMessageId: '',
        panelPostedChannelId: '',
        defaults: { userLimit: 0, locked: false, bitrate: 64000, nameTemplate: 'روم {user}' },
        embed: { title: '🎤 الرومات الصوتية المؤقتة', description: 'ادخل القناة الصوتية لإنشاء روم خاص بك.', color: '#5865F2', thumbnail: '', banner: '', footer: '' },
        buttons,
        messages: {
            created: '✅ تم إنشاء رومك الخاص!',
            deleted: '🗑️ تم حذف الروم.',
            noPermission: '❌ لا تملك صلاحية للقيام بهذا الإجراء.',
            transferred: '👑 تم نقل ملكية الروم.',
            limitChanged: '👥 تم تحديث الحد الأقصى للأعضاء.',
        },
        permissions: { mode: 'everyone', allowedRoleIds: [] },
    };
}

function mergeConfig(stored) {
    const base = defaultConfig();
    if (!stored || typeof stored !== 'object') return base;
    const buttons = { ...base.buttons };
    if (stored.buttons && typeof stored.buttons === 'object') {
        for (const key of Object.keys(buttons)) {
            if (stored.buttons[key] && typeof stored.buttons[key] === 'object') {
                buttons[key] = { ...buttons[key], ...stored.buttons[key] };
            }
        }
    }
    return {
        ...base,
        ...stored,
        defaults: { ...base.defaults, ...(stored.defaults || {}) },
        embed: { ...base.embed, ...(stored.embed || {}) },
        messages: { ...base.messages, ...(stored.messages || {}) },
        permissions: { ...base.permissions, ...(stored.permissions || {}) },
        buttons,
    };
}

async function getConfig(guildId) {
    const c = _cache.get(guildId);
    if (c && Date.now() - c.at < READ_CACHE_TTL) return c.data;
    let stored = null;
    try {
        stored = await getRepos().tempVoiceConfigRepo.getByGuildId(guildId);
    } catch (e) {
        console.error('[TempVoice] getConfig failed:', e.message);
        if (c) return c.data;
    }
    const data = mergeConfig(stored);
    _cache.set(guildId, { data, at: Date.now() });
    return data;
}

async function saveConfig(guildId, config) {
    const merged = mergeConfig(config);
    await getRepos().tempVoiceConfigRepo.save(guildId, merged);
    _cache.set(guildId, { data: merged, at: Date.now() });
    return merged;
}

function invalidate(guildId) {
    if (guildId) _cache.delete(guildId);
    else _cache.clear();
}

module.exports = { getConfig, saveConfig, mergeConfig, defaultConfig, invalidate };
