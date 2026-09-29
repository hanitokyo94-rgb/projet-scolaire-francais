'use strict';
// ─── Commands · definitions/islamic.js ───────────────────────────────────────
// Islamic slash commands: /quran — reads and navigates the Holy Quran.
//
// Data sources (no hardcoded Islamic content):
//   • Surah text  → https://api.alquran.cloud/v1/surah/{n}/quran-uthmani
//   • Reciters    → https://api.quran.com/api/v4/resources/recitations
//   • Audio URLs  → https://api.quran.com/api/v4/chapter_recitations/{id}/{surah}
//   • Tafsir      → https://quranenc.com/api/v1/translation/sura/arabic_moyassar/{n}
//
// Reference: https://github.com/Mohamed20a/Islamic-API

const {
    ButtonBuilder,
    AttachmentBuilder,
    EmbedBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    ActionRowBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ComponentType,
    MessageFlags,
    ContainerBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    TextDisplayBuilder,
} = require('discord.js');
const { getRepos } = require('../../services/db');
const { mergeIslamicConfig } = require('../../../shared/config/islamic-defaults');

const OPT = { INTEGER: 4 };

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Load guild's quran config from DB */
async function loadQuranCfg(guildId) {
    try {
        const repos = getRepos();
        const stored = await repos.jsonDocumentRepo.getOrDefault('islamic_settings', guildId, {});
        return mergeIslamicConfig(stored).quran;
    } catch {
        return mergeIslamicConfig({}).quran;
    }
}

/** Fetch surah ayahs from alquran.cloud. Returns array of {numberInSurah, text} */
async function fetchSurahText(surahNum) {
    const res = await fetch(`https://api.alquran.cloud/v1/surah/${surahNum}/quran-uthmani`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`alquran.cloud HTTP ${res.status}`);
    const json = await res.json();
    if (!json?.data?.ayahs) throw new Error('No ayahs in response');
    return {
        surahName: json.data.name,
        surahEnglishName: json.data.englishName,
        revelationType: json.data.revelationType,
        ayahs: json.data.ayahs.map((a) => ({ numberInSurah: a.numberInSurah, text: a.text })),
    };
}

/** Fetch tafsir page from quranenc.com */
async function fetchTafsir(surahNum) {
    const res = await fetch(`https://quranenc.com/api/v1/translation/sura/arabic_moyassar/${surahNum}`, {
        signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`quranenc HTTP ${res.status}`);
    const json = await res.json();
    return Array.isArray(json?.result) ? json.result : [];
}

/** Fetch audio file list from quran.com */
async function fetchAudioUrls(reciterId, surahNum) {
    try {
        const res = await fetch(`https://api.quran.com/api/v4/chapter_recitations/${reciterId}/${surahNum}`, {
            signal: AbortSignal.timeout(10_000),
        });
        const json = await res.json();
        return Array.isArray(json?.audio_files) ? json.audio_files : [];
    } catch {
        return [];
    }
}

/** Split ayahs into pages respecting the V2 char budget (4000) */
function buildPages(ayahs, perPage) {
    const pages = [];
    for (let i = 0; i < ayahs.length; i += perPage) {
        pages.push(ayahs.slice(i, i + perPage));
    }
    return pages;
}

/** Build a Components V2 page container for an ayah page */
function buildPageContainer(ctx, surahData, pageAyahs, page, totalPages, embedColor) {
    const accent = parseInt(String(embedColor).replace('#', ''), 16) || 0x10b981;
    const isAr = ctx.lang === 'ar';
    const surahTitle = `📖 ${surahData.surahName} (${surahData.surahEnglishName})`;
    const pageLabel = `${isAr ? 'صفحة' : 'Page'} ${page + 1}/${totalPages}`;
    const revType = surahData.revelationType === 'Meccan'
        ? (isAr ? 'مكية' : 'Meccan')
        : (isAr ? 'مدنية' : 'Medinan');

    // Build ayah text — keep within the 4000-char V2 budget
    let body = '';
    for (const a of pageAyahs) {
        const line = `${a.text} ﴿${a.numberInSurah}﴾\n\n`;
        if (body.length + line.length > 3400) break;
        body += line;
    }

    const container = new ContainerBuilder().setAccentColor(accent);
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${surahTitle}`));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(body.trim() || '\u200b'));
    container.addSeparatorComponents(new SeparatorBuilder().setSpacing(SeparatorSpacingSize.Small));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${pageLabel} · ${revType}`));
    return container;
}

/** Build navigation action rows */
function buildNavRows(page, totalPages, surahNum, showTafsirBtn, lang) {
    const isAr = lang === 'ar';
    const rows = [];

    // Row 1: page navigation
    const navRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`quran:prev:${surahNum}:${page}`)
            .setLabel(isAr ? '◀ السابقة' : '◀ Prev')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page === 0),
        new ButtonBuilder()
            .setCustomId(`quran:next:${surahNum}:${page}`)
            .setLabel(isAr ? 'التالية ▶' : 'Next ▶')
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(page >= totalPages - 1),
        new ButtonBuilder()
            .setCustomId(`quran:surahprev:${surahNum}:${page}`)
            .setLabel(isAr ? '⏮ سورة سابقة' : '⏮ Prev Surah')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(surahNum <= 1),
        new ButtonBuilder()
            .setCustomId(`quran:surahnext:${surahNum}:${page}`)
            .setLabel(isAr ? 'سورة تالية ⏭' : 'Next Surah ⏭')
            .setStyle(ButtonStyle.Primary)
            .setDisabled(surahNum >= 114),
    );
    rows.push(navRow);

    // Row 2: tafsir + audio (if enabled)
    if (showTafsirBtn) {
        const extraRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`quran:tafsir:${surahNum}:${page}`)
                .setLabel(isAr ? '📚 التفسير' : '📚 Tafsir')
                .setStyle(ButtonStyle.Success),
        );
        rows.push(extraRow);
    }

    return rows;
}

// ─── Command definition ───────────────────────────────────────────────────────

module.exports = [
    {
        id: 'quran',
        name: 'quran',
        category: 'islamic',
        defaultPermission: null,
        registration: () => ({
            name: 'quran',
            description: 'Read the Holy Quran — browse surahs, view pages, listen to audio, view tafsir',
            description_localizations: { ar: 'قراءة القرآن الكريم — تصفح السور والصفحات المصورة والاستماع والتفسير' },
            dm_permission: false,
            options: [
                {
                    type: OPT.INTEGER,
                    name: 'surah',
                    description: 'Surah number (1–114)',
                    description_localizations: { ar: 'رقم السورة (1–114)' },
                    required: false,
                    min_value: 1,
                    max_value: 114,
                },
                {
                    type: OPT.INTEGER,
                    name: 'page',
                    description: 'Mushaf page number (1–604)',
                    description_localizations: { ar: 'رقم صفحة المصحف (1–604)' },
                    required: false,
                    min_value: 1,
                    max_value: 604,
                },
                {
                    type: OPT.INTEGER,
                    name: 'ayah',
                    description: 'Starting ayah number',
                    description_localizations: { ar: 'رقم الآية للبدء منها' },
                    required: false,
                    min_value: 1,
                },
            ],
        }),

        execute: async (interaction, ctx) => {
            const isAr = ctx.lang === 'ar';
            await interaction.deferReply();

            // Load guild quran settings
            const qCfg = await loadQuranCfg(interaction.guildId);
            const pageOpt = interaction.options.getInteger('page');
            const surahOpt = interaction.options.getInteger('surah');
            const ayahOpt = interaction.options.getInteger('ayah');
            const embedColor = qCfg.embedColor || '#10b981';

            // Check if Image Mode applies (explicit page opt OR server defaultView === 'image' without specific ayah)
            const isImageMode = Boolean(pageOpt) || (qCfg.defaultView === 'image' && !ayahOpt);

            if (isImageMode) {
                const targetPage = Math.max(1, Math.min(604,
                    pageOpt || (surahOpt ? (SURAH_START_PAGES[surahOpt] || 1) : (SURAH_START_PAGES[qCfg.defaultSurah || 1] || 1))
                ));
                const layout = qCfg.mushafLayout || 'madinah-1405';

                let imgBuffer;
                try {
                    const serverUrl = process.env.SERVER_URL || 'http://localhost:3000';
                    const imgRes = await fetch(`${serverUrl}/api/islamic/mushaf/page/${targetPage}?layout=${layout}`);
                    if (imgRes.ok) {
                        imgBuffer = Buffer.from(await imgRes.arrayBuffer());
                    }
                } catch {}

                if (!imgBuffer) {
                    const padded = String(targetPage).padStart(3, '0');
                    const fallbackRes = await fetch(`https://android.quran.com/data/width_1260/page${padded}.png`);
                    if (fallbackRes.ok) {
                        imgBuffer = Buffer.from(await fallbackRes.arrayBuffer());
                    }
                }

                if (imgBuffer) {
                    const attachment = new AttachmentBuilder(imgBuffer, { name: `mushaf-page-${targetPage}.png` });

                    const container = new ContainerBuilder()
                        .setAccentColor(parseInt(String(embedColor).replace('#', ''), 16) || 0x10b981)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## 📖 المصحف الشريف — صفحة ${targetPage}\n` +
                                `-# رواية: ${layout.replace(/-/g, ' ')} • ${targetPage}/604 صفحة`
                            )
                        )
                        .addSeparatorComponents((s) => s.setSpacing(1))
                        .addMediaGalleryComponents(
                            new MediaGalleryBuilder().addItems(
                                new MediaGalleryItemBuilder().setURL(`attachment://mushaf-page-${targetPage}.png`)
                            )
                        );

                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(`mushaf_page_${Math.max(1, targetPage - 1)}_${layout}`)
                            .setLabel('◀ السابقة')
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(targetPage <= 1),
                        new ButtonBuilder()
                            .setCustomId(`mushaf_page_${targetPage}_${layout}_refresh`)
                            .setLabel(`📄 ${targetPage}`)
                            .setStyle(ButtonStyle.Primary)
                            .setDisabled(true),
                        new ButtonBuilder()
                            .setCustomId(`mushaf_page_${Math.min(604, targetPage + 1)}_${layout}`)
                            .setLabel('التالية ▶')
                            .setStyle(ButtonStyle.Secondary)
                            .setDisabled(targetPage >= 604),
                    );

                    await interaction.deleteReply().catch(() => {});
                    try {
                        await interaction.channel.send({
                            files: [attachment],
                            components: [container, row],
                            flags: MessageFlags.IsComponentsV2,
                        });
                    } catch {
                        const embed = new EmbedBuilder()
                            .setColor(embedColor)
                            .setTitle(`📖 المصحف الشريف — صفحة ${targetPage}`)
                            .setDescription(`رواية: ${layout.replace(/-/g, ' ')} • صفحة ${targetPage} من 604`)
                            .setImage(`attachment://mushaf-page-${targetPage}.png`)
                            .setFooter({ text: 'DORX Islamic Suite • المصحف الشريف' });
                        await interaction.channel.send({
                            files: [attachment],
                            embeds: [embed],
                            components: [row],
                        });
                    }
                    return;
                }
            }

            // Text Reader Mode
            const surahNum = surahOpt || qCfg.defaultSurah || 1;
            const startAyah = ayahOpt || 1;
            const perPage = qCfg.ayahsPerPage || 5;
            const showTafsirBtn = qCfg.showTafsirButton !== false;

            // Fetch surah data from API
            let surahData;
            try {
                surahData = await fetchSurahText(surahNum);
            } catch (err) {
                return interaction.editReply({
                    content: isAr
                        ? `❌ تعذّر تحميل البيانات من API: ${err.message}`
                        : `❌ Failed to load data from API: ${err.message}`,
                });
            }

            const pages = buildPages(surahData.ayahs, perPage);
            if (pages.length === 0) {
                return interaction.editReply({ content: isAr ? '❌ لا توجد آيات' : '❌ No ayahs found' });
            }

            // Start at the page containing the requested ayah
            let currentPage = Math.max(0, Math.floor((startAyah - 1) / perPage));
            if (currentPage >= pages.length) currentPage = 0;

            const container = buildPageContainer(ctx, surahData, pages[currentPage], currentPage, pages.length, embedColor);
            const rows = buildNavRows(currentPage, pages.length, surahNum, showTafsirBtn, ctx.lang);

            // The deferred "thinking…" placeholder can't be turned into a V2
            // message (flags can't be added by editing) — drop it and send
            // the V2 card fresh, then collect on the real Message.
            await interaction.deleteReply().catch(() => {});
            const msg = await interaction.channel.send({
                components: [container, ...rows],
                flags: MessageFlags.IsComponentsV2,
            }).catch(async () => interaction.followUp({
                components: [container, ...rows],
                flags: MessageFlags.IsComponentsV2,
            }));
            if (!msg) return;

            // Collector — runs for 10 minutes
            const collector = msg.createMessageComponentCollector({
                componentType: ComponentType.Button,
                time: 10 * 60 * 1000,
                filter: (i) => i.user.id === interaction.user.id,
            });

            collector.on('collect', async (i) => {
                const [, action, rawSurah, rawPage] = i.customId.split(':');
                let page = parseInt(rawPage, 10);
                let sNum = parseInt(rawSurah, 10);
                let newSurahData = surahData;
                let newPages = pages;

                await i.deferUpdate();

                if (action === 'prev') {
                    page = Math.max(0, page - 1);
                } else if (action === 'next') {
                    page = Math.min(newPages.length - 1, page + 1);
                } else if (action === 'surahprev' || action === 'surahnext') {
                    sNum = action === 'surahprev' ? Math.max(1, sNum - 1) : Math.min(114, sNum + 1);
                    page = 0;
                    try {
                        newSurahData = await fetchSurahText(sNum);
                        newPages = buildPages(newSurahData.ayahs, perPage);
                    } catch {
                        await i.followUp({ content: isAr ? '❌ فشل تحميل السورة' : '❌ Failed to load surah', ephemeral: true });
                        return;
                    }
                } else if (action === 'tafsir') {
                    // Fetch and show tafsir for current page's first ayah
                    const startNum = newPages[page]?.[0]?.numberInSurah || 1;
                    try {
                        const tafsirArr = await fetchTafsir(sNum);
                        const tafsirPage = tafsirArr.slice((page * perPage), (page + 1) * perPage);
                        if (tafsirPage.length === 0) {
                            await i.followUp({ content: isAr ? '📚 التفسير غير متاح' : '📚 Tafsir not available', ephemeral: true });
                        } else {
                            let tafsirBody = '';
                            for (const t of tafsirPage) {
                                const line = `**﴿${t.aya}﴾** ${t.translation}\n\n`;
                                if (tafsirBody.length + line.length > 3400) break;
                                tafsirBody += line;
                            }
                            const tafsirContainer = new ContainerBuilder()
                                .setAccentColor(parseInt(String(embedColor).replace('#', ''), 16) || 0x10b981)
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`## 📚 ${isAr ? 'التفسير الميسر' : 'Tafsir'} — ${newSurahData.surahName}`),
                                    new TextDisplayBuilder().setContent(tafsirBody.trim() || '\u200b'),
                                );
                            await i.followUp({
                                components: [tafsirContainer],
                                flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
                            });
                        }
                    } catch {
                        await i.followUp({ content: isAr ? '❌ فشل تحميل التفسير' : '❌ Failed to load tafsir', ephemeral: true });
                    }
                    return; // don't update main message for tafsir
                }

                const newContainer = buildPageContainer(ctx, newSurahData, newPages[page] || [], page, newPages.length, embedColor);
                const newRows = buildNavRows(page, newPages.length, sNum, showTafsirBtn, ctx.lang);
                await i.editReply({ components: [newContainer, ...newRows], flags: MessageFlags.IsComponentsV2 });
            });

            collector.on('end', async () => {
                try {
                    await msg.edit({ components: [] });
                } catch { /* message may be deleted */ }
            });
        },
    },
];
