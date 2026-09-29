'use strict';

/**
 * mushaf-helper.js
 * Comprehensive helper for Holy Quran Mushaf rendering, pagination,
 * Surah metadata, search normalization, and Discord components.
 */

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ContainerBuilder,
  TextDisplayBuilder,
  SeparatorBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  EmbedBuilder,
  AttachmentBuilder,
} = require('discord.js');

const SURAH_START_PAGES = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603,
  110: 603, 111: 603, 112: 604, 113: 604, 114: 604
};

const ALL_SURAHS = [
  { number: 1, name: "الفاتحة", englishName: "Al-Faatiha", startPage: 1, numberOfAyahs: 7 },
  { number: 2, name: "البقرة", englishName: "Al-Baqara", startPage: 2, numberOfAyahs: 286 },
  { number: 3, name: "آل عمران", englishName: "Aal-i-Imraan", startPage: 50, numberOfAyahs: 200 },
  { number: 4, name: "النساء", englishName: "An-Nisaa", startPage: 77, numberOfAyahs: 176 },
  { number: 5, name: "المائدة", englishName: "Al-Maaida", startPage: 106, numberOfAyahs: 120 },
  { number: 6, name: "الأنعام", englishName: "Al-An'aam", startPage: 128, numberOfAyahs: 165 },
  { number: 7, name: "الأعراف", englishName: "Al-A'raaf", startPage: 151, numberOfAyahs: 206 },
  { number: 8, name: "الأنفال", englishName: "Al-Anfaal", startPage: 177, numberOfAyahs: 75 },
  { number: 9, name: "التوبة", englishName: "At-Tawba", startPage: 187, numberOfAyahs: 129 },
  { number: 10, name: "يونس", englishName: "Yunus", startPage: 208, numberOfAyahs: 109 },
  { number: 11, name: "هود", englishName: "Hud", startPage: 221, numberOfAyahs: 123 },
  { number: 12, name: "يوسف", englishName: "Yusuf", startPage: 235, numberOfAyahs: 111 },
  { number: 13, name: "الرعد", englishName: "Ar-Ra'd", startPage: 249, numberOfAyahs: 43 },
  { number: 14, name: "إبراهيم", englishName: "Ibrahim", startPage: 255, numberOfAyahs: 52 },
  { number: 15, name: "الحجر", englishName: "Al-Hijr", startPage: 262, numberOfAyahs: 99 },
  { number: 16, name: "النحل", englishName: "An-Nahl", startPage: 267, numberOfAyahs: 128 },
  { number: 17, name: "الإسراء", englishName: "Al-Israa", startPage: 282, numberOfAyahs: 111 },
  { number: 18, name: "الكهف", englishName: "Al-Kahf", startPage: 293, numberOfAyahs: 110 },
  { number: 19, name: "مريم", englishName: "Maryam", startPage: 305, numberOfAyahs: 98 },
  { number: 20, name: "طه", englishName: "Taa-Haa", startPage: 312, numberOfAyahs: 135 },
  { number: 21, name: "الأنبياء", englishName: "Al-Anbiyaa", startPage: 322, numberOfAyahs: 112 },
  { number: 22, name: "الحج", englishName: "Al-Hajj", startPage: 332, numberOfAyahs: 78 },
  { number: 23, name: "المؤمنون", englishName: "Al-Mu'minoon", startPage: 342, numberOfAyahs: 118 },
  { number: 24, name: "النور", englishName: "An-Noor", startPage: 350, numberOfAyahs: 64 },
  { number: 25, name: "الفرقان", englishName: "Al-Furqaan", startPage: 359, numberOfAyahs: 77 },
  { number: 26, name: "الشعراء", englishName: "Ash-Shu'araa", startPage: 367, numberOfAyahs: 227 },
  { number: 27, name: "النمل", englishName: "An-Naml", startPage: 377, numberOfAyahs: 93 },
  { number: 28, name: "القصص", englishName: "Al-Qasas", startPage: 385, numberOfAyahs: 88 },
  { number: 29, name: "العنكبوت", englishName: "Al-Ankaboot", startPage: 396, numberOfAyahs: 69 },
  { number: 30, name: "الروم", englishName: "Ar-Room", startPage: 404, numberOfAyahs: 60 },
  { number: 31, name: "لقمان", englishName: "Luqman", startPage: 411, numberOfAyahs: 34 },
  { number: 32, name: "السجدة", englishName: "As-Sajda", startPage: 415, numberOfAyahs: 30 },
  { number: 33, name: "الأحزاب", englishName: "Al-Ahzaab", startPage: 418, numberOfAyahs: 73 },
  { number: 34, name: "سبإ", englishName: "Saba", startPage: 428, numberOfAyahs: 54 },
  { number: 35, name: "فاطر", englishName: "Faatir", startPage: 434, numberOfAyahs: 45 },
  { number: 36, name: "يس", englishName: "Yaseen", startPage: 440, numberOfAyahs: 83 },
  { number: 37, name: "الصافات", englishName: "As-Saaffaat", startPage: 446, numberOfAyahs: 182 },
  { number: 38, name: "ص", englishName: "Saad", startPage: 453, numberOfAyahs: 88 },
  { number: 39, name: "الزمر", englishName: "Az-Zumar", startPage: 458, numberOfAyahs: 75 },
  { number: 40, name: "غافر", englishName: "Ghafir", startPage: 467, numberOfAyahs: 85 },
  { number: 41, name: "فصلت", englishName: "Fussilat", startPage: 477, numberOfAyahs: 54 },
  { number: 42, name: "الشورى", englishName: "Ash-Shura", startPage: 483, numberOfAyahs: 53 },
  { number: 43, name: "الزخرف", englishName: "Az-Zukhruf", startPage: 489, numberOfAyahs: 89 },
  { number: 44, name: "الدخان", englishName: "Ad-Dukhaan", startPage: 496, numberOfAyahs: 59 },
  { number: 45, name: "الجاثية", englishName: "Al-Jaathiya", startPage: 499, numberOfAyahs: 37 },
  { number: 46, name: "الأحقاف", englishName: "Al-Ahqaf", startPage: 502, numberOfAyahs: 35 },
  { number: 47, name: "محمد", englishName: "Muhammad", startPage: 507, numberOfAyahs: 38 },
  { number: 48, name: "الفتح", englishName: "Al-Fath", startPage: 511, numberOfAyahs: 29 },
  { number: 49, name: "الحجرات", englishName: "Al-Hujuraat", startPage: 515, numberOfAyahs: 18 },
  { number: 50, name: "ق", englishName: "Qaaf", startPage: 518, numberOfAyahs: 45 },
  { number: 51, name: "الذاريات", englishName: "Adh-Dhaariyat", startPage: 520, numberOfAyahs: 60 },
  { number: 52, name: "الطور", englishName: "At-Toor", startPage: 523, numberOfAyahs: 49 },
  { number: 53, name: "النجم", englishName: "An-Najm", startPage: 526, numberOfAyahs: 62 },
  { number: 54, name: "القمر", englishName: "Al-Qamar", startPage: 528, numberOfAyahs: 55 },
  { number: 55, name: "الرحمن", englishName: "Ar-Rahmaan", startPage: 531, numberOfAyahs: 78 },
  { number: 56, name: "الواقعة", englishName: "Al-Waaqia", startPage: 534, numberOfAyahs: 96 },
  { number: 57, name: "الحديد", englishName: "Al-Hadid", startPage: 537, numberOfAyahs: 29 },
  { number: 58, name: "المجادلة", englishName: "Al-Mujaadila", startPage: 542, numberOfAyahs: 22 },
  { number: 59, name: "الحشر", englishName: "Al-Hashr", startPage: 545, numberOfAyahs: 24 },
  { number: 60, name: "الممتحنة", englishName: "Al-Mumtahana", startPage: 549, numberOfAyahs: 13 },
  { number: 61, name: "الصف", englishName: "As-Saff", startPage: 551, numberOfAyahs: 14 },
  { number: 62, name: "الجمعة", englishName: "Al-Jumu'a", startPage: 553, numberOfAyahs: 11 },
  { number: 63, name: "المنافقون", englishName: "Al-Munaafiqoon", startPage: 554, numberOfAyahs: 11 },
  { number: 64, name: "التغابن", englishName: "At-Taghaabun", startPage: 556, numberOfAyahs: 18 },
  { number: 65, name: "الطلاق", englishName: "At-Talaaq", startPage: 558, numberOfAyahs: 12 },
  { number: 66, name: "التحريم", englishName: "At-Tahrim", startPage: 560, numberOfAyahs: 12 },
  { number: 67, name: "الملك", englishName: "Al-Mulk", startPage: 562, numberOfAyahs: 30 },
  { number: 68, name: "القلم", englishName: "Al-Qalam", startPage: 564, numberOfAyahs: 52 },
  { number: 69, name: "الحاقة", englishName: "Al-Haaqqa", startPage: 566, numberOfAyahs: 52 },
  { number: 70, name: "المعارج", englishName: "Al-Ma'aarij", startPage: 568, numberOfAyahs: 44 },
  { number: 71, name: "نوح", englishName: "Nooh", startPage: 570, numberOfAyahs: 28 },
  { number: 72, name: "الجن", englishName: "Al-Jinn", startPage: 572, numberOfAyahs: 28 },
  { number: 73, name: "المزمل", englishName: "Al-Muzzammil", startPage: 574, numberOfAyahs: 20 },
  { number: 74, name: "المدثر", englishName: "Al-Muddaththir", startPage: 575, numberOfAyahs: 56 },
  { number: 75, name: "القيامة", englishName: "Al-Qiyaama", startPage: 577, numberOfAyahs: 40 },
  { number: 76, name: "الإنسان", englishName: "Al-Insaan", startPage: 578, numberOfAyahs: 31 },
  { number: 77, name: "المرسلات", englishName: "Al-Mursalaat", startPage: 580, numberOfAyahs: 50 },
  { number: 78, name: "النبإ", englishName: "An-Naba", startPage: 582, numberOfAyahs: 40 },
  { number: 79, name: "النازعات", englishName: "An-Naazi'aat", startPage: 583, numberOfAyahs: 46 },
  { number: 80, name: "عبس", englishName: "Abasa", startPage: 585, numberOfAyahs: 42 },
  { number: 81, name: "التكوير", englishName: "At-Takweer", startPage: 586, numberOfAyahs: 29 },
  { number: 82, name: "الانفطار", englishName: "Al-Infitaar", startPage: 587, numberOfAyahs: 19 },
  { number: 83, name: "المطففين", englishName: "Al-Mutaffifin", startPage: 587, numberOfAyahs: 36 },
  { number: 84, name: "الانشقاق", englishName: "Al-Inshiqaaq", startPage: 589, numberOfAyahs: 25 },
  { number: 85, name: "البروج", englishName: "Al-Burooj", startPage: 590, numberOfAyahs: 22 },
  { number: 86, name: "الطارق", englishName: "At-Taariq", startPage: 591, numberOfAyahs: 17 },
  { number: 87, name: "الأعلى", englishName: "Al-A'laa", startPage: 591, numberOfAyahs: 19 },
  { number: 88, name: "الغاشية", englishName: "Al-Ghaashiya", startPage: 592, numberOfAyahs: 26 },
  { number: 89, name: "الفجر", englishName: "Al-Fajr", startPage: 593, numberOfAyahs: 30 },
  { number: 90, name: "البلد", englishName: "Al-Balad", startPage: 594, numberOfAyahs: 20 },
  { number: 91, name: "الشمس", englishName: "Ash-Shams", startPage: 595, numberOfAyahs: 15 },
  { number: 92, name: "الليل", englishName: "Al-Lail", startPage: 595, numberOfAyahs: 21 },
  { number: 93, name: "الضحى", englishName: "Ad-Dhuhaa", startPage: 596, numberOfAyahs: 11 },
  { number: 94, name: "الشرح", englishName: "Ash-Sharh", startPage: 596, numberOfAyahs: 8 },
  { number: 95, name: "التين", englishName: "At-Teen", startPage: 597, numberOfAyahs: 8 },
  { number: 96, name: "العلق", englishName: "Al-Alaq", startPage: 597, numberOfAyahs: 19 },
  { number: 97, name: "القدر", englishName: "Al-Qadr", startPage: 598, numberOfAyahs: 5 },
  { number: 98, name: "البينة", englishName: "Al-Bayyina", startPage: 598, numberOfAyahs: 8 },
  { number: 99, name: "الزلزلة", englishName: "Az-Zalzala", startPage: 599, numberOfAyahs: 8 },
  { number: 100, name: "العاديات", englishName: "Al-Aadiyaat", startPage: 599, numberOfAyahs: 11 },
  { number: 101, name: "القارعة", englishName: "Al-Qaari'a", startPage: 600, numberOfAyahs: 11 },
  { number: 102, name: "التكاثر", englishName: "At-Takaathur", startPage: 600, numberOfAyahs: 8 },
  { number: 103, name: "العصر", englishName: "Al-Asr", startPage: 601, numberOfAyahs: 3 },
  { number: 104, name: "الهمزة", englishName: "Al-Humaza", startPage: 601, numberOfAyahs: 9 },
  { number: 105, name: "الفيل", englishName: "Al-Feel", startPage: 601, numberOfAyahs: 5 },
  { number: 106, name: "قريش", englishName: "Quraish", startPage: 602, numberOfAyahs: 4 },
  { number: 107, name: "الماعون", englishName: "Al-Maa'oon", startPage: 602, numberOfAyahs: 7 },
  { number: 108, name: "الكوثر", englishName: "Al-Kawthar", startPage: 602, numberOfAyahs: 3 },
  { number: 109, name: "الكافرون", englishName: "Al-Kaafiroon", startPage: 603, numberOfAyahs: 6 },
  { number: 110, name: "النصر", englishName: "An-Nasr", startPage: 603, numberOfAyahs: 3 },
  { number: 111, name: "المسد", englishName: "Al-Masad", startPage: 603, numberOfAyahs: 5 },
  { number: 112, name: "الإخلاص", englishName: "Al-Ikhlaas", startPage: 604, numberOfAyahs: 4 },
  { number: 113, name: "الفلق", englishName: "Al-Falaq", startPage: 604, numberOfAyahs: 5 },
  { number: 114, name: "الناس", englishName: "An-Naas", startPage: 604, numberOfAyahs: 6 }
];

/**
 * 25 Major / Highly-read Surahs for the in-message jump dropdown
 */
const MAJOR_SURAHS = [
  1, 2, 3, 4, 5, 6, 7, 9, 12, 14, 18, 19, 20, 24, 36, 48, 55, 56, 67, 78, 87, 97, 112, 113, 114
];

/**
 * Normalize Arabic text for seamless live search in autocomplete
 */
function normalizeArabic(text) {
  if (!text) return '';
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '') // remove tashkeel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s\-_]+/g, '');
}

/**
 * Resolve theme paper & font colors from guild quran settings
 */
const THEME_MAP = {
  cream: { bgColor: '#fffdf5', fontColor: '#1c1917' },
  sepia: { bgColor: '#f6eedf', fontColor: '#382414' },
  white: { bgColor: '#ffffff', fontColor: '#111827' },
  dark: { bgColor: '#181a20', fontColor: '#f8fafc' },
  warm_dark: { bgColor: '#16171b', fontColor: '#fde047' },
  emerald: { bgColor: '#0e1f18', fontColor: '#a7f3d0' },
};

function resolveMushafColors(qCfg) {
  if (qCfg?.mushafTheme === 'custom') {
    return {
      bgColor: qCfg.mushafCustomBgColor || '#fffdf5',
      fontColor: qCfg.mushafCustomFontColor || '#1c1917',
    };
  }
  const theme = THEME_MAP[qCfg?.mushafTheme] || THEME_MAP.cream;
  return {
    bgColor: theme.bgColor,
    fontColor: theme.fontColor,
  };
}

/**
 * Ensures any Mushaf scan has a solid paper background and font recolor.
 * Fixes transparent PNGs appearing floating or invisible in Discord dark theme.
 */
async function ensureSolidBackground(buffer, bgColor = '#fffdf5', fontColor = '#1c1917') {
  try {
    const { createCanvas, loadImage } = require('@napi-rs/canvas');
    const img = await loadImage(buffer);
    const canvas = createCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');

    // 1. Solid authentic paper background
    ctx.fillStyle = bgColor || '#fffdf5';
    ctx.fillRect(0, 0, img.width, img.height);

    // 2. Ink drawing & recoloring if requested
    const needsRecolor = Boolean(
      fontColor &&
      fontColor !== '#1c1917' &&
      fontColor !== '#111827' &&
      fontColor !== '#000000'
    );

    if (needsRecolor) {
      const inkCanvas = createCanvas(img.width, img.height);
      const inkCtx = inkCanvas.getContext('2d');
      inkCtx.drawImage(img, 0, 0);
      inkCtx.globalCompositeOperation = 'source-in';
      inkCtx.fillStyle = fontColor;
      inkCtx.fillRect(0, 0, img.width, img.height);
      ctx.drawImage(inkCanvas, 0, 0);
    } else {
      ctx.drawImage(img, 0, 0);
    }

    return canvas.toBuffer('image/png');
  } catch (err) {
    console.warn('[Mushaf] Canvas ensureSolidBackground error:', err.message);
    return buffer;
  }
}

/**
 * Fetch mushaf page buffer (tries local server, falls back to King Fahd scan CDN,
 * then guarantees solid paper background).
 */
async function fetchMushafPageBuffer(page, layout = 'madinah-1405', bgColor = '#fffdf5', fontColor = '#1c1917') {
  let imgBuffer = null;

  // 1. Try internal backend server
  try {
    const serverUrl = process.env.SERVER_URL || 'http://localhost:3000';
    const params = new URLSearchParams({
      layout: layout || 'madinah-1405',
      bgColor: bgColor || '#fffdf5',
      fontColor: fontColor || '#1c1917',
    });
    const res = await fetch(`${serverUrl}/api/islamic/mushaf/page/${page}?${params.toString()}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      imgBuffer = Buffer.from(await res.arrayBuffer());
    }
  } catch {}

  // 2. Fallback to King Fahd scan CDN
  if (!imgBuffer) {
    const padded = String(page).padStart(3, '0');
    const urls = [
      `https://android.quran.com/data/width_1260/page${padded}.png`,
      `https://quran.ksu.edu.sa/png_big/${page}.png`,
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
        if (res.ok) {
          imgBuffer = Buffer.from(await res.arrayBuffer());
          break;
        }
      } catch {}
    }
  }

  if (!imgBuffer) {
    throw new Error(`Failed to load Mushaf page ${page}`);
  }

  // Guarantee solid background
  return await ensureSolidBackground(imgBuffer, bgColor, fontColor);
}

/**
 * Find the primary Surah on a given page
 */
function getSurahForPage(page) {
  let best = ALL_SURAHS[0];
  for (const s of ALL_SURAHS) {
    if (s.startPage <= page) {
      best = s;
    } else {
      break;
    }
  }
  return best;
}

/**
 * Build rich interactive Discord components for Mushaf page viewer:
 * - Row 1: Nav buttons [◀ السابقة] [📄 صفحة X] [التالية ▶]
 * - Row 2: Select menu with 25 key Surahs to jump directly!
 */
function buildMushafInteractiveRows(page, layout = 'madinah-1405') {
  const currentSurah = getSurahForPage(page);

  // Row 1: Previous, Page Info, Next
  const navRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`mushaf_page_${Math.max(1, page - 1)}_${layout}`)
      .setLabel('◀ السابقة')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page <= 1),
    new ButtonBuilder()
      .setCustomId(`mushaf_page_${page}_${layout}_refresh`)
      .setLabel(`📄 صفحة ${page}`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`mushaf_page_${Math.min(604, page + 1)}_${layout}`)
      .setLabel('التالية ▶')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(page >= 604),
  );

  // Row 2: Surah Jump Select Menu
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('mushaf_select_surah')
    .setPlaceholder(`📖 الانتقال لسورة (الحالية: سورة ${currentSurah.name})`)
    .setMaxValues(1)
    .setMinValues(1);

  const options = MAJOR_SURAHS.map((sNum) => {
    const s = ALL_SURAHS.find((item) => item.number === sNum);
    if (!s) return null;
    const isSelected = s.number === currentSurah.number;
    return new StringSelectMenuOptionBuilder()
      .setLabel(`${s.number}. سورة ${s.name}`)
      .setDescription(`${s.englishName} • صفحة ${s.startPage}`)
      .setValue(String(s.number))
      .setDefault(isSelected);
  }).filter(Boolean);

  selectMenu.addOptions(options.slice(0, 25));
  const selectRow = new ActionRowBuilder().addComponents(selectMenu);

  return [navRow, selectRow];
}

module.exports = {
  ALL_SURAHS,
  SURAH_START_PAGES,
  MAJOR_SURAHS,
  normalizeArabic,
  resolveMushafColors,
  ensureSolidBackground,
  fetchMushafPageBuffer,
  getSurahForPage,
  buildMushafInteractiveRows,
};
