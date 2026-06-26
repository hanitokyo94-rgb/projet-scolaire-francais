const {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    AttachmentBuilder,
    MessageFlags
} = require('discord.js');
const { loadTickets, resolveConfig, formatDuration } = require('./utils');

async function sendRatingToFeedbackChannel(client, guildId, stars, ticketData, staffId, feedbackText = '') {
    try {
        const tickets = await loadTickets();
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

        const ratingReactions = config?.ratingReactions || {};
        const emojiStr = ratingReactions[stars] || ratingReactions[String(stars)];
        if (emojiStr && feedbackMsg) {
            try {
                const customMatch = emojiStr.match(/^<a?:([^:]+):(\d+)>$/);
                if (customMatch) {
                    await feedbackMsg.react(`${customMatch[1]}:${customMatch[2]}`);
                } else {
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

module.exports = {
    sendRatingToFeedbackChannel,
    collectTranscript,
    generateHtmlTranscript,
};
