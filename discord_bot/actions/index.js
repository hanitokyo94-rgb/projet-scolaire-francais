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

function buildActions() {
    return {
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
    };
}

module.exports = { buildActions };
