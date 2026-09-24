'use strict';

const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize,
  MediaGalleryBuilder, MediaGalleryItemBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  MessageFlags,
} = require('discord.js');
const { getRepos } = require('../services/db');
const {
  mergeColorRolesSettings, buildColorPanelControls,
} = require('../../shared/config/color-roles-defaults');
const { resolveChannel, mem } = require('../utils/helpers');

const SETTINGS_NS = 'color_roles_settings';

async function loadColorRolesSettings(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault(SETTINGS_NS, guildId, {});
    return mergeColorRolesSettings(stored);
  } catch {
    return mergeColorRolesSettings({});
  }
}

function hexToInt(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return Number.isFinite(n) ? n : 0x99aab5;
}

function buttonStyleOf(style) {
  return style === 'primary' ? ButtonStyle.Primary
    : style === 'success' ? ButtonStyle.Success
    : style === 'danger' ? ButtonStyle.Danger
    : ButtonStyle.Secondary;
}

/** Parse "🎨" or "<a:name:id>" into discord.js emoji input. */
function emojiOf(e) {
  const m = /^<a?:([A-Za-z0-9_~]+):(\d+)>$/.exec(String(e || '').trim());
  return m ? { name: m[1], id: m[2], animated: String(e).trim().startsWith('<a:') } : (e || undefined);
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** Components V2 panel: container (text + showcase image) + control rows. */
function buildPanelPayload(config) {
  const controls = buildColorPanelControls(config);
  const container = new ContainerBuilder().setAccentColor(hexToInt(config.image.titleColor || '#5865F2'));

  if (config.panel.message?.trim()) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(config.panel.message));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  }
  if (config.panel.image) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(config.panel.image)),
    );
  }

  const rows = [];
  if (controls.select) {
    rows.push(new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(controls.select.customId)
        .setPlaceholder(controls.select.placeholder.slice(0, 100))
        .addOptions(controls.select.options.map((o) => {
          const opt = new StringSelectMenuOptionBuilder()
            .setLabel(o.label.slice(0, 100))
            .setValue(o.value);
          if (o.desc) opt.setDescription(o.desc.slice(0, 100));
          if (o.emoji) opt.setEmoji(emojiOf(o.emoji));
          return opt;
        })),
    ));
  } else {
    for (const row of chunk(controls.buttons, 5)) {
      rows.push(new ActionRowBuilder().addComponents(row.map((b) => {
        const btn = new ButtonBuilder().setCustomId(b.customId).setStyle(buttonStyleOf(b.style));
        if (b.label) btn.setLabel(b.label);
        if (b.emoji) btn.setEmoji(emojiOf(b.emoji));
        return btn;
      })));
    }
  }
  if (controls.reset) {
    rows.push(new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(controls.reset.customId).setStyle(ButtonStyle.Danger).setLabel(controls.reset.label).setEmoji(controls.reset.emoji),
    ));
  }

  return { flags: MessageFlags.IsComponentsV2, components: [container, ...rows] };
}

module.exports = {
  // ── إرسال لوحة اختيار الألوان (Components V2 + الأزرار/القائمة) ──
  send_color_palette: async (msg, p) => {
    const target = resolveChannel(msg, p?.channelId || p?.channel);
    const settings = await loadColorRolesSettings(msg.guild.id);
    const payload = buildPanelPayload(settings);
    await target.send(payload);
    return `🎨 تم إرسال لوحة اختيار الألوان إلى <#${target.id}> بنجاح!`;
  },

  // ── منح لون لعضو ──
  assign_color_role: async (msg, p) => {
    const target = p?.userId || p?.user || p?.member || msg.author.id;
    const member = await mem(msg.guild, target);
    if (!member) throw new Error('العضو غير موجود');

    const settings = await loadColorRolesSettings(msg.guild.id);
    const items = settings.gradients && settings.gradients.length
      ? settings.gradients
      : (settings.customColors || []).map((hex, i) => ({ name: `لون ${i + 1}`, colors: [hex, hex] }));
    const index = parseInt(p?.colorIndex || p?.index || 0);
    const item = items[index] || null;
    const hex = item ? item.colors[Math.floor((item.colors.length - 1) / 2)] : (p?.colorHex || '#5865F2');

    const roleName = item ? `${settings.roleNaming?.prefix || ''}${item.name}${settings.roleNaming?.suffix || ''}` : `color・${index + 1}`;
    let role = msg.guild.roles.cache.find(r => r.name === roleName);
    if (!role) {
      role = await msg.guild.roles.create({
        name: roleName,
        color: hexToInt(hex),
        reason: 'DORX Color Roles',
      });
    }

    await member.roles.add(role);
    return `🎨 تم منح العضو **${member.user.username}** الرتبة الملونة **${roleName}** (${hex}) بنجاح.`;
  },

  // ── قراءة وحفظ إعدادات الألوان ──
  get_color_roles_config: async (msg) => {
    const cfg = await loadColorRolesSettings(msg.guild.id);
    return `🎨 **إعدادات رتب الألوان:**\n• الحالة: ${cfg.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• إعطاء لون عند الدخول: ${cfg.colorOnJoin ? 'نعم' : 'لا'}\n• عدد التدرجات المتوفرة: ${cfg.gradients?.length || 0} تدرج`;
  },

  save_color_roles_config: async (msg, p) => {
    const current = await loadColorRolesSettings(msg.guild.id);
    const updated = mergeColorRolesSettings({ ...current, ...(p?.data || p || {}) });
    const repos = getRepos();
    await repos.jsonDocumentRepo.save(SETTINGS_NS, msg.guild.id, updated);
    return `✅ تم حفظ إعدادات رتب الألوان بنجاح!`;
  },
};
