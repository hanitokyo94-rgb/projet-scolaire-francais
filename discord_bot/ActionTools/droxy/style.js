'use strict';

const axios = require('axios');
const { KTAI_BASE, KTAI_KEY, CHAT_MODEL } = require('./utils');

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
                        { type: 'image_url', image_url: { url: dataUrl } },
                        { type: 'text', text: analysisPrompt },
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

module.exports = {
    autoDetectStyle,
    containsArabic,
    translateToEnglish,
    analyzeShowcaseStyle,
    buildFallbackStyleRecipe,
};
