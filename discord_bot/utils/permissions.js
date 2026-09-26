const { PermissionFlagsBits } = require('discord.js');

/**
 * USER_ACTIONS — actions ANY member may trigger through the agent.
 *
 * Philosophy (user spec): harmless, user-level things — info lookups,
 * mentioning members via send_message, music, polls, islamic tools,
 * utilities, own tickets — must work for EVERYONE without admin perms.
 * Only explicitly administrative/dangerous actions stay gated.
 *
 * Anything NOT listed here requires Administrator / ManageGuild.
 * Some listed entries (insight reads, backups) are admin-only tools that
 * enforce their own permission check inside the action itself.
 */
const USER_ACTIONS = new Set([
  // Level & stats
  'show_rank', 'show_top_level', 'rank', 'leaderboard', 'level_rewards',
  'show_invite_stats', 'show_staff_points', 'get_user_streak', 'show_streak_leaderboard', 'streak_leaderboard',

  // Music — full set incl. aliases
  'play_music', 'play', 'stop_music', 'stop', 'skip_music', 'skip', 'pause_music', 'pause',
  'resume_music', 'resume', 'show_queue', 'queue', 'queue_list', 'now_playing', 'nowplaying',
  'set_volume', 'volume', 'toggle_loop', 'loop', 'loop_queue', 'shuffle', 'shuffle_queue',
  'clear_queue', 'remove_song', 'remove_track', 'move_song', 'come',
  'join_voice', 'join_vc', 'leave_voice', 'leave_vc',

  // Creative
  'generate_image', 'droxy_generate', 'ai_chat', 'ai_code', 'ai_image', 'ai_summarize', 'ai_translate',

  // Member & server info (read-only)
  'get_member_info', 'user_info', 'member_info', 'find_member', 'search_members',
  'avatar', 'banner', 'server_avatar', 'member_count', 'boosters_count', 'boosters_list',
  'get_members', 'get_me', 'get_guilds', 'server_info', 'get_bot_profile',
  'list_channels', 'get_channels', 'list_roles', 'get_roles', 'role_info',
  'list_emojis', 'get_emojis', 'invite_info', 'list_invites',

  // Messaging — user-level interactions (mentions of specific members etc.)
  // Mass-mention/spam protection stays enforced by the prompt + sanitizer.
  'send_message', 'say', 'echo', 'add_reaction', 'create_thread',

  // Polls (creating is user-level; ending polls stays admin-gated)
  'create_poll', 'quick_poll', 'poll_create',

  // Utilities
  'calculate', 'math', 'choose', 'color_info', 'crypto_price', 'decode', 'encode',
  'ping', 'qr_code', 'random_number', 'reminder', 'timer', 'shorten_url',
  'translate', 'urban_dictionary', 'weather', 'color_palette', 'send_color_palette',

  // Islamic
  'show_prayer_times', 'prayer_times', 'adan_timings', 'send_adkar', 'send_ayah', 'play_quran',

  // Stickers — permission enforced inside the tool (Manage Expressions)
  'create_sticker', 'delete_sticker', 'rename_sticker', 'send_sticker', 'list_stickers',
  'add_sticker', 'import_sticker', 'upload_sticker', 'stickers', 'sticker_list',

  // Giveaways — read-only
  'list_giveaways',

  // Tickets — opening/viewing own tickets is user-level; config stays admin
  'create_ticket', 'get_tickets',

  'search_tools',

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
