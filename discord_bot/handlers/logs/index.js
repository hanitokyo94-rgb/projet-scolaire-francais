'use strict';

module.exports = (client) => {
  try {
    require('./member')(client);
    require('./message')(client);
    require('./voice')(client);
    require('./server')(client);
    require('./invite')(client);
    require('./automod')(client);
    console.log('[Logs Handler] All Discord server log events registered successfully.');
  } catch (err) {
    console.error('[Logs Handler] Failed to load server log event handlers:', err);
  }
};
