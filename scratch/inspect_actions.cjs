const { buildActions } = require('../discord_bot/action');
const keys = Object.keys(buildActions()).sort();
console.log(`Total Actions: ${keys.length}`);
console.log(JSON.stringify(keys, null, 2));
