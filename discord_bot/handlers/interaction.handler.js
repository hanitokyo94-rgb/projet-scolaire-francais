const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MessageFlags,
} = require('discord.js');

module.exports = function (client, state) {
  const { conversationHistory, pendingActions } = state;

  client.on('interactionCreate', async (interaction) => {
    try {
      const ticketTool = require('../ActionTools/ticket');
      await ticketTool.execute(interaction);
    } catch (e) {
      console.error('Error handling interaction:', e);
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
        await interaction.update({ embeds: [], components: [leaderboardContainer, row], flags: MessageFlags.IsComponentsV2 });
      } catch (e) {
        console.error('[TopLevel Button Error]', e.message);
        await interaction.reply({ content: '❌ حدث خطأ.', ephemeral: true }).catch(() => {});
      }
      return;
    }

    // Verify button
    if (interaction.customId === 'verify_me') {
      try {
        const verifyRole = interaction.guild.roles.cache.find(r => r.name === '👤 عضو');
        if (verifyRole) {
          await interaction.member.roles.add(verifyRole);
          await interaction.reply({ content: '✅ **تم التحقق بنجاح!** مرحباً بك في السيرفر 🎉', ephemeral: true });
        } else {
          await interaction.reply({ content: '✅ تم التحقق!', ephemeral: true });
        }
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
