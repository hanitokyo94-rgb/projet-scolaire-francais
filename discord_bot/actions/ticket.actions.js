const { resolveChannel } = require('../utils/helpers');

module.exports = {
  create_ticket: async (msg, p) => {
    const name = p.name || `ticket-${msg.author.username}`;
    const c = await msg.guild.channels.create({
      name: name.toLowerCase().replace(/\s+/g, '-'),
      type: 0,
      parent: p.categoryId || undefined,
      permissionOverwrites: [
        { id: msg.guild.roles.everyone.id, deny: ['ViewChannel'] },
        { id: msg.author.id, allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory'] },
      ],
    });
    await c.send(`🎫 مرحباً <@${msg.author.id}>، تذكرتك في **${c.name}**`);
    return `🎫 تم إنشاء التذكرة **${c.name}** (${c})`;
  },

  close_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    if (c.name.startsWith('ticket-') || c.name.startsWith('ticket')) {
      await c.delete('تم إغلاق التذكرة');
      return `🗑️ تم إغلاق التذكرة **${c.name}**`;
    }
    throw new Error('هذه القناة ليست تذكرة');
  },

  add_user_to_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.permissionOverwrites.edit(p.userId, { ViewChannel: true, SendMessages: true, ReadMessageHistory: true });
    return `✅ تم إضافة <@${p.userId}> إلى التذكرة`;
  },

  remove_user_from_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.permissionOverwrites.delete(p.userId);
    return `✅ تم إزالة <@${p.userId}> من التذكرة`;
  },

  rename_ticket: async (msg, p) => {
    const c = resolveChannel(msg, p.channelId || msg.channelId);
    await c.setName(p.name || p.newName);
    return `✏️ تم تغيير اسم التذكرة إلى **${p.name || p.newName}**`;
  },

  get_tickets: async (msg, p) => {
    const { getRepos } = require('../services/db');
    const repos = getRepos();
    const guildTickets = await repos.ticketRepo.getByGuildId(msg.guild.id);
    if (!guildTickets || Object.keys(guildTickets).length === 0) {
      return '🎫 لا توجد إعدادات لوحات تذاكر مسجلة حالياً لهذا السيرفر.';
    }
    // Exclude the bot's runtime guild-state row (keyed by guildId) — the agent
    // should only see real panel config rows.
    const configs = Object.entries(guildTickets)
      .filter(([k, v]) => {
        if (!v || typeof v !== 'object') return false;
        const isGuildState = k === msg.guild.id && Boolean(
          v.activeTickets || v.staffPoints || v.lastClosedTickets || v.configs || v.config || v.idleConfig
        );
        return !isGuildState;
      })
      .map(([, v]) => v);
    if (configs.length === 0) {
      return '🎫 لا توجد إعدادات لوحات تذاكر مسجلة حالياً لهذا السيرفر.';
    }
    return `🎫 **لوحات التذاكر المتاحة:**\n\`\`\`json\n${JSON.stringify(configs, null, 2)}\n\`\`\``;
  },

  save_tickets: async (msg, p) => {
    const { getRepos } = require('../services/db');
    const repos = getRepos();
    const ticketTool = require('../ActionTools/ticket');

    const panelId = p.panelId || Date.now().toString();
    const targetChannel = p.channelId ? p.channelId.replace(/[<#>]/g, '') : msg.channelId;
    const name = p.panelName || 'نظام التذاكر';
    const supportRole = p.supportRoleId ? p.supportRoleId.replace(/[<@&\s]/g, '') : '';
    const category = p.categoryId ? p.categoryId.replace(/[<#>\s]/g, '') : '';

    const guildTickets = await repos.ticketRepo.getByGuildId(msg.guild.id) || {};
    const existing = guildTickets[panelId] || {};

    const option = {
      label: p.buttonLabel || 'الدعم الفني',
      description: 'افتح تذكرة للتواصل مع الإدارة',
      role: supportRole || existing.options?.[0]?.role || '',
      category: category || existing.options?.[0]?.category || '',
      emoji: '🎫',
      buttonStyle: p.buttonStyle || 'Primary',
      nameFormat: '{username}-ticket',
      modal: { enabled: false, questions: [] }
    };

    const config = {
      id: panelId,
      name,
      type: 'embed',
      mode: 'button',
      buttonStyle: p.buttonStyle || 'Primary',
      embeds: [
        {
          title: p.embedTitle || `🎫 ${name}`,
          description: p.embedDescription || 'اضغط على الزر أدناه لفتح تذكرة تواصل مع فريق الدعم الفني.',
          color: 15235085,
          author: { name: msg.guild.name, icon_url: msg.guild.iconURL() || '' },
          footer: { text: 'Drox Support System', icon_url: '' }
        }
      ],
      options: [option],
      targetChannel,
      claimRoles: supportRole ? [supportRole] : [],
      mentionRoles: supportRole ? [supportRole] : [],
      logChannel: p.logChannelId ? p.logChannelId.replace(/[<#>]/g, '') : (existing.logChannel || ''),
      feedbackChannel: '',
      requireRatingFeedback: false,
      ratingReactions: {},
      pointsSystem: { enabled: false, claimPoints: 0, rewards: [] },
      welcomeEmbed: {
        title: '🎫 تذكرة جديدة',
        description: 'مرحبًا بك! فريق الدعم الفني سيتواجد للرد عليك في أقرب وقت.',
        color: 15235085,
      },
      ticketButtons: {
        claim: { label: 'استلام', emoji: '🙋' },
        unclaim: { label: 'تنازل', emoji: '↩️' },
        close: { label: 'إغلاق', emoji: '🔒' }
      },
      featuresMenu: {
        placeholder: 'اختر...',
        options: [{ label: 'نقل', value: 'move', emoji: '📂' }]
      },
      supportHours: { enabled: false, timezone: 'UTC', days: {} },
      disabled: false,
      guildId: msg.guild.id,
    };

    await repos.ticketRepo.save(panelId, config);

    try {
      await ticketTool.handleTicketUpdate(msg.guild, config);
    } catch (e) {
      console.error('[Ticket Setup Action] handleTicketUpdate failed:', e.message);
      return `⚠️ تم حفظ الإعدادات بنجاح، ولكن فشل إرسال اللوحة في الديسكورد: ${e.message}`;
    }

    return `✅ تم حفظ نظام التذاكر **${name}** ونشر اللوحة بنجاح في القناة!`;
  },
};
