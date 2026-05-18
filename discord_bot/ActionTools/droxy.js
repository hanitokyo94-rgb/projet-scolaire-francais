/**
 * ═══════════════════════════════════════════════════════════════
 *  دروكسي 🖌 — مصمم بكجات ديسكورد الاحترافي v5.0
 *
 *  Flow:
 *   1. Auto-detect style من channel names
 *   2. ترجمة أي نص عربي → إنجليزي (الموديل ما يدعم عربي)
 *   3. توليد Showcase أولاً
 *   4. تحليل الـ Showcase عبر Vision API → نص prompt دقيق
 *   5. توليد باقي التصاميم بنفس الـ analyzed prompt
 *   6. عرض بدون embeds
 * ═══════════════════════════════════════════════════════════════
 */

const axios  = require('axios');
const fs     = require('fs');
const path   = require('path');
const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    AttachmentBuilder,
} = require('discord.js');

const KTAI_KEY    = process.env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY || '';
const KTAI_BASE   = 'https://ktai.koyeb.app/v1';
const IMG_MODEL   = 'black-forest-labs/flux-2-pro';
const CHAT_MODEL  = 'ktai-inc-provider1/gpt-5.3-codex';
const PERSIST_DIR = path.join(__dirname, '../data/droxy');

if (!fs.existsSync(PERSIST_DIR)) fs.mkdirSync(PERSIST_DIR, { recursive: true });

// ────────────────────────────────────────────────────────────────
//  Persistence
// ────────────────────────────────────────────────────────────────
const droxyPackages = new Map();

function persistSave(pkgId, pkg) {
    try {
        const obj = {
            serverName:   pkg.serverName,
            serverNameEn: pkg.serverNameEn,
            userId:       pkg.userId,
            colorScheme:  pkg.colorScheme,
            designStyle:  pkg.designStyle,
            extractedPrompt: pkg.extractedPrompt,
            currentIndex: pkg.currentIndex,
            images: pkg.images.map(img => ({
                label:  img.label,
                item:   img.item,
                result: img.result
                    ? { type: img.result.type, value: img.result.value.toString('base64') }
                    : null,
            })),
        };
        fs.writeFileSync(path.join(PERSIST_DIR, `${pkgId}.json`), JSON.stringify(obj));
    } catch (e) { console.error('[Droxy] persist save error:', e.message); }
}

function persistLoad(pkgId) {
    try {
        const file = path.join(PERSIST_DIR, `${pkgId}.json`);
        if (!fs.existsSync(file)) return null;
        const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
        obj.images = obj.images.map(img => ({
            ...img,
            result: img.result
                ? { type: img.result.type, value: Buffer.from(img.result.value, 'base64') }
                : null,
        }));
        return obj;
    } catch { return null; }
}

function persistDelete(pkgId) {
    try {
        const file = path.join(PERSIST_DIR, `${pkgId}.json`);
        if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch {}
}

function getPkg(pkgId) {
    if (droxyPackages.has(pkgId)) return droxyPackages.get(pkgId);
    const loaded = persistLoad(pkgId);
    if (loaded) { droxyPackages.set(pkgId, loaded); return loaded; }
    return null;
}

// ────────────────────────────────────────────────────────────────
//  Auto-detect Design Style من channel names
// ────────────────────────────────────────────────────────────────
function autoDetectStyle(guild) {
    if (!guild) return 'gaming';
    const names = [...guild.channels.cache.values()]
        .map(c => c.name.toLowerCase())
        .join(' ');

    if (/shop|store|متجر|منتجات|بيع|شراء|orders?|products?/.test(names))  return 'store';
    if (/anime|أنمي|انمي|manga|waifu|كرتون/.test(names))                   return 'anime';
    if (/luxury|vip|premium|حصري|فاخر|elite/.test(names))                  return 'luxury';
    if (/minimal|simple|بسيط|clean/.test(names))                           return 'minimal';
    if (/esports|team|فريق|tourna|بطولة|scrim|roster/.test(names))         return 'esports';
    if (/community|مجتمع|general|عام|lounge/.test(names))                  return 'community';
    return 'gaming';
}

// ────────────────────────────────────────────────────────────────
//  ترجمة النص العربي إلى إنجليزي (قبل استخدامه في image prompts)
//  الموديل لا يدعم العربية داخل الصور
// ────────────────────────────────────────────────────────────────
function containsArabic(text) {
    return /[\u0600-\u06FF\u0750-\u077F]/.test(text);
}

async function translateToEnglish(text) {
    if (!text || !containsArabic(text)) return text;
    try {
        const res = await axios.post(
            `${KTAI_BASE}/chat/completions`,
            {
                model: CHAT_MODEL,
                messages: [{
                    role: 'user',
                    content: `Translate this Arabic text to English. Output ONLY the translation, no explanation:\n"${text}"`,
                }],
                max_tokens: 60,
                temperature: 0.1,
            },
            { headers: { Authorization: `Bearer ${KTAI_KEY}` }, timeout: 20000 }
        );
        const translated = res.data.choices?.[0]?.message?.content?.trim();
        console.log(`[Droxy] Translated: "${text}" → "${translated}"`);
        return translated || text;
    } catch (e) {
        console.warn('[Droxy] Translation failed:', e.message);
        return text;
    }
}

// ────────────────────────────────────────────────────────────────
//  تحليل الـ Showcase عبر Vision API واستخراج prompt دقيق
// ────────────────────────────────────────────────────────────────
async function analyzeShowcaseStyle(imageBuffer, serverName) {
    const b64 = imageBuffer.toString('base64');
    const dataUrl = `data:image/png;base64,${b64}`;

    const analysisPrompt = [
        `You are a professional visual identity designer analyzing a Discord server brand showcase.`,
        `Analyze this image and write a detailed image generation style recipe (3-4 sentences) that can be used to generate NEW individual brand assets (banner, logo, welcome card, bot icons) that EXACTLY match this visual style.`,
        `Include: exact color palette (describe the primary, secondary, background colors precisely), background treatment (shapes, gradients, blobs, lines, textures), typography weight and style visible, any decorative elements or patterns, and the overall mood/feel.`,
        `Write it as a directive for an image generation AI. Start with "STYLE RECIPE:". Output ONLY the style recipe, no other text.`,
    ].join(' ');

    try {
        const res = await axios.post(
            `${KTAI_BASE}/chat/completions`,
            {
                model: CHAT_MODEL,
                messages: [{
                    role: 'user',
                    content: [
                        {
                            type: 'image_url',
                            image_url: { url: dataUrl },
                        },
                        {
                            type: 'text',
                            text: analysisPrompt,
                        },
                    ],
                }],
                max_tokens: 250,
                temperature: 0.3,
            },
            { headers: { Authorization: `Bearer ${KTAI_KEY}` }, timeout: 45000 }
        );

        const result = res.data.choices?.[0]?.message?.content?.trim();
        if (result) {
            console.log(`[Droxy] Vision analysis: ${result.slice(0, 120)}...`);
            return result;
        }
        return null;
    } catch (e) {
        console.warn('[Droxy] Vision analysis failed:', e.response?.data?.error?.message || e.message);
        return null;
    }
}

// ────────────────────────────────────────────────────────────────
//  Fallback style recipe (if vision fails)
// ────────────────────────────────────────────────────────────────
function buildFallbackStyleRecipe(colorScheme, designStyle) {
    const colorMap = {
        green:  'neon green (#39FF14) primary, white text, deep black (#0A0A0A) background',
        blue:   'electric blue (#1E90FF) primary, white text, dark navy (#0D1B2A) background',
        red:    'crimson red (#FF2244) primary, white text, near-black (#0A0A0A) background',
        purple: 'deep purple (#7B2FBE) primary, lavender (#C084FC) accent, dark charcoal (#1A1A2E) background',
        orange: 'vibrant orange (#FF6600) primary, white text, dark background (#0A0A0A)',
        gold:   'metallic gold (#FFD700) primary, white text, black (#0A0A0A) background',
        cyan:   'cyan (#00E5FF) primary, dark navy background, white text',
        pink:   'hot pink (#FF00AA) primary, white text, dark background',
        white:  'silver-white primary, charcoal background, clean contrast',
    };
    const styleMap = {
        gaming:    'sharp angular geometric shapes, aggressive speed lines, diagonal cuts',
        esports:   'professional team badge aesthetic, bold tournament-ready composition',
        community: 'smooth organic blobs, welcoming rounded shapes, friendly balanced layout',
        store:     'clean retail layout, commercial clarity, product-forward spacing',
        anime:     'dynamic diagonal composition, manga energy, expressive bold angles',
        luxury:    'refined thin strokes, generous white space, metallic accent details',
        minimal:   'ultra clean, single accent color, Swiss grid influence',
    };
    const colors = colorMap[colorScheme] || colorMap.purple;
    const shapes = styleMap[designStyle] || styleMap.gaming;
    return `STYLE RECIPE: ${colors}. Background features ${shapes} with subtle noise texture overlay. Typography is bold heavy weight sans-serif, high contrast on dark background. All elements share consistent color palette with layered depth and soft shadows.`;
}

// ────────────────────────────────────────────────────────────────
//  Image Generation — مع retry
// ────────────────────────────────────────────────────────────────
const MODEL_ID_MAP = {
    'ktai-inc-provider1/Flux-2-pro':  'black-forest-labs/flux-2-pro',
    'ktai-inc-provider1/flux-2-pro':  'black-forest-labs/flux-2-pro',
    'ktai-inc-provider1/Flux-1-pro':  'black-forest-labs/flux-1.1-pro',
};

async function generateImage(prompt, size = '1024x1024', attempt = 1, modelOverride = null) {
    const rawModel  = modelOverride || IMG_MODEL;
    const modelToUse = MODEL_ID_MAP[rawModel] || rawModel;
    try {
        const res = await axios.post(
            `${KTAI_BASE}/images/generations`,
            { model: modelToUse, prompt, n: 1, size },
            {
                headers: { Authorization: `Bearer ${KTAI_KEY}`, 'Content-Type': 'application/json' },
                timeout: 180000,
            }
        );
        const item = res.data?.data?.[0];
        if (!item) throw new Error('empty API response');
        if (item.b64_json) return { type: 'b64', value: Buffer.from(item.b64_json, 'base64') };
        if (item.url) {
            const imgRes = await axios.get(item.url, { responseType: 'arraybuffer', timeout: 60000 });
            return { type: 'b64', value: Buffer.from(imgRes.data) };
        }
        throw new Error(`unexpected response: ${JSON.stringify(item)}`);
    } catch (e) {
        const msg = e.response?.data?.error?.message || e.message || '';
        if ((msg.includes('No available keys') || msg.includes('overloaded') || msg.includes('503') || e.code === 'ECONNRESET') && attempt < 3) {
            await new Promise(r => setTimeout(r, attempt * 4000));
            return generateImage(prompt, size, attempt + 1, modelOverride);
        }
        throw e;
    }
}

// ────────────────────────────────────────────────────────────────
//  Prompt Builders — كل prompt يحقن الـ extracted style
// ────────────────────────────────────────────────────────────────
function buildShowcasePrompt(serverNameEn, colorScheme, designStyle) {
    const styleMap = {
        gaming:    'angular geometric shapes, speed lines, aggressive sharp cuts',
        esports:   'professional team branding, tournament aesthetic, strong hierarchy',
        community: 'smooth organic blobs, welcoming curves, friendly balanced layout',
        store:     'clean retail layout, commercial clarity, product-forward',
        anime:     'dynamic diagonal panels, manga energy, expressive angles',
        luxury:    'refined thin strokes, metallic accents, generous white space',
        minimal:   'ultra clean, single accent color, Swiss grid influence',
    };
    const colorDesc = {
        green: 'neon green and white on deep black', blue: 'electric blue and white on dark navy',
        red: 'crimson red and white on black', purple: 'deep purple and lavender on dark charcoal',
        orange: 'vibrant orange and white on black', gold: 'metallic gold and white on black',
        cyan: 'cyan and teal on dark navy', pink: 'hot pink and white on black',
        white: 'silver-white on charcoal dark background',
    };

    const C  = colorDesc[colorScheme] || `${colorScheme} color palette on dark background`;
    const ST = styleMap[designStyle] || styleMap.gaming;

    return [
        `professional Discord server visual identity showcase for server named "${serverNameEn}"`,
        `${C} color scheme, ${ST}`,
        `Behance portfolio layout: wide banner mockup at top labeled "BANNER", circular logo below-left labeled "LOGO", small circular bot icon mockups below-center labeled "BOTS", square info card below-right labeled "INFO"`,
        `clean structured grid with white/dark neutral background, generous padding between panels`,
        `each mockup shows actual brand design with the color palette`,
        `subtle noise texture overlay, layered depth, bold heavy sans-serif server name typography`,
        `NO neon glow, NO holographic, NO sci-fi, Behance design portfolio quality`,
        `4K ultra sharp, professional design agency presentation`,
    ].join(', ');
}

function buildAssetPrompt(type, serverNameEn, extractedStyle, botNameEn = '') {
    // الأساس المستخرج من الـ showcase — هذا يضمن التطابق
    const STYLE_BASE = extractedStyle;

    const SHARED = [
        `maintain exact same visual style, colors, shapes, textures as described`,
        `consistent with the visual identity system`,
        `NO neon glow, NO holographic, NO sci-fi, Behance quality`,
        `4K ultra sharp, professional design agency`,
    ].join(', ');

    const prompts = {
        banner: [
            STYLE_BASE,
            `wide 16:9 horizontal Discord server banner for server "${serverNameEn}"`,
            `bold heavy server name text "${serverNameEn}" dominant left-center placement`,
            `brand shapes and textures filling the composition exactly as described in style`,
            `cinematic panoramic banner layout, esports proportions`,
            SHARED,
        ].join(', '),

        logo: [
            STYLE_BASE,
            `square Discord server logo for "${serverNameEn}", 1:1 ratio tightly cropped`,
            `centered bold custom geometric letter or symbol, NOT generic`,
            `same exact background texture and color as the style description`,
            `strong material feel, subtle shadow depth`,
            SHARED,
        ].join(', '),

        welcome: [
            STYLE_BASE,
            `horizontal Discord welcome card for server "${serverNameEn}"`,
            `left side circular avatar placeholder with brand color ring border`,
            `right side large text "Welcome to ${serverNameEn}" in heavy typography matching style`,
            `background filled with same shapes and textures from style description`,
            SHARED,
        ].join(', '),

        info: [
            STYLE_BASE,
            `horizontal Discord announcement info card for server "${serverNameEn}"`,
            `bold centered server name title with strong visual hierarchy`,
            `brand color accent strip borders top and bottom`,
            `background texture consistent with style`,
            SHARED,
        ].join(', '),

        bot_logo: [
            STYLE_BASE,
            `circular Discord bot icon for bot named "${botNameEn || 'Bot'}"`,
            `unique robot or AI themed symbol, NOT generic`,
            `1:1 ratio tightly cropped circle, same color palette from style`,
            `slight depth shadow, consistent with visual identity`,
            SHARED,
        ].join(', '),
    };

    return prompts[type] || `${STYLE_BASE}, Discord brand asset for "${serverNameEn}", ${SHARED}`;
}

// ────────────────────────────────────────────────────────────────
//  Item Helpers
// ────────────────────────────────────────────────────────────────
function buildItemList(packageType, botNames = []) {
    const base = {
        full:    ['banner', 'logo', 'welcome'],
        logo:    ['logo'],
        banner:  ['banner'],
        welcome: ['welcome'],
        info:    ['info'],
    };
    const coreItems = packageType === 'full' || !packageType
        ? ['showcase', ...base.full]
        : [...(base[packageType] || base.full)];
    botNames.forEach(n => coreItems.push(`bot:${n.trim()}`));
    return coreItems;
}

function itemLabel(item) {
    if (item.startsWith('bot:')) return `🤖 لوغو بوت "${item.slice(4)}"`;
    return {
        showcase: '🎨 Visual Identity Presentation',
        banner:   '🖼️ البنر الرئيسي',
        logo:     '🎯 لوغو السيرفر',
        welcome:  '👋 صورة الترحيب',
        info:     '📋 بطاقة الإنفو',
    }[item] || item;
}

function itemSize(item) {
    if (['showcase', 'banner', 'welcome', 'info'].includes(item)) return '1024x576';
    return '1024x1024';
}

// ────────────────────────────────────────────────────────────────
//  generatePackage — الواجهة الرئيسية
// ────────────────────────────────────────────────────────────────
async function generatePackage(msg, opts) {
    const { serverName, colorScheme, packageType, botNames, guild } = opts;

    // ١. Auto-detect style
    const designStyle = autoDetectStyle(guild || msg.guild);
    console.log(`[Droxy] Auto-detected style: ${designStyle}`);

    // ٢. ترجمة الأسماء العربية → إنجليزي
    const serverNameEn = await translateToEnglish(serverName);
    const botNamesEn   = await Promise.all((botNames || []).map(n => translateToEnglish(n)));

    const items = buildItemList(packageType, botNames);

    const loadMsg = await msg.channel.send({
        content: [
            `🖌️ **دروكسي** يشتغل على بكج **${serverName}**`,
            `📐 الستايل: **${designStyle}** • 🎨 الألوان: **${colorScheme}**`,
            `⏳ جاري توليد \`${items.length}\` تصاميم — يرجى الانتظار...`,
        ].join('\n'),
    });

    // ٣. توليد الـ Showcase أولاً
    await loadMsg.edit({ content: `🎨 **دروكسي** يولّد الـ Visual Identity Presentation...` }).catch(() => {});
    const showcasePrompt = buildShowcasePrompt(serverNameEn, colorScheme, designStyle);
    let showcaseResult = null;
    try {
        showcaseResult = await generateImage(showcasePrompt, '1024x576');
        console.log('[Droxy] ✅ Showcase generated');
    } catch (e) {
        console.error('[Droxy] ❌ Showcase failed:', e.message);
    }

    // ٤. تحليل الـ Showcase واستخراج prompt دقيق
    let extractedStyle = null;
    if (showcaseResult) {
        await loadMsg.edit({ content: `🔍 **دروكسي** يحلل الـ Visual Identity ويستخرج الستايل...` }).catch(() => {});
        extractedStyle = await analyzeShowcaseStyle(showcaseResult.value, serverNameEn);
    }
    if (!extractedStyle) {
        console.log('[Droxy] Using fallback style recipe');
        extractedStyle = buildFallbackStyleRecipe(colorScheme, designStyle);
    }
    console.log(`[Droxy] Style: ${extractedStyle.slice(0, 100)}...`);

    // ٥. توليد باقي التصاميم بنفس الـ extracted style
    const images = [];

    // أضف الـ showcase للقائمة أولاً
    if (showcaseResult) {
        images.push({ result: showcaseResult, label: itemLabel('showcase'), item: 'showcase' });
    }

    let botIdx = 0;
    for (const item of items) {
        if (item === 'showcase') continue; // خلّصناها

        const label = itemLabel(item);
        await loadMsg.edit({ content: `🖌️ **دروكسي** يعمل على: **${label}**\n⚡ يستخدم نفس ستايل الـ Presentation...` }).catch(() => {});

        try {
            let prompt;
            const size = itemSize(item.startsWith('bot:') ? 'logo' : item);

            if (item.startsWith('bot:')) {
                const originalName = item.slice(4);
                const botEnName = botNamesEn[botIdx++] || originalName;
                prompt = buildAssetPrompt('bot_logo', serverNameEn, extractedStyle, botEnName);
            } else {
                prompt = buildAssetPrompt(item, serverNameEn, extractedStyle);
            }

            const result = await generateImage(prompt, size);
            images.push({ result, label, item });
            console.log(`[Droxy] ✅ ${label}`);
        } catch (e) {
            console.error(`[Droxy] ❌ ${label}:`, e.response?.data || e.message);
            images.push({ result: null, label, item, error: e.message });
        }
    }

    const validImages = images.filter(i => i.result);
    if (!validImages.length) {
        await loadMsg.edit({ content: '❌ دروكسي ما قدر يجنرت أي تصميم. جرب مرة ثانية.' });
        return;
    }

    const pkg = {
        images: validImages,
        serverName,
        serverNameEn,
        colorScheme,
        designStyle,
        extractedStyle,
        userId: msg.author.id,
        currentIndex: -1,
    };
    droxyPackages.set(loadMsg.id, pkg);
    persistSave(loadMsg.id, pkg);

    await renderPresentation(loadMsg, loadMsg.id);
}

// ────────────────────────────────────────────────────────────────
//  renderPresentation — الشاشة الأولى (بدون embed)
// ────────────────────────────────────────────────────────────────
async function renderPresentation(targetMsg, pkgId) {
    const pkg = getPkg(pkgId);
    if (!pkg) return;

    const total    = pkg.images.length;
    const mainImg  = pkg.images.find(i => i.item === 'showcase') || pkg.images[0];
    const safeName = `visual_identity_${pkgId}.png`;

    const itemLines = pkg.images.map((img, i) => `\`${i + 1}\` ${img.label}`).join('\n');

    const content = [
        `🎨 **Visual Identity — ${pkg.serverName}**`,
        `📐 الستايل: **${pkg.designStyle}** • 🎨 الألوان: **${pkg.colorScheme}**`,
        ``,
        `**التصاميم (${total}):**`,
        itemLines,
        ``,
        `اضغط **▶ التالي** لرؤية كل تصميم بالتفصيل`,
    ].join('\n');

    const files = [];
    if (mainImg?.result) {
        files.push(new AttachmentBuilder(mainImg.result.value, { name: safeName }));
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`droxy_view_${pkgId}`)
            .setLabel('▶ التالي')
            .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
            .setCustomId(`droxy_all_${pkgId}`)
            .setLabel('📦 إرسال الكل')
            .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
            .setCustomId(`droxy_done_${pkgId}`)
            .setLabel('✅ انتهيت')
            .setStyle(ButtonStyle.Danger),
    );

    await targetMsg.edit({ content, files, components: [row], embeds: [] });
}

// ────────────────────────────────────────────────────────────────
//  renderDesign — عرض تصميم واحد (بدون embed)
// ────────────────────────────────────────────────────────────────
async function renderDesign(targetMsg, pkgId, index) {
    const pkg = getPkg(pkgId);
    if (!pkg) return;

    const img    = pkg.images[index];
    const total  = pkg.images.length;
    const isLast = index === total - 1;
    const safeName = `design_${pkgId}_${index}.png`;

    const content = [
        `${img.label} — **${pkg.serverName}**`,
        `التصميم **${index + 1}** من **${total}** • ${pkg.designStyle} • ${pkg.colorScheme}`,
    ].join('\n');

    const files = [];
    if (img.result?.value) {
        files.push(new AttachmentBuilder(img.result.value, { name: safeName }));
    }

    const buttons = [];
    buttons.push(
        new ButtonBuilder()
            .setCustomId(`droxy_pres_${pkgId}`)
            .setLabel('📋 العرض الكامل')
            .setStyle(ButtonStyle.Secondary)
    );
    if (index > 0) {
        buttons.push(
            new ButtonBuilder()
                .setCustomId(`droxy_prev_${pkgId}_${index}`)
                .setLabel('◀ السابق')
                .setStyle(ButtonStyle.Secondary)
        );
    }
    if (!isLast) {
        buttons.push(
            new ButtonBuilder()
                .setCustomId(`droxy_next_${pkgId}_${index}`)
                .setLabel('التالي ▶')
                .setStyle(ButtonStyle.Primary)
        );
    }
    if (isLast) {
        buttons.push(
            new ButtonBuilder()
                .setCustomId(`droxy_done_${pkgId}`)
                .setLabel('✅ انتهيت')
                .setStyle(ButtonStyle.Danger)
        );
    }

    const row = new ActionRowBuilder().addComponents(...buttons.slice(0, 5));
    await targetMsg.edit({ content, files, components: [row], embeds: [] });
}

// ────────────────────────────────────────────────────────────────
//  renderAll — إرسال كل التصاميم
// ────────────────────────────────────────────────────────────────
async function renderAll(interaction, pkgId) {
    const pkg = getPkg(pkgId);
    if (!pkg) {
        await interaction.reply({ content: '❌ جلسة التصميم غير موجودة.', ephemeral: true });
        return;
    }

    await interaction.deferUpdate().catch(() => {});

    for (let i = 0; i < pkg.images.length; i++) {
        const img = pkg.images[i];
        if (!img.result?.value) continue;
        const files   = [new AttachmentBuilder(img.result.value, { name: `design_${i}.png` })];
        const content = `${img.label} — **${pkg.serverName}** (${i + 1}/${pkg.images.length})`;
        await interaction.channel.send({ content, files });
    }

    const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`droxy_pres_${pkgId}`).setLabel('📋 رجوع للعرض').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`droxy_done_${pkgId}`).setLabel('✅ انتهيت').setStyle(ButtonStyle.Danger),
    );
    await interaction.editReply({
        content: `✅ **تم إرسال ${pkg.images.length} تصاميم** 🎨`,
        files: [],
        embeds: [],
        components: [row],
    }).catch(() => {});
}

// ────────────────────────────────────────────────────────────────
//  handleButton
// ────────────────────────────────────────────────────────────────
async function handleButton(interaction) {
    const parts  = interaction.customId.split('_');
    const action = parts[1];
    const pkgId  = parts[2];
    const index  = parseInt(parts[3] ?? '-1');

    if (action === 'done') {
        const pkg = getPkg(pkgId);
        if (pkg) { droxyPackages.delete(pkgId); persistDelete(pkgId); }
        await interaction.update({ content: '🎨 استمتع بتصاميمك! شكراً لاستخدام **دروكسي** 🖌️', files: [], embeds: [], components: [] });
        return;
    }

    if (action === 'all') {
        await renderAll(interaction, pkgId);
        return;
    }

    if (action === 'pres') {
        const pkg = getPkg(pkgId);
        if (!pkg) { await interaction.reply({ content: '❌ جلسة منتهية.', ephemeral: true }); return; }
        pkg.currentIndex = -1;
        droxyPackages.set(pkgId, pkg);
        persistSave(pkgId, pkg);
        await interaction.deferUpdate().catch(() => {});
        await renderPresentation(interaction.message, pkgId);
        return;
    }

    if (action === 'view') {
        const pkg = getPkg(pkgId);
        if (!pkg) { await interaction.reply({ content: '❌ جلسة منتهية.', ephemeral: true }); return; }
        pkg.currentIndex = 0;
        droxyPackages.set(pkgId, pkg);
        persistSave(pkgId, pkg);
        await interaction.deferUpdate().catch(() => {});
        await renderDesign(interaction.message, pkgId, 0);
        return;
    }

    // next / prev
    const pkg = getPkg(pkgId);
    if (!pkg) { await interaction.reply({ content: '❌ جلسة منتهية.', ephemeral: true }); return; }

    const newIndex = action === 'next' ? index + 1 : index - 1;
    if (newIndex < 0 || newIndex >= pkg.images.length) {
        await interaction.deferUpdate().catch(() => {});
        return;
    }

    pkg.currentIndex = newIndex;
    droxyPackages.set(pkgId, pkg);
    persistSave(pkgId, pkg);

    await interaction.deferUpdate().catch(() => {});
    await renderDesign(interaction.message, pkgId, newIndex);
}

module.exports = { generatePackage, handleButton, droxyPackages, autoDetectStyle, generateImage, translateToEnglish, analyzeShowcaseStyle, KTAI_BASE, KTAI_KEY, CHAT_MODEL, IMG_MODEL };
