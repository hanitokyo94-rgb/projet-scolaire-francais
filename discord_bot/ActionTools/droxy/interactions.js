'use strict';

const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    AttachmentBuilder,
} = require('discord.js');
const { droxyPackages, persistSave, persistDelete, getPkg,
        buildItemList, itemLabel, itemSize } = require('./utils');
const { autoDetectStyle, translateToEnglish, analyzeShowcaseStyle, buildFallbackStyleRecipe } = require('./style');
const { buildShowcasePrompt, buildAssetPrompt } = require('./prompt-builder');
const { generateImage } = require('./image-generator');

async function generatePackage(msg, opts) {
    const { serverName, colorScheme, packageType, botNames, guild } = opts;

    const designStyle = autoDetectStyle(guild || msg.guild);
    console.log(`[Droxy] Auto-detected style: ${designStyle}`);

    const serverNameEn = await translateToEnglish(serverName);
    const botNamesEn   = await Promise.all((botNames || []).map(n => translateToEnglish(n)));

    const items = buildItemList(packageType, botNames);

    const loadMsg = await msg.channel.send({
        content: [
            `🖌️ **دروكسي** يشتغل على بكج **${serverName}**`,
            `📐 الستايل: **${designStyle}** • 🎨 الألوان: **${colorScheme}**`,
            `<a:loading_tik:1519369614067499160> جاري توليد \`${items.length}\` تصاميم — يرجى الانتظار...`,
        ].join('\n'),
    });

    await loadMsg.edit({ content: `🎨 **دروكسي** يولّد الـ Visual Identity Presentation...` }).catch(() => {});
    const showcasePrompt = buildShowcasePrompt(serverNameEn, colorScheme, designStyle);
    let showcaseResult = null;
    try {
        showcaseResult = await generateImage(showcasePrompt, '1024x576');
        console.log('[Droxy] ✅ Showcase generated');
    } catch (e) {
        console.error('[Droxy] ❌ Showcase failed:', e.message);
    }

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

    const images = [];

    if (showcaseResult) {
        images.push({ result: showcaseResult, label: itemLabel('showcase'), item: 'showcase' });
    }

    let botIdx = 0;
    for (const item of items) {
        if (item === 'showcase') continue;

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

module.exports = { generatePackage, handleButton };
