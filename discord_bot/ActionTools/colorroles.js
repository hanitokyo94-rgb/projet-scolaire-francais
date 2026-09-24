/**
 * Color Roles — ActionTool (gradient palette edition)
 * نظام ألوان الرتب: يستجيب لأزرار اللوحة (cr:pick:<N>) وقائمة الاختيار
 * (cr:menu → cr:sel:<N>) وزر الإزالة (cr:reset)، يمنح لوناً عند الدخول،
 * وينظف الرتب الملونة المهملة. كل عنصر في اللوحة تدرج مسمّى
 * { name, colors[] } — لون الرتبة هو اللون الأوسط والتدرج يظهر على
 * الكانفس في الداشبورد. يقرأ نفس إعدادات الداشبورد
 * (jsonDocumentRepo namespace "color_roles_settings") — لا إعدادات مكررة.
 */

const { getRepos } = require('../services/db');
const { gradientRepresentative } = require('../../shared/config/color-roles-defaults');

const SETTINGS_NS = 'color_roles_settings';
// In-memory cooldowns (per guild:user → timestamp). Cooldowns are a soft
// anti-spam measure; surviving a restart is not required.
const cooldowns = new Map();

async function loadSettings(guildId) {
    try {
        const repos = getRepos();
        return await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    } catch (e) {
        console.error('[ColorRoles] loadSettings error:', e.message);
        return null;
    }
}

function hexToInt(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return Number.isFinite(n) ? n : 0x99aab5;
}

/** Effective palette: named gradients (auto-migrated from legacy flat
 *  customColors on the dashboard side, with a belt-and-braces fallback). */
function palette(settings) {
    const g = Array.isArray(settings?.gradients) ? settings.gradients.filter((x) => x && x.name && Array.isArray(x.colors) && x.colors.length) : [];
    if (g.length) return g;
    const legacy = Array.isArray(settings?.customColors) ? settings.customColors : [];
    return legacy.map((hex, i) => ({ name: `لون ${i + 1}`, colors: [hex, hex] }));
}

function colorRoleName(settings, item) {
    const { prefix = '', suffix = '' } = settings?.roleNaming || {};
    return `${prefix}${item.name}${suffix}`.slice(0, 100);
}

async function isAllowedMember(settings, member) {
    if (!settings?.enabled) return { ok: false, reason: 'النظام معطل حالياً.' };
    // Excluded roles always win
    const excluded = settings.permissions?.excludedRoles || [];
    if (excluded.length && member.roles.cache.some((r) => excluded.includes(r.id))) {
        return { ok: false, reason: 'أنت مستثنى من نظام الألوان في هذا السيرفر.' };
    }
    const allowed = settings.enabledRoles || [];
    if (allowed.length && !member.roles.cache.some((r) => allowed.includes(r.id))) {
        return { ok: false, reason: 'هذه الميزة متاحة لأدوار معينة فقط.' };
    }
    return { ok: true };
}

async function applyColorRole(guild, member, settings, colorIndex) {
    const items = palette(settings);
    const item = items[colorIndex];
    if (!item) return { ok: false, reason: 'هذا اللون غير موجود في اللوحة.' };

    const hex = gradientRepresentative(item.colors);
    const name = colorRoleName(settings, item);
    let role = guild.roles.cache.find((r) => r.name === name);

    if (!role) {
        role = await guild.roles.create({
            name,
            color: hexToInt(hex),
            reason: 'Color Roles — تدرج جديد من اللوحة',
        }).catch((e) => { throw new Error(`تعذر إنشاء الرتبة: ${e.message}`); });
    } else if (role.hexColor.toLowerCase() !== hex.toLowerCase()) {
        role = await role.edit({ color: hexToInt(hex) }).catch(() => role);
    }

    // Hierarchy: place the color role right below (or above) the anchor role.
    const anchorId = settings.hierarchy?.roleId;
    if (anchorId) {
        const anchor = guild.roles.cache.get(anchorId);
        if (anchor) {
            const pos = settings.hierarchy?.position === 'above'
                ? anchor.position + 1
                : Math.max(1, anchor.position - 1);
            await role.setPosition(pos, { reason: 'Color Roles — ترتيب الرتبة' }).catch(() => {});
        }
    }

    // colorLimit: max members allowed per single color role
    const limit = Number(settings.colorLimit) || 0;
    if (limit > 0) {
        const currentMembers = guild.members.cache.filter((m) =>
            m.roles.cache.has(role.id)).size;
        if (currentMembers >= limit && !member.roles.cache.has(role.id)) {
            return { ok: false, reason: 'هذا اللون وصل حده الأقصى من الأعضاء — جرّب لوناً آخر.' };
        }
    }

    // Remove the member's other color roles (roles matching our naming scheme)
    const mine = member.roles.cache.filter((r) => isManagedColorRole(settings, r));
    await member.roles.remove(mine, 'Color Roles — تغيير اللون').catch(() => {});
    await member.roles.add(role, 'Color Roles — اختيار لون').catch((e) => {
        throw new Error(`تعذر إضافة الرتبة — تحقق من صلاحيات البوت وترتيب الرتب: ${e.message}`);
    });
    return { ok: true, role };
}

function isManagedColorRole(settings, role) {
    const { prefix = '', suffix = '' } = settings?.roleNaming || {};
    if (!prefix && !suffix) return false;
    return role.name.startsWith(prefix) && role.name.endsWith(suffix) && role.editable;
}

// ─── Shared claim flow (buttons + select) ───────────────────────
async function handlePick(interaction, oneBasedIndex) {
    const guildId = interaction.guildId;
    const index = (parseInt(oneBasedIndex, 10) || 1) - 1;
    const settings = await loadSettings(guildId);

    if (!settings || !settings.enabled) {
        await interaction.reply({ content: '❌ نظام الألوان معطل حالياً.', ephemeral: true }).catch(() => {});
        return true;
    }

    const allowed = await isAllowedMember(settings, interaction.member);
    if (!allowed.ok) {
        await interaction.reply({ content: `❌ ${allowed.reason}`, ephemeral: true }).catch(() => {});
        return true;
    }

    // Cooldown between color changes
    const cdMinutes = Number(settings.cooldownMinutes) || 0;
    if (cdMinutes > 0) {
        const key = `${guildId}:${interaction.user.id}`;
        const last = cooldowns.get(key) || 0;
        const remaining = last + cdMinutes * 60_000 - Date.now();
        if (remaining > 0) {
            const mins = Math.ceil(remaining / 60_000);
            await interaction.reply({
                content: `⏳ يمكنك تغيير لونك بعد **${mins}** دقيقة.`,
                ephemeral: true,
            }).catch(() => {});
            return true;
        }
        cooldowns.set(key, Date.now());
    }

    try {
        const result = await applyColorRole(interaction.guild, interaction.member, settings, index);
        if (!result.ok) {
            await interaction.reply({ content: `❌ ${result.reason}`, ephemeral: true }).catch(() => {});
            return true;
        }
        await interaction.reply({
            content: `✅ تم منحك اللون **${result.role.name}**!`,
            ephemeral: true,
        }).catch(() => {});
    } catch (e) {
        console.error('[ColorRoles] pick error:', e.message);
        await interaction.reply({ content: `❌ ${e.message}`, ephemeral: true }).catch(() => {});
    }
    return true;
}

// ─── Reset: strip every managed color role from the member ──────
async function handleReset(interaction) {
    const settings = await loadSettings(interaction.guildId);
    if (!settings || !settings.enabled) {
        await interaction.reply({ content: '❌ نظام الألوان معطل حالياً.', ephemeral: true }).catch(() => {});
        return true;
    }
    const mine = interaction.member.roles.cache.filter((r) => isManagedColorRole(settings, r));
    if (!mine.size) {
        await interaction.reply({ content: 'ℹ️ لا تحمل أي لون حالياً.', ephemeral: true }).catch(() => {});
        return true;
    }
    await interaction.member.roles.remove(mine, 'Color Roles — إزالة اللون').catch(() => {});
    await interaction.reply({ content: '🗑️ تمت إزالة لونك بنجاح.', ephemeral: true }).catch(() => {});
    return true;
}

// ─── Panel interaction dispatcher (buttons + select menu) ───────
async function handleInteraction(interaction) {
    if (!interaction.customId?.startsWith('cr:')) return false;

    if (interaction.isButton() && interaction.customId.startsWith('cr:pick:')) {
        return handlePick(interaction, interaction.customId.split(':')[2]);
    }
    if (interaction.isButton() && interaction.customId === 'cr:reset') {
        return handleReset(interaction);
    }
    if (interaction.isStringSelectMenu() && interaction.customId === 'cr:menu') {
        const value = interaction.values?.[0] || '';
        if (!value.startsWith('cr:sel:')) {
            await interaction.reply({ content: '❌ اختيار غير معروف.', ephemeral: true }).catch(() => {});
            return true;
        }
        return handlePick(interaction, value.split(':')[2]);
    }
    return false;
}

// ─── On-join color (colorOnJoin) ───────────────────────────────
async function handleGuildMemberAdd(member) {
    if (!member.guild) return;
    const settings = await loadSettings(member.guild.id);
    if (!settings?.enabled || !settings.colorOnJoin) return;
    const allowed = await isAllowedMember(settings, member);
    if (!allowed.ok) return;

    const items = palette(settings);
    if (!items.length) return;
    // Members keep their previous color role if they rejoin with it.
    const existing = member.roles.cache.find((r) => isManagedColorRole(settings, r));
    if (existing) return;

    // Reuse the lowest-index color role that still has free capacity.
    const limit = Number(settings.colorLimit) || 0;
    let index = -1;
    for (let i = 0; i < items.length; i++) {
        const name = colorRoleName(settings, items[i]);
        const role = member.guild.roles.cache.find((r) => r.name === name);
        const count = role
            ? member.guild.members.cache.filter((m) => m.roles.cache.has(role.id)).size
            : 0;
        if (limit <= 0 || count < limit) { index = i; break; }
    }
    if (index < 0) index = Math.floor(Math.random() * items.length);
    try {
        await applyColorRole(member.guild, member, settings, index);
    } catch (e) {
        console.error('[ColorRoles] on-join error:', e.message);
    }
}

// ─── Auto cleanup: delete empty managed color roles every 6h ───
let cleanupTimer = null;
function startCleanup(client) {
    if (cleanupTimer) return;
    cleanupTimer = setInterval(async () => {
        try {
            const repos = getRepos();
            const all = await repos.jsonDocumentRepo.getByNamespace(SETTINGS_NS).catch(() => ({}));
            const entries = Object.entries(all || {});
            for (const [guildId, stored] of entries) {
                const settings = stored?.config || stored;
                if (!settings?.enabled || !settings.autoCleanup) continue;
                const guild = client.guilds.cache.get(guildId);
                if (!guild) continue;
                const managed = guild.roles.cache.filter((r) => isManagedColorRole(settings, r));
                for (const [, role] of managed) {
                    const hasMembers = guild.members.cache.some((m) => m.roles.cache.has(role.id));
                    if (!hasMembers) {
                        await role.delete('Color Roles — تنظيف تلقائي (لا أعضاء)').catch(() => {});
                    }
                }
            }
        } catch (e) {
            console.error('[ColorRoles] cleanup error:', e.message);
        }
    }, 6 * 60 * 60_000);
    cleanupTimer.unref?.();
}

module.exports = { handleInteraction, handleGuildMemberAdd, startCleanup };
