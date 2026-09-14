'use strict';
// ─── Commands · definitions/fun.js ───────────────────────────────────────────
// Fun commands: meme, 8ball, coinflip, rps.

const OPT = { STRING: 3 };

const EIGHT_BALL = [
  'It is certain.', 'Without a doubt.', 'Yes, definitely.', 'Most likely.',
  'Outlook good.', 'Signs point to yes.', 'Reply hazy — try again.', 'Ask again later.',
  'Better not tell you now.', 'Don\'t count on it.', 'My reply is no.', 'Very doubtful.',
  'أكيد!', 'بلا شك!', 'غالباً نعم.', 'الآفاق إيجابية ✨', 'مممم… اسأل تاني 🤔', 'لوكن عادلة 👀', 'لأ، بالتأكيد لا.', 'الاحتمالات ضعيفة.',
];

module.exports = [
  {
    id: 'meme',
    name: 'meme',
    category: 'fun',
    defaultPermission: null,
    registration: () => ({
      name: 'meme',
      description: 'Fetch a random meme',
      description_localizations: { ar: 'جلب ميم عشوائي' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      // External fetch with a hard timeout; degrade gracefully offline.
      await interaction.deferReply().catch(() => {});
      const axios = require('axios');
      const { EmbedBuilder } = require('discord.js');
      try {
        const res = await axios.get('https://meme-api.com/gimme', { timeout: 6000 });
        const meme = res?.data;
        if (!meme?.url) throw new Error('bad payload');
        const embed = new EmbedBuilder().setColor(0xFF6B00).setTitle(meme.title || 'Meme').setImage(meme.url).setFooter({ text: `r/${meme.subreddit || 'memes'}` });
        return { embeds: [embed] };
      } catch {
        return { content: ctx.bi('Couldn\'t fetch a meme right now — try again in a moment.', 'معرفت أجيب ميم دلوقتي — جرب تاني بعد شوية.') + ' 😅', ephemeral: true };
      }
    },
  },

  {
    id: '8ball',
    name: '8ball',
    category: 'fun',
    defaultPermission: null,
    registration: () => ({
      name: '8ball',
      description: 'Ask the magic 8-ball a question',
      description_localizations: { ar: 'اسأل الكرة السحرية' },
      dm_permission: false,
      options: [{ type: OPT.STRING, name: 'question', description: 'Your question', description_localizations: { ar: 'سؤالك' }, required: true, max_length: 200 }],
    }),
    execute: async (interaction, ctx) => {
      const question = interaction.options.getString('question');
      const answer = EIGHT_BALL[Math.floor(Math.random() * EIGHT_BALL.length)];
      return { embeds: [require('../helpers').droxEmbed(ctx.lang, '🎱 ' + ctx.bi('Magic 8-ball', 'الكرة السحرية'), `❓ ${question}\n\n🔮 **${answer}**`)] };
    },
  },

  {
    id: 'coinflip',
    name: 'coinflip',
    category: 'fun',
    defaultPermission: null,
    registration: () => ({
      name: 'coinflip',
      description: 'Flip a coin',
      description_localizations: { ar: 'ارمِ عملة معدنية' },
      dm_permission: false,
    }),
    execute: async (interaction, ctx) => {
      const heads = Math.random() < 0.5;
      const result = heads ? '🪙 **' + ctx.bi('Heads', 'صورة') + '**' : '🪙 **' + ctx.bi('Tails', 'كتابة') + '**';
      return { embeds: [require('../helpers').droxEmbed(ctx.lang, ctx.bi('Coin flip', 'رمي العملة'), result)] };
    },
  },

  {
    id: 'rps',
    name: 'rps',
    category: 'fun',
    defaultPermission: null,
    registration: () => ({
      name: 'rps',
      description: 'Play rock-paper-scissors',
      description_localizations: { ar: 'لعبة حجر ورقة مقص' },
      dm_permission: false,
      options: [{
        type: OPT.STRING, name: 'choice', description: 'Your move', description_localizations: { ar: 'حركتك' }, required: true,
        choices: [
          { name: '🪨 rock · حجر', value: 'rock' },
          { name: '📄 paper · ورقة', value: 'paper' },
          { name: '✂️ scissors · مقص', value: 'scissors' },
        ],
      }],
    }),
    execute: async (interaction, ctx) => {
      const choice = interaction.options.getString('choice');
      const moves = ['rock', 'paper', 'scissors'];
      const botMove = moves[Math.floor(Math.random() * 3)];
      const EMOJI = { rock: '🪨', paper: '📄', scissors: '✂️' };
      const NAMES = { rock: ctx.bi('Rock', 'حجر'), paper: ctx.bi('Paper', 'ورقة'), scissors: ctx.bi('Scissors', 'مقص') };
      const beat = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
      let outcome;
      if (choice === botMove) outcome = ctx.bi('It\'s a tie!', 'تعادل! 🤝');
      else if (beat[choice] === botMove) outcome = ctx.bi('You win! 🎉', 'كسبت! 🎉');
      else outcome = ctx.bi('I win! 😎', 'كسبت أنا! 😎');
      return { embeds: [require('../helpers').droxEmbed(ctx.lang, ctx.bi('Rock · Paper · Scissors', 'حجر ورقة مقص'), `أنت ${EMOJI[choice]} **${NAMES[choice]}** — أنا ${EMOJI[botMove]} **${NAMES[botMove]}**\n\n${outcome}`)] };
    },
  },
];
