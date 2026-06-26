const path = require('path');

const config = {
  discordToken: process.env.DISCORD_BOT_TOKEN || '',
  openRouterKey: process.env.OPENROUTER_API_KEY || process.env.KTAI_API_KEY || '',
  model: 'z-ai/glm-5.1',
  imageModel: 'black-forest-labs/flux-2-pro',
  visionModel: 'meta-llama/llama-3.2-11b-vision-instruct:free',
  imageGenApi: 'https://ktai.koyeb.app/v1/images/generations',
};

const MODEL = config.model;
const MODEL_TIMEOUT = 30000;

const BOT_ROOT = global.BOT_ROOT || __dirname;
const PROJECT_ROOT = global.PROJECT_ROOT || path.join(__dirname, '..');

const PATHS = {
  settings: path.join(BOT_ROOT, 'data', 'settings.json'),
  actionTools: path.join(BOT_ROOT, 'ActionTools'),
  protection: path.join(BOT_ROOT, 'data', 'protection.json'),
};

const CORE_MEMORY = path.join(BOT_ROOT, 'core', 'memory');
const SUBS_PATH = path.join(BOT_ROOT, 'data', 'subs.json');
const SETTINGS_PATH = path.join(BOT_ROOT, 'data', 'settings.json');
const CHAR_CHAT_DIR = path.join(PROJECT_ROOT, 'Chatcharcterai');
const CHAR_DATA_PATH = path.join(BOT_ROOT, 'data', 'charcters.json');
const SUPPORT_GUILD_ID = '1453206863758889146';
const PRO_ROLE_ID = '1484006592784367699';
const MAX_ROLE_ID = '1488341379976401119';

const PRO_DAILY_LIMIT = 100;
const FREE_DAILY_LIMIT = 30;

module.exports = {
  config, MODEL, MODEL_TIMEOUT, PATHS,
  CORE_MEMORY, SUBS_PATH, SETTINGS_PATH,
  CHAR_CHAT_DIR, CHAR_DATA_PATH,
  SUPPORT_GUILD_ID, PRO_ROLE_ID, MAX_ROLE_ID,
  PRO_DAILY_LIMIT, FREE_DAILY_LIMIT,
};
