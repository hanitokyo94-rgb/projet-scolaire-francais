'use strict';
// ─── Commands · help-handler.js — interactive Components V2 help ─────────────
// The /help command is no longer a plain embed: it renders a V2 card with a
// category SELECT MENU and a links row (Support / Invite / Docs). Picking a
// category edits the same message in place with that category's commands in
// detail (name, description, aliases).
//
// Interaction routing: interaction.handler.js forwards every customId that
// starts with `help:cat:` here.

const {
  ActionRowBuilder,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  StringSelectMenuBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { ACCENT, v2, footerLine, linkRow } = require('./v2');

const SELECT_PREFIX = 'help:cat:';

const CATEGORY_META = {
  moderation: { emoji: '🛡️', label: ['Moderation', 'الإدارة'], },
  utility: { emoji: '🧰', label: ['Utility', 'عامة'] },
  leveling: { emoji: '🏆', label: ['Leveling', 'المستويات'] },
  music: { emoji: '🎵', label: ['Music', 'الموسيقى'] },
  islamic: { emoji: '☪️', label: ['Islamic', 'إسلاميات'] },
};

function metaFor(category) {
  return CATEGORY_META[category] || { emoji: '•', label: [category, category] };
}

/** Group the LIVE merged config into categories (enabled commands only). */
function visibleCategories(config) {
  const map = new Map();
  for (const entry of config?.commands || []) {
    if (!entry || entry.enabled === false) continue;
    if (!map.has(entry.category)) map.set(entry.category, []);
    map.get(entry.category).push(entry);
  }
  return map;
}

function selectRow(lang, config, guildId) {
  const isAr = lang === 'ar';
  const options = [{
    label: isAr ? '🏠 نظرة عامة' : '🏠 Overview',
    description: isAr ? 'كل التصنيات بإختصار' : 'All categories at a glance',
    value: 'overview',
  }];
  for (const [category, list] of visibleCategories(config)) {
    const meta = metaFor(category);
    options.push({
      label: `${meta.emoji} ${isAr ? meta.label[1] : meta.label[0]}`.slice(0, 100),
      description: (isAr ? `${list.length} أوامر متاحة` : `${list.length} enabled commands`).slice(0, 100),
      value: category,
    });
  }
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`${SELECT_PREFIX}${guildId}`)
      .setPlaceholder(isAr ? '📖 اختر تصنيف الأوامر…' : '📖 Pick a command category…')
      .addOptions(options.slice(0, 25)),
  );
}

function helpHomeContainer(lang, config, guild, client) {
  const isAr = lang === 'ar';
  const cats = visibleCategories(config);
  const total = [...cats.values()].reduce((n, l) => n + l.length, 0);
  const botName = client?.user?.username || 'Bot';
  const container = new ContainerBuilder().setAccentColor(ACCENT);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# 🤖 ${botName} — ${isAr ? 'دليل الأوامر' : 'Commands Guide'}`),
    new TextDisplayBuilder().setContent(isAr
      ? 'اختر تصنيفاً من القائمة تحت لعرض أوامره بالتفصيل — الأوامر تُدار مباشرة من لوحة التحكم وينعكس هنا فوراً.'
      : 'Pick a category from the menu below to browse its commands in detail — commands are managed live from the dashboard.'),
  );

  const avatar = client?.user?.displayAvatarURL?.({ size: 256 });
  const head = new SectionBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**${total}** ${isAr ? 'أمر مفعّل في' : 'enabled commands in'} **${guild?.name || '—'}**\n` +
      `**${cats.size}** ${isAr ? 'تصنيفات · بريفكس + سلاش + اختصارات نصية' : 'categories · prefix + slash + text shortcuts'}`,
    ),
  );
  if (avatar) head.setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar));
  container.addSectionComponents(head);

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  container.addActionRowComponents(selectRow(lang, config, guild?.id));
  container.addActionRowComponents(linkRow(lang));
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerLine(botName)));
  return container;
}

function categoryContainer(lang, config, category, guild, client) {
  const isAr = lang === 'ar';
  const list = visibleCategories(config).get(category) || [];
  const meta = metaFor(category);
  const botName = client?.user?.username || 'Bot';
  const container = new ContainerBuilder().setAccentColor(ACCENT);

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${meta.emoji} ${isAr ? meta.label[1] : meta.label[0]}`),
    new TextDisplayBuilder().setContent(isAr
      ? `${list.length} ${list.length === 1 ? 'أمر' : 'أوامر'} متاحة في هذا التصنيف — مفعّلة الآن في هذا السيرفر.`
      : `${list.length} ${list.length === 1 ? 'command' : 'commands'} available — currently enabled on this server.`),
  );
  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));

  // Command details, chunked into TextDisplays within the 4000-char budget.
  let buf = '';
  const flush = () => {
    if (!buf.trim()) return;
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(buf.trimEnd()));
    buf = '';
  };
  for (const entry of list) {
    const desc = (isAr ? entry.descriptionAr || entry.description : entry.description) || '';
    const aliases = Array.isArray(entry.aliases) && entry.aliases.length
      ? `\n-# ${isAr ? 'اختصارات نصية' : 'text aliases'}: ${entry.aliases.slice(0, 10).map((a) => `\`${a}\``).join(' ')}`
      : '';
    const line = `**/${entry.name}** — ${desc}${aliases}\n\n`;
    if (buf.length + line.length > 3600) flush();
    buf += line;
  }
  flush();

  container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
  container.addActionRowComponents(selectRow(lang, config, guild?.id));
  container.addActionRowComponents(linkRow(lang));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(footerLine(botName)));
  return container;
}

/** Payload builder used by the /help command definition. */
async function buildHelpPayload(ctx, interaction) {
  const config = await ctx.loadConfig();
  const container = helpHomeContainer(ctx.lang, config, interaction.guild, interaction.client);
  return v2(container);
}

/** Select-menu handler (interaction.handler.js routes `help:cat:` here). */
async function handleHelpInteraction(interaction) {
  if (!interaction.isStringSelectMenu?.()) return false;
  if (!interaction.customId?.startsWith(SELECT_PREFIX)) return false;
  try {
    const guildId = interaction.guild?.id;
    const value = interaction.values?.[0] || 'overview';
    const { getGuildLang } = require('./i18n');
    const { loadCommandConfig } = require('./index');
    let repos = null;
    try { repos = require('../services/db').getRepos(); } catch { /* not ready */ }
    const lang = await getGuildLang(repos, guildId);
    const config = await loadCommandConfig(guildId);
    const container = value === 'overview'
      ? helpHomeContainer(lang, config, interaction.guild, interaction.client)
      : categoryContainer(lang, config, value, interaction.guild, interaction.client);
    await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    return true;
  } catch (e) {
    console.error('[Help] interaction failed:', e.message);
    await interaction.reply({ content: `❌ ${e.message}`, flags: MessageFlags.Ephemeral }).catch(() => {});
    return true;
  }
}

module.exports = { SELECT_PREFIX, buildHelpPayload, handleHelpInteraction };
