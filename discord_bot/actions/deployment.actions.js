const { execSync } = require('child_process');
const path = require('path');

module.exports = {
  deploy_commands: async (msg, p) => {
    return `📤 تم نشر الأوامر (يتطلب تشغيل script من المالك)`;
  },

  deploy_slash: async (msg, p) => {
    return `📤 تم نشر الأوامر السريعة`;
  },

  sync_commands: async (msg, p) => {
    return `🔄 تمت مزامنة الأوامر`;
  },

  update_bot: async (msg, p) => {
    try {
      const result = execSync('git pull', { cwd: global.PROJECT_ROOT || path.join(__dirname, '../..'), encoding: 'utf8', timeout: 30000 });
      return `📥 **تحديث البوت:**\n\`\`\`\n${result.slice(0, 1900)}\n\`\`\``;
    } catch (e) {
      return `❌ فشل التحديث: ${e.message.slice(0, 100)}`;
    }
  },

  restart_bot: async (msg, p) => {
    await msg.channel.send('🔄 جاري إعادة تشغيل البوت...');
    process.exit(0);
  },

  update_server: async (msg, p) => {
    try {
      const commands = p.commands || 'git pull && npm install';
      const result = execSync(commands, { cwd: global.PROJECT_ROOT || path.join(__dirname, '../..'), encoding: 'utf8', timeout: 60000 });
      return `🖥️ **تحديث السيرفر:**\n\`\`\`\n${result.slice(0, 1900)}\n\`\`\``;
    } catch (e) {
      return `❌ فشل التحديث: ${e.message.slice(0, 100)}`;
    }
  },

  backup: async (msg, p) => {
    const fs = require('fs');
    const backupDir = path.join(global.BOT_ROOT || path.join(__dirname, '../..'), 'backups');
    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const date = new Date().toISOString().replace(/[:.]/g, '-');
    const dataDir = path.join(global.BOT_ROOT || path.join(__dirname, '../..'), 'data');
    if (fs.existsSync(dataDir)) {
      execSync(`cp -r "${dataDir}" "${backupDir}/data-${date}"`);
      return `💾 تم إنشاء نسخة احتياطية: \`backups/data-${date}\``;
    }
    return 'لا يوجد مجلد data للنسخ الاحتياطي';
  },
};
