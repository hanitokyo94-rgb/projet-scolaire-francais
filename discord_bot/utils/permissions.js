const { PermissionFlagsBits } = require('discord.js');

const USER_ACTIONS = new Set([
  'show_rank', 'show_top_level',
  'play_music', 'stop_music', 'skip_music', 'pause_music',
  'resume_music', 'show_queue', 'set_volume', 'toggle_loop',
  'join_voice', 'leave_voice',
  'generate_image', 'droxy_generate',
  'get_member_info', 'show_invite_stats', 'show_staff_points',
  'create_poll',
]);

function isUserAllowed(actions, member) {
  if (
    member.permissions.has(PermissionFlagsBits.Administrator) ||
    member.permissions.has(PermissionFlagsBits.ManageGuild)
  ) return true;
  return actions.every(a => USER_ACTIONS.has(a.action || a));
}

module.exports = { isUserAllowed, USER_ACTIONS };
