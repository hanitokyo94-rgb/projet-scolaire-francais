process.on('uncaughtException', (err) => {
  console.error("UNCAUGHT EXCEPTION CAUGHT BY WRAPPER:");
  console.error(err.stack || err);
  process.exit(1);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error("UNHANDLED REJECTION CAUGHT BY WRAPPER:");
  console.error(reason.stack || reason);
  process.exit(1);
});
require('../dist/bot.cjs');
