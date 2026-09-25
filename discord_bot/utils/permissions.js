const { PermissionFlagsBits } = require('discord.js');

const USER_ACTIONS = new Set([
  'show_rank', 'show_top_level',
  'play_music', 'stop_music', 'skip_music', 'pause_music',
  'resume_music', 'show_queue', 'set_volume', 'toggle_loop',
  'join_voice', 'leave_voice',
  'generate_image', 'droxy_generate',
  'get_member_info', 'show_invite_stats', 'show_staff_points',
  'create_poll',
  'search_tools',

  // الستيكرات — الصلاحية تُفحص داخل الأداة (Manage Expressions)
  'create_sticker', 'delete_sticker', 'rename_sticker', 'send_sticker', 'list_stickers',
  'add_sticker', 'import_sticker', 'upload_sticker', 'stickers', 'sticker_list',

  // قراءة المحادثات — أدمن فقط، والفحص داخل الأداة
  'read_channel_history', 'search_messages', 'read_user_messages',
  'chat_history', 'read_history', 'channel_history', 'history',
  'find_messages', 'message_search', 'search_chat', 'user_history', 'user_messages',

  // النسخ الاحتياطي والاسترجاع — أدمن فقط، والفحص داخل الأداة (نفس مخزن لوحة /rollback)
  'create_backup', 'list_backups', 'update_backup', 'restore_backup', 'delete_backup',
  'make_backup', 'backup_create', 'new_backup', 'backups', 'backup_list', 'show_backups',
  'refresh_backup', 'rollback', 'restore', 'remove_backup',
]);

function isUserAllowed(actions, member) {
  if (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  ) return true;
  return actions.every(a => USER_ACTIONS.has(a.action || a));
}

module.exports = { isUserAllowed, USER_ACTIONS };
