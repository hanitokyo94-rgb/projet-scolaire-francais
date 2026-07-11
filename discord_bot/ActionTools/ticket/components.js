const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MessageFlags,
} = require('discord.js');
const { DISCORD_STYLE_MAP, resolveEmoji } = require('./utils');

function buildTicketRows(claimed = false, claimerId = null, config = null) {
    const tb = config?.ticketButtons || {};

    const closeCfg   = tb.close   || { label: 'إغلاق',           emoji: '🔒',   style: 'Danger' };
    const claimCfg   = tb.claim   || { label: 'استلام',           emoji: '🙋‍♂️', style: 'Success' };
    const unclaimCfg = tb.unclaim || { label: 'إلغاء الاستلام',  emoji: '↩️',   style: 'Secondary' };

    const makeBtn = (customId, cfg) => {
        const btn = new ButtonBuilder()
            .setCustomId(customId)
            .setLabel(cfg.label || customId)
            .setStyle(DISCORD_STYLE_MAP[cfg.style] || ButtonStyle.Secondary);
        if (cfg.emoji) {
            try { btn.setEmoji(resolveEmoji(cfg.emoji) || cfg.emoji); } catch (e) {}
        }
        return btn;
    };

    const closeBtn   = makeBtn('ticket_close',   closeCfg);
    const claimBtn   = makeBtn('ticket_claim',   claimCfg);
    const unclaimBtn = makeBtn('ticket_unclaim', unclaimCfg);

    const row1 = new ActionRowBuilder().addComponents(
        closeBtn,
        claimed ? unclaimBtn : claimBtn
    );

    const fm = config?.featuresMenu;
    const defaultFmOptions = [
        { label: 'إضافة عضو',       value: 'add_member',    emoji: '👤' },
        { label: 'إزالة عضو',       value: 'remove_member', emoji: '❌' },
        { label: 'إغلاق التذكرة',   value: 'close_ticket',  emoji: '🔒' },
        { label: 'ترانسكريبت',      value: 'transcript',    emoji: '📄' },
        { label: 'نداء عضو (Come)', value: 'come',          emoji: '📣' }
    ];
    const fmOptions = fm?.options?.length > 0 ? fm.options : defaultFmOptions;

    const selectRow = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId('ticket_features')
            .setPlaceholder(fm?.placeholder || '⚙️ Features')
            .addOptions(fmOptions.map(opt => {
                const option = { label: opt.label || 'خيار', value: opt.value };
                if (opt.description) option.description = opt.description.slice(0, 100);
                if (opt.emoji) {
                    const resolved = resolveEmoji(opt.emoji);
                    if (typeof resolved === 'object') option.emoji = resolved;
                    else option.emoji = opt.emoji;
                }
                return option;
            }))
    );

    return [row1, selectRow];
}

function buildTicketContainer(config, selectedOption, userMention, answers, claimed = false) {
    const we = config.welcomeEmbed || {};

    let color = 0x5865F2;
    const rawColor = we.color || config.embeds?.[0]?.color;
    if (rawColor) {
        const parsed = typeof rawColor === 'number' ? rawColor : parseInt(String(rawColor).replace('#', ''), 16);
        if (!isNaN(parsed)) color = parsed;
    }

    const title = we.title || selectedOption?.label || '🎫 تذكرة جديدة';
    const defaultDesc = `مرحباً بك ${userMention} في تذكرتك.\nالقسم: **${selectedOption?.label || 'تذكرة'}**\nسيتم الرد عليك قريباً من قبل فريق الدعم.`;
    const description = we.description
        ? we.description
            .replace(/\{user\}/g, userMention)
            .replace(/\{username\}/g, userMention)
            .replace(/\{label\}/g, selectedOption?.label || 'تذكرة')
        : defaultDesc;

    const isV2 = we.isComponentsV2 !== false;
    const rows = buildTicketRows(claimed, null, config);

    if (!isV2) {
        const embed = {
            title: title,
            description: description,
            color: color
        };

        if (we.thumbnail) {
            embed.thumbnail = { url: we.thumbnail };
        }

        if (answers && answers.length > 0) {
            const answersText = answers
                .filter(a => a.answer?.trim())
                .map(a => `**${a.question}**\n${a.answer.slice(0, 512)}`)
                .join('\n\n');
            if (answersText) {
                embed.description += `\n\n${answersText}`;
            }
        }

        if (we.footer) {
            embed.footer = { text: we.footer };
        }

        return { isComponentsV2: false, embeds: [embed], components: rows, color };
    }

    const container = new ContainerBuilder().setAccentColor(color);

    if (we.thumbnail) {
        container.addSectionComponents(
            new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(we.thumbnail))
        );
    } else {
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`));
    }

    container.addSeparatorComponents(s => s.setSpacing(1));
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(description));

    if (answers && answers.length > 0) {
        const answersText = answers
            .filter(a => a.answer?.trim())
            .map(a => `**${a.question}**\n${a.answer.slice(0, 512)}`)
            .join('\n\n');
        if (answersText) {
            container.addSeparatorComponents(s => s.setSpacing(1));
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(answersText));
        }
    }

    if (we.footer) {
        container.addSeparatorComponents(s => s.setSpacing(1));
        container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${we.footer}`));
    }

    container.addSeparatorComponents(s => s.setSpacing(2));
    for (const row of rows) container.addActionRowComponents(row);

    return { isComponentsV2: true, container, color };
}

async function generateMessageOptions(guild, config) {
    let messageOptions = { embeds: [], files: [], content: null, components: [] };

    if (config.type === 'embed' || !config.type) {
        const embedConfigs = config.embeds || [];
        const isV2 = embedConfigs.length === 0 || embedConfigs[0].isComponentsV2 !== false;

        if (!isV2) {
            messageOptions.embeds = embedConfigs.map(emb => {
                const rawColor = emb.color;
                const accentColor = typeof rawColor === 'number' ? rawColor : (rawColor ? parseInt(String(rawColor).replace('#', ''), 16) : 0x5865F2);
                const embed = {
                    title: emb.title || '',
                    description: emb.description || '',
                    color: isNaN(accentColor) ? 0x5865F2 : accentColor
                };

                if (emb.author?.name) {
                    embed.author = { name: emb.author.name, icon_url: emb.author.icon_url };
                }

                if (emb.footer?.text) {
                    embed.footer = { text: emb.footer.text, icon_url: emb.footer.icon_url };
                }

                if (emb.thumbnail) {
                    embed.thumbnail = { url: emb.thumbnail };
                }

                if (emb.image) {
                    embed.image = { url: emb.image };
                }

                return embed;
            });

            if (messageOptions.embeds.length === 0) {
                messageOptions.embeds.push({
                    title: '🎫 نظام التذاكر',
                    description: 'اضغط الزر لفتح تذكرة',
                    color: 0x5865F2
                });
            }
        } else {
            const containers = embedConfigs.map(emb => {
                const rawColor = emb.color;
                const accentColor = typeof rawColor === 'number' ? rawColor : (rawColor ? parseInt(String(rawColor).replace('#', ''), 16) : 0x5865F2);
                const container = new ContainerBuilder().setAccentColor(isNaN(accentColor) ? 0x5865F2 : accentColor);

                const titleText = emb.title || '';
                const descText  = emb.description || '';
                const authorText = emb.author?.name ? `*${emb.author.name}*\n` : '';
                const footerText = emb.footer?.text ? `\n-# ${emb.footer.text}` : '';
                const thumbUrl = emb.thumbnail
                    ? (emb.thumbnail.startsWith('http') ? emb.thumbnail : `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co/${emb.thumbnail}`)
                    : null;
                const bodyContent = `${authorText}${titleText ? `## ${titleText}\n` : ''}${descText}${footerText}`;

                if (thumbUrl) {
                    container.addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyContent))
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl))
                    );
                } else {
                    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(bodyContent));
                }

                const imageUrl = emb.image
                    ? (emb.image.startsWith('http') ? emb.image : `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co/${emb.image}`)
                    : null;
                if (imageUrl) {
                    container.addMediaGalleryComponents(mg => mg.addItems({ media: { url: imageUrl } }));
                }

                return container;
            });

            if (containers.length === 0) {
                const defaultContainer = new ContainerBuilder()
                    .setAccentColor(0x5865F2)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('## 🎫 نظام التذاكر\nاضغط الزر لفتح تذكرة')
                    );
                containers.push(defaultContainer);
            }

            messageOptions.components = [...containers];
            messageOptions.flags = MessageFlags.IsComponentsV2;
            messageOptions.embeds = [];
        }

    } else if (config.type === 'image') {
        const imageUrl = config.imageUrl || config.embeds?.[0]?.image;
        if (imageUrl) {
            const resolvedUrl = imageUrl.startsWith('http') ? imageUrl : `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co/${imageUrl}`;
            const imgContainer = new ContainerBuilder()
                .addMediaGalleryComponents(mg => mg.addItems({ media: { url: resolvedUrl } }));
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
    const styleMap = {
        'Primary': ButtonStyle.Primary,
        'Secondary': ButtonStyle.Secondary,
        'Success': ButtonStyle.Success,
        'Danger': ButtonStyle.Danger
    };
    const optionsToRender = config.options?.length > 0 ? config.options : [];

    if (config.mode === 'button' || !config.mode) {
        optionsToRender.forEach((opt, i) => {
            const perOptStyle = styleMap[opt.buttonStyle] || styleMap[config.buttonStyle] || ButtonStyle.Primary;
            const btn = new ButtonBuilder()
                .setCustomId(`ticket_open_${panelId}_${i}`)
                .setLabel(opt.label || 'Ticket')
                .setStyle(perOptStyle);
            if (opt.emoji) {
                try { btn.setEmoji(opt.emoji); } catch (e) {}
            }
            row.addComponents(btn);
        });
    } else {
        if (optionsToRender.length > 0) {
            const select = new StringSelectMenuBuilder()
                .setCustomId('ticket_open_select')
                .setPlaceholder('اختر نوع التذكرة...');

            select.addOptions(optionsToRender.map((opt, i) => ({
                label: opt.label || 'Ticket',
                value: `opt_${i}`,
                ...(opt.emoji ? { emoji: opt.emoji } : {}),
                ...(opt.description ? { description: opt.description.slice(0, 100) } : {})
            })));

            select.addOptions([{
                label: 'إعادة تعيين',
                value: 'reassign',
                emoji: '🔄',
                description: 'تغيير نوع تذكرتك المفتوحة'
            }]);

            row.addComponents(select);
        }
    }

    if (row.components.length > 0) {
        const lastContainer = messageOptions.components[messageOptions.components.length - 1];
        if (lastContainer && typeof lastContainer.addActionRowComponents === 'function') {
            lastContainer.addActionRowComponents(row);
        } else {
            messageOptions.components = [...(messageOptions.components || []), row];
        }
        messageOptions.flags = MessageFlags.IsComponentsV2;
    }
    return messageOptions;
}

module.exports = {
    buildTicketRows,
    buildTicketContainer,
    generateMessageOptions,
};
