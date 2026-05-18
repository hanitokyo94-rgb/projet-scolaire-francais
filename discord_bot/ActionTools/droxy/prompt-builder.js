'use strict';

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

module.exports = {
    buildShowcasePrompt,
    buildAssetPrompt,
};
