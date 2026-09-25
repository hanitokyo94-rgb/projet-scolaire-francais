/**
 * Actions Index — يجمع كل الأكشن modules في object واحد
 * هذا الملف يستبدل buildActions() في action.js
 */
const channelActions     = require('./channel.actions');
const roleActions        = require('./role.actions');
const memberActions      = require('./member.actions');
const messageActions     = require('./message.actions');
const serverActions      = require('./server.actions');
const emojiActions       = require('./emoji.actions');
const moderationActions  = require('./moderation.actions');
const ticketActions      = require('./ticket.actions');
const musicActions       = require('./music.actions');
const giveawayActions    = require('./giveaway.actions');
const welcomeActions     = require('./welcome.actions');
const utilityActions     = require('./utility.actions');
const timedActions       = require('./timed.actions');
const ownerActions       = require('./owner.actions');
const levelActions       = require('./level.actions');
const warnActions        = require('./warn.actions');
const pollActions        = require('./poll.actions');
const aiActions          = require('./ai.actions');
const deploymentActions  = require('./deployment.actions');
const protectionActions  = require('./protection.actions');
const configLevelActions = require('./config-level.actions');
const configAutoroleActions = require('./config-autorole.actions');
const configCustomactionActions = require('./config-customaction.actions');
const islamicActions = require('./islamic.actions');
const suggestionsActions = require('./suggestions.actions');
const streakActions = require('./streak.actions');
const colorrolesActions = require('./colorroles.actions');
const applicationsActions = require('./applications.actions');
const tempvoiceActions = require('./tempvoice.actions');
const commandsActions = require('./commands.actions');
const botprofileActions = require('./botprofile.actions');
const stickerActions = require('./sticker.actions');
const insightActions = require('./insight.actions');
const rollbackActions = require('./rollback.actions');

function buildActions() {
    const actions = {
        ...channelActions,
        ...roleActions,
        ...memberActions,
        ...messageActions,
        ...serverActions,
        ...emojiActions,
        ...moderationActions,
        ...ticketActions,
        ...musicActions,
        ...giveawayActions,
        ...welcomeActions,
        ...utilityActions,
        ...timedActions,
        ...ownerActions,
        ...levelActions,
        ...warnActions,
        ...pollActions,
        ...aiActions,
        ...deploymentActions,
        ...protectionActions,
        ...configLevelActions,
        ...configAutoroleActions,
        ...configCustomactionActions,
        ...islamicActions,
        ...suggestionsActions,
        ...streakActions,
        ...colorrolesActions,
        ...applicationsActions,
        ...tempvoiceActions,
        ...commandsActions,
        ...botprofileActions,
        ...stickerActions,
        ...insightActions,
        ...rollbackActions,
    };

    // Parity aliases
    actions.get_channels = actions.list_channels;
    actions.get_roles = actions.list_roles;
    actions.get_emojis = actions.list_emojis;
    actions.get_member_info = actions.user_info;
    actions.member_info = actions.user_info;
    actions.find_member = actions.user_info;
    actions.prayer_times = actions.show_prayer_times;
    actions.adan_timings = actions.show_prayer_times;
    actions.streak_leaderboard = actions.show_streak_leaderboard;
    actions.color_palette = actions.send_color_palette;
    actions.get_guilds = async (msg) => {
        return `🏢 السيرفر الحالي: **${msg.guild.name}** (\`${msg.guild.id}\`)`;
    };
    actions.get_members = async (msg) => {
        const fetched = await msg.guild.members.fetch({ limit: 50 }).catch(() => null);
        if (!fetched) return "لا يمكن جلب قائمة الأعضاء حالياً.";
        return fetched.map(m => `👤 **${m.user.username}** (${m.displayName}) — \`${m.id}\``).join('\n');
    };
    actions.get_me = async (msg) => {
        return `👤 مستخدم الديسكورد الحالي: <@${msg.author.id}> (\`${msg.author.id}\`)`;
    };

    return actions;
}

module.exports = { buildActions };
