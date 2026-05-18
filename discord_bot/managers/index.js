const timerManager = require('./timer.manager');
const giveawayManager = require('./giveaway.manager');
const musicQueueManager = require('./music-queue.manager');

const activeTimers = new Map();

const timer = {
  schedule(guildId, channelId, content, fireAt) {
    const id = `sched_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const ms = fireAt - Date.now();
    if (ms <= 0) return id;
    timerManager.addTimer(guildId, id, { type: 'remind', channelId, message: content, userId: null, expiresAt: fireAt });
    const timeout = setTimeout(() => {
      timerManager.runTimerAction(null, guildId, id, { type: 'remind', channelId, message: content, userId: null });
      activeTimers.delete(id);
    }, ms);
    activeTimers.set(id, { guildId, timeout, type: 'once' });
    return id;
  },

  scheduleRepeating(guildId, channelId, content, intervalMs) {
    const id = `repeat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const run = () => {
      timerManager.runTimerAction(null, guildId, id, { type: 'remind', channelId, message: content, userId: null });
    };
    const interval = setInterval(run, intervalMs);
    activeTimers.set(id, { guildId, interval, type: 'repeat' });
    return id;
  },

  cancel(id) {
    const entry = activeTimers.get(id);
    if (!entry) return;
    if (entry.type === 'once') clearTimeout(entry.timeout);
    else clearInterval(entry.interval);
    timerManager.removeTimer(entry.guildId, id);
    activeTimers.delete(id);
  },

  cancelAll(guildId) {
    for (const [id, entry] of activeTimers) {
      if (entry.guildId === guildId) {
        if (entry.type === 'once') clearTimeout(entry.timeout);
        else clearInterval(entry.interval);
        timerManager.removeTimer(guildId, id);
        activeTimers.delete(id);
      }
    }
  },

  list(guildId) {
    const results = [];
    for (const [id, entry] of activeTimers) {
      if (entry.guildId === guildId) results.push({ id, ...entry });
    }
    return results;
  },
};

module.exports = {
  timer,
  giveaway: giveawayManager,
  musicQueue: musicQueueManager,
};
