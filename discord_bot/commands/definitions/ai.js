'use strict';
// ─── Commands · definitions/ai.js ────────────────────────────────────────────
// /ask — a direct line to the Drox AI. Uses the exact same askAI() pipeline
// as the mention-triggered agent (usage tracking + plan limits included),
// so dashboard plan limits apply automatically.

const OPT = { STRING: 3 };
const { droxEmbed } = require('../helpers');

module.exports = [
  {
    id: 'ask',
    name: 'ask',
    category: 'ai',
    defaultPermission: null,
    registration: () => ({
      name: 'ask',
      description: 'Ask the Drox AI a question',
      description_localizations: { ar: 'اسأل ذكاء دروكس الاصطناعي' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'question', description: 'Your question', description_localizations: { ar: 'سؤالك' }, required: true, max_length: 1000 }],
    }),
    execute: async (interaction, ctx) => {
      const question = interaction.options.getString('question');
      // LLM latency — defer immediately (dispatcher detects and editReply()s).
      await interaction.deferReply().catch(() => {});
      const repos = ctx.repos();
      // Same plan resolution the message handler uses.
      let plan = 'free';
      try {
        const sub = await repos.subscriptionRepo.getByGuildId(interaction.guild.id);
        if (sub && sub.status === 'active' && (sub.plan === 'PRO' || sub.plan === 'MAX')) plan = sub.plan;
      } catch { /* DB hiccup → free tier limits */ }
      const ai = require('../../services/ai.service');
      const answer = await ai.askAI(
        [{ role: 'user', content: question }],
        { guild: interaction.guild, author: { id: interaction.user.id } },
        plan,
        ctx.lang,
      );
      const text = typeof answer === 'string' ? answer : answer?.content || ctx.bi('The AI did not return an answer — try again.', 'الذكاء الاصطناعي رجّع رد فاضي — جرب تاني.');
      // Discord hard limit: 4096 chars per message content.
      const trimmed = text.length > 3900 ? `${text.slice(0, 3900)}…` : text;
      return { embeds: [droxEmbed(ctx.lang, '🤖 Drox', trimmed).setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL({ size: 64 }) })] };
    },
  },
];
