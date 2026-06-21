const { getRepos } = require('../services/db');

async function getGuildWarns(guildId) {
  const repos = getRepos();
  return repos.warnRepo.getByGuildId(guildId);
}

function warnUserId(warn) {
  return warn.userId || warn.user || warn.targetId;
}

function warnModeratorId(warn) {
  return warn.moderatorId || warn.moderator || warn.by;
}

function warnDate(warn) {
  return warn.createdAt || warn.date || new Date().toISOString();
}

module.exports = {
  warn: async (msg, p) => {
    const repos = getRepos();
    await repos.warnRepo.add(msg.guild.id, {
      userId: p.userId,
      moderatorId: msg.author.id,
      reason: p.reason || 'مخالفة',
      createdAt: new Date().toISOString(),
    });
    return `⚠️ تم تحذير <@${p.userId}>${p.reason ? ': ' + p.reason : ''}`;
  },

  warnings: async (msg, p) => {
    const warns = (await getGuildWarns(msg.guild.id)).filter((w) => warnUserId(w) === p.userId);
    if (!warns.length) return `<@${p.userId}> ليس لديه تحذيرات`;
    return warns.map((w, i) => `${i + 1}. ${w.reason || 'مخالفة'} — <@${warnModeratorId(w)}> (${new Date(warnDate(w)).toLocaleDateString()})`).join('\n');
  },

  clear_warnings: async (msg, p) => {
    const repos = getRepos();
    const remaining = (await getGuildWarns(msg.guild.id)).filter((w) => warnUserId(w) !== p.userId);
    await repos.warnRepo.save(msg.guild.id, remaining);
    return `✅ تم مسح جميع تحذيرات <@${p.userId}>`;
  },

  remove_warn: async (msg, p) => {
    const repos = getRepos();
    const idx = parseInt(p.index || p.number) - 1;
    const all = await getGuildWarns(msg.guild.id);
    const userWarns = all.filter((w) => warnUserId(w) === p.userId);
    if (idx < 0 || idx >= userWarns.length) throw new Error('رقم التحذير غير صحيح');
    const target = userWarns[idx];
    let removed = false;
    const remaining = all.filter((w) => {
      if (!removed && w === target) {
        removed = true;
        return false;
      }
      return true;
    });
    await repos.warnRepo.save(msg.guild.id, remaining);
    return `🗑️ تم إزالة التحذير رقم ${p.index || p.number} من <@${p.userId}>`;
  },
};
