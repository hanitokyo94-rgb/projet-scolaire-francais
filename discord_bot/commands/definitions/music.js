'use strict';
// ─── Commands · definitions/music.js ─────────────────────────────────────────
// Music commands wired to the existing Lavalink engine (the same engine the
// music panel and AI actions use) — no second playback implementation.

const OPT = { STRING: 3 };

module.exports = [
  {
    id: 'play',
    name: 'play',
    category: 'music',
    defaultPermission: null,
    registration: () => ({
      name: 'play',
      description: 'Play a track or playlist',
      description_localizations: { ar: 'تشغيل مقطع أو قائمة تشغيل' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'query', description: 'Track name or URL', description_localizations: { ar: 'اسم الأغنية أو الرابط' }, required: true, max_length: 200 }],
    }),
    execute: async (interaction, ctx) => {
      const query = interaction.options.getString('query');
      // Search + voice join can exceed 3s — defer (dispatcher editReply()s).
      await interaction.deferReply().catch(() => {});
      const mockMsg = {
        guildId: interaction.guild.id,
        guild: interaction.guild,
        channelId: interaction.channel.id,
        channel: interaction.channel,
        author: { id: interaction.user.id },
        member: interaction.member,
        client: ctx.client,
      };
      const result = await require('../../lavalink').playMusic(mockMsg, query, interaction.user.id);
      return { content: typeof result === 'string' ? result : '✅ Queued.', ephemeral: false };
    },
  },

  {
    id: 'skip',
    name: 'skip',
    category: 'music',
    defaultPermission: null,
    registration: () => ({
      name: 'skip',
      description: 'Skip the current track',
      description_localizations: { ar: 'تخطي المقطع الحالي' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const result = await require('../../lavalink').skipTrack(interaction.guild.id);
      return { content: typeof result === 'string' ? result : '⏭️ Skipped.', ephemeral: false };
    },
  },

  {
    id: 'queue',
    name: 'queue',
    category: 'music',
    defaultPermission: null,
    registration: () => ({
      name: 'queue',
      description: 'Show the music queue',
      description_localizations: { ar: 'عرض قائمة الموسيقى' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const result = require('../../lavalink').showQueue(interaction.guild.id);
      const content = typeof result === 'string' ? result : null;
      if (!content) return { content: ctx.bi('The queue is empty.', 'قائمة التشغيل فاضية.'), ephemeral: true };
      return { content, ephemeral: false };
    },
  },
];
