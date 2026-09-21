/**
 * FLYT — Universal Action Engine (Hybrid)
 * 
 * يدمج النظام القديم (complete-actions.js) مع النظام المعياري (actions/*.actions.js)
 * القديم له أولوية للحفاظ على الاستقرار، والمعياري يسد الثغرات.
 */

const { buildActions: buildLegacyActions, getMusicQueue, welcomeConfigs, autoRoleConfigs, initTimers, initGiveaways, handleGiveawayReaction } = require('./actions/complete-actions');
const { buildActions: buildModularActions } = require('./actions');

// Normalize AI prompt param names to code param names
function normalizeParams(p) {
  if (!p) return p;
  const stripQuotes = v => (typeof v === 'string' ? v.replace(/^["'`]|["'`]$/g, '').trim() : v);

  if (p.role && !p.roleId) p.roleId = stripQuotes(p.role);
  if (p.roleId) p.roleId = stripQuotes(p.roleId);

  if (!p.userId) {
    p.userId = stripQuotes(p.user || p.member || p.target);
  } else {
    p.userId = stripQuotes(p.userId);
  }

  if (p.channel && !p.channelId) p.channelId = stripQuotes(p.channel);
  if (p.channelId) p.channelId = stripQuotes(p.channelId);

  if (p.category && !p.categoryId) p.categoryId = stripQuotes(p.category);
  if (p.categoryId) p.categoryId = stripQuotes(p.categoryId);

  if (p.emoji && !p.name) p.name = p.emoji;
  if (p.newMessage && !p.content && !p.message) p.message = p.newMessage;
  if (p.duration && !p.minutes && !p.time) p.duration = p.duration;
  return p;
}

function wrapAction(fn) {
  return async (msg, p) => {
    normalizeParams(p);
    return fn(msg, p);
  };
}

function buildActions() {
    const modular = buildModularActions();
    const legacy  = buildLegacyActions();

    // Generic create_channel — dispatches based on params.type
    const create_channel = async (msg, p) => {
        const type = (p.type || 'text').toLowerCase();
        const target = {
            text:     legacy.create_text_channel || modular.create_text_channel,
            voice:    legacy.create_voice_channel || modular.create_voice_channel,
            category: legacy.create_category || modular.create_category,
            forum:    legacy.create_forum_channel || modular.create_forum_channel,
            stage:    legacy.create_stage_channel || modular.create_stage_channel,
        }[type] || modular.create_text_channel;

        if (!target) throw new Error(`Unknown channel type: ${type}`);
        return target(msg, p);
    };

    // Legacy takes priority over modular for overlapping names
    const merged = { ...modular, ...legacy, create_channel };

    // Wrap ALL actions with param normalization
    const wrapped = {};
    for (const [key, fn] of Object.entries(merged)) {
      wrapped[key] = wrapAction(fn);
    }
    return wrapped;
}

module.exports = {
    buildActions,
    getMusicQueue,
    welcomeConfigs,
    autoRoleConfigs,
    initTimers,
    initGiveaways,
    handleGiveawayReaction,
};
