const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags,
} = require('discord.js');

module.exports = function (client, state) {
  const { conversationHistory, pendingActions } = state;

  client.on('interactionCreate', async (interaction) => {
    // ─── Slash command autocomplete ───
    if (interaction.isAutocomplete()) {
      try {
        const { handleAutocompleteInteraction } = require('../commands');
        await handleAutocompleteInteraction(interaction);
      } catch (e) {
        console.error('[Autocomplete Interaction Error]', e.message);
      }
      return;
    }

    // ─── Slash commands (real dashboard-managed commands) ───
    if (interaction.isChatInputCommand()) {
      try {
        const { handleCommandInteraction } = require('../commands');
        await handleCommandInteraction(interaction);
      } catch (e) {
        console.error('[Commands Interaction Error]', e.message);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: '❌ خطأ غير متوقع أثناء تنفيذ الأمر.', ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // Applications actions (buttons, modals). The codec owns the id shapes —
    // current ids are `app|…`-delimited, so a `startsWith('app_')` test would
    // silently drop every one of them.
    if (interaction.customId && require('../ActionTools/applications/ids').isApplicationsId(interaction.customId)) {
      try {
        const appHandler = require('../ActionTools/applications-handler');
        await appHandler.execute(interaction);
      } catch (e) {
        console.error('[Applications Interaction Error]', e.message);
        // Modal submits deferReply early, so a bare `reply` here would throw
        // "already deferred" and the applicant would never see the failure.
        try {
          if (interaction.deferred && !interaction.replied) {
            await interaction.followUp({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(async () => {
              await interaction.editReply({ content: `❌ خطأ: ${e.message}` }).catch(() => {});
            });
          } else if (!interaction.replied) {
            await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
          }
        } catch {}
      }
      return;
    }

    // ── Helper to render & edit Mushaf page with solid background and select menu ──
    async function renderAndEditMushaf(targetInteraction, targetPage, targetLayout) {
      const {
        fetchMushafPageBuffer,
        resolveMushafColors,
        getSurahForPage,
        buildMushafInteractiveRows,
      } = require('../commands/mushaf-helper');
      const { getRepos } = require('../services/db');
      const { mergeIslamicConfig } = require('../../shared/config/islamic-defaults');
      const {
        EmbedBuilder,
        ContainerBuilder,
        TextDisplayBuilder,
        SeparatorBuilder,
        MediaGalleryBuilder,
        MediaGalleryItemBuilder,
        MessageFlags,
        AttachmentBuilder,
      } = require('discord.js');

      let qCfg = mergeIslamicConfig({}).quran;
      try {
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault('islamic_settings', targetInteraction.guildId, {});
        qCfg = mergeIslamicConfig(stored).quran;
      } catch {}

      const { bgColor, fontColor } = resolveMushafColors(qCfg);
      const embedColor = qCfg.embedColor || '#10b981';
      const resolvedLayout = targetLayout || qCfg.mushafLayout || 'madinah-1405';
      const currentSurah = getSurahForPage(targetPage);

      const imgBuffer = await fetchMushafPageBuffer(targetPage, resolvedLayout, bgColor, fontColor);
      const attachment = new AttachmentBuilder(imgBuffer, { name: `mushaf-page-${targetPage}.png` });

      const container = new ContainerBuilder()
        .setAccentColor(parseInt(String(embedColor).replace('#', ''), 16) || 0x10b981)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## 📖 المصحف الشريف — صفحة ${targetPage}\n` +
            `-# سورة: **${currentSurah.name}** • رواية: ${resolvedLayout.replace(/-/g, ' ')} • صفحة ${targetPage}/604`
          )
        )
        .addSeparatorComponents((s) => s.setSpacing(1))
        .addMediaGalleryComponents(
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL(`attachment://mushaf-page-${targetPage}.png`)
          )
        );

      const rows = buildMushafInteractiveRows(targetPage, resolvedLayout);

      try {
        await targetInteraction.editReply({
          files: [attachment],
          components: [container, ...rows],
          flags: MessageFlags.IsComponentsV2,
        });
      } catch {
        const embed = new EmbedBuilder()
          .setColor(embedColor)
          .setTitle(`📖 المصحف الشريف — صفحة ${targetPage}`)
          .setDescription(`سورة: **${currentSurah.name}** • رواية: ${resolvedLayout.replace(/-/g, ' ')} • صفحة ${targetPage} من 604`)
          .setImage(`attachment://mushaf-page-${targetPage}.png`)
          .setFooter({ text: 'DORX Islamic Suite • المصحف الشريف' });
        await targetInteraction.editReply({
          files: [attachment],
          embeds: [embed],
          components: rows,
        });
      }
    }

    // ── Mushaf Surah Jump Select Menu ─────────────────────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === 'mushaf_select_surah') {
      try {
        await interaction.deferUpdate();
        const { SURAH_START_PAGES } = require('../commands/mushaf-helper');
        const surahNum = parseInt(interaction.values[0], 10) || 1;
        const targetPage = SURAH_START_PAGES[surahNum] || 1;
        await renderAndEditMushaf(interaction, targetPage);
      } catch (e) {
        console.error('[Mushaf Select Menu Error]', e.message);
        await interaction.followUp({ content: `❌ خطأ في الانتقال للسورة: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // ── Mushaf Page Navigation Buttons ────────────────────────────────────────
    if (interaction.isButton() && interaction.customId && interaction.customId.startsWith('mushaf_page_')) {
      const parts = interaction.customId.split('_');
      // Format: mushaf_page_<pageNum>_<layout> or mushaf_page_<pageNum>_<layout>_refresh
      if (parts.length >= 4 && !interaction.customId.endsWith('_refresh')) {
        try {
          await interaction.deferUpdate();
          const page = parseInt(parts[2], 10) || 1;
          const layout = parts.slice(3).join('_');
          await renderAndEditMushaf(interaction, page, layout);
        } catch (e) {
          console.error('[Mushaf Button Error]', e.message);
          await interaction.followUp({ content: `❌ خطأ في تحميل الصفحة: ${e.message}`, ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // Suggestions system (sg: vote buttons / status select / review buttons)
    if (interaction.customId && interaction.customId.startsWith('sg:')) {
      try {
        await require('../ActionTools/suggestions').handleInteraction(interaction);
      } catch (e) {
        console.error('[Suggestions Interaction Error]', e.message);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // /help category select (Components V2 help card)
    if (interaction.customId && interaction.customId.startsWith('help:cat:')) {
      try {
        await require('../commands/help-handler').handleHelpInteraction(interaction);
      } catch (e) {
        console.error('[Help Interaction Error]', e.message);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // /play V2 player card controls (pause/skip/stop/volume/loop)
    if (interaction.customId && interaction.customId.startsWith('pp_')) {
      try {
        await require('../music/player').handlePlayerButton(interaction);
      } catch (e) {
        console.error('[Player Interaction Error]', e.message);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    // Color Roles panel (cr:pick:<N> buttons, cr:menu select, cr:reset)
    if (interaction.customId && interaction.customId.startsWith('cr:')) {
      try {
        await require('../ActionTools/colorroles').handleInteraction(interaction);
      } catch (e) {
        console.error('[ColorRoles Interaction Error]', e.message);
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
        }
      }
      return;
    }

    let ticketTool = null;
    try {
      ticketTool = require('../ActionTools/ticket');
      await ticketTool.execute(interaction);
    } catch (e) {
      // Never swallow ticket errors silently — an unacknowledged interaction
      // shows the user "The application didn't respond in time".
      console.error('[Ticket Interaction Error]', e);
      try {
        if (interaction.deferred && !interaction.replied) {
          await interaction.editReply({ content: '❌ حدث خطأ أثناء تنفيذ العملية. حاول مرة أخرى.' }).catch(() => {});
        } else if (!interaction.replied) {
          await interaction.reply({ content: '❌ حدث خطأ أثناء تنفيذ العملية. حاول مرة أخرى.', flags: MessageFlags.Ephemeral }).catch(() => {});
        }
      } catch {}
    }

    // Owner DM buttons (subscriptions / codes)
    if (interaction.isButton() && interaction.customId && (interaction.customId.startsWith('ownersubs_') || interaction.customId.startsWith('ownercodes_'))) {
      try {
        const ownerDm = require('../owner');
        await ownerDm.handleButton(interaction);
      } catch (e) {
        console.error('[OwnerDM Button Error]', e.message);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Temp Voice control panel (buttons, modals, user/string selects) — prefix tv_
    if (interaction.customId && interaction.customId.startsWith('tv_')) {
      try {
        const tempVoice = require('../ActionTools/tempvoice');
        if (interaction.isAnySelectMenu && interaction.isAnySelectMenu()) {
          await tempVoice.handleUserSelect(interaction);
        } else {
          await tempVoice.handleInteraction(interaction);
        }
      } catch (e) {
        console.error('[TempVoice Interaction Error]', e.message);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Streak control panel (buttons + select menus) — prefix stk_
    if (interaction.customId && interaction.customId.startsWith('stk_')) {
      try {
        const streakPanel = require('../ActionTools/streak-panel');
        await streakPanel.handleInteraction(interaction);
      } catch (e) {
        console.error('[StreakPanel Interaction Error]', e.message);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Ticket actions
    if (ticketTool && typeof ticketTool.handleTicketActions === 'function') {
      await ticketTool.handleTicketActions(interaction);
    }
    if (ticketTool && typeof ticketTool.handleInteraction === 'function') {
      await ticketTool.handleInteraction(interaction);
    }

    // Music panel buttons
    if (interaction.customId && interaction.customId.startsWith('mp_')) {
      try {
        const { handleMusicButton, handleMusicSelect } = require('../music');
        if (interaction.isButton()) await handleMusicButton(interaction);
        else if (interaction.isStringSelectMenu()) await handleMusicSelect(interaction);
      } catch (e) {
        console.error('[MusicPanel Button Error]', e.message);
      }
      return;
    }

    if (!interaction.isButton()) return;

    // Top Level Leaderboard buttons
    if (interaction.customId.startsWith('toplvl_')) {
      try {
        const parts = interaction.customId.split('_');
        const direction = parts[1];
        const guildId = parts[2];
        const curPage = parseInt(parts[3]) || 1;
        const newPage = direction === 'next' ? curPage + 1 : curPage - 1;
        const { getRepos } = require('../services/db');
        const repos = getRepos();
        const PAGE_SIZE = 5;
        const allUsers = await repos.levelRepo.getByGuildId(guildId) || {};
        const sorted = Object.entries(allUsers)
          .map(([uid, d]) => ({ userId: uid, textXp: d.textXp || 0, textLevel: d.textLevel || 0, voiceXp: d.voiceXp || 0, voiceLevel: d.voiceLevel || 0 }))
          .sort((a, b) => (b.textXp + b.voiceXp) - (a.textXp + a.voiceXp));
        const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
        const page = Math.min(Math.max(1, newPage), totalPages);
        const slice = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
        const medals = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
        const lines = [];
        for (let i = 0; i < slice.length; i++) {
          const { userId, textLevel, voiceLevel, textXp, voiceXp } = slice[i];
          const globalRank = (page - 1) * PAGE_SIZE + i + 1;
          const medal = medals[globalRank - 1] || `**${globalRank}.**`;
          let name = `<@${userId}>`;
          try {
            const m = await interaction.guild.members.fetch(userId).catch(() => null);
            if (m) name = m.displayName || m.user.username;
          } catch {}
          lines.push(`${medal} **${name}** — 💬 LVL ${textLevel} (${textXp} XP) | 🎙️ LVL ${voiceLevel} (${voiceXp} XP)`);
        }
        const leaderboardContainer = new ContainerBuilder()
          .setAccentColor(0xFF6B00)
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `## 🏆 أعلى المستويات في ${interaction.guild.name}\n` +
              (lines.length ? lines.join('\n') : 'لا يوجد بيانات بعد.')
            )
          )
          .addSeparatorComponents(s => s.setSpacing(1))
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `-# 📄 صفحة ${page} من ${totalPages} | إجمالي الأعضاء: ${sorted.length}`
            )
          );
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`toplvl_prev_${guildId}_${page}`).setLabel('◀ السابقة').setStyle(ButtonStyle.Secondary).setDisabled(page <= 1),
          new ButtonBuilder().setCustomId(`toplvl_next_${guildId}_${page}`).setLabel('التالية ▶').setStyle(ButtonStyle.Primary).setDisabled(page >= totalPages),
        );
        await interaction.update({ components: [leaderboardContainer, row], flags: MessageFlags.IsComponentsV2 });
      } catch (e) {
        console.error('[TopLevel Button Error]', e.message);
        await interaction.reply({ content: '❌ حدث خطأ.', ephemeral: true }).catch(() => {});
      }
      return;
    }

    // ── Giveaway: join/leave button (legacy 'giveaway_entry' + scoped
    //    'giveaway_entry:{messageId}') ──
    if (interaction.customId === 'giveaway_entry' || interaction.customId.startsWith('giveaway_entry:')) {
      try {
        const {
          loadGiveaways, saveGiveaways, buildActiveGiveawayPayload,
          getMergedGiveawaySettings, checkMemberEligibility,
        } = require('../managers/giveaway.manager');
        const { resolveEffectiveRequirements } = require('../../shared/config/giveaways-defaults');
        const guildId = interaction.guildId;
        const userId  = interaction.user.id;
        const allGiveaways = await loadGiveaways();
        const key = Object.keys(allGiveaways).find(k =>
          allGiveaways[k].messageId === interaction.message.id ||
          allGiveaways[k].id === String(interaction.message.id)
        );
        if (!key || !allGiveaways[key] || allGiveaways[key].ended) {
          return interaction.reply({ content: '❌ هذه الهدية انتهت أو غير موجودة.', ephemeral: true });
        }
        const g = allGiveaways[key];
        if (!Array.isArray(g.participants)) g.participants = [];

        const alreadyIn = g.participants.includes(userId);
        const iconUrl = interaction.guild?.iconURL({ dynamic: true, size: 128 }) || undefined;

        // Entry-time eligibility pre-check (per-giveaway requirements +
        // guild-wide protections + required entry role). Leaving is always
        // allowed without checks.
        if (!alreadyIn) {
          const settings = await getMergedGiveawaySettings(guildId);
          const effReqs = resolveEffectiveRequirements(g, settings);
          if (effReqs && interaction.guild) {
            const check = await checkMemberEligibility(interaction.guild, userId, effReqs);
            if (!check.eligible) {
              return interaction.reply({ content: `❌ **لا تستوفي شروط المشاركة:**\n> ${check.reason}`, ephemeral: true });
            }
          }
        }

        if (alreadyIn) {
          g.participants = g.participants.filter(id => id !== userId);
          await saveGiveaways(allGiveaways);
        } else {
          g.participants.push(userId);
          await saveGiveaways(allGiveaways);
        }

        const payload = await buildActiveGiveawayPayload(g, iconUrl);
        // Re-render safely: a legacy-embed message edited with a V2 container
        // needs embeds/content explicitly cleared, otherwise Discord rejects
        // the edit with MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2
        // (which silently swallowed the click before this fix).
        try {
          if (payload.isComponentsV2 && payload.container) {
            await interaction.update({
              components: [payload.container, ...payload.components].filter(Boolean),
              flags: MessageFlags.IsComponentsV2,
            });
          } else {
            await interaction.update({
              content: payload.content ?? null,
              embeds: payload.embed ? [payload.embed] : [],
              components: payload.components.length ? payload.components : [],
            });
          }
        } catch (renderErr) {
          console.warn('[Giveaway Entry Button] re-render failed:', renderErr.message);
        }
        return interaction.followUp({
          content: alreadyIn
            ? '🚪 **تم إلغاء مشاركتك** في الهدية.'
            : `🎉 **تمت مشاركتك بنجاح!** الجائزة: **${g.prize}** — المشاركون: **${g.participants.length}**`,
          ephemeral: true,
        }).catch(() => {});
      } catch (e) {
        console.error('[Giveaway Entry Button Error]', e);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // ── Giveaway: view participants button (legacy 'giveaway_participants' +
    //    scoped 'giveaway_participants:{messageId}:{page}') ──
    if (interaction.customId === 'giveaway_participants' || interaction.customId.startsWith('giveaway_participants:')) {
      try {
        const { loadGiveaways } = require('../managers/giveaway.manager');
        const parts = interaction.customId.split(':');
        // Scoped id carries the giveaway messageId (needed on ephemeral pages
        // where interaction.message is the bot's own ephemeral reply).
        const scopedMessageId = parts.length >= 2 ? parts[1] : null;
        const page = Math.max(1, parseInt(parts[2], 10) || 1);
        const sourceMessageId = scopedMessageId || String(interaction.message.id);

        const allGiveaways = await loadGiveaways();
        let g = Object.values(allGiveaways).find(v => v && (v.messageId === sourceMessageId || v.id === sourceMessageId));
        if (!g) {
          const { loadEndedGiveaways } = require('../managers/giveaway.manager');
          const allEnded = await loadEndedGiveaways();
          g = Object.values(allEnded).find(v => v && (v.messageId === sourceMessageId || v.id === sourceMessageId));
        }
        if (!g) {
          return interaction.reply({ content: '❌ لم يتم العثور على بيانات هذه الهدية.', ephemeral: true });
        }

        const participants = Array.isArray(g.participants) ? g.participants : [];
        const PER_PAGE = 20;
        const totalPages = Math.max(1, Math.ceil(participants.length / PER_PAGE));
        const safePage = Math.min(page, totalPages);
        const slice = participants.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

        const listText = slice.length > 0
          ? slice.map((uid, i) => `**${(safePage - 1) * PER_PAGE + i + 1}.** <@${uid}>`).join('\n')
          : 'لا يوجد مشاركون بعد — كن أول من يشارك! 🎉';

        const { ActionRowBuilder: ARB, ButtonBuilder: BB, ButtonStyle: BS } = require('discord.js');
        const navRow = totalPages > 1 ? [new ARB().addComponents(
          new BB().setCustomId(`giveaway_participants:${sourceMessageId}:${safePage - 1}`)
            .setLabel('◀ السابقة').setStyle(BS.Secondary).setDisabled(safePage <= 1),
          new BB().setCustomId(`giveaway_participants:${sourceMessageId}:${safePage + 1}`)
            .setLabel('التالية ▶').setStyle(BS.Secondary).setDisabled(safePage >= totalPages),
        )] : [];

        const replyPayload = {
          content: `👥 **مشاركون في: ${g.prize}**\n📊 الإجمالي: **${participants.length}** | صفحة ${safePage} من ${totalPages}\n\n${listText}`,
          components: navRow,
          flags: 1 << 6, // Ephemeral
        };
        return interaction.reply(replyPayload).catch(() => {});
      } catch (e) {
        console.error('[Giveaway Participants Button Error]', e);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Verify button
    if (interaction.customId === 'verify_me') {
      try {
        const { getCustomMessagesConfig } = require('../ActionTools/custom-messages-cache');
        const customCfg = await getCustomMessagesConfig(interaction.guildId);
        const verifyCfg = customCfg.verify;
        // Use configured role if set, else fall back to name-based search
        let verifyRole = verifyCfg.roleId ? interaction.guild.roles.cache.get(verifyCfg.roleId) : null;
        if (!verifyRole) verifyRole = interaction.guild.roles.cache.find(r => r.name === '👤 عضو');
        if (verifyRole) {
          await interaction.member.roles.add(verifyRole);
        }
        const successMsg = verifyCfg.successMessage || '✅ **تم التحقق بنجاح!** مرحباً بك في السيرفر 🎉';
        await interaction.reply({ content: successMsg, ephemeral: true });
      } catch (e) {
        console.error('[Verify Button Error]', e.message);
        await interaction.reply({ content: '❌ حدث خطأ في التحقق.', ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Droxy buttons
    if (interaction.customId.startsWith('droxy_')) {
      try {
        const droxy = require('../ActionTools/droxy');
        await droxy.handleButton(interaction);
      } catch (e) {
        console.error('[Droxy Button Error]', e.message);
        await interaction.reply({ content: `❌ خطأ: ${e.message}`, ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Pending actions approval/cancel
    const [action, id] = interaction.customId.split('_');
    const data = pendingActions.get(id);
    if (!data) {
      if (action === 'approve' || action === 'cancel') {
        return interaction.reply({ content: '❌ هذا الطلب انتهت صلاحيته. يرجى طلب الإجراء مرة أخرى.', ephemeral: true });
      }
      return;
    }
    if (interaction.user.id !== data.userId) {
      return interaction.reply({ content: '❌ هذا الزر مخصص لصاحب الطلب فقط.', ephemeral: true });
    }
    try {
      const cleanInitial = (data.initialContent || '').replace(/\[\w+:\s*[^\]]+\]/g, '').trim();
      if (action === 'approve') {
        await interaction.update({ content: `${cleanInitial}\n\n<a:loading_tik:1519369614067499160> جاري تنفيذ الإجراء المعتمد...`, components: [] });
        try {
          const Executor = require('../core/executor');
          const executor = new Executor(data.message, client);
          await executor.execute({ plan: data.actions, mode: 'update' });
          await interaction.editReply({ content: `${cleanInitial}\n\n✅ تم تنفيذ الإجراء بنجاح.`, components: [] });
          conversationHistory.delete(data.userId);
          pendingActions.delete(id);
        } catch (err) {
          await interaction.editReply({ content: `${cleanInitial}\n\n❌ فشل التنفيذ: ${err.message}`, components: [] });
        }
      } else {
        pendingActions.delete(id);
        await interaction.update({ content: `${cleanInitial}\n\n❌ تم إلغاء الإجراء.`, components: [] });
      }
    } catch (e) {
      console.error('[Interaction Error]', e);
    }
  });
};
