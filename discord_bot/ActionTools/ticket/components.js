const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MessageFlags,
} = require('discord.js');
const { DISCORD_STYLE_MAP, resolveEmoji } = require('./utils');
const { buildComponentsV2Payload, appendToContainer } = require('../components-v2-renderer');

function buildTicketRows(claimed = false, claimerId = null, config = null) {
    const tb = config?.ticketButtons || {};
    const closeCfg = tb.close || { label: 'إغلاق', emoji: '🔒', style: 'Danger' };
    const claimCfg = tb.claim || { label: 'استلام', emoji: '🙋‍♂️', style: 'Success' };
    const unclaimCfg = tb.unclaim || { label: 'إلغاء الاستلام', emoji: '↩️', style: 'Secondary' };

    const makeBtn = (customId, cfg) => {
        const btn = new ButtonBuilder()
            .setCustomId(customId)
            .setLabel((cfg.label || customId).slice(0, 80))
            .setStyle(DISCORD_STYLE_MAP[cfg.style] || ButtonStyle.Secondary);
        if (cfg.emoji) {
            try { btn.setEmoji(resolveEmoji(cfg.emoji) || cfg.emoji); } catch (e) {}
        }
        return btn;
    };

    const row1 = new ActionRowBuilder().addComponents(
        makeBtn('ticket_close', closeCfg),
        claimed ? makeBtn('ticket_unclaim', unclaimCfg) : makeBtn('ticket_claim', claimCfg),
    );

    const fm = config?.featuresMenu;
    const defaultFmOptions = [
        { label: 'إضافة عضو', value: 'add_member', emoji: '👤' },
        { label: 'إزالة عضو', value: 'remove_member', emoji: '❌' },
        { label: 'إغلاق التذكرة', value: 'close_ticket', emoji: '🔒' },
        { label: 'ترانسكريبت', value: 'transcript', emoji: '📄' },
        { label: 'نداء عضو (Come)', value: 'come', emoji: '📣' },
    ];
    const fmOptions = fm?.options?.length > 0 ? fm.options : defaultFmOptions;
    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ticket_features')
            .setPlaceholder((fm?.placeholder || '⚙️ Features').slice(0, 150))
            .addOptions(fmOptions.slice(0, 25).map((opt) => {
                const option = { label: (opt.label || 'خيار').slice(0, 100), value: opt.value };
                if (opt.description) option.description = opt.description.slice(0, 100);
                if (opt.emoji) {
                    const resolved = resolveEmoji(opt.emoji);
                    option.emoji = resolved || opt.emoji;
                }
                return option;
            })),
    );
    return [row1, selectRow];
}

function buildTicketContainer(config, selectedOption, userMention, answers, claimed = false) {
    const we = config.welcomeEmbed || {};
    let color = 0x5865F2;
    const rawColor = we.color || config.embeds?.[0]?.color;
    if (rawColor) {
        const parsed = typeof rawColor === 'number' ? rawColor : parseInt(String(rawColor).replace('#', ''), 16);
        if (!Number.isNaN(parsed)) color = parsed;
    }

    const title = we.title || selectedOption?.label || '🎫 تذكرة جديدة';
    const defaultDesc = `مرحباً بك ${userMention} في تذكرتك.\nالقسم: **${selectedOption?.label || 'تذكرة'}**\nسيتم الرد عليك قريباً من قبل فريق الدعم.`;
    const description = we.description
        ? we.description.replace(/\{user\}/g, userMention).replace(/\{username\}/g, userMention).replace(/\{label\}/g, selectedOption?.label || 'تذكرة')
        : defaultDesc;
    const isV2 = we.isComponentsV2 !== false;
    const rows = buildTicketRows(claimed, null, config);

    // Dashboard-authored Components V2 tree takes precedence — action rows
    // (claim/close buttons) are appended so the ticket stays functional.
    if (we.componentsV2) {
        const vars = {
            user: userMention,
            username: userMention,
            label: selectedOption?.label || 'تذكرة',
        };
        let payload;
        try {
            payload = buildComponentsV2Payload(we.componentsV2, vars);
        } catch {
            payload = null; // invalid stored tree → fall through to legacy builder
        }
        if (payload) {
            if (answers?.length) {
                const answersText = answers.filter((a) => a.answer?.trim()).map((a) => `**${a.question}**\n${a.answer.slice(0, 512)}`).join('\n\n');
                if (answersText) appendToContainer(payload, [{ type: 10, content: answersText }]);
            }
            appendToContainer(payload, rows);
            // Consumers expect `container` (plain API JSON works alongside builders).
            const container = payload.components.find((c) => c?.type === 17) || payload.components[0];
            return { isComponentsV2: true, container, color };
        }
    }

    if (!isV2) {
        const embed = { title, description, color };
        if (we.thumbnail) embed.thumbnail = { url: we.thumbnail };
        if (answers?.length) {
            const answersText = answers.filter((a) => a.answer?.trim()).map((a) => `**${a.question}**\n${a.answer.slice(0, 512)}`).join('\n\n');
            if (answersText) embed.description += `\n\n${answersText}`;
        }
        if (we.footer) embed.footer = { text: we.footer };
        return { isComponentsV2: false, embeds: [embed], components: rows, color };
    }

    const container = new ContainerBuilder().setAccentColor(color);
    if (we.thumbnail) {
        container.addSectionComponents(new SectionBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(we.thumbnail)));
    } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`));
    }
    container.addSeparatorComponents((s) => s.setSpacing(1));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(description));
    if (answers?.length) {
        const answersText = answers.filter((a) => a.answer?.trim()).map((a) => `**${a.question}**\n${a.answer.slice(0, 512)}`).join('\n\n');
        if (answersText) {
            container.addSeparatorComponents((s) => s.setSpacing(1));
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(answersText));
        }
    }
    if (we.footer) {
        container.addSeparatorComponents((s) => s.setSpacing(1));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${we.footer}`));
    }
    container.addSeparatorComponents((s) => s.setSpacing(2));
    rows.forEach((row) => container.addActionRowComponents(row));
    return { isComponentsV2: true, container, color };
}

async function generateMessageOptions(guild, config) {
    let messageOptions = { embeds: [], files: [], content: null, components: [] };
    const legacyTicketMessage = (emb = {}) => ({
        content: config.content || '',
        authorName: emb.author?.name || '',
        title: emb.title || '',
        description: emb.description || '',
        color: emb.color || '#5865F2',
        thumbnailUrl: emb.thumbnail || '',
        imageUrl: emb.image || '',
        footerText: emb.footer?.text || '',
        showTimestamp: false,
        fields: [],
    });

    if (config.type === 'embed' || !config.type) {
        const embedConfigs = config.embeds || [];
        const isV2 = embedConfigs.length === 0 || embedConfigs[0].isComponentsV2 !== false;
        if (!isV2) {
            messageOptions.embeds = embedConfigs.map((emb) => {
                const accentColor = typeof emb.color === 'number' ? emb.color : (emb.color ? parseInt(String(emb.color).replace('#', ''), 16) : 0x5865F2);
                const embed = { title: emb.title || '', description: emb.description || '', color: Number.isNaN(accentColor) ? 0x5865F2 : accentColor };
                if (emb.author?.name) embed.author = { name: emb.author.name, icon_url: emb.author.icon_url };
                if (emb.footer?.text) embed.footer = { text: emb.footer.text, icon_url: emb.footer.icon_url };
                if (emb.thumbnail) embed.thumbnail = { url: emb.thumbnail };
                if (emb.image) embed.image = { url: emb.image };
                return embed;
            });
            if (!messageOptions.embeds.length) messageOptions.embeds.push({ title: '🎫 نظام التذاكر', description: 'اضغط الزر لفتح تذكرة', color: 0x5865F2 });
        } else {
            const sources = embedConfigs.length ? embedConfigs : [{ title: '🎫 نظام التذاكر', description: 'اضغط الزر لفتح تذكرة', color: '#5865F2' }];
            messageOptions = { flags: MessageFlags.IsComponentsV2, components: [] };
            for (const emb of sources) {
                const rendered = buildComponentsV2Payload(emb.componentsV2 || legacyTicketMessage(emb), {}, emb.title || '🎫 نظام التذاكر');
                messageOptions.components.push(...rendered.components);
            }
        }
    } else if (config.type === 'image') {
        const imageUrl = config.imageUrl || config.embeds?.[0]?.image;
        if (imageUrl) {
            const resolvedUrl = imageUrl.startsWith('http') ? imageUrl : `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co/${imageUrl}`;
            const imgContainer = new ContainerBuilder().addMediaGalleryComponents((mg) => mg.addItems({ media: { url: resolvedUrl } }));
            messageOptions.components = [imgContainer];
            messageOptions.flags = MessageFlags.IsComponentsV2;
        } else {
            messageOptions.content = '🎫 نظام التذاكر';
        }
    } else if (config.type === 'text') {
        messageOptions.content = config.content || config.embeds?.[0]?.description || '🎫 نظام التذاكر';
    }

    const panelId = config.id || 'default';
    const row = new ActionRowBuilder();
    const styleMap = { Primary: ButtonStyle.Primary, Secondary: ButtonStyle.Secondary, Success: ButtonStyle.Success, Danger: ButtonStyle.Danger };
    const optionsToRender = config.options?.length > 0 ? config.options : [];
    if (config.mode === 'button' || !config.mode) {
        optionsToRender.slice(0, 5).forEach((opt, i) => {
            const btn = new ButtonBuilder()
                .setCustomId(`ticket_open_${panelId}_${i}`)
                .setLabel((opt.label || 'Ticket').slice(0, 80))
                .setStyle(styleMap[opt.buttonStyle] || styleMap[config.buttonStyle] || ButtonStyle.Primary);
            if (opt.emoji) { try { btn.setEmoji(opt.emoji); } catch (e) {} }
            row.addComponents(btn);
        });
    } else if (optionsToRender.length > 0) {
        const select = new StringSelectMenuBuilder()
            .setCustomId('ticket_open_select')
            .setPlaceholder('اختر نوع التذكرة...')
            .addOptions(optionsToRender.slice(0, 25).map((opt, i) => ({ label: (opt.label || 'Ticket').slice(0, 100), value: `opt_${i}`, ...(opt.emoji ? { emoji: opt.emoji } : {}), ...(opt.description ? { description: opt.description.slice(0, 100) } : {}) })));
        row.addComponents(select);
    }

    if (row.components.length > 0) {
        if (messageOptions.flags === MessageFlags.IsComponentsV2) {
            appendToContainer(messageOptions, [{ type: 14, divider: true, spacing: 1 }, row]);
        } else {
            messageOptions.components = [...(messageOptions.components || []), row];
        }
    }
    return messageOptions;
}

module.exports = { buildTicketRows, buildTicketContainer, generateMessageOptions };
