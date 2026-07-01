const { getRepos } = require('../services/db');
const { deployPanel, saveMessageId } = require('../ActionTools/custom-actions');

module.exports = {
  get_custom_actions: async (msg, p) => {
    const repos = getRepos();
    const actions = await repos.customActionRepo.getByGuildId(msg.guild.id) || [];
    if (actions.length === 0) return '⚡ لا توجد أوامر أو لوحات أزرار مخصصة مسجلة حالياً.';
    return `⚡ **اللوحات المخصصة الحالية:**\n\`\`\`json\n${JSON.stringify(actions, null, 2)}\n\`\`\``;
  },

  save_custom_actions: async (msg, p) => {
    const repos = getRepos();
    const actions = await repos.customActionRepo.getByGuildId(msg.guild.id) || [];

    const panelId = p.panelId || Date.now().toString();
    const targetChannel = p.channelId ? p.channelId.replace(/[<#>]/g, '') : msg.channelId;
    const name = p.panelName || 'لوحة تحكم تفاعلية';

    let panelEntry = actions.find(a => a.id === panelId || a.config?.id === panelId);
    let config = panelEntry?.config || panelEntry || null;

    if (!config) {
      config = {
        id: panelId,
        name,
        type: 'text',
        content: p.content || `مرحباً بك! انقر على الأزرار أدناه للتفاعل مع **${name}** ⚙️`,
        targetChannel,
        buttons: [],
      };
    } else {
      if (p.panelName) config.name = p.panelName;
      if (p.channelId) config.targetChannel = targetChannel;
      if (p.content) config.content = p.content;
    }

    if (p.buttonLabel) {
      const buttonId = p.buttonId || Date.now().toString() + Math.random().toString(36).slice(2, 4);
      const cleanRoleId = p.roleId ? p.roleId.replace(/[<@&\s]/g, '') : '';
      const button = {
        id: buttonId,
        label: p.buttonLabel,
        style: p.buttonStyle || 'Primary',
        actionType: p.actionType || 'toggle_role',
        roleId: cleanRoleId || undefined,
      };

      config.buttons = config.buttons || [];
      const buttonIdx = config.buttons.findIndex(b => b.id === buttonId);
      if (buttonIdx >= 0) {
        config.buttons[buttonIdx] = button;
      } else {
        config.buttons.push(button);
      }
    }

    const panelItem = { id: panelId, name: config.name, config };
    const updatedActions = [...actions.filter(a => a.id !== panelId && a.config?.id !== panelId), panelItem];

    await repos.customActionRepo.save(msg.guild.id, updatedActions);

    try {
      const { msg: deployedMsg, isNew } = await deployPanel(msg.client, msg.guild.id, panelItem);
      if (isNew && deployedMsg) {
        await saveMessageId(msg.guild.id, panelId, deployedMsg.id);
      }
    } catch (deployErr) {
      console.error('[CustomAction Setup] deploy failed:', deployErr.message);
      return `⚠️ تم حفظ الإعدادات بنجاح، ولكن فشل إرسال اللوحة في الديسكورد: ${deployErr.message}`;
    }

    return `✅ تم حفظ لوحة الأزرار المخصصة **${config.name}** ونشرها بنجاح في القناة!`;
  },
};
