const fs   = require("fs");
const path = require("path");

const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    MessageFlags,
} = require("discord.js");

const DATA_PATH = path.join(__dirname, "custom-actions.json");

// ─── تحميل البيانات ───────────────────────────────────────────
function loadData() {
    try {
        if (fs.existsSync(DATA_PATH)) return JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
    } catch {}
    return {};
}

// ─── تحليل الإيموجي ───────────────────────────────────────────
function resolveEmoji(emojiStr) {
    if (!emojiStr) return null;
    if (emojiStr.startsWith("<") && emojiStr.includes(":")) {
        const animated = emojiStr.startsWith("<a:");
        const parts = emojiStr.replace(/[<>]/g, "").split(":");
        return { id: parts[2], name: parts[1], animated };
    }
    return emojiStr;
}

// ─── بناء الرسالة بـ Components V2 (كونتينر واحد موحد) ────────
function buildMessage(panel) {
    const rawColor = panel.embeds?.[0]?.color || panel.accentColor;
    const accentColor = rawColor
        ? parseInt(rawColor.replace("#", ""), 16)
        : 0x5865F2;

    const container = new ContainerBuilder()
        .setAccentColor(isNaN(accentColor) ? 0x5865F2 : accentColor);

    // ── النص / العنوان / الوصف ────────────────────────────────
    if (panel.type === "text") {
        if (panel.content) {
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(panel.content)
            );
        }
    } else {
        // Embed mode → نحول كل embed لـ TextDisplay
        const embeds = panel.embeds || [];
        embeds.forEach((emb, idx) => {
            if (idx > 0) container.addSeparatorComponents(s => s.setSpacing(2));

            let text = "";
            if (emb.author?.name) text += `-# ${emb.author.name}\n`;
            if (emb.title)        text += `## ${emb.title}\n`;
            if (emb.description)  text += `${emb.description}`;
            if (emb.footer?.text) text += `\n-# ${emb.footer.text}`;

            if (text.trim()) {
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(text.trim())
                );
            }
        });
    }

    // ── الأزرار ──────────────────────────────────────────────
    const buttons = panel.buttons || [];
    if (buttons.length > 0) {
        container.addSeparatorComponents(s => s.setSpacing(1));

        const styleMap = {
            Primary:   ButtonStyle.Primary,
            Secondary: ButtonStyle.Secondary,
            Success:   ButtonStyle.Success,
            Danger:    ButtonStyle.Danger,
        };

        for (let i = 0; i < buttons.length; i += 5) {
            const chunk = buttons.slice(i, i + 5);
            const row = new ActionRowBuilder().addComponents(
                chunk.map(btn => {
                    const b = new ButtonBuilder()
                        .setCustomId(`ca_btn_${panel.id}_${btn.id}`)
                        .setLabel(btn.label || "زر")
                        .setStyle(styleMap[btn.style] || ButtonStyle.Primary);
                    const emoji = resolveEmoji(btn.emoji);
                    if (emoji) {
                        try { b.setEmoji(typeof emoji === "string" ? { name: emoji } : emoji); } catch {}
                    }
                    return b;
                })
            );
            container.addActionRowComponents(row);
        }
    }

    // ── القوائم المنسدلة ─────────────────────────────────────
    const selects = panel.selects || [];
    if (selects.length > 0) {
        container.addSeparatorComponents(s => s.setSpacing(1));

        selects.slice(0, 5).forEach(sel => {
            const options = (sel.options || []).slice(0, 25).map((opt, oi) => {
                const o = {
                    label: opt.label || `خيار ${oi + 1}`,
                    value: `ca_opt_${panel.id}_${sel.id}_${opt.id}`,
                };
                if (opt.description) o.description = opt.description.slice(0, 100);
                const emoji = resolveEmoji(opt.emoji);
                if (emoji) o.emoji = typeof emoji === "string" ? { name: emoji } : emoji;
                return o;
            });
            if (options.length === 0) return;

            const row = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId(`ca_sel_${panel.id}_${sel.id}`)
                    .setPlaceholder(sel.placeholder || "اختر خياراً...")
                    .addOptions(options)
            );
            container.addActionRowComponents(row);
        });
    }

    // ── مؤشر الرياكشن (توضيح للمستخدم) ─────────────────────
    const reactions = panel.reactions || [];
    if (reactions.length > 0) {
        const rxnLines = reactions
            .filter(r => r.emoji)
            .map(r => {
                const label = r.label || (r.roleId ? `<@&${r.roleId}>` : "دور");
                return `${r.emoji} ${label}`;
            });
        if (rxnLines.length > 0) {
            container.addSeparatorComponents(s => s.setSpacing(1));
            container.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `-# 💡 فاعل بالرياكشن للحصول على الدور\n${rxnLines.join("\n")}`
                )
            );
        }
    }

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ─── إضافة الرياكشن للرسالة ──────────────────────────────────
async function addReactions(guild, msg, panel) {
    const reactions = panel.reactions || [];
    for (const rxn of reactions) {
        try {
            const emojiStr = rxn.emoji;
            if (!emojiStr) continue;
            if (emojiStr.includes(":")) {
                const parts = emojiStr.replace(/[<>]/g, "").split(":");
                const emojiId = parts[2];
                const guildEmoji = guild.emojis.cache.get(emojiId);
                if (guildEmoji) await msg.react(guildEmoji);
            } else {
                await msg.react(emojiStr);
            }
        } catch (e) {
            console.error("[CustomActions] Failed to add reaction:", e.message);
        }
    }
}

// ─── نشر/تحديث اللوحة ────────────────────────────────────────
async function deployPanel(client, guildId, panelEntry) {
    const panel     = panelEntry.config;
    const messageId = panelEntry.messageId;

    const guild = client.guilds.cache.get(guildId);
    if (!guild) throw new Error(`Guild ${guildId} not in cache`);

    const channel = guild.channels.cache.get(panel.targetChannel);
    if (!channel || !channel.isTextBased())
        throw new Error(`Channel ${panel.targetChannel} not found or not text`);

    const payload = buildMessage(panel);

    // ── تعديل رسالة موجودة ────────────────────────────────────
    if (messageId) {
        try {
            const existing = await channel.messages.fetch(messageId);
            if (existing) {
                await existing.reactions.removeAll().catch(() => {});
                const edited = await existing.edit(payload);
                await addReactions(guild, edited, panel);
                console.log(`[CustomActions] ✏️ Edited panel ${panel.id} (msg ${messageId}) in guild ${guildId}`);
                return { msg: edited, isNew: false };
            }
        } catch (e) {
            console.warn(`[CustomActions] Existing message ${messageId} gone (${e.message}), sending new one`);
        }
    }

    // ── إرسال رسالة جديدة ─────────────────────────────────────
    const msg = await channel.send(payload);
    await addReactions(guild, msg, panel);
    console.log(`[CustomActions] 📨 Sent new panel ${panel.id} (msg ${msg.id}) in guild ${guildId}`);
    return { msg, isNew: true };
}

// ─── مساعدات البحث والحفظ ────────────────────────────────────
function findPanelEntry(data, guildId, panelId) {
    return data[guildId]?.panels?.find(p => p.id === panelId) || null;
}

function findReactionPanel(data, guildId, messageId) {
    return data[guildId]?.panels?.find(p => p.messageId === messageId) || null;
}

function saveMessageId(guildId, panelId, messageId) {
    try {
        const all = loadData();
        const guildData = all[guildId] || { panels: [] };
        const panel = guildData.panels.find(p => p.id === panelId);
        if (panel) panel.messageId = messageId;
        all[guildId] = guildData;
        fs.writeFileSync(DATA_PATH, JSON.stringify(all, null, 2));
    } catch (e) {
        console.error("[CustomActions] Failed to save messageId:", e.message);
    }
}

// ─── تنفيذ أكشن الرتبة ───────────────────────────────────────
async function handleActionRole(member, actionType, roleId) {
    if (!roleId || !member) return;
    try {
        if (actionType === "give_role") {
            if (!member.roles.cache.has(roleId)) await member.roles.add(roleId);
        } else if (actionType === "remove_role") {
            if (member.roles.cache.has(roleId)) await member.roles.remove(roleId);
        } else if (actionType === "toggle_role") {
            if (member.roles.cache.has(roleId)) await member.roles.remove(roleId);
            else await member.roles.add(roleId);
        }
    } catch (e) {
        console.error("[CustomActions] Role action failed:", e.message);
    }
}

// ─── بناء رد الرتبة بـ Components V2 ────────────────────────
function buildRoleResponse(actionType, roleId, memberBeforeAction) {
    const hadRole = memberBeforeAction?.roles?.cache?.has(roleId);
    const roleMention = roleId ? `<@&${roleId}>` : "الرتبة";

    let accentColor, emoji, title, desc;

    if (actionType === "give_role") {
        accentColor = 0x57F287;
        emoji = "🎉";
        title = "تم منح الرتبة!";
        desc  = `أُضيفت ${roleMention} إلى حسابك بنجاح.\nاستمتع بصلاحياتك الجديدة! ✨`;
    } else if (actionType === "remove_role") {
        accentColor = 0xED4245;
        emoji = "🗑️";
        title = "تم سحب الرتبة";
        desc  = `تمت إزالة ${roleMention} من حسابك.\nيمكنك طلبها مجدداً متى شئت.`;
    } else if (actionType === "toggle_role") {
        if (hadRole) {
            // كانت موجودة → تمت إزالتها
            accentColor = 0xFEE75C;
            emoji = "🔄";
            title = "تم إلغاء الاشتراك";
            desc  = `أُزيلت ${roleMention} من حسابك.\nاضغط مجدداً لاستعادتها في أي وقت.`;
        } else {
            // لم تكن موجودة → تمت إضافتها
            accentColor = 0x57F287;
            emoji = "🔄";
            title = "تم الاشتراك!";
            desc  = `حصلت على ${roleMention} بنجاح!\nاضغط مجدداً إذا أردت إلغاء الاشتراك.`;
        }
    } else {
        accentColor = 0x5865F2;
        emoji = "✅";
        title = "تمت العملية";
        desc  = "تمت العملية بنجاح.";
    }

    const container = new ContainerBuilder()
        .setAccentColor(accentColor)
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`${emoji} **${title}**`)
        )
        .addSeparatorComponents(s => s.setSpacing(1))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(desc)
        );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ─── بناء رد نصي بـ Components V2 ───────────────────────────
function buildReplyResponse(content) {
    if (!content) {
        return {
            components: [
                new ContainerBuilder()
                    .setAccentColor(0x5865F2)
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent("✅ تم!"))
            ],
            flags: MessageFlags.IsComponentsV2,
        };
    }

    const container = new ContainerBuilder()
        .setAccentColor(0x5865F2)
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(content)
        );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

// ─── Module export ────────────────────────────────────────────
module.exports = {
    name: "customActions",

    setup(client) {

        // IPC: تحديث اللوحة من الداشبورد
        process.on("message", async (ipcMsg) => {
            if (!ipcMsg || ipcMsg.type !== "CUSTOM_ACTION_UPDATE") return;
            const { guildId, panelId } = ipcMsg;

            const data       = loadData();
            const panelEntry = findPanelEntry(data, guildId, panelId);
            if (!panelEntry) {
                console.warn(`[CustomActions] Panel ${panelId} not found in data`);
                return;
            }

            try {
                const { msg, isNew } = await deployPanel(client, guildId, panelEntry);
                if (isNew) saveMessageId(guildId, panelId, msg.id);
            } catch (e) {
                console.error(`[CustomActions] Deploy failed for panel ${panelId}:`, e.message);
            }
        });

        // ── تفاعلات الأزرار والقوائم ─────────────────────────────
        client.on("interactionCreate", async (interaction) => {
            if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;
            const customId = interaction.customId;
            if (!customId.startsWith("ca_btn_") && !customId.startsWith("ca_sel_")) return;

            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});

            const data      = loadData();
            const guildId   = interaction.guildId;
            const guildData = data[guildId];
            if (!guildData?.panels) return;

            // ── زر ───────────────────────────────────────────────
            if (interaction.isButton() && customId.startsWith("ca_btn_")) {
                const withoutPrefix = customId.slice("ca_btn_".length);
                const sepIdx  = withoutPrefix.indexOf("_");
                const panelId = withoutPrefix.slice(0, sepIdx);
                const btnId   = withoutPrefix.slice(sepIdx + 1);

                const panelEntry = findPanelEntry(data, guildId, panelId);
                if (!panelEntry) return;
                const btn = (panelEntry.config.buttons || []).find(b => b.id === btnId);
                if (!btn) return;

                if (btn.actionType === "reply") {
                    await interaction.editReply(buildReplyResponse(btn.reply?.content));
                } else {
                    const memberBefore = interaction.member;
                    await handleActionRole(memberBefore, btn.actionType, btn.roleId);
                    await interaction.editReply(buildRoleResponse(btn.actionType, btn.roleId, memberBefore));
                }
            }

            // ── قائمة ─────────────────────────────────────────────
            if (interaction.isStringSelectMenu() && customId.startsWith("ca_sel_")) {
                const withoutPrefix = customId.slice("ca_sel_".length);
                const sepIdx  = withoutPrefix.indexOf("_");
                const panelId = withoutPrefix.slice(0, sepIdx);
                const selId   = withoutPrefix.slice(sepIdx + 1);

                const panelEntry = findPanelEntry(data, guildId, panelId);
                if (!panelEntry) return;
                const sel = (panelEntry.config.selects || []).find(s => s.id === selId);
                if (!sel) return;

                const selectedValue = interaction.values[0];
                const optId = selectedValue.replace(`ca_opt_${panelId}_${selId}_`, "");
                const opt = (sel.options || []).find(o => o.id === optId);
                if (!opt) return;

                if (opt.actionType === "reply") {
                    await interaction.editReply(buildReplyResponse(opt.reply?.content));
                } else {
                    const memberBefore = interaction.member;
                    await handleActionRole(memberBefore, opt.actionType, opt.roleId);
                    await interaction.editReply(buildRoleResponse(opt.actionType, opt.roleId, memberBefore));
                }
            }
        });

        // ── إضافة رياكشن ─────────────────────────────────────────
        client.on("messageReactionAdd", async (reaction, user) => {
            if (user.bot) return;
            const guildId = reaction.message.guildId;
            if (!guildId) return;

            const data = loadData();
            const panelEntry = findReactionPanel(data, guildId, reaction.message.id);
            if (!panelEntry) return;

            const emojiKey = reaction.emoji.id
                ? `<${reaction.emoji.animated ? "a" : ""}:${reaction.emoji.name}:${reaction.emoji.id}>`
                : reaction.emoji.name;

            const rxn = (panelEntry.config.reactions || []).find(r => r.emoji === emojiKey);
            if (!rxn) return;

            const guild  = client.guilds.cache.get(guildId);
            if (!guild) return;
            const member = await guild.members.fetch(user.id).catch(() => null);
            if (!member) return;

            await handleActionRole(member, rxn.actionType, rxn.roleId);

            // إرسال DM بالتأكيد
            if (rxn.roleId) {
                const roleName = guild.roles.cache.get(rxn.roleId)?.name || "الرتبة";
                const dmText =
                    rxn.actionType === "give_role"   ? `🎉 حصلت على رتبة **${roleName}** في **${guild.name}**!` :
                    rxn.actionType === "remove_role"  ? `🗑️ تمت إزالة رتبة **${roleName}** منك في **${guild.name}**.` :
                                                        `🔄 تم تحديث رتبة **${roleName}** في **${guild.name}**.`;
                user.send(dmText).catch(() => {});
            }
        });

        // ── إزالة رياكشن ─────────────────────────────────────────
        client.on("messageReactionRemove", async (reaction, user) => {
            if (user.bot) return;
            const guildId = reaction.message.guildId;
            if (!guildId) return;

            const data = loadData();
            const panelEntry = findReactionPanel(data, guildId, reaction.message.id);
            if (!panelEntry) return;

            const emojiKey = reaction.emoji.id
                ? `<${reaction.emoji.animated ? "a" : ""}:${reaction.emoji.name}:${reaction.emoji.id}>`
                : reaction.emoji.name;

            const rxn = (panelEntry.config.reactions || []).find(r => r.emoji === emojiKey);
            if (!rxn) return;

            const reverseAction = {
                give_role:   "remove_role",
                remove_role: "give_role",
                toggle_role: "toggle_role",
            };

            const guild  = client.guilds.cache.get(guildId);
            if (!guild) return;
            const member = await guild.members.fetch(user.id).catch(() => null);
            if (!member) return;

            await handleActionRole(member, reverseAction[rxn.actionType] || rxn.actionType, rxn.roleId);

            if (rxn.roleId) {
                const roleName = guild.roles.cache.get(rxn.roleId)?.name || "الرتبة";
                user.send(`🔄 أُزيلت رتبة **${roleName}** في **${guild.name}** بسبب إزالة الرياكشن.`).catch(() => {});
            }
        });

        console.log("[CustomActions] ✅ Handler registered");
    },
};
