const fs   = require('fs');
const path = require('path');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, TextDisplayBuilder, SectionBuilder, ThumbnailBuilder, SeparatorBuilder, MessageFlags } = require('discord.js');

const GIVEAWAY_PATH = path.join(global.BOT_ROOT || path.join(__dirname, '..'), 'data', 'giveaway.json');

function loadGiveaways() {
    try {
        if (!fs.existsSync(GIVEAWAY_PATH)) return {};
        return JSON.parse(fs.readFileSync(GIVEAWAY_PATH, 'utf8'));
    } catch { return {}; }
}

function saveGiveaways(data) {
    try { fs.writeFileSync(GIVEAWAY_PATH, JSON.stringify(data, null, 2), 'utf8'); } catch (e) { console.error('[Giveaway] save error:', e.message); }
}

function gKey(guildId, messageId) {
    return `${guildId}_${messageId}`;
}

function buildActiveGiveawayContainer(g, guildIconUrl) {
    const endsAt = Math.floor(new Date(g.endsAt).getTime() / 1000);
    return new ContainerBuilder()
        .addComponents(
            new TextDisplayBuilder()
                .setText(`> 🎉 **${g.prize}**`)
                .setStyle({ color: 0x2b2d31, size: 14 })
        )
        .addComponents(
            new SectionBuilder()
                .withAccessory(
                    new ThumbnailBuilder().setIcon('🎊')
                )
                .withText(`📅 **ينتهي:** <t:${endsAt}:R>\n👥 **عدد الفائزين:** ${g.winners}\n🎁 **الجائزة:** ${g.prize}`)
                .withAccessory(
                    new ButtonBuilder()
                        .setLabel('شارك')
                        .setStyle(ButtonStyle.Primary)
                        .setCustomId('giveaway_entry')
                        .setDisabled(false)
                )
        );
}

async function endGiveaway(client, key) {
    const allGiveaways = loadGiveaways();
    const g = allGiveaways[key];
    if (!g) return;

    try {
        const guild = client.guilds.cache.get(g.guildId);
        if (!guild) return;

        const channel = guild.channels.cache.get(g.channelId);
        if (!channel) return;

        if (!g.messageId) return;
        const message = await channel.messages.fetch(g.messageId).catch(() => null);
        if (!message || typeof message.edit !== 'function') return;

        const reaction = message.reactions.cache.find(r => r.emoji.name === '🎉');
        let winners = [];
        if (reaction) {
            const users = await reaction.users.fetch();
            const filtered = users.filter(u => !u.bot);
            const entries = Array.from(filtered.values());
            const count = Math.min(g.winners || 1, entries.length);
            for (let i = 0; i < count; i++) {
                const idx = Math.floor(Math.random() * entries.length);
                winners.push(entries.splice(idx, 1)[0]);
            }
        }

        const winnerMentions = winners.length > 0 ? winners.map(w => `<@${w.id}>`).join(', ') : 'لا يوجد فائزون';
        await message.edit({ content: `🎊 **انتهت السحب!** 🎊\n**الجائزة:** ${g.prize}\n**الفائزون:** ${winnerMentions}`, components: [], embeds: [] });

        if (winners.length > 0) {
            await channel.send(`🎉 مبروك! ${winnerMentons || winnerMentions} لقد فزت بـ **${g.prize}**! 🎉`);
        } else {
            await channel.send(`😔 لم يتقدم أحد للسحب على **${g.prize}**`);
        }
    } catch (e) { console.error('[Giveaway] endGiveaway error:', e.message); }

    delete allGiveaways[key];
    saveGiveaways(allGiveaways);
}

async function handleGiveawayReaction(reaction, user, added) {
    if (reaction.emoji.name !== '🎉') return;
    if (user.bot) return;
    const key = gKey(reaction.message.guildId, reaction.message.id);
    const allGiveaways = loadGiveaways();
    if (!allGiveaways[key]) return;
    // Just track — persistence happens via JSON
}

async function initGiveaways(client) {
    const allGiveaways = loadGiveaways();
    for (const [key, g] of Object.entries(allGiveaways)) {
        const remaining = new Date(g.endsAt).getTime() - Date.now();
        if (remaining <= 0) {
            await endGiveaway(client, key).catch(() => {});
        } else {
            setTimeout(() => endGiveaway(client, key), remaining);
        }
    }
}

module.exports = { loadGiveaways, saveGiveaways, gKey, buildActiveGiveawayContainer, endGiveaway, handleGiveawayReaction, initGiveaways };
