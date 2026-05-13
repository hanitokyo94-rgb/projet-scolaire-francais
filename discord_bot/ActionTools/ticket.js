const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    ModalBuilder,
    TextInputBuilder,
    TextInputStyle,
    ChannelType,
    PermissionFlagsBits,
    AttachmentBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    SeparatorBuilder,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MessageFlags
} = require('discord.js');
const fs = require('fs');
const path = require('path');

const TICKET_FILE = path.join(__dirname, 'ticket.json');

function loadTickets() {
    if (!fs.existsSync(TICKET_FILE)) return {};
    try {
        return JSON.parse(fs.readFileSync(TICKET_FILE, 'utf8'));
    } catch (e) {
        return {};
    }
}

function saveTickets(data) {
    fs.writeFileSync(TICKET_FILE, JSON.stringify(data, null, 2));
}

function resolveConfig(guildData, panelId = null) {
    if (guildData.configs && Array.isArray(guildData.configs) && guildData.configs.length > 0) {
        const panel = panelId
            ? guildData.configs.find(p => p.id === panelId) || guildData.configs[0]
            : guildData.configs[0];
        return { config: panel?.config || null, panel };
    }
    const config = guildData.config || null;
    return { config, panel: null };
}

function saveActiveTickets(tickets, guildId, activeTickets) {
    if (!tickets[guildId]) tickets[guildId] = {};
    tickets[guildId].activeTickets = activeTickets;
    saveTickets(tickets);
}

function formatDuration(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    if (hours > 0) return `${hours}س ${minutes}د`;
    if (minutes > 0) return `${minutes}د ${seconds}ث`;
    return `${seconds}ث`;
}

// ─── تحليل اسم قناة التذكرة من النمط ────────────────────────
function resolveChannelName(format, user, selectedOption) {
    const username = (user.username || 'user').toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'user';
    const label = (selectedOption.label || 'ticket').toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').slice(0, 20) || 'ticket';
    return (format || 'ticket-{user}')
        .toLowerCase()
        .replace(/\{user\}/g, username)
        .replace(/\{username\}/g, username)
        .replace(/\{label\}/g, label)
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 90) || 'ticket';
}

// ─── هل العضو يملك رتبة الاستلام المطلوبة؟ ──────────────────
function hasClaimRole(member, claimRoles, supportRoleId) {
    // إذا حُدّدت claimRoles → يجب امتلاك إحداها (حتى Admin لا يتجاوز هذا)
    if (claimRoles && claimRoles.length > 0) {
        return claimRoles.some(r => member.roles.cache.has(r));
    }
    // fallback للسلوك القديم: رتبة دعم الخيار أو Admin
    if (supportRoleId) {
        return member.roles.cache.has(supportRoleId) || member.permissions.has(PermissionFlagsBits.Administrator);
    }
    return member.permissions.has(PermissionFlagsBits.Administrator);
}

// ─── منح/خصم نقاط الدعم ────────────────────────────────────
async function adjustPoints(guild, guildId, userId, delta, config) {
    if (!config?.pointsSystem?.enabled) return;
    const tickets = loadTickets();
    if (!tickets[guildId]) tickets[guildId] = {};
    if (!tickets[guildId].staffPoints) tickets[guildId].staffPoints = {};

    const prev = tickets[guildId].staffPoints[userId] || 0;
    const next = Math.max(0, prev + delta);
    tickets[guildId].staffPoints[userId] = next;
    saveTickets(tickets);

    // فحص مكافآت الترقية
    const rewards = config.pointsSystem.rewards || [];
    for (const reward of rewards) {
        if (!reward.roleId) continue;
        // أعطِ الرتبة إذا وصل أو تجاوز العتبة
        if (next >= reward.points && prev < reward.points) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && !member.roles.cache.has(reward.roleId)) {
                    await member.roles.add(reward.roleId);
                }
            } catch (e) {
                console.error('[Points Reward Error]', e.message);
            }
        }
        // اسحب الرتبة إذا نزل عن العتبة
        if (next < reward.points && prev >= reward.points) {
            try {
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && member.roles.cache.has(reward.roleId)) {
                    await member.roles.remove(reward.roleId);
                }
            } catch (e) {}
        }
    }
}

const DISCORD_STYLE_MAP = {
    'Primary':   ButtonStyle.Primary,
    'Secondary': ButtonStyle.Secondary,
    'Success':   ButtonStyle.Success,
    'Danger':    ButtonStyle.Danger
};

function resolveEmoji(emojiStr) {
    if (!emojiStr) return null;
    const customMatch = emojiStr.match(/^<(a?):([^:]+):(\d+)>$/);
    if (customMatch) {
        return { animated: customMatch[1] === 'a', name: customMatch[2], id: customMatch[3] };
    }
    return emojiStr;
}

// ─── بناء صفوف الأزرار داخل التذكرة ─────────────────────────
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

// ─── إرسال التقييم لقناة الفيدباك ───────────────────────────
async function sendRatingToFeedbackChannel(client, guildId, stars, ticketData, staffId, feedbackText = '') {
    try {
        const tickets = loadTickets();
        const guildData = tickets[guildId];
        if (!guildData) return;

        const { config } = resolveConfig(guildData);
        const feedbackChannelId = config?.feedbackChannel;
        if (!feedbackChannelId) return;

        const guild = client.guilds.cache.get(guildId);
        if (!guild) return;

        const feedbackChannel = await guild.channels.fetch(feedbackChannelId).catch(() => null);
        if (!feedbackChannel) return;

        const starsText = '⭐'.repeat(stars);
        const starsEmpty = '☆'.repeat(5 - stars);
        const colorHex = stars >= 4 ? 0x57F287 : stars >= 3 ? 0xFEE75C : 0xED4245;
        const duration = ticketData?.openedAt ? formatDuration(Date.now() - ticketData.openedAt) : 'غير معروف';

        let containerText = `## 📊 تقييم جلسة دعم\n`;
        containerText += `**⭐ التقييم:** ${starsText}${starsEmpty} (${stars}/5)  **🎫 نوع التذكرة:** ${ticketData?.optionLabel || 'غير محدد'}  **⏱️ المدة:** ${duration}`;
        if (feedbackText && feedbackText.trim()) {
            containerText += `\n\n**💬 تعليق المستخدم**\n${feedbackText.slice(0, 1024)}`;
        }
        if (staffId) containerText += `\n**🙋‍♂️ الإداري:** <@${staffId}>`;
        if (ticketData?.userId) containerText += `  **👤 صاحب التذكرة:** <@${ticketData.userId}>`;

        const mentionContent = [
            staffId ? `<@${staffId}>` : null,
            ticketData?.userId ? `<@${ticketData.userId}>` : null
        ].filter(Boolean).join(' ');

        const container = new ContainerBuilder()
            .setAccentColor(colorHex)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(containerText));

        if (staffId) {
            const profileBtn = new ButtonBuilder()
                .setLabel('عرض حساب الإداري')
                .setStyle(ButtonStyle.Link)
                .setURL(`https://discord.com/users/${staffId}`)
                .setEmoji('👤');
            container.addActionRowComponents(new ActionRowBuilder().addComponents(profileBtn));
        }

        const components = mentionContent
            ? [new TextDisplayBuilder().setContent(mentionContent), container]
            : [container];

        const feedbackMsg = await feedbackChannel.send({
            components,
            flags: MessageFlags.IsComponentsV2
        });

        // إضافة رياكشن بناءً على إعداد النجوم
        const ratingReactions = config?.ratingReactions || {};
        const emojiStr = ratingReactions[stars] || ratingReactions[String(stars)];
        if (emojiStr && feedbackMsg) {
            try {
                // إيموجي مخصص: <:name:id> أو <a:name:id>
                const customMatch = emojiStr.match(/^<a?:([^:]+):(\d+)>$/);
                if (customMatch) {
                    // استخدم صيغة name:id للإيموجي المخصص
                    await feedbackMsg.react(`${customMatch[1]}:${customMatch[2]}`);
                } else {
                    // إيموجي عادي Unicode
                    await feedbackMsg.react(emojiStr);
                }
            } catch (e) {
                console.error('[Rating Reaction Error]', e.message);
            }
        }
    } catch (e) {
        console.error('[FeedbackChannel Error]', e.message);
    }
}

// ─── جمع رسائل القناة كترانسكريبت ───────────────────────────
async function collectTranscript(channel, ticketData, guildName) {
    let messages = [];
    try {
        let lastId;
        while (true) {
            const batch = await channel.messages.fetch({ limit: 100, before: lastId });
            if (batch.size === 0) break;
            messages = messages.concat([...batch.values()]);
            lastId = batch.last().id;
            if (batch.size < 100) break;
        }
        messages.reverse();
    } catch (e) {
        console.error('[Transcript Collect Error]', e.message);
    }

    const duration = ticketData?.openedAt ? formatDuration(Date.now() - ticketData.openedAt) : 'N/A';
    let content = `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    content += `  TICKET TRANSCRIPT\n`;
    content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n`;
    content += `Channel  : #${channel.name}\n`;
    content += `Server   : ${guildName}\n`;
    content += `Opened by: ${ticketData?.userId || 'unknown'}\n`;
    content += `Type     : ${ticketData?.optionLabel || 'N/A'}\n`;
    content += `Duration : ${duration}\n`;
    if (ticketData?.claimedBy?.length > 0) {
        content += `Staff    : ${ticketData.claimedBy.join(', ')}\n`;
    }
    content += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;

    for (const m of messages) {
        if (m.author?.bot && !m.content && m.attachments.size === 0 && m.embeds.length === 0) continue;
        const time = m.createdAt.toISOString().replace('T', ' ').slice(0, 19);
        const tag = m.author?.tag || 'Unknown';
        const txt = m.content || '';
        const attList = m.attachments.size > 0
            ? [...m.attachments.values()].map(a => `[attachment: ${a.name} → ${a.url}]`).join(' ')
            : '';
        content += `[${time}] ${tag}${m.author?.bot ? ' [BOT]' : ''}: ${txt}${attList ? ' ' + attList : ''}\n`;
    }

    return { buffer: Buffer.from(content, 'utf-8'), messages };
}

// ─── توليد ترانسكريبت HTML احترافي ───────────────────────────
function generateHtmlTranscript(messages, ticketData, guild, guildIconUrl) {
    const esc = s => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const fmt = text => {
        if (!text) return '';
        let h = esc(text);
        h = h.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
        h = h.replace(/\*\*(.+?)\*\*/g,     '<strong>$1</strong>');
        h = h.replace(/\*(.+?)\*/g,          '<em>$1</em>');
        h = h.replace(/__(.+?)__/g,          '<u>$1</u>');
        h = h.replace(/~~(.+?)~~/g,          '<s>$1</s>');
        h = h.replace(/```([\s\S]+?)```/g,   '<pre><code>$1</code></pre>');
        h = h.replace(/`(.+?)`/g,            '<code>$1</code>');
        h = h.replace(/&lt;@!?(\d+)&gt;/g,   '<span class="mention">@user</span>');
        h = h.replace(/&lt;@&amp;(\d+)&gt;/g,'<span class="mention role">@role</span>');
        h = h.replace(/&lt;#(\d+)&gt;/g,     '<span class="mention">#channel</span>');
        h = h.replace(/&lt;a?:([^:]+):(\d+)&gt;/g,
            '<img class="emoji" src="https://cdn.discordapp.com/emojis/$2.webp?size=32" alt=":$1:">');
        h = h.replace(/(https?:\/\/[^\s<>"]+)/g, '<a href="$1" target="_blank">$1</a>');
        h = h.replace(/\n/g, '<br>');
        return h;
    };

    const renderComponents = (components) => {
        if (!components || !components.length) return '';
        let html = '<div class="msg-components">';
        for (const row of components) {
            const comps = row.components || [];
            if (!comps.length) continue;
            const firstType = comps[0]?.type;
            if (firstType === 2) {
                html += '<div class="btn-row">';
                for (const btn of comps) {
                    const styleMap = { 1:'btn-primary', 2:'btn-secondary', 3:'btn-success', 4:'btn-danger', 5:'btn-link' };
                    const cls = styleMap[btn.style] || 'btn-secondary';
                    const label = esc(btn.label || '');
                    const emoji = btn.emoji
                        ? (btn.emoji.id ? `<img class="btn-emoji" src="https://cdn.discordapp.com/emojis/${btn.emoji.id}.webp?size=20">` : `<span>${btn.emoji.name||''}</span>`)
                        : '';
                    const disabled = btn.disabled ? 'btn-disabled' : '';
                    const url = btn.url ? `href="${esc(btn.url)}" target="_blank"` : '';
                    const tag = btn.url ? 'a' : 'button';
                    html += `<${tag} class="disc-btn ${cls} ${disabled}" ${url}>${emoji}${label}</${tag}>`;
                }
                html += '</div>';
            } else if (firstType === 3) {
                const sel = comps[0];
                html += `<div class="select-wrap"><div class="select-box"><span class="select-placeholder">${esc(sel.placeholder||'اختر...')}</span><span>▾</span></div></div>`;
            }
        }
        html += '</div>';
        return html;
    };

    const renderEmbeds = (embeds) => {
        if (!embeds || !embeds.length) return '';
        let html = '';
        for (const emb of embeds) {
            const color = emb.color ? `#${emb.color.toString(16).padStart(6,'0')}` : '#5865F2';
            html += `<div class="embed" style="border-left-color:${esc(color)}">`;
            if (emb.author) {
                const icon = emb.author.iconURL || emb.author.icon_url;
                html += `<div class="emb-author">${icon ? `<img class="emb-author-icon" src="${esc(icon)}">` : ''}<span class="emb-author-name">${esc(emb.author.name||'')}</span></div>`;
            }
            if (emb.title) {
                const tag = emb.url ? `a href="${esc(emb.url)}" target="_blank"` : 'span';
                const close = emb.url ? 'a' : 'span';
                html += `<div class="emb-title"><${tag}>${esc(emb.title)}</${close}></div>`;
            }
            if (emb.description) html += `<div class="emb-desc">${fmt(emb.description)}</div>`;
            if (emb.fields?.length) {
                html += '<div class="emb-fields">';
                for (const f of emb.fields) {
                    html += `<div class="emb-field${f.inline?' emb-field-inline':''}"><div class="emb-field-name">${fmt(f.name)}</div><div class="emb-field-val">${fmt(f.value)}</div></div>`;
                }
                html += '</div>';
            }
            const imgUrl = emb.image?.url;
            if (imgUrl) html += `<div class="emb-img"><img src="${esc(imgUrl)}" loading="lazy" onclick="openImg(this.src)"></div>`;
            const thumbUrl = emb.thumbnail?.url;
            if (thumbUrl) html += `<img class="emb-thumb" src="${esc(thumbUrl)}">`;
            if (emb.footer) {
                const fIcon = emb.footer.iconURL || emb.footer.icon_url;
                html += `<div class="emb-footer">${fIcon?`<img class="emb-footer-icon" src="${esc(fIcon)}">`:''}`;
                html += `<span>${esc(emb.footer.text||'')}</span>`;
                if (emb.timestamp) html += `<span class="emb-footer-sep">•</span><span>${new Date(emb.timestamp).toLocaleString('en-GB')}</span>`;
                html += '</div>';
            }
            html += '</div>';
        }
        return html;
    };

    const duration   = ticketData?.openedAt ? formatDuration(Date.now() - ticketData.openedAt) : 'N/A';
    const openedDate = ticketData?.openedAt  ? new Date(ticketData.openedAt).toLocaleString('en-GB') : 'Unknown';
    const closedDate = ticketData?.closedAt  ? new Date(ticketData.closedAt).toLocaleString('en-GB') : new Date().toLocaleString('en-GB');
    const guildName  = esc(guild?.name || 'Unknown Server');
    const ticketType = esc(ticketData?.optionLabel || 'Support');
    const ownerId    = esc(ticketData?.userId || 'Unknown');
    const staffIds   = ticketData?.claimedBy || [];
    const msgCount   = messages.filter(m => !(m.author?.bot && !m.content && !m.attachments?.size && !m.embeds?.length)).length;

    // جمع بيانات المستخدمين
    const usersMap = {};
    for (const m of messages) {
        if (m.author && !usersMap[m.author.id]) {
            const av = m.author.avatarURL
                ? (typeof m.author.avatarURL === 'function' ? m.author.avatarURL({ dynamic: true, size: 128 }) : m.author.avatarURL)
                : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(m.author.id) % 6n)}.png`;
            usersMap[m.author.id] = {
                id: m.author.id, username: m.author.username || 'Unknown',
                displayName: m.author.displayName || m.author.globalName || m.author.username || 'Unknown',
                tag: m.author.tag || m.author.username || 'Unknown',
                bot: m.author.bot || false, avatar: av,
            };
        }
    }
    const usersJson = JSON.stringify(usersMap);

    // تجميع الرسائل
    const groups = [];
    let cur = null;
    for (const m of messages) {
        if (m.author?.bot && !m.content && (!m.attachments?.size) && (!m.embeds?.length)) continue;
        const diff = cur ? m.createdTimestamp - cur.last : Infinity;
        if (cur && cur.authorId === m.author?.id && diff < 5*60*1000) {
            cur.msgs.push(m); cur.last = m.createdTimestamp;
        } else {
            cur = { authorId: m.author?.id, author: m.author, msgs: [m], last: m.createdTimestamp };
            groups.push(cur);
        }
    }

    let msgsHtml = '';
    let lastDay = '';
    for (const g of groups) {
        const author   = g.author;
        const authorId = author?.id || '0';
        const isBot    = author?.bot;
        const displayName = esc(author?.displayName || author?.globalName || author?.username || 'Unknown');
        const tag      = esc(author?.username || 'Unknown');
        const avatarUrl = author?.avatarURL
            ? (typeof author.avatarURL === 'function' ? author.avatarURL({ dynamic: true, size: 64 }) : author.avatarURL)
            : `https://cdn.discordapp.com/embed/avatars/${Number(BigInt(authorId) % 6n)}.png`;
        const firstTime = g.msgs[0]?.createdAt ? g.msgs[0].createdAt.toLocaleString('en-GB') : '';
        const dayLabel  = g.msgs[0]?.createdAt ? g.msgs[0].createdAt.toDateString() : '';

        if (dayLabel && dayLabel !== lastDay) {
            msgsHtml += `<div class="day-div"><span>${esc(dayLabel)}</span></div>`;
            lastDay = dayLabel;
        }

        let inner = '';
        for (const m of g.msgs) {
            const content = fmt(m.content);
            const embeds  = renderEmbeds(m.embeds || []);
            const comps   = renderComponents(m.components || []);
            const attachArr = m.attachments
                ? (m.attachments.values ? [...m.attachments.values()] : Object.values(m.attachments))
                : [];
            let atts = '';
            for (const a of attachArr) {
                const ct = a.contentType || '';
                if (ct.startsWith('image') || /\.(png|jpg|jpeg|gif|webp)$/i.test(a.name||'')) {
                    atts += `<div class="att"><img src="${esc(a.url)}" alt="${esc(a.name)}" loading="lazy" onclick="openImg(this.src)"></div>`;
                } else if (ct.startsWith('video')) {
                    atts += `<div class="att"><video controls src="${esc(a.url)}" style="max-width:400px;border-radius:8px"></video></div>`;
                } else {
                    atts += `<div class="att-file"><span class="att-icon">📎</span><a href="${esc(a.url)}" target="_blank">${esc(a.name)}</a>${a.size?`<span class="att-size">${(a.size/1024).toFixed(1)} KB</span>`:''}</div>`;
                }
            }
            const t = m.createdAt ? m.createdAt.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}) : '';
            inner += `<div class="msg-line">
                ${content ? `<div class="line-content">${content}</div>` : ''}
                ${embeds}${comps}${atts}
                <span class="line-time">${esc(t)}</span>
            </div>`;
        }

        msgsHtml += `<div class="msg-group">
            <img class="avatar" src="${esc(avatarUrl)}" alt="${tag}" data-uid="${esc(authorId)}"
                 onclick="showProfile('${esc(authorId)}')"
                 onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
            <div class="msg-body">
                <div class="msg-hdr">
                    <span class="author" onclick="showProfile('${esc(authorId)}')">${displayName}</span>
                    ${tag !== displayName ? `<span class="author-tag">${tag}</span>` : ''}
                    ${isBot ? '<span class="bot-badge">BOT</span>' : ''}
                    <span class="hdr-time">${esc(firstTime)}</span>
                </div>
                ${inner}
            </div>
        </div>`;
    }

    const ownerUser = usersMap[ticketData?.userId];
    const ownerAv   = ownerUser?.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png';
    const ownerName = ownerUser ? esc(ownerUser.displayName) : `&lt;@${ownerId}&gt;`;

    const staffSidebar = staffIds.length > 0
        ? `<div class="s-section"><div class="s-label">🛡️ فريق الدعم</div>
            ${staffIds.map(id => {
                const u = usersMap[id];
                const av = u?.avatar || 'https://cdn.discordapp.com/embed/avatars/0.png';
                const nm = u ? esc(u.displayName) : `&lt;@${esc(id)}&gt;`;
                return `<div class="s-user" onclick="showProfile('${esc(id)}')" style="cursor:pointer">
                    <img class="s-avatar-img" src="${esc(av)}" alt="${nm}" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
                    <span class="s-val">${nm}</span></div>`;
            }).join('')}</div>`
        : '';

    const css = `*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'gg sans','Helvetica Neue',Arial,sans-serif;background:#0f0f13;color:#dcddde;display:flex;flex-direction:column;height:100vh;overflow:hidden}
a{color:inherit;text-decoration:none}
.hdr{background:linear-gradient(135deg,#1a1a2e,#16213e,#0f3460);padding:16px 24px;display:flex;align-items:center;gap:16px;border-bottom:1px solid rgba(255,255,255,.08);box-shadow:0 4px 32px rgba(0,0,0,.6);z-index:100;flex-shrink:0}
.hdr-icon{width:48px;height:48px;border-radius:50%;object-fit:cover;border:2px solid rgba(88,101,242,.8)}
.hdr-icon-fb{width:48px;height:48px;border-radius:50%;background:linear-gradient(135deg,#5865F2,#7289da);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;color:#fff}
.hdr-info{flex:1}.hdr-title{font-size:17px;font-weight:700;color:#fff}
.hdr-sub{font-size:11px;color:rgba(255,255,255,.5);margin-top:2px}
.hdr-badges{display:flex;gap:7px;align-items:center;flex-shrink:0}
.hdr-badge{background:rgba(88,101,242,.2);border:1px solid rgba(88,101,242,.35);color:#c9cdfb;padding:3px 12px;border-radius:20px;font-size:11px;font-weight:600;white-space:nowrap}
.layout{display:flex;flex:1;overflow:hidden}
.msgs{flex:1;overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;background:#111115}
.msg-group{display:flex;gap:14px;padding:4px 8px;border-radius:6px;transition:background .12s}
.msg-group:hover{background:rgba(255,255,255,.03)}
.avatar{width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0;margin-top:3px;cursor:pointer;transition:opacity .15s;border:2px solid transparent}
.avatar:hover{opacity:.85;border-color:rgba(88,101,242,.5)}
.msg-body{flex:1;min-width:0}
.msg-hdr{display:flex;align-items:center;gap:6px;margin-bottom:3px;flex-wrap:wrap}
.author{font-weight:600;font-size:14px;color:#fff;cursor:pointer;transition:color .1s}
.author:hover{color:#c9cdfb;text-decoration:underline}
.author-tag{font-size:11px;color:rgba(255,255,255,.3)}
.bot-badge{background:#5865F2;color:#fff;font-size:9px;font-weight:700;padding:1px 5px;border-radius:3px}
.hdr-time{font-size:10px;color:rgba(255,255,255,.28)}
.msg-line{position:relative;margin-bottom:1px}
.line-content{font-size:14px;line-height:1.55;color:#dcddde;word-break:break-word}
.line-content a{color:#00b0f4}.line-content a:hover{text-decoration:underline}
.line-time{position:absolute;left:0;top:0;font-size:10px;color:rgba(255,255,255,.18);opacity:0;transition:opacity .12s;white-space:nowrap;direction:ltr}
.msg-group:hover .line-time{opacity:1}
code{background:rgba(0,0,0,.4);padding:1px 5px;border-radius:4px;font-size:13px;font-family:Consolas,monospace;color:#e3e5e8}
pre{background:rgba(0,0,0,.4);border-radius:6px;padding:10px 14px;margin:6px 0;overflow-x:auto}
pre code{background:none;padding:0}
.mention{background:rgba(88,101,242,.2);color:#c9cdfb;border-radius:3px;padding:0 3px}
.mention.role{background:rgba(250,166,26,.15);color:#faa61a}
.emoji{width:22px;height:22px;vertical-align:-5px;object-fit:contain}
.embed{border-left:4px solid #5865F2;background:rgba(255,255,255,.05);border-radius:0 6px 6px 0;padding:12px 14px;margin:4px 0;max-width:500px;position:relative}
.emb-author{display:flex;align-items:center;gap:7px;margin-bottom:6px}
.emb-author-icon{width:18px;height:18px;border-radius:50%;object-fit:cover}
.emb-author-name{font-size:12px;font-weight:600;color:#e3e5e8}
.emb-title{font-weight:700;color:#fff;margin-bottom:6px;font-size:15px}
.emb-title a{color:#00b0f4}
.emb-desc{color:#dcddde;font-size:13px;line-height:1.55;margin-bottom:8px}
.emb-fields{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px}
.emb-field{min-width:120px}.emb-field-inline{flex:1}
.emb-field-name{font-size:12px;font-weight:700;color:#e3e5e8;margin-bottom:2px}
.emb-field-val{font-size:13px;color:#dcddde}
.emb-img img{max-width:400px;max-height:300px;border-radius:6px;margin-top:8px;cursor:pointer}
.emb-thumb{width:60px;height:60px;border-radius:6px;object-fit:cover;position:absolute;top:12px;left:14px}
.emb-footer{display:flex;align-items:center;gap:6px;font-size:11px;color:rgba(255,255,255,.45);margin-top:8px;border-top:1px solid rgba(255,255,255,.07);padding-top:8px}
.emb-footer-icon{width:16px;height:16px;border-radius:50%;object-fit:cover}
.emb-footer-sep{margin:0 3px}
.att img{max-width:380px;max-height:280px;border-radius:8px;margin:4px 0;object-fit:contain;display:block;cursor:pointer}
.att-file{margin:4px 0;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:10px 14px;display:inline-flex;align-items:center;gap:10px;max-width:400px}
.att-file a{color:#00b0f4;font-size:14px}.att-file a:hover{text-decoration:underline}
.att-icon{font-size:22px}.att-size{font-size:11px;color:rgba(255,255,255,.35)}
.msg-components{margin:4px 0;display:flex;flex-direction:column;gap:6px}
.btn-row{display:flex;flex-wrap:wrap;gap:6px}
.disc-btn{padding:6px 16px;border-radius:4px;font-size:14px;font-weight:500;border:none;cursor:default;display:inline-flex;align-items:center;gap:6px;font-family:inherit}
.btn-emoji{width:18px;height:18px;object-fit:contain}
.btn-primary{background:#5865F2;color:#fff}
.btn-secondary{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.15)}
.btn-success{background:#57F287;color:#000}
.btn-danger{background:#ED4245;color:#fff}
.btn-link{background:transparent;color:#00b0f4;border:1px solid rgba(255,255,255,.15)}
.btn-disabled{opacity:.5}
.select-wrap{max-width:300px}
.select-box{background:rgba(0,0,0,.3);border:1px solid rgba(255,255,255,.15);border-radius:4px;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;color:rgba(255,255,255,.5);font-size:14px}
.day-div{display:flex;align-items:center;gap:12px;margin:12px 0;color:rgba(255,255,255,.28);font-size:11px;font-weight:600}
.day-div::before,.day-div::after{content:'';flex:1;height:1px;background:rgba(255,255,255,.08)}
.sidebar{width:255px;flex-shrink:0;background:linear-gradient(180deg,#111118,#0d0d14);border-left:1px solid rgba(255,255,255,.06);overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:10px}
.s-section{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:12px;transition:box-shadow .2s}
.s-section:hover{box-shadow:0 4px 20px rgba(0,0,0,.3)}
.s-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:rgba(255,255,255,.3);margin-bottom:8px}
.s-row{display:flex;flex-direction:column;gap:2px;margin-bottom:8px}.s-row:last-child{margin-bottom:0}
.s-key{font-size:10px;color:rgba(255,255,255,.35)}.s-val{font-size:12px;color:#e3e5e8;font-weight:500}
.s-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 10px;border-radius:10px;font-size:10px;font-weight:600;background:rgba(237,66,69,.2);color:#ed4245;border:1px solid rgba(237,66,69,.25)}
.s-user{display:flex;align-items:center;gap:8px;margin-bottom:6px}.s-user:last-child{margin-bottom:0}
.s-avatar-img{width:28px;height:28px;border-radius:50%;object-fit:cover;border:1px solid rgba(255,255,255,.15)}
#profile-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:999;backdrop-filter:blur(6px)}
#profile-overlay.show{display:flex;align-items:center;justify-content:center}
.profile-card{background:linear-gradient(145deg,#1e1f22,#2b2d31);border-radius:12px;width:295px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.8);border:1px solid rgba(255,255,255,.1);animation:popIn .18s ease}
@keyframes popIn{from{opacity:0;transform:scale(.9)}to{opacity:1;transform:scale(1)}}
.profile-banner{height:68px;background:linear-gradient(135deg,#5865F2,#7289da);position:relative}
.profile-close{position:absolute;top:8px;left:8px;width:26px;height:26px;border-radius:50%;background:rgba(0,0,0,.45);border:none;color:#fff;cursor:pointer;font-size:14px}
.profile-av-wrap{position:absolute;bottom:-30px;right:14px}
.profile-av{width:68px;height:68px;border-radius:50%;object-fit:cover;border:4px solid #1e1f22}
.profile-body{padding:38px 16px 16px}
.profile-display{font-size:17px;font-weight:700;color:#fff}
.profile-tag{font-size:12px;color:rgba(255,255,255,.45);margin-top:1px}
.profile-bot-badge{display:inline-flex;align-items:center;background:#5865F2;color:#fff;font-size:11px;font-weight:600;padding:2px 8px;border-radius:4px;margin-top:5px}
.profile-divider{height:1px;background:rgba(255,255,255,.08);margin:10px 0}
.profile-field{margin-bottom:10px}
.profile-field-label{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1px;color:rgba(255,255,255,.4);margin-bottom:3px}
.profile-field-val{font-size:13px;color:#e3e5e8}
.profile-id-row{display:flex;align-items:center;gap:8px}
.copy-btn{background:rgba(255,255,255,.08);border:none;color:rgba(255,255,255,.5);padding:3px 8px;border-radius:4px;cursor:pointer;font-size:11px;font-family:inherit;transition:background .15s}
.copy-btn:hover{background:rgba(255,255,255,.15);color:#fff}
#lightbox{display:none;position:fixed;inset:0;background:rgba(0,0,0,.92);z-index:1000;align-items:center;justify-content:center;cursor:zoom-out}
#lightbox.show{display:flex}
#lightbox img{max-width:90vw;max-height:90vh;object-fit:contain;border-radius:8px}
::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:rgba(255,255,255,.1);border-radius:2px}
.footer{text-align:center;padding:5px;font-size:10px;color:rgba(255,255,255,.18);background:#0a0a0e;border-top:1px solid rgba(255,255,255,.04);flex-shrink:0}
@media(max-width:680px){.sidebar{display:none}}`;

    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Transcript — ${ticketType} | ${guildName}</title>
<style>${css}</style>
</head>
<body>
<div class="hdr">
  ${guildIconUrl
    ? `<img class="hdr-icon" src="${esc(guildIconUrl)}" alt="${guildName}" onerror="this.style.display='none'">`
    : `<div class="hdr-icon-fb">${guildName.charAt(0).toUpperCase()}</div>`}
  <div class="hdr-info">
    <div class="hdr-title">${guildName}</div>
    <div class="hdr-sub">Ticket Transcript — ${ticketType}</div>
  </div>
  <div class="hdr-badges">
    <span class="hdr-badge">🎫 ${ticketType}</span>
    <span class="hdr-badge">💬 ${msgCount} رسالة</span>
    <span class="hdr-badge">⏱️ ${esc(duration)}</span>
  </div>
</div>
<div class="layout">
  <div class="msgs" id="msgs">
    ${msgsHtml || '<div style="color:rgba(255,255,255,.3);text-align:center;margin-top:60px">لا توجد رسائل</div>'}
  </div>
  <div class="sidebar">
    <div class="s-section">
      <div class="s-label">📋 معلومات التذكرة</div>
      <div class="s-row"><span class="s-key">🏷️ النوع</span><span class="s-val">${ticketType}</span></div>
      <div class="s-row"><span class="s-key">الحالة</span><span><span class="s-badge">🔒 مغلقة</span></span></div>
      <div class="s-row"><span class="s-key">💬 الرسائل</span><span class="s-val">${msgCount}</span></div>
      <div class="s-row"><span class="s-key">⏱️ المدة</span><span class="s-val">${esc(duration)}</span></div>
    </div>
    <div class="s-section">
      <div class="s-label">📅 التواريخ</div>
      <div class="s-row"><span class="s-key">🕐 فُتحت</span><span class="s-val">${esc(openedDate)}</span></div>
      <div class="s-row"><span class="s-key">🔒 أُغلقت</span><span class="s-val">${esc(closedDate)}</span></div>
    </div>
    <div class="s-section">
      <div class="s-label">👤 مالك التذكرة</div>
      <div class="s-user" onclick="showProfile('${ownerId}')" style="cursor:pointer">
        <img class="s-avatar-img" src="${esc(ownerAv)}" alt="${ownerName}" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
        <span class="s-val">${ownerName}</span>
      </div>
    </div>
    ${staffSidebar}
  </div>
</div>
<div class="footer">Ticket Transcript • ${esc(new Date().toLocaleString('en-GB'))} • ${guildName}</div>

<div id="profile-overlay" onclick="if(event.target===this)closeProfile()">
  <div class="profile-card">
    <div class="profile-banner" id="profile-banner">
      <button class="profile-close" onclick="closeProfile()">✕</button>
      <div class="profile-av-wrap"><img class="profile-av" id="profile-av" src="" alt=""></div>
    </div>
    <div class="profile-body">
      <div class="profile-display" id="profile-display"></div>
      <div class="profile-tag" id="profile-tag"></div>
      <div id="profile-bot"></div>
      <div class="profile-divider"></div>
      <div class="profile-field">
        <div class="profile-field-label">ID المستخدم</div>
        <div class="profile-id-row">
          <span class="profile-field-val" id="profile-id"></span>
          <button class="copy-btn" id="copy-btn" onclick="copyId()">نسخ</button>
        </div>
      </div>
    </div>
  </div>
</div>
<div id="lightbox" onclick="closeLightbox()"><img id="lightbox-img" src="" alt=""></div>

<script>
const USERS=${usersJson};
const COLORS=['#5865F2','#57F287','#FEE75C','#ED4245','#00b0f4','#FF6B00','#EB459E'];
function showProfile(uid){
  const u=USERS[uid];if(!u)return;
  document.getElementById('profile-av').src=u.avatar;
  document.getElementById('profile-display').textContent=u.displayName;
  document.getElementById('profile-tag').textContent=u.tag;
  document.getElementById('profile-id').textContent=u.id;
  document.getElementById('profile-bot').innerHTML=u.bot?'<div class="profile-bot-badge">🤖 BOT</div>':'';
  const ci=Number(BigInt(uid||'0')%BigInt(COLORS.length));
  document.getElementById('profile-banner').style.background=\`linear-gradient(135deg,\${COLORS[ci]},\${COLORS[(ci+3)%COLORS.length]})\`;
  document.getElementById('profile-overlay').classList.add('show');
}
function closeProfile(){document.getElementById('profile-overlay').classList.remove('show')}
function copyId(){
  const id=document.getElementById('profile-id').textContent;
  navigator.clipboard.writeText(id).then(()=>{
    const b=document.getElementById('copy-btn');b.textContent='✓ تم';
    setTimeout(()=>b.textContent='نسخ',1500);
  }).catch(()=>{});
}
function openImg(src){document.getElementById('lightbox-img').src=src;document.getElementById('lightbox').classList.add('show')}
function closeLightbox(){document.getElementById('lightbox').classList.remove('show')}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeProfile();closeLightbox();}});
window.addEventListener('load',()=>{const m=document.getElementById('msgs');if(m)m.scrollTop=m.scrollHeight;});
</script>
</body></html>`;

    return Buffer.from(html, 'utf-8');
}

// ─── إرسال لوغ الإغلاق لقناة اللوغ ──────────────────────────
async function sendLogToLogChannel(client, guild, guildData, ticketData, channel, panelId = null) {
    try {
        const resolvedPanelId = panelId || ticketData?.panelId;
        let logChannelId = null;

        // حاول إيجاد logChannel من البانل المحدد أولاً ثم من أي بانل
        if (guildData.configs && Array.isArray(guildData.configs)) {
            const panel = resolvedPanelId
                ? guildData.configs.find(p => p.id === resolvedPanelId)
                : null;
            logChannelId = panel?.config?.logChannel
                || guildData.configs.find(p => p.config?.logChannel)?.config?.logChannel
                || null;
        } else {
            logChannelId = guildData.config?.logChannel || null;
        }

        if (!logChannelId) return;

        const logChannel = await guild.channels.fetch(logChannelId).catch(() => null);
        if (!logChannel) return;

        const duration = ticketData?.openedAt ? formatDuration(Date.now() - ticketData.openedAt) : 'غير معروف';
        const claimersText = ticketData?.claimedBy?.length > 0
            ? ticketData.claimedBy.map(id => `<@${id}>`).join(', ')
            : 'لم يتم الاستلام';

        const openedTs = ticketData?.openedAt ? `<t:${Math.floor(ticketData.openedAt / 1000)}:F>` : 'غير معروف';
        const closedTs = `<t:${Math.floor(Date.now() / 1000)}:F>`;

        // توليد HTML transcript
        const { messages } = await collectTranscript(channel, ticketData, guild.name);
        const iconUrl = guild.iconURL({ dynamic: true, size: 128 }) || undefined;
        const htmlBuffer = generateHtmlTranscript(messages, ticketData, guild, iconUrl);
        const htmlAttachment = new AttachmentBuilder(htmlBuffer, { name: `transcript-${channel.name}.html` });

        // إرسال HTML أولاً لنحصل على رابطه
        const htmlMsg = await logChannel.send({ files: [htmlAttachment] }).catch(() => null);
        const transcriptUrl = htmlMsg?.attachments?.first()?.url || null;

        const logText =
            `## 🔒 تذكرة مغلقة\n\n` +
            `📋 **القناة:** \`#${channel.name}\`\n` +
            `👤 **الفاتح:** <@${ticketData?.userId}>\n` +
            `🏷️ **النوع:** ${ticketData?.optionLabel || 'غير محدد'}\n` +
            `🙋‍♂️ **فريق الدعم:** ${claimersText}\n\n` +
            `🕐 **فُتحت:** ${openedTs}\n` +
            `🕒 **أُغلقت:** ${closedTs}\n` +
            `⏱️ **المدة:** ${duration}`;

        const logContainer = new ContainerBuilder()
            .setAccentColor(0xED4245)
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(logText))
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# 📄 الترانسكريبت مرفق بالأعلى`)
            );

        if (transcriptUrl) {
            logContainer.addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('📄 عرض الترانسكريبت')
                        .setStyle(ButtonStyle.Link)
                        .setURL(transcriptUrl)
                        .setEmoji('🌐')
                )
            );
        }

        await logChannel.send({
            components: [logContainer],
            flags: MessageFlags.IsComponentsV2
        });
    } catch (e) {
        console.error('[LogChannel Error]', e.message);
    }
}

// ─── إرسال إيمبد الإغلاق في الخاص مع أزرار التقييم ──────────
async function sendCloseDM(client, ticketData, channelName, guildName) {
    try {
        const owner = await client.users.fetch(ticketData.userId).catch(() => null);
        if (!owner) return;

        const duration = formatDuration(Date.now() - ticketData.openedAt);
        const claimersText = ticketData.claimedBy && ticketData.claimedBy.length > 0
            ? ticketData.claimedBy.map(id => `<@${id}>`).join(', ')
            : 'لم يتم الاستلام';

        const closeContainer = new ContainerBuilder()
            .setAccentColor(0x5865F2)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## 🎫 تم إغلاق تذكرتك')
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `📋 **اسم التذكرة:** ${channelName || 'غير معروف'}\n` +
                    `🏷️ **نوع التذكرة:** ${ticketData.optionLabel || 'غير محدد'}\n` +
                    `🏠 **السيرفر:** ${guildName || 'غير معروف'}`
                )
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `🕐 **وقت الفتح:** <t:${Math.floor(ticketData.openedAt / 1000)}:F>\n` +
                    `🕒 **وقت الإغلاق:** <t:${Math.floor(Date.now() / 1000)}:F>\n` +
                    `⏱️ **المدة:** ${duration}\n` +
                    `🙋‍♂️ **الدعم الفني:** ${claimersText}`
                )
            )
            .addSeparatorComponents(s => s.setSpacing(1))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('-# ⭐ قيّم تجربتك بالضغط على النجوم أدناه')
            );

        const rateRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('ticket_rate_1').setLabel('⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_2').setLabel('⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_3').setLabel('⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_4').setLabel('⭐⭐⭐⭐').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('ticket_rate_5').setLabel('⭐⭐⭐⭐⭐').setStyle(ButtonStyle.Success)
        );
        closeContainer.addActionRowComponents(rateRow);

        await owner.send({ components: [closeContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
    } catch (e) {
        console.error('[CloseDM Error]', e);
    }
}

// ─────────────────────────────────────────────────────────────
async function handleInteraction(interaction) {

    // تجاهل أي تفاعل لا يملك customId (مثل slash commands أو autocomplete)
    if (!interaction.customId) return;

    // ── تقييم التذكرة (يعمل في DM وفي السيرفر) ───────────────
    // يجب أن يكون قبل فحص الـ guild لأن أزرار النجوم ترسل في الخاص
    if (interaction.isButton() && interaction.customId.startsWith('ticket_rate_') && !interaction.customId.endsWith('_done')) {
        const stars = parseInt(interaction.customId.replace('ticket_rate_', ''));
        const allTickets = loadTickets();

        // تحقق إذا كان يجب إظهار مودال الفيدباك
        let requireFeedback = false;
        for (const [, gData] of Object.entries(allTickets)) {
            const { config } = resolveConfig(gData);
            if (config?.requireRatingFeedback) { requireFeedback = true; break; }
        }

        if (requireFeedback) {
            const modal = new ModalBuilder()
                .setCustomId(`ticket_rate_modal_${stars}`)
                .setTitle(`تقييمك: ${'⭐'.repeat(stars)} (${stars}/5)`);
            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('feedback_text')
                        .setLabel('💬 كيف كانت تجربتك؟')
                        .setStyle(TextInputStyle.Paragraph)
                        .setPlaceholder('اكتب تعليقك هنا...')
                        .setRequired(false)
                        .setMaxLength(500)
                )
            );
            await interaction.showModal(modal);
            return;
        }

        // معالجة مباشرة بدون مودال
        const starsText = '⭐'.repeat(stars);
        let ticketData = null;
        let staffId = null;

        for (const [gId, gData] of Object.entries(allTickets)) {
            if (gData.lastClosedTickets) {
                const found = gData.lastClosedTickets.find((t) => t.userId === interaction.user.id);
                if (found) {
                    ticketData = found;
                    staffId = found.claimedBy?.[0] || null;
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, found, staffId, '');
                    break;
                }
            }
        }

        if (!ticketData) {
            for (const [gId, gData] of Object.entries(allTickets)) {
                const { config } = resolveConfig(gData);
                if (config?.feedbackChannel) {
                    const fakeTicket = { userId: interaction.user.id, optionLabel: 'غير معروف', openedAt: Date.now() - 60000 };
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, fakeTicket, null, '');
                    break;
                }
            }
        }

        const disabledRow = new ActionRowBuilder().addComponents(
            [1,2,3,4,5].map(n =>
                new ButtonBuilder()
                    .setCustomId(`ticket_rate_${n}_done`)
                    .setLabel('⭐'.repeat(n))
                    .setStyle(n === stars ? ButtonStyle.Success : ButtonStyle.Secondary)
                    .setDisabled(true)
            )
        );
        await interaction.update({
            content: `شكراً على تقييمك! ${starsText} (${stars}/5)`,
            components: [disabledRow]
        }).catch(() => {});
        return;
    }

    // ── مودال فيدباك التقييم (يعمل في DM أيضاً) ──────────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_rate_modal_')) {
        const stars = parseInt(interaction.customId.replace('ticket_rate_modal_', ''));
        const feedbackText = interaction.fields.getTextInputValue('feedback_text') || '';
        const allTickets = loadTickets();
        let ticketData = null;
        let staffId = null;

        for (const [gId, gData] of Object.entries(allTickets)) {
            if (gData.lastClosedTickets) {
                const found = gData.lastClosedTickets.find((t) => t.userId === interaction.user.id);
                if (found) {
                    ticketData = found;
                    staffId = found.claimedBy?.[0] || null;
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, found, staffId, feedbackText);
                    break;
                }
            }
        }
        if (!ticketData) {
            for (const [gId, gData] of Object.entries(allTickets)) {
                const { config } = resolveConfig(gData);
                if (config?.feedbackChannel) {
                    const fakeTicket = { userId: interaction.user.id, optionLabel: 'غير معروف', openedAt: Date.now() - 60000 };
                    await sendRatingToFeedbackChannel(interaction.client, gId, stars, fakeTicket, null, feedbackText);
                    break;
                }
            }
        }

        await interaction.reply({
            content: `✅ شكراً على تقييمك! ${'⭐'.repeat(stars)} (${stars}/5)${feedbackText ? '\nتم إرسال تعليقك.' : ''}`,
            flags: MessageFlags.Ephemeral
        }).catch(() => {});
        return;
    }

    // ── كل ما يلي يحتاج guild ──────────────────────────────────
    if (!interaction.guild) return;

    const tickets = loadTickets();
    const guildId = interaction.guild.id;
    const guildData = tickets[guildId];
    if (!guildData) return;

    let activeTickets = guildData.activeTickets || {};

    // ── خيار إعادة التعيين — لا يستجيب بصمت ─────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_open_select' && interaction.values[0] === 'reassign') {
        await interaction.deferUpdate().catch(() => {});
        return;
    }

    // ── تنفيذ إعادة التعيين بعد اختيار النوع ────────────────
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith('ticket_reassign_select_')) {
        const targetChannelId = interaction.customId.replace('ticket_reassign_select_', '');
        const ticketData = activeTickets[targetChannelId];

        if (!ticketData || ticketData.userId !== interaction.user.id) {
            await interaction.update({ content: '❌ لم يتم العثور على تذكرتك.', components: [] }).catch(() => {});
            return;
        }

        const newOptionIndex = parseInt(interaction.values[0]);
        const { config } = resolveConfig(guildData, ticketData.panelId);
        const newOption = config?.options?.[newOptionIndex];

        if (!newOption) {
            await interaction.update({ content: '❌ الخيار غير موجود.', components: [] }).catch(() => {});
            return;
        }

        try {
            const ticketChannel = await interaction.guild.channels.fetch(targetChannelId).catch(() => null);
            if (!ticketChannel) {
                await interaction.update({ content: '❌ قناة التذكرة غير موجودة.', components: [] }).catch(() => {});
                return;
            }

            if (ticketData.roleId && ticketData.roleId !== newOption.role) {
                await ticketChannel.permissionOverwrites.delete(ticketData.roleId).catch(() => {});
            }
            if (newOption.role) {
                await ticketChannel.permissionOverwrites.edit(newOption.role, {
                    ViewChannel: true, SendMessages: true, AttachFiles: true, EmbedLinks: true
                });
            }
            if (newOption.category) {
                await ticketChannel.setParent(newOption.category, { lockPermissions: false }).catch(() => {});
            }

            ticketData.roleId = newOption.role || null;
            ticketData.optionLabel = newOption.label || 'تذكرة';
            ticketData.claimedBy = [];
            activeTickets[targetChannelId] = ticketData;
            saveActiveTickets(tickets, guildId, activeTickets);

            const reassignContainer = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `## 🔄 إعادة تعيين التذكرة\n` +
                        `تم تغيير نوع التذكرة إلى **${newOption.label}**\n` +
                        `👤 بواسطة: ${interaction.user}` +
                        (newOption.role ? `\n🛡️ فريق الدعم الجديد: <@&${newOption.role}>` : '')
                    )
                );

            const mentionContent = newOption.role ? `<@&${newOption.role}>` : '';
            if (mentionContent) {
                reassignContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(mentionContent));
            }
            await ticketChannel.send({ components: [reassignContainer], flags: MessageFlags.IsComponentsV2 });
            await interaction.update({ content: `✅ تم إعادة تعيين تذكرتك إلى **${newOption.label}** بنجاح!`, components: [] }).catch(() => {});
        } catch (e) {
            console.error('[Reassign Error]', e);
            await interaction.update({ content: '❌ حدث خطأ أثناء إعادة التعيين.', components: [] }).catch(() => {});
        }
        return;
    }

    // ── معالجة إجابات مودال الأسئلة عند فتح التذكرة ─────────
    if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket_modal_open_')) {
        const parts = interaction.customId.replace('ticket_modal_open_', '').split('_');
        const panelId = parts.slice(0, -1).join('_');
        const optionIndex = parseInt(parts[parts.length - 1]);

        const { config } = resolveConfig(guildData, panelId || null);
        if (!config) return interaction.reply({ content: '❌ لم يتم العثور على الإعدادات.', flags: MessageFlags.Ephemeral });

        if (config.disabled) {
            return interaction.reply({ content: '⛔ هذه اللوحة معطلة حالياً ولا يمكن فتح تذاكر جديدة.', flags: MessageFlags.Ephemeral });
        }

        if (config.supportHours?.enabled) {
            const sh = config.supportHours;
            const tz = sh.timezone || 'Asia/Riyadh';
            const nowParts = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
            const weekdayRaw = nowParts.find(p => p.type === 'weekday')?.value || '';
            const hourRaw    = nowParts.find(p => p.type === 'hour')?.value   || '0';
            const minuteRaw  = nowParts.find(p => p.type === 'minute')?.value || '0';
            const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayKey = DAY_KEYS.find(k => weekdayRaw.toLowerCase().startsWith(k.toLowerCase()));
            const dayConfig = dayKey ? sh.days?.[dayKey] : null;
            if (!dayConfig || !dayConfig.active) {
                return interaction.reply({ content: '⏰ الدعم غير متاح اليوم. يرجى المراجعة خلال أيام العمل.', flags: MessageFlags.Ephemeral });
            }
            const currentMinutes = parseInt(hourRaw) * 60 + parseInt(minuteRaw);
            const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
            const [endH,   endM]   = (dayConfig.end   || '22:00').split(':').map(Number);
            if (currentMinutes < startH * 60 + startM || currentMinutes >= endH * 60 + endM) {
                return interaction.reply({ content: `⏰ ساعات الدعم من **${dayConfig.start}** إلى **${dayConfig.end}** (${tz}).`, flags: MessageFlags.Ephemeral });
            }
        }

        const selectedOption = config.options?.[optionIndex];
        if (!selectedOption) return interaction.reply({ content: '❌ الخيار غير موجود.', flags: MessageFlags.Ephemeral });

        const existingTicket = Object.entries(activeTickets).find(([, data]) => data.userId === interaction.user.id);
        if (existingTicket) return interaction.reply({ content: `❌ لديك تذكرة مفتوحة بالفعل: <#${existingTicket[0]}>`, flags: MessageFlags.Ephemeral });

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        // جمع إجابات المودال
        const answers = [];
        const questions = selectedOption.modal?.questions || [];
        for (let qi = 0; qi < questions.length; qi++) {
            try {
                const val = interaction.fields.getTextInputValue(`q_${qi}`);
                answers.push({ question: questions[qi].label, answer: val });
            } catch (e) {}
        }

        try {
            const channel = await createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex);
            if (!channel) return;

            activeTickets[channel.id] = {
                userId: interaction.user.id,
                roleId: selectedOption.role || null,
                panelId: panelId || null,
                optionIndex: optionIndex,
                optionLabel: selectedOption.label || 'تذكرة',
                openedAt: Date.now(),
                lastMessageAt: Date.now(),
                claimedBy: [],
                ownerNotifiedAt: null,
                idleWarnSent: false,
                answers
            };
            saveActiveTickets(tickets, guildId, activeTickets);

            const welcomeMsg = await sendWelcomeMessage(interaction, channel, config, selectedOption, answers);
            if (welcomeMsg) {
                activeTickets[channel.id].ticketMessageId = welcomeMsg.id;
                saveActiveTickets(tickets, guildId, activeTickets);
            }
            await interaction.editReply({ content: `✅ تم فتح تذكرتك بنجاح: ${channel}` });
        } catch (e) {
            console.error('[Ticket Modal Open Error]', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء إنشاء التذكرة.' });
        }
        return;
    }

    // ── فتح تذكرة (زر أو قائمة) ──────────────────────────────
    if (interaction.customId.startsWith('ticket_open_') || interaction.customId === 'ticket_open_select') {
        let optionIndex = 0;
        let panelId = null;

        if (interaction.isButton()) {
            const withoutPrefix = interaction.customId.replace('ticket_open_', '');
            const lastUnder = withoutPrefix.lastIndexOf('_');
            if (lastUnder > 0) {
                panelId = withoutPrefix.slice(0, lastUnder);
                optionIndex = parseInt(withoutPrefix.slice(lastUnder + 1)) || 0;
            } else {
                optionIndex = parseInt(withoutPrefix) || 0;
            }
        } else if (interaction.isStringSelectMenu()) {
            optionIndex = parseInt(interaction.values[0].replace('opt_', '')) || 0;
        }

        const { config } = resolveConfig(guildData, panelId);
        if (!config) return interaction.reply({ content: '❌ لم يتم العثور على إعدادات التذكرة.', flags: MessageFlags.Ephemeral });

        // ─── فحص تعطيل اللوحة ─────────────────────────────────────
        if (config.disabled) {
            return interaction.reply({
                content: '⛔ هذه اللوحة معطلة حالياً ولا يمكن فتح تذاكر جديدة.',
                flags: MessageFlags.Ephemeral
            });
        }

        // ─── فحص ساعات الدعم ──────────────────────────────────────
        if (config.supportHours?.enabled) {
            const sh = config.supportHours;
            const tz = sh.timezone || 'Asia/Riyadh';
            const now = new Date();

            const parts = new Intl.DateTimeFormat('en-US', {
                timeZone: tz,
                weekday: 'short',
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            }).formatToParts(now);

            const weekdayRaw = parts.find(p => p.type === 'weekday')?.value || '';
            const hourRaw    = parts.find(p => p.type === 'hour')?.value   || '0';
            const minuteRaw  = parts.find(p => p.type === 'minute')?.value || '0';

            const DAY_KEYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            const dayKey = DAY_KEYS.find(k => weekdayRaw.toLowerCase().startsWith(k.toLowerCase()));
            const dayConfig = dayKey ? sh.days?.[dayKey] : null;

            if (!dayConfig || !dayConfig.active) {
                return interaction.reply({
                    content: '⏰ الدعم غير متاح اليوم. يرجى المراجعة خلال أيام العمل.',
                    flags: MessageFlags.Ephemeral
                });
            }

            const currentMinutes = parseInt(hourRaw) * 60 + parseInt(minuteRaw);
            const [startH, startM] = (dayConfig.start || '09:00').split(':').map(Number);
            const [endH,   endM]   = (dayConfig.end   || '22:00').split(':').map(Number);
            const startMinutes = startH * 60 + startM;
            const endMinutes   = endH   * 60 + endM;

            if (currentMinutes < startMinutes || currentMinutes >= endMinutes) {
                return interaction.reply({
                    content: `⏰ ساعات الدعم من **${dayConfig.start}** إلى **${dayConfig.end}** (${tz}).\nيرجى العودة خلال أوقات الدعم.`,
                    flags: MessageFlags.Ephemeral
                });
            }
        }

        const selectedOption = config.options?.[optionIndex];
        if (!selectedOption) return interaction.reply({ content: '❌ الخيار المحدد غير موجود.', flags: MessageFlags.Ephemeral });

        const existingTicket = Object.entries(activeTickets).find(([, data]) => data.userId === interaction.user.id);
        if (existingTicket) return interaction.reply({ content: `❌ لديك تذكرة مفتوحة بالفعل: <#${existingTicket[0]}>`, flags: MessageFlags.Ephemeral });

        // إذا كان للخيار مودال أسئلة
        if (selectedOption.modal?.enabled && selectedOption.modal.questions?.length > 0) {
            const modal = new ModalBuilder()
                .setCustomId(`ticket_modal_open_${panelId || 'default'}_${optionIndex}`)
                .setTitle(selectedOption.label || 'فتح تذكرة');

            const questions = selectedOption.modal.questions.slice(0, 3);
            for (let qi = 0; qi < questions.length; qi++) {
                const q = questions[qi];
                modal.addComponents(
                    new ActionRowBuilder().addComponents(
                        new TextInputBuilder()
                            .setCustomId(`q_${qi}`)
                            .setLabel(q.label || `سؤال ${qi + 1}`)
                            .setStyle(q.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
                            .setPlaceholder(q.placeholder || '')
                            .setRequired(q.required !== false)
                            .setMaxLength(q.long ? 1000 : 200)
                    )
                );
            }

            await interaction.showModal(modal);
            return;
        }

        // فتح مباشر بدون مودال
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        try {
            const channel = await createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex);
            if (!channel) return;

            activeTickets[channel.id] = {
                userId: interaction.user.id,
                roleId: selectedOption.role || null,
                panelId: panelId,
                optionIndex: optionIndex,
                optionLabel: selectedOption.label || 'تذكرة',
                openedAt: Date.now(),
                lastMessageAt: Date.now(),
                claimedBy: [],
                ownerNotifiedAt: null,
                idleWarnSent: false,
                answers: []
            };
            saveActiveTickets(tickets, guildId, activeTickets);

            const welcomeMsg = await sendWelcomeMessage(interaction, channel, config, selectedOption, []);
            if (welcomeMsg) {
                activeTickets[channel.id].ticketMessageId = welcomeMsg.id;
                saveActiveTickets(tickets, guildId, activeTickets);
            }
            await interaction.editReply({ content: `✅ تم فتح تذكرتك بنجاح: ${channel}` });
        } catch (e) {
            console.error('[Ticket Open Error]', e);
            await interaction.editReply({ content: '❌ حدث خطأ أثناء إنشاء التذكرة.' });
        }
        return;
    }

    // ── استلام التذكرة ────────────────────────────────────────
    if (interaction.customId === 'ticket_claim') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        const { config } = resolveConfig(guildData, ticketData.panelId);
        const claimRoles = config?.claimRoles || [];

        if (!hasClaimRole(interaction.member, claimRoles, ticketData.roleId)) {
            return interaction.reply({ content: '❌ ليس لديك صلاحية استلام هذه التذكرة.', flags: MessageFlags.Ephemeral });
        }

        if (ticketData.claimedBy?.includes(interaction.user.id)) {
            return interaction.reply({ content: '⚠️ لقد استلمت هذه التذكرة بالفعل.', flags: MessageFlags.Ephemeral });
        }

        if (!ticketData.claimedBy) ticketData.claimedBy = [];
        ticketData.claimedBy.push(interaction.user.id);
        saveActiveTickets(tickets, guildId, activeTickets);

        // منح النقاط
        await adjustPoints(interaction.guild, guildId, interaction.user.id, config?.pointsSystem?.claimPoints || 1, config);

        // عرض النقاط الحالية
        const currentPoints = (loadTickets()[guildId]?.staffPoints?.[interaction.user.id]) || 0;
        const pointsMsg = config?.pointsSystem?.enabled ? ` | 🏆 نقاطك: **${currentPoints}**` : '';

        try {
            const selectedOption = config?.options?.[ticketData.optionIndex] || { label: ticketData.optionLabel };
            const { container } = buildTicketContainer(config, selectedOption, `<@${ticketData.userId}>`, ticketData.answers || [], true);
            const editTarget = ticketData.ticketMessageId
                ? await interaction.channel.messages.fetch(ticketData.ticketMessageId).catch(() => interaction.message)
                : interaction.message;
            await editTarget.edit({ components: [new TextDisplayBuilder().setContent(`<@${ticketData.userId}>`), container], flags: MessageFlags.IsComponentsV2 });
            await interaction.reply({ content: `🙋‍♂️ تم استلام التذكرة بواسطة ${interaction.user}${pointsMsg}` });
        } catch (e) {
            await interaction.reply({ content: `🙋‍♂️ تم استلام التذكرة بواسطة ${interaction.user}${pointsMsg}`, flags: MessageFlags.Ephemeral });
        }
        return;
    }

    // ── إلغاء استلام التذكرة ──────────────────────────────────
    if (interaction.customId === 'ticket_unclaim') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        if (!ticketData.claimedBy?.includes(interaction.user.id)) {
            return interaction.reply({ content: '❌ لم تقم باستلام هذه التذكرة.', flags: MessageFlags.Ephemeral });
        }

        ticketData.claimedBy = ticketData.claimedBy.filter(id => id !== interaction.user.id);
        const stillClaimed = ticketData.claimedBy.length > 0;
        saveActiveTickets(tickets, guildId, activeTickets);

        // خصم النقاط
        const { config } = resolveConfig(guildData, ticketData.panelId);
        await adjustPoints(interaction.guild, guildId, interaction.user.id, -(config?.pointsSystem?.claimPoints || 1), config);

        const currentPoints = (loadTickets()[guildId]?.staffPoints?.[interaction.user.id]) || 0;
        const pointsMsg = config?.pointsSystem?.enabled ? ` | 🏆 نقاطك: **${currentPoints}**` : '';

        try {
            const selectedOption = config?.options?.[ticketData.optionIndex] || { label: ticketData.optionLabel };
            const { container } = buildTicketContainer(config, selectedOption, `<@${ticketData.userId}>`, ticketData.answers || [], stillClaimed);
            const editTarget = ticketData.ticketMessageId
                ? await interaction.channel.messages.fetch(ticketData.ticketMessageId).catch(() => interaction.message)
                : interaction.message;
            await editTarget.edit({ components: [new TextDisplayBuilder().setContent(`<@${ticketData.userId}>`), container], flags: MessageFlags.IsComponentsV2 });
            await interaction.reply({ content: `↩️ تم إلغاء الاستلام بواسطة ${interaction.user}${pointsMsg}` });
        } catch (e) {
            await interaction.reply({ content: `↩️ تم إلغاء الاستلام بواسطة ${interaction.user}${pointsMsg}`, flags: MessageFlags.Ephemeral });
        }
        return;
    }

    // ── قائمة الميزات داخل التذكرة ───────────────────────────
    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket_features') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];

        if (!ticketData) return interaction.reply({ content: '❌ هذه ليست تذكرة نشطة.', flags: MessageFlags.Ephemeral });

        const { config } = resolveConfig(guildData, ticketData.panelId);
        const claimRoles = config?.claimRoles || [];

        if (!hasClaimRole(interaction.member, claimRoles, ticketData.roleId)) {
            return interaction.reply({ content: '❌ ليس لديك صلاحية استخدام هذه الميزات.', flags: MessageFlags.Ephemeral });
        }

        const action = interaction.values[0];

        // ── إضافة/إزالة عضو — يحتاج showModal قبل أي deferUpdate ──
        if (action === 'add_member' || action === 'remove_member') {
            const isAdd = action === 'add_member';
            const modal = new ModalBuilder()
                .setCustomId(isAdd ? 'ticket_add_member' : 'ticket_remove_member')
                .setTitle(isAdd ? '➕ إضافة عضو للتذكرة' : '➖ إزالة عضو من التذكرة');
            modal.addComponents(
                new ActionRowBuilder().addComponents(
                    new TextInputBuilder()
                        .setCustomId('user_id')
                        .setLabel('ID العضو')
                        .setStyle(TextInputStyle.Short)
                        .setPlaceholder('أدخل ID العضو هنا...')
                        .setRequired(true)
                        .setMaxLength(20)
                )
            );
            await interaction.showModal(modal).catch(() => {});
            return;
        }

        await interaction.deferUpdate().catch(() => {});

        if (action === 'close_ticket') {
            const client = interaction.client;
            const guild = interaction.guild;
            const guildName = guild.name;
            const channelName = interaction.channel.name;
            const closeChannel = interaction.channel;
            await interaction.followUp({ content: '🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...' });
            setTimeout(async () => {
                try {
                    await sendCloseDM(client, ticketData, channelName, guildName);
                    // إرسال لوغ لقناة اللوغ
                    const fresh = loadTickets();
                    if (!fresh[guildId].lastClosedTickets) fresh[guildId].lastClosedTickets = [];
                    fresh[guildId].lastClosedTickets.unshift({ ...ticketData, closedAt: Date.now() });
                    fresh[guildId].lastClosedTickets = fresh[guildId].lastClosedTickets.slice(0, 20);
                    await sendLogToLogChannel(client, guild, fresh[guildId], ticketData, closeChannel);
                    await closeChannel.delete();
                    if (fresh[guildId]?.activeTickets) {
                        delete fresh[guildId].activeTickets[channelId];
                    }
                    saveTickets(fresh);
                } catch (e) { console.error(e); }
            }, 5000);
            return;
        }

        if (action === 'transcript') {
            await interaction.followUp({ content: '📄 جاري توليد ترانسكريبت HTML...', flags: MessageFlags.Ephemeral });
            try {
                const { messages } = await collectTranscript(interaction.channel, ticketData, interaction.guild.name);
                const iconUrl = interaction.guild.iconURL({ dynamic: true, size: 128 }) || undefined;
                const htmlBuffer = generateHtmlTranscript(messages, ticketData, interaction.guild, iconUrl);
                const attachment = new AttachmentBuilder(htmlBuffer, { name: `transcript-${interaction.channel.name}.html` });
                await interaction.followUp({ content: '✅ **ترانسكريبت HTML جاهز:**', files: [attachment], flags: MessageFlags.Ephemeral });
            } catch (e) {
                console.error('[Transcript Error]', e.message);
                await interaction.followUp({ content: '❌ فشل توليد الترانسكريبت.', flags: MessageFlags.Ephemeral });
            }
            return;
        }

        if (action === 'come') {
            await interaction.followUp({
                content: `📣 لمناداة عضو، أرسل ID العضو هنا وسيتم إرسال الدعوة له تلقائياً.\n> اكتب: \`come <USER_ID>\``,
                flags: MessageFlags.Ephemeral
            }).catch(() => {});
            return;
        }
    }

    // ── نموذج إضافة/إزالة عضو ────────────────────────────────
    if (interaction.isModalSubmit()) {
        if (interaction.customId === 'ticket_add_member' || interaction.customId === 'ticket_remove_member') {
            const isAdd = interaction.customId === 'ticket_add_member';
            const userId = interaction.fields.getTextInputValue('user_id');
            try {
                const member = await interaction.guild.members.fetch(userId);
                if (isAdd) {
                    await interaction.channel.permissionOverwrites.edit(member, {
                        ViewChannel: true, SendMessages: true, AttachFiles: true, EmbedLinks: true
                    });
                    await interaction.reply({ content: `✅ تم إضافة ${member} إلى التذكرة.` });
                } else {
                    await interaction.channel.permissionOverwrites.delete(member);
                    await interaction.reply({ content: `❌ تم إزالة ${member} من التذكرة.` });
                }
            } catch (e) {
                await interaction.reply({ content: '❌ لم يتم العثور على العضو أو حدث خطأ.', flags: MessageFlags.Ephemeral });
            }
            return;
        }

        if (interaction.customId === 'ticket_come_modal') {
            const userId = interaction.fields.getTextInputValue('come_user_id');
            try {
                const target = await interaction.guild.members.fetch(userId);
                const channelLink = `https://discord.com/channels/${interaction.guild.id}/${interaction.channel.id}`;
                const linkBtn = new ButtonBuilder()
                    .setLabel('🚀 اذهب للتذكرة')
                    .setStyle(ButtonStyle.Link)
                    .setURL(channelLink);
                const linkRow = new ActionRowBuilder().addComponents(linkBtn);
                const comeContainer = new ContainerBuilder()
                    .setAccentColor(0xFEE75C)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `## 📣 طلب حضور\n` +
                            `${interaction.user} يطلب حضورك في التذكرة.\n` +
                            `**السيرفر:** ${interaction.guild.name}\n` +
                            `**القناة:** #${interaction.channel.name}`
                        )
                    )
                    .addActionRowComponents(linkRow);
                await target.user.send({ components: [comeContainer], flags: MessageFlags.IsComponentsV2 });
                await interaction.reply({ content: `✅ تم إرسال نداء لـ ${target}`, flags: MessageFlags.Ephemeral });
            } catch (e) {
                await interaction.reply({ content: '❌ لم يتم العثور على العضو أو تعذّر إرسال رسالة خاصة له.', flags: MessageFlags.Ephemeral });
            }
            return;
        }
    }

    // ── إغلاق التذكرة ────────────────────────────────────────
    if (interaction.customId === 'ticket_close') {
        const channelId = interaction.channel.id;
        const ticketData = activeTickets[channelId];
        const client = interaction.client;
        const guild = interaction.guild;
        const guildName = guild.name;
        const channelName = interaction.channel.name;
        const closeChannel = interaction.channel;

        await interaction.reply({ content: '🔒 سيتم إغلاق التذكرة خلال 5 ثوانٍ...' });
        setTimeout(async () => {
            try {
                if (ticketData) {
                    await sendCloseDM(client, ticketData, channelName, guildName);
                    const fresh = loadTickets();
                    if (!fresh[guildId].lastClosedTickets) fresh[guildId].lastClosedTickets = [];
                    fresh[guildId].lastClosedTickets.unshift({ ...ticketData, closedAt: Date.now() });
                    fresh[guildId].lastClosedTickets = fresh[guildId].lastClosedTickets.slice(0, 20);
                    // إرسال لوغ لقناة اللوغ قبل الحذف
                    await sendLogToLogChannel(client, guild, fresh[guildId], ticketData, closeChannel);
                    if (fresh[guildId]?.activeTickets) {
                        delete fresh[guildId].activeTickets[channelId];
                    }
                    saveTickets(fresh);
                }
                await closeChannel.delete();
            } catch (e) { console.error(e); }
        }, 5000);
        return;
    }
}

// ─── إنشاء قناة التذكرة ──────────────────────────────────────
async function createTicketChannel(interaction, guildData, config, selectedOption, panelId, optionIndex) {
    const permissionOverwrites = [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        },
    ];

    if (selectedOption.role) {
        permissionOverwrites.push({
            id: selectedOption.role,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
        });
    }

    // إضافة رتب الاستلام إذا وجدت
    const claimRoles = config?.claimRoles || [];
    for (const roleId of claimRoles) {
        if (roleId !== selectedOption.role) {
            permissionOverwrites.push({
                id: roleId,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks]
            });
        }
    }

    const channelName = resolveChannelName(selectedOption.nameFormat, interaction.user, selectedOption);
    const channel = await interaction.guild.channels.create({
        name: channelName,
        type: ChannelType.GuildText,
        parent: selectedOption.category || null,
        permissionOverwrites
    });

    return channel;
}

// ─── بناء الكونتينر الموحد (ترحيب + أزرار في لوحة واحدة) ──────
function buildTicketContainer(config, selectedOption, userMention, answers, claimed = false) {
    const we = config.welcomeEmbed || {};

    let color = 0x5865F2;
    const rawColor = we.color || config.embeds?.[0]?.color;
    if (rawColor) {
        const parsed = parseInt(rawColor.replace('#', ''), 16);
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

    const container = new ContainerBuilder().setAccentColor(color);

    // الصورة المصغّرة مع العنوان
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

    // إجابات المودال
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

    // فاصل ثم الأزرار والسيليكت
    container.addSeparatorComponents(s => s.setSpacing(2));
    const rows = buildTicketRows(claimed, null, config);
    for (const row of rows) container.addActionRowComponents(row);

    return { container, color };
}

// ─── إرسال رسالة الترحيب داخل التذكرة (لوحة واحدة موحدة) ───
async function sendWelcomeMessage(interaction, channel, config, selectedOption, answers) {
    const { container } = buildTicketContainer(config, selectedOption, `${interaction.user}`, answers, false);

    // بناء محتوى المنشن
    const mentionParts = [`${interaction.user}`];
    if (selectedOption.role) mentionParts.push(`<@&${selectedOption.role}>`);
    const mentionRoles = config?.mentionRoles || [];
    for (const roleId of mentionRoles) {
        if (roleId !== selectedOption.role) mentionParts.push(`<@&${roleId}>`);
    }

    const mentionDisplay = new TextDisplayBuilder().setContent(mentionParts.join(' | '));

    // رسالة واحدة: المنشن + الترحيب + الأزرار كلها في كونتينر واحد
    const msg = await channel.send({
        components: [mentionDisplay, container],
        flags: MessageFlags.IsComponentsV2
    });
    return msg;
}

// ─────────────────────────────────────────────────────────────
function updateLastMessage(guildId, channelId, userId) {
    const tickets = loadTickets();
    const guildData = tickets[guildId];
    if (!guildData?.activeTickets?.[channelId]) return;

    const ticketData = guildData.activeTickets[channelId];
    const now = Date.now();
    const isOwner = ticketData.userId === userId;

    ticketData.lastMessageAt = now;

    if (isOwner) {
        ticketData.ownerLastMessageAt = now;
    } else {
        ticketData.ownerNotifiedAt = null;
        ticketData.supportRespondedAt = now;
        ticketData.idleWarnSent = false;
    }

    guildData.activeTickets[channelId] = ticketData;
    tickets[guildId] = guildData;
    saveTickets(tickets);
}

// ─────────────────────────────────────────────────────────────
function startIdleChecker(client) {
    const OWNER_WAIT_NOTIFY = 30 * 60 * 1000;
    const CHECK_INTERVAL    = 5 * 60 * 1000;

    setInterval(async () => {
        const tickets = loadTickets();
        const now = Date.now();

        for (const [guildId, guildData] of Object.entries(tickets)) {
            const activeTickets = guildData.activeTickets || {};
            const guild = client.guilds.cache.get(guildId);
            if (!guild) continue;

            const idleConfig = guildData.idleConfig;
            const idleEnabled = !idleConfig || idleConfig.enabled !== false;
            const IDLE_TIMEOUT = idleConfig?.timeoutMs || (2 * 60 * 60 * 1000);

            for (const [channelId, ticketData] of Object.entries(activeTickets)) {
                try {
                    const channel = guild.channels.cache.get(channelId);
                    if (!channel) {
                        delete activeTickets[channelId];
                        continue;
                    }

                    const lastMsg = ticketData.lastMessageAt || ticketData.openedAt;
                    const idleTime = now - lastMsg;

                    if (idleEnabled && idleTime >= IDLE_TIMEOUT && !ticketData.closingDueToIdle) {
                        ticketData.closingDueToIdle = true;
                        activeTickets[channelId] = ticketData;
                        guildData.activeTickets = activeTickets;
                        tickets[guildId] = guildData;
                        saveTickets(tickets);

                        try {
                            await channel.send({ content: `⏰ **إغلاق تلقائي** — لم يكن هناك نشاط خلال **2 ساعة**. سيتم إغلاقها تلقائياً خلال **5 دقائق**.` });
                        } catch {}

                        setTimeout(async () => {
                            const fresh = loadTickets();
                            const td = fresh[guildId]?.activeTickets?.[channelId];
                            if (!td) return;
                            const lastCheck = td.lastMessageAt || td.openedAt;
                            if (Date.now() - lastCheck < IDLE_TIMEOUT) return;
                            try {
                                await sendCloseDM(client, td, channel.name, guild.name);
                                await sendLogToLogChannel(client, guild, fresh[guildId], td, channel);
                                await channel.delete();
                            } catch {}
                            delete fresh[guildId].activeTickets[channelId];
                            saveTickets(fresh);
                        }, 5 * 60 * 1000);
                        continue;
                    }

                    const ownerLastMsg = ticketData.ownerLastMessageAt;
                    const supportResponded = ticketData.supportRespondedAt;
                    const ownerNotifiedAt = ticketData.ownerNotifiedAt;

                    if (ownerLastMsg && (!supportResponded || ownerLastMsg > supportResponded) && (now - ownerLastMsg) >= OWNER_WAIT_NOTIFY && !ownerNotifiedAt) {
                        try {
                            const owner = await client.users.fetch(ticketData.userId).catch(() => null);
                            if (owner) {
                                const channelLink = `https://discord.com/channels/${guildId}/${channelId}`;
                                const linkBtn = new ButtonBuilder().setLabel('🔗 الذهاب للتذكرة').setStyle(ButtonStyle.Link).setURL(channelLink);
                                const linkRow = new ActionRowBuilder().addComponents(linkBtn);
                                const idleContainer = new ContainerBuilder()
                                    .setAccentColor(0xFEE75C)
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(
                                            `## ⏳ تذكير بتذكرتك\n` +
                                            `لقد مضى **30 دقيقة** منذ رسالتك الأخيرة.\n` +
                                            `إذا لم يتم الرد عليك خلال **30 دقيقة** إضافية، سيتم إغلاق التذكرة تلقائياً.`
                                        )
                                    )
                                    .addActionRowComponents(linkRow);
                                await owner.send({ components: [idleContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                            }
                        } catch {}

                        ticketData.ownerNotifiedAt = now;
                        activeTickets[channelId] = ticketData;
                        guildData.activeTickets = activeTickets;
                        tickets[guildId] = guildData;
                        saveTickets(tickets);

                        setTimeout(async () => {
                            const fresh = loadTickets();
                            const td = fresh[guildId]?.activeTickets?.[channelId];
                            if (!td) return;
                            const freshSupport = td.supportRespondedAt;
                            const freshOwner = td.ownerLastMessageAt;
                            if (freshSupport && freshSupport > (freshOwner || 0)) return;
                            if (freshSupport && freshSupport > now) return;
                            try {
                                const ch = guild.channels.cache.get(channelId);
                                if (ch) {
                                    await ch.send({ content: '🔒 **إغلاق تلقائي** — انتهت مهلة الرد. يتم إغلاق التذكرة...' }).catch(() => {});
                                    await sendCloseDM(client, td, ch.name, guild.name);
                                    await sendLogToLogChannel(client, guild, fresh[guildId], td, ch);
                                    await ch.delete().catch(() => {});
                                }
                            } catch {}
                            delete fresh[guildId].activeTickets[channelId];
                            saveTickets(fresh);
                        }, OWNER_WAIT_NOTIFY);
                    }
                } catch (e) {
                    console.error(`[IdleChecker] Error for channel ${channelId}:`, e.message);
                }
            }

            guildData.activeTickets = activeTickets;
            tickets[guildId] = guildData;
        }

        saveTickets(tickets);
    }, CHECK_INTERVAL);

    console.log('[Ticket] Idle checker started (5min interval)');
}

// ─── بناء خيارات رسالة البانل ────────────────────────────────
async function generateMessageOptions(guild, config) {
    let messageOptions = { embeds: [], files: [], content: null, components: [] };

    if (config.type === 'embed' || !config.type) {
        const embedConfigs = config.embeds || [];
        const containers = embedConfigs.map(emb => {
            const rawColor = emb.color;
            const accentColor = rawColor ? parseInt(rawColor.replace('#', ''), 16) : 0x5865F2;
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
            // كل خيار له لونه الخاص، إن لم يحدد نستخدم لون البانل العام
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
    execute: handleInteraction,
    loadTickets,
    saveTickets,
    generateMessageOptions,
    updateLastMessage,
    startIdleChecker,

    handleTicketUpdate: async (guild, config) => {
        try {
            const tickets = loadTickets();
            const guildData = tickets[guild.id] || { configs: [], activeTickets: {} };

            const channelId = config.targetChannel;
            const channel = await guild.channels.fetch(channelId).catch(() => null);
            if (!channel) return;

            const existingPanel = (guildData.configs || []).find(p => p.id === config.id);
            if (existingPanel?.messageId && existingPanel?.channelId) {
                try {
                    const oldChan = await guild.channels.fetch(existingPanel.channelId).catch(() => null);
                    if (oldChan) {
                        const oldMsg = await oldChan.messages.fetch(existingPanel.messageId).catch(() => null);
                        if (oldMsg) await oldMsg.delete().catch(() => null);
                    }
                } catch (e) {}
            }

            const options = await generateMessageOptions(guild, config);
            const message = await channel.send(options);

            if (!guildData.configs) guildData.configs = [];
            const panelIdx = guildData.configs.findIndex(p => p.id === config.id);
            const panelEntry = { id: config.id, config, messageId: message.id, channelId: channel.id };
            if (panelIdx >= 0) {
                guildData.configs[panelIdx] = panelEntry;
            } else {
                guildData.configs.push(panelEntry);
            }

            tickets[guild.id] = guildData;
            saveTickets(tickets);
        } catch (e) {
            console.error('[handleTicketUpdate Error]', e);
        }
    },

    updateTicketMessage: async (guild, panelId) => {
        const tickets = loadTickets();
        const guildData = tickets[guild.id];
        if (!guildData) return;

        const { config, panel } = resolveConfig(guildData, panelId);
        if (!config) return;

        const channelId = panel?.channelId || guildData.channelId;
        const messageId  = panel?.messageId  || guildData.messageId;

        try {
            const channel = await guild.channels.fetch(channelId);
            const message  = await channel.messages.fetch(messageId);
            const options  = await generateMessageOptions(guild, config);
            await message.edit(options);
        } catch (e) {
            console.error('[updateTicketMessage Error]', e);
        }
    }
};
