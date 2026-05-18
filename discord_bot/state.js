const conversationHistory = new Map();
const pendingActions = new Map();
const inviteCache = new Map();
const ownerDmGuildId = new Map();

module.exports = {
  conversationHistory,
  pendingActions,
  inviteCache,
  ownerDmGuildId,
};
