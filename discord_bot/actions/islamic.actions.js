'use strict';

const axios = require('axios');
const { EmbedBuilder, PermissionFlagsBits, ChannelType, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags } = require('discord.js');
const { getRepos } = require('../services/db');
const { mergeIslamicConfig } = require('../../shared/config/islamic-defaults');
const { resolveChannel } = require('../utils/helpers');

/** Map reciter ID (quran.com) → everyayah.com folder */
function _everyayahFolder(reciterId) {
  const MAP = {
    '7': 'Alafasy_128kbps', '1': 'AbdulSamad_128kbps_withbismillah',
    '2': 'Husary_128kbps', '3': 'Minshawi_128kbps_mujawwad',
    '4': 'Minshawy_Murattal_128kbps', '5': 'Mohammad_al_Tablaway_128kbps',
    '6': 'Maher_AlMuaiqly_128kbps', '9': 'Ghamadi_40kbps',
    '12': 'Muhammad_Jibreel_128kbps', '13': 'Hudhaify_128kbps',
  };
  return MAP[String(reciterId)] || 'Alafasy_128kbps';
}

const PRAYER_AR = {
  Fajr: 'الفجر',
  Sunrise: 'الشروق',
  Dhuhr: 'الظهر',
  Asr: 'العصر',
  Sunset: 'الغروب',
  Maghrib: 'المغرب',
  Isha: 'العشاء',
  Imsak: 'الإمساك',
  Midnight: 'منتصف الليل',
};

const PRAYER_EMOJIS = {
  Fajr: '🌅',
  Sunrise: '🌄',
  Dhuhr: '☀️',
  Asr: '🌇',
  Sunset: '🌆',
  Maghrib: '🌆',
  Isha: '🌙',
};

const ADKAR_MORNING = [
  'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.',
  'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ.',
  'سَيِّدُ الِاسْتِغْفَارِ: اللَّهُمَّ أَنْتَ رَبِّي لاَ إِلَهَ إِلاَّ أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لاَ يَغْفِرُ الذُّنُوبَ إِلاَّ أَنْتَ.',
  'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ (3 مرات).',
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ (3 مرات).'
];

const ADKAR_EVENING = [
  'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ.',
  'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.',
  'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (3 مرات).',
  'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي.',
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ (100 مرة).'
];

const ADKAR_SLEEP = [
  'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ.',
  'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ (3 مرات).',
  'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.'
];

async function getGuildIslamicConfig(guildId) {
  try {
    const repos = getRepos();
    const stored = await repos.jsonDocumentRepo.getOrDefault('islamic_settings', guildId, {});
    return mergeIslamicConfig(stored);
  } catch {
    return mergeIslamicConfig({});
  }
}

module.exports = {
  // ── مواقيت الصلاة والأذان ──
  show_prayer_times: async (msg, p) => {
    const cfg = await getGuildIslamicConfig(msg.guild.id);
    const city = p?.city || cfg.adan.city || 'Makkah';
    const country = p?.country || cfg.adan.country || 'Saudi Arabia';
    const method = cfg.adan.method || 4;

    try {
      const res = await axios.get('https://api.aladhan.com/v1/timingsByCity', {
        params: { city, country, method },
        timeout: 10000,
      });

      const data = res.data?.data;
      if (!data) throw new Error('تعذر جلب بيانات مواقيت الصلاة');

      const timings = data.timings;
      const dateHijri = data.date?.hijri;
      const dateGregorian = data.date?.gregorian;

      const embed = new EmbedBuilder()
        .setColor(cfg.adan.embedColor || '#10B981')
        .setTitle(`🕌 مواقيت الصلاة — ${city}, ${country}`)
        .setDescription(
          `📅 **التاريخ الهجري:** ${dateHijri?.day} ${dateHijri?.month?.ar} ${dateHijri?.year} هـ\n` +
          `📆 **التاريخ الميلادي:** ${dateGregorian?.date}`
        )
        .addFields([
          { name: `${PRAYER_EMOJIS.Fajr} الفجر`, value: `\`${timings.Fajr}\``, inline: true },
          { name: `${PRAYER_EMOJIS.Sunrise} الشروق`, value: `\`${timings.Sunrise}\``, inline: true },
          { name: `${PRAYER_EMOJIS.Dhuhr} الظهر`, value: `\`${timings.Dhuhr}\``, inline: true },
          { name: `${PRAYER_EMOJIS.Asr} العصر`, value: `\`${timings.Asr}\``, inline: true },
          { name: `${PRAYER_EMOJIS.Maghrib} المغرب`, value: `\`${timings.Maghrib}\``, inline: true },
          { name: `${PRAYER_EMOJIS.Isha} العشاء`, value: `\`${timings.Isha}\``, inline: true },
        ])
        .setFooter({ text: 'DORX Islamic Suite • خدمة الأذان ومواقيت الصلاة' })
        .setTimestamp();

      const targetCh = p?.channelId ? resolveChannel(msg, p.channelId) : msg.channel;
      await targetCh.send({ embeds: [embed] });
      return `🕌 تم عرض مواقيت الصلاة لمدينة **${city}** بنجاح!`;
    } catch (e) {
      return `❌ خطأ في جلب مواقيت الصلاة: ${e.message}`;
    }
  },

  // ── الأذكار اليومية ──
  send_adkar: async (msg, p) => {
    const type = (p?.type || 'morning').toLowerCase();
    const targetCh = resolveChannel(msg, p?.channelId || p?.channel);

    let title = '☀️ أذكار الصباح';
    let adkarList = ADKAR_MORNING;
    let color = '#F59E0B';

    if (type.includes('even') || type.includes('مساء')) {
      title = '🌙 أذكار المساء';
      adkarList = ADKAR_EVENING;
      color = '#6366F1';
    } else if (type.includes('sleep') || type.includes('نوم')) {
      title = '🛌 أذكار النوم';
      adkarList = ADKAR_SLEEP;
      color = '#3B82F6';
    }

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(`✨ ${title}`)
      .setDescription(adkarList.map((dikr, i) => `**${i + 1}.** ${dikr}`).join('\n\n'))
      .setFooter({ text: 'DORX Islamic Suite • أذكار المسلم' })
      .setTimestamp();

    await targetCh.send({ embeds: [embed] });
    return `✅ تم إرسال **${title}** إلى <#${targetCh.id}> بنجاح.`;
  },

  // ── آية من القرآن الكريم ──
  send_ayah: async (msg, p) => {
    const targetCh = resolveChannel(msg, p?.channelId || p?.channel);
    try {
      // Fetch Uthmani text (no audio issues — separate CDN for audio)
      let endpoint = 'https://api.alquran.cloud/v1/ayah/random/quran-uthmani';
      if (p?.surah && p?.ayah) {
        endpoint = `https://api.alquran.cloud/v1/ayah/${p.surah}:${p.ayah}/quran-uthmani`;
      }

      const res = await axios.get(endpoint, { timeout: 10000 });
      const data = res.data?.data;
      if (!data) throw new Error('تعذر جلب الآية الكريمة');

      const surahName = data.surah?.name || '';
      const surahNum = data.surah?.number || 1;
      const ayahNum = data.numberInSurah || 1;
      const text = data.text;

      // Build reliable audio URL from everyayah.com (open CDN, no auth needed)
      const surahPadded = String(surahNum).padStart(3, '0');
      const ayahPadded = String(ayahNum).padStart(3, '0');
      const reciterId = p?.reciter || '7'; // Default: Alafasy
      const folder = _everyayahFolder(reciterId);
      const audioUrl = `https://everyayah.com/data/${folder}/${surahPadded}${ayahPadded}.mp3`;

      // Components V2: Rich container with verse text + audio
      const container = new ContainerBuilder()
        .setAccentColor(0x10b981)
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `## 📖 ${surahName} — آية رقم ${ayahNum}\n\n**﴿ ${text} ﴾**`
          )
        )
        .addSeparatorComponents((s) => s.setSpacing(1))
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(
            `[🔊 استمع للآية بصوت مشاري العفاسي](${audioUrl})\n-# DORX Islamic Suite • المصحف الشريف`
          )
        );

      try {
        await targetCh.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
      } catch {
        // Fallback to classic embed
        const embed = new EmbedBuilder()
          .setColor('#10B981')
          .setTitle(`📖 ${surahName} — آية رقم ${ayahNum}`)
          .setDescription(`**﴿ ${text} ﴾**`)
          .addFields([{ name: '🔊 الاستماع للآية', value: `[انقر للاستماع](${audioUrl})` }])
          .setFooter({ text: 'DORX Islamic Suite • المصحف الشريف' })
          .setTimestamp();
        await targetCh.send({ embeds: [embed] });
      }

      return `📖 تم إرسال آية من **${surahName}** إلى <#${targetCh.id}> بنجاح.`;
    } catch (e) {
      return `❌ خطأ في جلب الآية: ${e.message}`;
    }
  },


  // ── تشغيل القرآن في الروم الصوتي ──
  play_quran: async (msg, p) => {
    const surah = p?.surah || p?.name || 'البقرة';
    if (!msg.member?.voice?.channel) {
      throw new Error('يجب أن تكون متواجداً في روم صوتي لتشغيل القرآن.');
    }

    const query = `سورة ${surah} كاملة القران الكريم`;
    const { ActionTools } = require('../index');
    if (ActionTools?.play_music) {
      await ActionTools.play_music(msg, { song: query, userId: msg.author.id });
      return `🕋 تم بدء بث **سورة ${surah}** في روم **${msg.member.voice.channel.name}**`;
    }
    return `🕋 جاري تشغيل سورة ${surah} في ${msg.member.voice.channel.name}`;
  },

  // ── قراءة وحفظ إعدادات القسم الإسلامي ──
  get_islamic_config: async (msg) => {
    const cfg = await getGuildIslamicConfig(msg.guild.id);
    return `🕌 **إعدادات الجناح الإسلامي:**\n• الأذان: ${cfg.adan.enabled ? 'مفعّل ✅' : 'معطّل ❌'}\n• المدينة: **${cfg.adan.city || 'غير محددة'}** (${cfg.adan.country || ''})\n• قناة الأذان: ${cfg.adan.channelId ? `<#${cfg.adan.channelId}>` : 'غير محددة'}\n• الأذكار التلقائية: ${cfg.adkar.autoPostEnabled ? 'مفعلة ✅' : 'معطلة ❌'}\n• آية اليوم: ${cfg.quran.ayahOfDayEnabled ? 'مفعلة ✅' : 'معطلة ❌'}`;
  },

  save_islamic_config: async (msg, p) => {
    const current = await getGuildIslamicConfig(msg.guild.id);
    const rawData = p?.data || p || {};
    const updated = mergeIslamicConfig({
      ...current,
      ...rawData,
      adan: { ...current.adan, ...(rawData.adan || {}) },
      adkar: { ...current.adkar, ...(rawData.adkar || {}) },
      quran: { ...current.quran, ...(rawData.quran || {}) },
    });

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('islamic_settings', msg.guild.id, updated);
    const { invalidate } = require('../ActionTools/islamic');
    if (invalidate) invalidate(msg.guild.id);

    return `✅ تم تحديث إعدادات الجناح الإسلامي بنجاح!`;
  },

  set_adan: async (msg, p) => {
    const current = await getGuildIslamicConfig(msg.guild.id);
    const targetCh = p?.channelId ? resolveChannel(msg, p.channelId) : null;
    if (p?.enabled !== undefined) current.adan.enabled = Boolean(p.enabled);
    if (p?.city) current.adan.city = p.city;
    if (p?.country) current.adan.country = p.country;
    if (targetCh) current.adan.channelId = targetCh.id;
    if (p?.notificationMode) current.adan.notificationMode = p.notificationMode;

    const repos = getRepos();
    await repos.jsonDocumentRepo.save('islamic_settings', msg.guild.id, current);
    const { invalidate } = require('../ActionTools/islamic');
    if (invalidate) invalidate(msg.guild.id);

    return `🕌 تم ضبط إعدادات الأذان بنجاح: مدينة **${current.adan.city}** — قناة الإرسال: ${current.adan.channelId ? `<#${current.adan.channelId}>` : 'القناة الحالية'}`;
  },
};
