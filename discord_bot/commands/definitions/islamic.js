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
const {
    ALL_SURAHS,
    SURAH_START_PAGES,
    normalizeArabic,
    resolveMushafColors,
    fetchMushafPageBuffer,
    getSurahForPage,
    buildMushafInteractiveRows,
} = require('../mushaf-helper');

const OPT = { STRING: 3, INTEGER: 4 };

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
                    type: OPT.STRING,
                    name: 'surah',
                    description: 'Select or search surah by name or number (1–114)',
                    description_localizations: { ar: 'اختر أو ابحث عن السورة بالاسم أو الرقم (1–114)' },
                    required: false,
                    autocomplete: true,
                },
                {
                    type: OPT.INTEGER,
                    name: 'page',
                    description: 'Mushaf page number (1–604)',
                    description_localizations: { ar: 'رقم صفحة المصحف (1–604)' },
                    required: false,
                    min_value: 1,
                    max_value: 604,
                    autocomplete: true,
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

        autocomplete: async (interaction) => {
            const focused = interaction.options.getFocused(true);
            if (focused.name === 'surah') {
                const query = (focused.value || '').trim();
                const normQuery = normalizeArabic(query);
                let matches = ALL_SURAHS;
                if (query) {
                    matches = ALL_SURAHS.filter((s) => {
                        const numStr = String(s.number);
                        const normName = normalizeArabic(s.name);
                        const eng = (s.englishName || '').toLowerCase();
                        return (
                            numStr.startsWith(query) ||
                            normName.includes(normQuery) ||
                            eng.includes(query.toLowerCase())
                        );
                    });
                }
                const choices = matches.slice(0, 25).map((s) => ({
                    name: `${s.number}. سورة ${s.name} (${s.englishName}) — صفحة ${s.startPage}`,
                    value: String(s.number),
                }));
                await interaction.respond(choices).catch(() => {});
            } else if (focused.name === 'page') {
                const query = (focused.value || '').trim();
                let pages = [];
                if (!query) {
                    pages = [1, 50, 106, 187, 293, 350, 440, 511, 531, 562, 582, 604];
                } else {
                    const num = parseInt(query, 10);
                    if (!isNaN(num) && num >= 1 && num <= 604) {
                        for (let i = num; i <= Math.min(604, num + 24); i++) {
                            pages.push(i);
                        }
                    }
                }
                const choices = pages.slice(0, 25).map((p) => {
                    const surah = getSurahForPage(p);
                    return {
                        name: `صفحة ${p} من 604 (سورة ${surah?.name || ''})`,
                        value: p,
                    };
                });
                await interaction.respond(choices).catch(() => {});
            }
        },

        execute: async (interaction, ctx) => {
            const isAr = ctx.lang === 'ar';
            await interaction.deferReply();

            // Load guild quran settings
            const qCfg = await loadQuranCfg(interaction.guildId);
            const { bgColor, fontColor } = resolveMushafColors(qCfg);
            const embedColor = qCfg.embedColor || '#10b981';

            const pageOpt = interaction.options.getInteger('page');
            const ayahOpt = interaction.options.getInteger('ayah');
            const surahRaw = interaction.options.get('surah')?.value;

            let surahOpt = null;
            if (surahRaw != null) {
                const parsed = parseInt(String(surahRaw), 10);
                if (!isNaN(parsed) && parsed >= 1 && parsed <= 114) {
                    surahOpt = parsed;
                } else {
                    const normInput = normalizeArabic(String(surahRaw));
                    const found = ALL_SURAHS.find(
                        (s) =>
                            normalizeArabic(s.name).includes(normInput) ||
                            (s.englishName && s.englishName.toLowerCase().includes(String(surahRaw).toLowerCase()))
                    );
                    if (found) surahOpt = found.number;
                }
            }

            // Check if Image Mode applies (explicit page opt OR server defaultView === 'image' without specific ayah)
            const isImageMode = Boolean(pageOpt) || (qCfg.defaultView === 'image' && !ayahOpt);

            if (isImageMode) {
                const targetPage = Math.max(1, Math.min(604,
                    pageOpt || (surahOpt ? (SURAH_START_PAGES[surahOpt] || 1) : (SURAH_START_PAGES[qCfg.defaultSurah || 1] || 1))
                ));
                const layout = qCfg.mushafLayout || 'madinah-1405';
                const currentSurah = getSurahForPage(targetPage);

                let imgBuffer = null;
                try {
                    imgBuffer = await fetchMushafPageBuffer(targetPage, layout, bgColor, fontColor);
                } catch (e) {
                    console.error('[Quran Command] fetchMushafPageBuffer error:', e.message);
                }

                if (imgBuffer) {
                    const attachment = new AttachmentBuilder(imgBuffer, { name: `mushaf-page-${targetPage}.png` });

                    const container = new ContainerBuilder()
                        .setAccentColor(parseInt(String(embedColor).replace('#', ''), 16) || 0x10b981)
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## 📖 المصحف الشريف — صفحة ${targetPage}\n` +
                                `-# سورة: **${currentSurah.name}** • رواية: ${layout.replace(/-/g, ' ')} • صفحة ${targetPage}/604`
                            )
                        )
                        .addSeparatorComponents((s) => s.setSpacing(1))
                        .addMediaGalleryComponents(
                            new MediaGalleryBuilder().addItems(
                                new MediaGalleryItemBuilder().setURL(`attachment://mushaf-page-${targetPage}.png`)
                            )
                        );

                    const rows = buildMushafInteractiveRows(targetPage, layout);

                    await interaction.deleteReply().catch(() => {});
                    try {
                        await interaction.channel.send({
                            files: [attachment],
                            components: [container, ...rows],
                            flags: MessageFlags.IsComponentsV2,
                        });
                    } catch {
                        const embed = new EmbedBuilder()
                            .setColor(embedColor)
                            .setTitle(`📖 المصحف الشريف — صفحة ${targetPage}`)
                            .setDescription(`سورة: **${currentSurah.name}** • رواية: ${layout.replace(/-/g, ' ')} • صفحة ${targetPage} من 604`)
                            .setImage(`attachment://mushaf-page-${targetPage}.png`)
                            .setFooter({ text: 'DORX Islamic Suite • المصحف الشريف' });
                        await interaction.channel.send({
                            files: [attachment],
                            embeds: [embed],
                            components: rows,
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
