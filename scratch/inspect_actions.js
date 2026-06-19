const fs = require('fs');
const path = require('path');
const { buildActions } = require('../discord_bot/action');

const actions = buildActions();
const keys = Object.keys(actions);

console.log(`Total Actions: ${keys.length}`);

// Group actions by their source module to map them out
const actionsDir = path.join(__dirname, '..', 'discord_bot', 'actions');
const files = fs.readdirSync(actionsDir);

const actionMap = {};

for (const file of files) {
  if (file.endsWith('.js') && file !== 'index.js') {
    const mod = require(path.join(actionsDir, file));
    const name = file.replace('.actions.js', '').replace('.js', '');
    actionMap[name] = Object.keys(mod);
  }
}

console.log(JSON.stringify(actionMap, null, 2));
