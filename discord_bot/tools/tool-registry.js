'use strict';

/**
 * FLYT Tool Registry
 * قاموس كل أدوات النظام مع keywords للبحث
 * يستخدم مع search_tools لتوجيه الـ AI للأدوات الصحيحة
 */

const REGISTRY = {
  roles: {
    keywords: ['role', 'رتبة', 'رتب', 'permission', 'rank', 'color', 'hoist', 'assign', 'give role', 'منح رتبة'],
    tools: {
      create_role:                  { params: 'name=ROLE_NAME, color=HEX_COLOR, hoist=BOOL',                  desc: 'Creates a new role' },
      delete_role:                  { params: 'role=NAME_OR_ID',                                              desc: 'Deletes a role permanently' },
      assign_role:                  { params: 'role=NAME_OR_ID, user=NAME_OR_ID',                             desc: 'Assigns a role to a member' },
      remove_role:                  { params: 'role=NAME_OR_ID, user=NAME_OR_ID',                             desc: 'Removes a role from a member' },
      rename_role:                  { params: 'role=NAME_OR_ID, name=NEW_NAME',                               desc: 'Renames a role' },
      toggle_role:                  { params: 'userId=ID, roleId=ID',                                         desc: 'Toggles role on/off for a user' },
      set_role_color:               { params: 'roleId=ID, color=#HEX_COLOR',                                  desc: 'Changes role color' },
      set_role_hoist:               { params: 'roleId=ID, hoist=true|false',                                  desc: 'Toggles separate display in member list' },
      set_role_mentionable:         { params: 'roleId=ID, mentionable=true|false',                            desc: 'Toggles whether role can be @mentioned' },
      set_role_permissions:         { params: 'roleId=ID, permissions=ARRAY_OR_PIPE_SEPARATED',               desc: 'Sets role permissions' },
      edit_role_perms:              { params: 'role=NAME_OR_ID, permissions=["PERM:true","PERM2:false"]',     desc: 'Edit role permissions by name' },
      add_role_to_all:              { params: 'roleId=ID',                                                    desc: 'Gives role to every human member' },
      remove_role_from_all:         { params: 'roleId=ID',                                                    desc: 'Removes role from every member' },
      add_role_bots:                { params: 'roleId=ID',                                                    desc: 'Gives role to all bots' },
      remove_role_bots:             { params: 'roleId=ID',                                                    desc: 'Removes role from all bots' },
      set_role_position:            { params: 'roleId=ID, position=NUMBER',                                   desc: 'Sets role position in hierarchy' },
      role_info:                    { params: 'role=NAME_OR_ID',                                              desc: 'Shows detailed role info + ID + permissions' },
      list_roles:                   { params: '',                                                              desc: 'Lists ALL server roles with IDs and colors' },
      create_role_with_permissions: { params: 'name=NAME, color=HEX, permissions=COMMA_SEPARATED_LIST',       desc: 'Creates role with specific permissions in one step' },
    }
  },

  channels: {
    keywords: ['channel', 'قناة', 'قنوات', 'category', 'forum', 'stage', 'thread', 'topic', 'slowmode', 'webhook', 'invite', 'nsfw', 'lock', 'hide', 'nuke'],
    tools: {
      create_text_channel:      { params: 'name=NAME, categoryId=ID, topic=TEXT, slowmode=SECONDS',        desc: 'Creates a text channel' },
      create_voice_channel:     { params: 'name=NAME, categoryId=ID, limit=NUMBER',                        desc: 'Creates a voice channel' },
      create_category:          { params: 'name=NAME',                                                     desc: 'Creates a channel category' },
      create_stage_channel:     { params: 'name=NAME, categoryId=ID',                                      desc: 'Creates a stage channel' },
      create_forum_channel:     { params: 'name=NAME, categoryId=ID, topic=TEXT',                          desc: 'Creates a forum channel' },
      delete_channel:           { params: 'channel=NAME_OR_ID',                                            desc: 'Deletes a channel permanently' },
      rename_channel:           { params: 'channel=NAME_OR_ID, name=NEW_NAME',                             desc: 'Renames a channel' },
      set_channel_topic:        { params: 'channel=NAME_OR_ID, topic="DESCRIPTION"',                       desc: 'Changes channel topic/description' },
      set_channel_nsfw:         { params: 'channelId=ID, nsfw=true|false',                                 desc: 'Toggles NSFW mode on channel' },
      set_channel_slowmode:     { params: 'channelId=ID, seconds=SECONDS',                                 desc: 'Sets slowmode on channel' },
      set_channel_position:     { params: 'channelId=ID, position=NUMBER',                                 desc: 'Sets channel position' },
      move_channel:             { params: 'channel=NAME_OR_ID, category=CATEGORY_NAME',                    desc: 'Moves channel to a different category' },
      clone_channel:            { params: 'channel=NAME_OR_ID, name=NEW_NAME',                             desc: 'Clones (copies) a channel' },
      lock_channel:             { params: 'channel=NAME_OR_ID',                                            desc: 'Locks channel — members cannot send messages' },
      unlock_channel:           { params: 'channel=NAME_OR_ID',                                            desc: 'Unlocks channel' },
      hide_channel:             { params: 'channel=NAME_OR_ID',                                            desc: 'Hides channel from everyone' },
      show_channel:             { params: 'channelId=ID, roleId=ID',                                       desc: 'Makes channel visible to a role' },
      hide_channel_for_user:    { params: 'channelId=ID, userId=ID',                                       desc: 'Hides channel from a specific user' },
      show_channel_for_user:    { params: 'channelId=ID, userId=ID',                                       desc: 'Shows channel to a specific user' },
      reset_channel_permissions:{ params: 'channelId=ID',                                                  desc: 'Resets all permission overwrites on channel' },
      set_channel_permissions:  { params: 'channelId=ID, roleId=ID, allow=PERMS, deny=PERMS',              desc: 'Sets channel permission overwrites for a role' },
      allow_role_in_channel:    { params: 'channelId=ID, roleId=ID, perms=PERMS',                          desc: 'Allows specific permissions for a role in channel' },
      deny_role_in_channel:     { params: 'channelId=ID, roleId=ID, perms=PERMS',                          desc: 'Denies specific permissions for a role in channel' },
      hide_category:            { params: 'categoryId=ID',                                                 desc: 'Hides an entire category and all its channels' },
      show_category:            { params: 'categoryId=ID',                                                 desc: 'Shows a category and all its channels' },
      lock_category:            { params: 'categoryId=ID',                                                 desc: 'Locks all channels inside a category' },
      unlock_category:          { params: 'categoryId=ID',                                                 desc: 'Unlocks all channels inside a category' },
      delete_category:          { params: 'categoryId=ID, deleteChildren=true|false',                      desc: 'Deletes a category (optionally with its channels)' },
      rename_category:          { params: 'categoryId=ID, newName=NAME',                                   desc: 'Renames a category' },
      set_category_permissions: { params: 'categoryId=ID, roleId=ID, allow=PERMS, deny=PERMS',             desc: 'Sets category permission overwrites' },
      set_category_position:    { params: 'categoryId=ID, position=NUMBER',                                desc: 'Sets category position' },
      nuke_channel:             { params: 'channel=NAME_OR_ID',                                            desc: 'Deletes and recreates channel (purge all history)' },
      slowmode:                 { params: 'channel=NAME_OR_ID, seconds=NUMBER',                            desc: 'Quick set slowmode on a channel' },
      create_webhook:           { params: 'channel=NAME_OR_ID, name=NAME',                                 desc: 'Creates a webhook in a channel' },
      create_invite:            { params: 'channel=NAME_OR_ID, maxAge=SECONDS, maxUses=NUMBER',            desc: 'Creates an invite link' },
      channel_info:             { params: 'channel=NAME_OR_ID',                                            desc: 'Displays channel information and ID' },
      create_thread:            { params: 'channelId=ID, name=TEXT, message=TEXT',                         desc: 'Creates a thread inside a channel' },
      archive_thread:           { params: 'channelId=ID',                                                  desc: 'Archives a thread' },
      unarchive_thread:         { params: 'channelId=ID',                                                  desc: 'Unarchives a thread' },
    }
  },

  members: {
    keywords: ['member', 'user', 'عضو', 'أعضاء', 'kick', 'ban', 'unban', 'timeout', 'mute', 'unmute', 'warn', 'nickname', 'dm', 'avatar', 'voice', 'deafen', 'disconnect', 'boost'],
    tools: {
      kick:               { params: 'user=NAME_OR_ID, reason="REASON"',                    desc: 'Kicks a member from server' },
      ban:                { params: 'user=NAME_OR_ID, reason="REASON"',                    desc: 'Bans a member permanently' },
      unban:              { params: 'user=NAME_OR_ID',                                     desc: 'Unbans a member' },
      timeout:            { params: 'user=NAME_OR_ID, duration=DURATION, reason="REASON"', desc: 'Times out a member (duration: 10m, 1h, 1d, 7d)' },
      remove_timeout:     { params: 'user=NAME_OR_ID',                                     desc: 'Removes timeout from member' },
      warn:               { params: 'user=NAME_OR_ID, reason="REASON"',                    desc: 'Issues a warning to a member' },
      get_member_info:    { params: 'user=NAME_OR_ID_OR_MENTION',                          desc: 'Gets full member info: ID, roles, join date, nickname, etc.' },
      search_members:     { params: 'query=NAME_OR_ID, limit=NUMBER',                      desc: 'Searches server members by username, nickname, display name, or ID' },
      dm_member:          { params: 'user=NAME_OR_ID, message="TEXT"',                     desc: 'Sends a direct message to a member' },
      set_nickname:       { params: 'user=NAME_OR_ID, name=NICKNAME',                      desc: 'Sets a member\'s nickname' },
      reset_nickname:     { params: 'userId=ID',                                           desc: 'Resets a member\'s nickname to default' },
      move_member:        { params: 'user=NAME_OR_ID, channel=VOICE_CHANNEL_NAME',         desc: 'Moves member to a different voice channel' },
      move_all_members:   { params: 'fromChannelId=ID, toChannelId=ID',                    desc: 'Moves all members from one VC to another' },
      disconnect_member:  { params: 'userId=ID',                                           desc: 'Disconnects a member from voice channel' },
      deafen_member:      { params: 'user=NAME_OR_ID',                                     desc: 'Server-deafens a member in VC' },
      undeafen_member:    { params: 'userId=ID',                                           desc: 'Removes server-deafen from member' },
      mute_member:        { params: 'user=NAME_OR_ID',                                     desc: 'Server-mutes a member in VC' },
      unmute_member:      { params: 'user=NAME_OR_ID',                                     desc: 'Removes server-mute from member' },
      add_reaction:       { params: 'messageId=ID, emoji=TEXT, channelId=ID',              desc: 'Adds a reaction to a specific message' },
      avatar:             { params: 'userId=ID',                                           desc: 'Gets member avatar URL' },
      member_count:       { params: '',                                                     desc: 'Shows member breakdown (humans/bots/total)' },
      boosters_count:     { params: '',                                                     desc: 'Shows number of server boosters' },
      boosters_list:      { params: '',                                                     desc: 'Lists all server boosters' },
    }
  },

  messages: {
    keywords: ['message', 'رسالة', 'رسائل', 'send', 'embed', 'announce', 'pin', 'delete message', 'bulk', 'thread', 'say', 'إعلان', 'إيمبد'],
    tools: {
      send_message:      { params: 'channel=NAME_OR_ID, message="TEXT"',                              desc: 'Sends a text message to a channel' },
      edit_message:      { params: 'messageId=ID, channel=NAME_OR_ID, newMessage="TEXT"',             desc: 'Edits an existing message (bot messages only)' },
      delete_message:    { params: 'messageId=ID, channelId=ID',                                      desc: 'Deletes a specific message by ID' },
      pin_message:       { params: 'messageId=ID, channel=NAME_OR_ID',                                desc: 'Pins a message' },
      unpin_message:     { params: 'messageId=ID, channel=NAME_OR_ID',                                desc: 'Unpins a message' },
      crosspost_message: { params: 'messageId=ID, channelId=ID',                                      desc: 'Publishes a message in announcement channel' },
      create_embed:      { params: 'channel=NAME_OR_ID, title=TITLE, description="TEXT", color=#HEX', desc: 'Sends a formatted embed message' },
      embed_message:     { params: 'channelId=ID, title=TEXT, description=TEXT, color=#hex',          desc: 'Sends embed using channel ID' },
      embed_edit:        { params: 'messageId=ID, channelId=ID, title=TEXT, description=TEXT',        desc: 'Edits an existing embed message' },
      announce:          { params: 'channel=NAME_OR_ID, title=TITLE, message="CONTENT", color=#HEX',  desc: 'Sends a formatted announcement' },
      say:               { params: 'message="TEXT"',                                                  desc: 'Repeats text in the current channel' },
      bulk_delete:       { params: 'channelId=ID, amount=NUMBER',                                     desc: 'Deletes 2-99 recent messages' },
    }
  },

  music: {
    keywords: ['music', 'موسيقى', 'أغنية', 'play', 'song', 'queue', 'volume', 'skip', 'pause', 'resume', 'loop', 'shuffle', 'voice', 'youtube', 'شغل'],
    tools: {
      play_music:   { params: 'song=SONG_NAME, userId=USER_ID', desc: 'Plays a song from YouTube (requires userId of requester)' },
      stop_music:   { params: '',                               desc: 'Stops music and clears the queue' },
      skip_music:   { params: '',                               desc: 'Skips the current song' },
      pause_music:  { params: '',                               desc: 'Pauses playback' },
      resume_music: { params: '',                               desc: 'Resumes paused playback' },
      show_queue:   { params: '',                               desc: 'Shows the music queue' },
      set_volume:   { params: 'volume=0-100',                   desc: 'Sets volume level (0-100)' },
      toggle_loop:  { params: '',                               desc: 'Toggles repeat/loop mode' },
      join_voice:   { params: '',                               desc: 'Joins the user\'s voice channel' },
      leave_voice:  { params: '',                               desc: 'Leaves the voice channel' },
      now_playing:  { params: '',                               desc: 'Shows currently playing track details' },
      shuffle:      { params: '',                               desc: 'Shuffles the queue randomly' },
      remove_track: { params: 'index=NUMBER',                   desc: 'Removes a song at a specific queue position' },
      clear_queue:  { params: '',                               desc: 'Clears the entire queue' },
      move_song:    { params: 'fromIndex=NUMBER, toIndex=NUMBER', desc: 'Moves a song to a different position in queue' },
    }
  },

  moderation: {
    keywords: ['purge', 'clear messages', 'lockdown', 'slowmode all', 'حذف رسائل', 'تنظيف', 'إغلاق السيرفر', 'ban all'],
    tools: {
      purge_all:         { params: 'channel=NAME_OR_ID, amount=NUMBER',        desc: 'Deletes messages including those older than 14d' },
      purge_user:        { params: 'channelId=ID, userId=ID, amount=NUMBER',   desc: 'Deletes messages from a specific user' },
      purge_bots:        { params: 'channelId=ID, amount=NUMBER',              desc: 'Deletes bot messages only' },
      purge_links:       { params: 'channelId=ID, amount=NUMBER',              desc: 'Deletes messages containing links' },
      purge_attachments: { params: 'channelId=ID, amount=NUMBER',              desc: 'Deletes messages with file attachments' },
      lockdown:          { params: '',                                          desc: 'Locks the current channel' },
      lockdown_all:      { params: '',                                          desc: 'Locks every channel in the server' },
      unlock_all:        { params: '',                                          desc: 'Unlocks all server channels' },
      slowmode_all:      { params: 'seconds=NUMBER',                           desc: 'Sets slowmode on every channel in the server' },
    }
  },

  levels: {
    keywords: ['level', 'xp', 'rank', 'leaderboard', 'مستوى', 'نقطة', 'xp rate', 'rewards', 'welcome', 'leave', 'ترحيب', 'وداع'],
    tools: {
      show_rank:       { params: '',                                        desc: 'Shows user rank, level, and XP' },
      show_top_level:  { params: '',                                        desc: 'Shows the XP leaderboard' },
      give_xp:         { params: 'user=NAME_OR_ID, amount=NUMBER',         desc: 'Awards XP to a user' },
      set_level:       { params: 'user=NAME_OR_ID, level=NUMBER',          desc: 'Sets user level directly' },
      reset_levels:    { params: 'userId=ID',                              desc: 'Resets user XP and level to zero' },
      set_xp_rate:     { params: 'multiplier=NUMBER',                      desc: 'Sets the global XP earn multiplier' },
      level_rewards:   { params: '',                                        desc: 'Lists role rewards for reaching levels' },
      set_welcome:     { params: 'channel=NAME_OR_ID, message="TEXT"',     desc: 'Enables welcome message for new members' },
      set_leave:       { params: 'channel=NAME_OR_ID, message="TEXT"',     desc: 'Enables leave message when members leave' },
      test_welcome:    { params: '',                                        desc: 'Tests the welcome message' },
      test_leave:      { params: '',                                        desc: 'Tests the leave message' },
      disable_welcome: { params: '',                                        desc: 'Disables the welcome message' },
      disable_leave:   { params: '',                                        desc: 'Disables the leave message' },
    }
  },

  giveaways: {
    keywords: ['giveaway', 'هدية', 'prize', 'winners', 'سحب', 'reroll', 'مسابقة'],
    tools: {
      create_giveaway: { params: 'prize=PRIZE, winners=NUMBER, duration=DURATION, channel=NAME_OR_ID, minInvites=NUMBER, minAccountAgeDays=NUMBER, minServerDays=NUMBER, roleId=ROLE_ID, autoReroll=BOOLEAN', desc: 'Creates a giveaway with optional conditions/requirements (duration: 1d, 12h, 30m). Entry method & button style follow dashboard settings — never pass entryMode' },
      reroll_giveaway: { params: 'messageId=ID, autoReroll=BOOLEAN',                                                       desc: 'Picks new eligible winners for a finished giveaway' },
      end_giveaway:    { params: 'messageId=ID',                                                       desc: 'Ends a giveaway early and picks winners' },
      list_giveaways:  { params: '',                                                                    desc: 'Lists all currently active giveaways' },
    }
  },

  tickets: {
    keywords: ['ticket', 'تذكرة', 'support', 'دعم', 'help channel'],
    tools: {
      create_ticket:           { params: 'name=NAME, userId=USER_ID, category=CATEGORY', desc: 'Creates a ticket channel' },
      close_ticket:            { params: '',                                              desc: 'Closes the current ticket channel' },
      add_user_to_ticket:      { params: 'user=USER_ID',                                 desc: 'Adds a user to the current ticket' },
      remove_user_from_ticket: { params: 'user=USER_ID',                                 desc: 'Removes a user from the current ticket' },
      rename_ticket:           { params: 'name=NEW_NAME',                                desc: 'Renames the current ticket channel' },
    }
  },

  polls: {
    keywords: ['poll', 'استفتاء', 'vote', 'تصويت', 'yes no'],
    tools: {
      create_poll: { params: 'question=QUESTION, options=OPT1|OPT2|OPT3, channelId=ID, duration=MINUTES', desc: 'Creates a multi-option poll' },
      quick_poll:  { params: 'question=TEXT, channelId=ID',                                               desc: 'Creates a simple Yes/No poll' },
      end_poll:    { params: 'messageId=ID, channelId=ID',                                                desc: 'Ends an active poll and shows results' },
    }
  },

  timed: {
    keywords: ['schedule', 'timer', 'remind', 'cron', 'delay', 'auto role', 'تذكير', 'جدولة', 'delayed', 'repeating'],
    tools: {
      schedule_message:   { params: 'channelId=ID, message=TEXT, time=TEXT',               desc: 'Schedules a one-time message at a date/time' },
      schedule_repeating: { params: 'channelId=ID, message=TEXT, cron=CRON_STRING',        desc: 'Schedules a repeating message via cron' },
      cancel_scheduled:   { params: 'taskId=ID',                                           desc: 'Cancels a scheduled task by ID' },
      list_scheduled:     { params: '',                                                     desc: 'Lists all scheduled tasks' },
      delayed_action:     { params: 'delay=SECONDS, actionName=TEXT, params=JSON',         desc: 'Runs any action after a delay in seconds' },
      auto_role_on_join:  { params: 'roleId=ID, type=human|bot',                           desc: 'Sets a role to auto-assign when members join' },
      auto_role_remove:   { params: 'type=human|bot',                                      desc: 'Removes the auto-role-on-join setting' },
      remind_me:          { params: 'duration=DURATION, message="REMINDER"',               desc: 'Sets a reminder (e.g. duration=30m)' },
      timer:              { params: 'duration=DURATION',                                   desc: 'Starts a visible countdown timer' },
    }
  },

  server: {
    keywords: ['server', 'سيرفر', 'guild', 'icon', 'banner', 'name', 'description', 'verification', 'emoji', 'sticker', 'invite', 'prune', 'webhook', 'splash'],
    tools: {
      server_info:             { params: '',                      desc: 'Shows all server details and stats' },
      set_server_name:         { params: 'name=TEXT',             desc: 'Renames the server' },
      set_server_description:  { params: 'description=TEXT',      desc: 'Changes server description' },
      set_server_icon:         { params: 'url=IMAGE_URL',         desc: 'Changes server icon' },
      set_server_banner:       { params: 'url=IMAGE_URL',         desc: 'Changes server banner' },
      set_server_splash:       { params: 'url=IMAGE_URL',         desc: 'Changes server splash screen' },
      set_server_verification: { params: 'level=0|1|2|3|4',      desc: 'Sets server verification level' },
      create_emoji:            { params: 'name=NAME, url=IMAGE_URL', desc: 'Creates a custom emoji' },
      delete_emoji:            { params: 'emoji=EMOJI_NAME',      desc: 'Deletes a custom emoji' },
      rename_emoji:            { params: 'emoji=NAME, newName=NEW', desc: 'Renames a custom emoji' },
      list_emojis:             { params: '',                      desc: 'Lists all custom emojis with IDs' },
      list_stickers:           { params: '',                      desc: 'Lists server stickers' },
      list_channels:           { params: '',                      desc: 'Lists ALL channels with IDs and types' },
      list_bans:               { params: '',                      desc: 'Lists all banned users' },
      list_invites:            { params: '',                      desc: 'Lists all active server invites' },
      list_webhooks:           { params: '',                      desc: 'Lists all webhooks' },
      prune_members:           { params: 'days=NUMBER, dryRun=true|false', desc: 'Prunes inactive members (not active in N days)' },
      invite_info:             { params: 'code=TEXT',             desc: 'Gets details about an invite code' },
      server_avatar:           { params: '',                      desc: 'Shows server icon as image link' },
      banner:                  { params: '',                      desc: 'Shows server banner as image link' },
      member_count:            { params: '',                      desc: 'Shows member count breakdown' },
      boosters_count:          { params: '',                      desc: 'Shows booster count' },
      boosters_list:           { params: '',                      desc: 'Lists all server boosters' },
    }
  },

  invites: {
    keywords: ['invite', 'invites', 'دعوات', 'دعوة', 'متتبع الدعوات', 'tracker', 'leaderboard', 'top inviter', 'bonus', 'fake', 'leaves', 'welcome config', 'ترحيب الدعوات'],
    tools: {
      get_invite_config:        { params: '',                                                               desc: 'Gets invite tracker & welcome message settings' },
      set_invite_config:        { params: 'enabled=true|false, minAccountAgeDays=NUMBER, countLeaves=true|false, rewardRoleId=ROLE_ID, rewardThreshold=NUMBER', desc: 'Updates invite tracker configuration' },
      set_invite_welcome_msg:   { params: 'channelId=ID, enabled=true|false, messageType=text_only|classic|v2, content="TEXT_OR_JSON"', desc: 'Sets welcome notification message for invite tracker' },
      get_member_invites:       { params: 'user=NAME_OR_ID',                                                desc: 'Gets invite statistics for a specific member (regular, fake, leaves, bonus, net)' },
      add_bonus_invites:        { params: 'user=NAME_OR_ID, bonus=NUMBER',                                  desc: 'Adds or subtracts bonus invites for a member' },
      reset_member_invites:     { params: 'user=NAME_OR_ID',                                                desc: 'Resets invite counts for a member to 0' },
      invite_leaderboard:       { params: 'limit=NUMBER',                                                   desc: 'Displays the top inviters leaderboard in the server' },
    }
  },

  utility: {
    keywords: ['weather', 'translate', 'calculate', 'random', 'choose', 'crypto', 'urban', 'generate image', 'ping', 'deploy', 'restart', 'backup', 'update'],
    tools: {
      generate_image:    { params: 'prompt="DETAILED ENGLISH DESCRIPTION"',   desc: 'Generates an AI image from a text prompt (always English)' },
      ping:              { params: '',                                          desc: 'Checks bot latency' },
      choose:            { params: 'options=OPT1|OPT2|OPT3',                  desc: 'Randomly picks one of the given options' },
      random_number:     { params: 'min=NUMBER, max=NUMBER',                   desc: 'Generates a random number in range' },
      calculate:         { params: 'expression="MATH_EXPRESSION"',            desc: 'Evaluates a math expression' },
      weather:           { params: 'city=CITY_NAME',                           desc: 'Gets current weather for a city' },
      translate:         { params: 'text="TEXT", target=LANGUAGE_CODE',        desc: 'Translates text (e.g. target=en, ar, fr)' },
      urban_dictionary:  { params: 'term=TEXT',                                desc: 'Looks up slang/word definition' },
      crypto_price:      { params: 'coin=COIN_SYMBOL',                         desc: 'Gets current cryptocurrency price' },
      show_invite_stats: { params: '',                                          desc: 'Shows invite ranking for the server' },
      show_staff_points: { params: '',                                          desc: 'Shows staff activity leaderboard' },
      create_poll:       { params: 'question=Q, options=A|B|C, channelId=ID, duration=MINUTES', desc: 'Creates a poll' },
      deploy_commands:   { params: '',                                          desc: 'Deploys slash commands to the server' },
      deploy_slash:      { params: '',                                          desc: 'Deploys global slash commands' },
      sync_commands:     { params: '',                                          desc: 'Syncs slash commands' },
      update_bot:        { params: '',                                          desc: 'Updates bot from GitHub' },
      restart_bot:       { params: '',                                          desc: 'Restarts the bot process' },
      update_server:     { params: '',                                          desc: 'Pulls latest server updates' },
      backup:            { params: '',                                          desc: 'Performs a system backup' },
    }
  },

  configuration: {
    keywords: ['setup', 'config', 'إعداد', 'ضبط', 'تعديل', 'تذاكر', 'ترحيب', 'مستويات', 'حماية', 'رتب تلقائية', 'أزرار مخصصة'],
    tools: {
      get_guilds:                   { params: '', desc: 'Gets the current guild information' },
      get_channels:                 { params: '', desc: 'Lists all server channels with IDs and types' },
      get_roles:                    { params: '', desc: 'Lists all server roles with IDs, colors, and hierarchy' },
      get_emojis:                   { params: '', desc: 'Lists all custom server emojis with IDs' },
      get_members:                  { params: '', desc: 'Lists server members' },
      get_me:                       { params: '', desc: 'Gets the current user discord information' },
      get_tickets:                  { params: '', desc: 'Gets the current ticket configurations' },
      save_tickets:                 { params: 'panelId=ID, panelName=TEXT, channelId=ID, supportRoleId=ID, categoryId=ID, buttonLabel=TEXT, buttonStyle=Success|Primary|Danger|Secondary, embedTitle=TEXT, embedDescription=TEXT, logChannelId=ID', desc: 'Sets up or updates a ticket panel and posts it to the channel' },
      get_protection:               { params: '', desc: 'Gets the current smart protection settings' },
      save_protection:              { params: 'enabled=true|false, antiSpamEnabled=true|false, antiSpamAction=delete|timeout|kick|ban, antiSpamLimit=NUMBER, antiSpamInterval=NUMBER, antiSpamDuration=NUMBER, antiLinkEnabled=true|false, antiLinkAction=delete|timeout|kick|ban, antiLinkLimit=NUMBER, antiLinkInterval=NUMBER, antiNSFWEnabled=true|false, antiNSFWAction=delete|timeout, antiBotEnabled=true|false, antiBotAction=kick|ban, antiMassMentionEnabled=true|false, antiMassMentionAction=delete|timeout|kick|ban, antiMassMentionLimit=NUMBER, antiMassMentionInterval=NUMBER, antiMassMentionDuration=NUMBER, logChannelId=ID', desc: 'Sets up or updates smart protection configurations' },
      get_levels:                   { params: '', desc: 'Gets the current levels configurations' },
      save_levels:                  { params: 'enabled=true|false, xpTextMin=NUMBER, xpTextMax=NUMBER, xpTextCooldown=NUMBER, xpVoiceMin=NUMBER, xpVoiceMax=NUMBER, xpVoiceCooldown=NUMBER, textChannel=ID, textType=embed|text, textMessage=TEXT, dmEnabled=true|false', desc: 'Sets up advanced leveling configurations' },
      get_autorole:                 { params: '', desc: 'Gets current auto-role configurations' },
      save_autorole:                { params: 'humanRoleId=ID, botRoleId=ID, inviteCode=TEXT, inviteRoleId=ID', desc: 'Sets up auto-role configurations for users, bots, or invites' },
      get_welcome:                  { params: '', desc: 'Gets the current welcome/goodbye settings' },
      save_welcome:                 { params: 'welcomeEnabled=true|false, welcomeChannelId=ID, welcomeTitle=TEXT, welcomeDescription=TEXT, welcomeType=embed|text, leaveEnabled=true|false, leaveChannelId=ID, leaveTitle=TEXT, leaveDescription=TEXT, leaveType=embed|text', desc: 'Sets up welcome and goodbye messages/channels' },
      get_custom_actions:           { params: '', desc: 'Gets current custom actions button panels' },
      save_custom_actions:          { params: 'panelId=ID, panelName=TEXT, channelId=ID, content=TEXT, buttonId=ID, buttonLabel=TEXT, buttonStyle=Primary|Success|Danger|Secondary, actionType=give_role|remove_role|toggle_role, roleId=ID', desc: 'Sets up interactive button panels for custom actions (role assignment etc)' },
    }
  },

  islamic: {
    keywords: ['islamic', 'islam', 'quran', 'قرآن', 'اذان', 'أذان', 'صلاة', 'مواقيت', 'اذكار', 'أذكار', 'اية', 'آية', 'adan', 'prayer', 'adkar', 'ayah'],
    tools: {
      show_prayer_times:   { params: 'city="Cairo", country="Egypt"', desc: 'Shows today\'s prayer times for a city' },
      send_adkar:          { params: 'category="sabah|massa|sleep|wakeup"', desc: 'Sends an adkar message to the channel' },
      send_ayah:           { params: 'surah=NUMBER, ayah=NUMBER', desc: 'Sends a Quranic Ayah with translation/tafseer' },
      play_quran:          { params: 'surah=NUMBER_OR_NAME, reciter=NAME', desc: 'Plays Quran in the current voice channel' },
      set_adan:            { params: 'enabled=true|false, channelId=ID, city=CITY, country=COUNTRY', desc: 'Configures automated Adan announcements' },
      get_islamic_config:  { params: '', desc: 'Retrieves current Islamic suite configuration' },
      save_islamic_config: { params: 'adanEnabled=true|false, prayerChannelId=ID, reminderSabah=true|false, reminderMassa=true|false', desc: 'Saves Islamic suite configuration' },
    }
  },

  suggestions: {
    keywords: ['suggestion', 'suggestions', 'اقتراح', 'اقتراحات', 'قبول اقتراح', 'رفض اقتراح', 'تنفيذ اقتراح', 'صندوق الاقتراحات'],
    tools: {
      list_suggestions:        { params: 'status=pending|approved|rejected|implemented', desc: 'Lists server suggestions' },
      accept_suggestion:       { params: 'id=SUGGESTION_ID, reason="REASON"', desc: 'Accepts an open suggestion' },
      reject_suggestion:       { params: 'id=SUGGESTION_ID, reason="REASON"', desc: 'Rejects an open suggestion' },
      implement_suggestion:    { params: 'id=SUGGESTION_ID, notes="NOTES"', desc: 'Marks a suggestion as implemented' },
      set_suggestion_channel:  { params: 'channelId=ID', desc: 'Sets up the dedicated suggestions channel' },
      get_suggestions_config:  { params: '', desc: 'Gets current suggestions system configuration' },
      save_suggestions_config: { params: 'enabled=true|false, channelId=ID, autoThread=true|false, reactionType=like_dislike|up_down', desc: 'Saves suggestions settings' },
    }
  },

  streak: {
    keywords: ['streak', 'ستريك', 'نقاط', 'نقاط ستريك', 'متصدرين', 'leaderboard', 'points'],
    tools: {
      show_streak_leaderboard: { params: 'limit=NUMBER', desc: 'Shows the top streak rankings' },
      get_user_streak:         { params: 'user=NAME_OR_ID', desc: 'Gets streak statistics for a user' },
      give_streak_points:      { params: 'user=NAME_OR_ID, points=NUMBER', desc: 'Gives streak points to a user' },
      reset_user_streak:       { params: 'user=NAME_OR_ID', desc: 'Resets user streak counter' },
      get_streak_config:       { params: '', desc: 'Gets streak system configuration' },
      save_streak_config:      { params: 'enabled=true|false, rewardRoles=[{streak:7,roleId:"ID"}]', desc: 'Saves streak configuration' },
    }
  },

  color_roles: {
    keywords: ['color', 'colors', 'لون', 'ألوان', 'palette', 'باليت', 'رتب ملونة', 'لوحة الألوان'],
    tools: {
      send_color_palette:     { params: 'channelId=ID', desc: 'Sends the interactive color roles selection menu' },
      assign_color_role:      { params: 'user=NAME_OR_ID, colorRole=NAME_OR_ID', desc: 'Assigns a specific color role to a user' },
      get_color_roles_config: { params: '', desc: 'Gets color roles configuration' },
      save_color_roles_config:{ params: 'enabled=true|false, roles=[{id:"ROLE_ID",name:"Red",hex:"#ff0000"}]', desc: 'Saves color roles configuration' },
    }
  },

  applications: {
    keywords: ['application', 'apply', 'تقديم', 'تقديمات', 'تقديم إشراف', 'طلب تقديم', 'قبول تقديم', 'رفض تقديم'],
    tools: {
      send_application_panel:  { params: 'channelId=ID, appId=APP_ID', desc: 'Sends an interactive application embed with button' },
      list_applications:       { params: 'status=pending|approved|rejected', desc: 'Lists submitted applications' },
      accept_application:      { params: 'id=SUBMISSION_ID, reason="REASON"', desc: 'Accepts an application submission' },
      reject_application:      { params: 'id=SUBMISSION_ID, reason="REASON"', desc: 'Rejects an application submission' },
      get_applications_config: { params: '', desc: 'Gets application forms configuration' },
      save_applications_config:{ params: 'config=JSON_OR_OBJECT', desc: 'Saves application configuration' },
    }
  },

  temp_voice: {
    keywords: ['temp voice', 'join to create', 'روم مؤقت', 'رومات مؤقتة', 'صوتي مؤقت', 'غرفة مؤقتة'],
    tools: {
      setup_temp_voice:      { params: 'categoryId=ID, hubChannelId=ID', desc: 'Sets up Join-to-Create temporary voice hub' },
      lock_temp_voice:       { params: 'channelId=ID', desc: 'Locks a temporary voice channel' },
      unlock_temp_voice:     { params: 'channelId=ID', desc: 'Unlocks a temporary voice channel' },
      set_temp_voice_limit:  { params: 'channelId=ID, limit=NUMBER', desc: 'Sets user limit for a temporary voice channel' },
      get_temp_voice_config: { params: '', desc: 'Gets temporary voice configuration' },
      save_temp_voice_config:{ params: 'enabled=true|false, hubChannelId=ID, categoryId=ID', desc: 'Saves temporary voice configuration' },
    }
  },

  commands: {
    keywords: ['command', 'commands', 'أوامر', 'تعطيل أمر', 'تفعيل أمر', 'كولداون', 'cooldown', 'alias', 'اختصار'],
    tools: {
      toggle_command:       { params: 'name=COMMAND_NAME, enabled=true|false', desc: 'Enables or disables a specific command' },
      set_command_cooldown: { params: 'name=COMMAND_NAME, seconds=NUMBER', desc: 'Sets per-user cooldown on a command' },
      add_command_alias:    { params: 'name=COMMAND_NAME, alias=ALIAS', desc: 'Adds an alias/alternative trigger for a command' },
      get_commands_config:  { params: '', desc: 'Gets custom command settings and status' },
      save_commands_config: { params: 'config=JSON_OR_OBJECT', desc: 'Saves custom commands configuration' },
    }
  },

  bot_profile: {
    keywords: ['bot profile', 'nickname', 'bio', 'بروفايل البوت', 'لقب البوت', 'بايو البوت'],
    tools: {
      set_bot_guild_nickname: { params: 'nickname=TEXT', desc: 'Changes bot nickname specifically in this server' },
      set_bot_guild_bio:      { params: 'bio=TEXT', desc: 'Sets guild-specific bio/description for the bot' },
      get_bot_profile:        { params: '', desc: 'Gets bot profile configuration for this guild' },
      save_bot_profile:       { params: 'nickname=TEXT, bio=TEXT', desc: 'Saves bot profile customization' },
    }
  },

  stickers: {
    keywords: ['sticker', 'stickers', 'ستيكر', 'ستيكرات', 'ملصق', 'ملصقات', 'gif', 'upload sticker'],
    tools: {
      create_sticker: { params: 'name=NAME, url=URL(optional), description=TEXT(optional)', desc: 'Adds a sticker — from an image URL, another server sticker ID/URL, or the image the user uploaded with their message (no url needed then)' },
      delete_sticker: { params: 'sticker=NAME_OR_ID',   desc: 'Deletes a sticker' },
      rename_sticker: { params: 'sticker=NAME_OR_ID, newName=NAME', desc: 'Renames a sticker' },
      send_sticker:   { params: 'sticker=NAME_OR_ID, channel=NAME_OR_ID(optional)', desc: 'Sends a server sticker to a channel' },
      list_stickers:  { params: '', desc: 'Lists server stickers with IDs' },
    }
  },

  insights: {
    keywords: ['history', 'read messages', 'chat history', 'سجل', 'محادثات', 'قراءة', 'رسائل', 'بحث', 'search messages', 'مراقبة', 'سب', 'شتم', 'monitor'],
    tools: {
      read_channel_history: { params: 'channel=NAME_OR_ID, limit=NUMBER(optional), user=USER(optional), keyword=TEXT(optional)', desc: 'ADMIN: reads recent messages of a channel (optionally filtered by user or keyword)' },
      search_messages:      { params: 'keyword=TEXT, channel=NAME_OR_ID(optional), limit=NUMBER(optional)', desc: 'ADMIN: searches messages for a keyword across one channel or the whole server' },
      read_user_messages:   { params: 'user=USER, channel=NAME_OR_ID(optional), limit=NUMBER(optional)', desc: 'ADMIN: reads a specific user\'s recent messages across the server or in one channel' },
    }
  },

  rollback: {
    keywords: ['backup', 'backups', 'rollback', 'restore', 'نسخة احتياطية', 'نسخ', 'استرجاع', 'رجوع', 'احتياطي'],
    tools: {
      create_backup:  { params: '', desc: 'ADMIN: creates a new server backup (roles+channels+emojis), max 3 — shows in the /rollback dashboard too' },
      list_backups:   { params: '', desc: 'ADMIN: lists saved backups' },
      update_backup:  { params: 'timestamp=TS(optional, default latest)', desc: 'ADMIN: refreshes an existing backup with current server data without using a slot' },
      restore_backup: { params: 'timestamp=TS(optional), roles=true|false, categories=true|false, channels=true|false, deleteAll=true|false', desc: 'ADMIN: restores missing roles/channels/categories from a backup; deleteAll=true wipes server first (owner/admin only)' },
      delete_backup:  { params: 'timestamp=TS', desc: 'ADMIN: deletes a backup' },
    }
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// Search function
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Searches the tool registry by keyword or category name.
 * @param {string} query - keyword to search (e.g. "channels", "ban", "role color")
 * @returns {string} - formatted tool list for AI consumption
 */
function searchTools(query) {
  if (!query || typeof query !== 'string' || query.trim() === '') {
    return listAllCategories();
  }

  const q       = query.toLowerCase().trim();
  const results = {};

  for (const [category, data] of Object.entries(REGISTRY)) {
    // 1. Direct category name match
    if (category.toLowerCase() === q || category.toLowerCase().startsWith(q)) {
      results[category] = data.tools;
      continue;
    }

    // 2. Category keyword match
    const kwMatch = data.keywords.some(kw =>
      kw.toLowerCase().includes(q) || q.includes(kw.toLowerCase())
    );
    if (kwMatch) {
      results[category] = data.tools;
      continue;
    }

    // 3. Individual tool name / description / params match
    const matchedTools = {};
    for (const [toolName, toolData] of Object.entries(data.tools)) {
      if (
        toolName.toLowerCase().includes(q) ||
        toolData.desc.toLowerCase().includes(q) ||
        toolData.params.toLowerCase().includes(q)
      ) {
        matchedTools[toolName] = toolData;
      }
    }
    if (Object.keys(matchedTools).length > 0) {
      results[category] = matchedTools;
    }
  }

  if (Object.keys(results).length === 0) {
    return [
      `❌ No tools found for query: "${query}"`,
      `Available categories: ${Object.keys(REGISTRY).join(', ')}`,
      `Try: [search_tools: query=roles] or [search_tools: query=channels]`
    ].join('\n');
  }

  return formatResults(results, query);
}

function formatResults(results, query) {
  const lines = [
    `🔍 TOOL SEARCH RESULTS — query: "${query}"`,
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
  ];

  for (const [category, tools] of Object.entries(results)) {
    lines.push(`\n📂 ${category.toUpperCase()} (${Object.keys(tools).length} tools):`);
    for (const [name, data] of Object.entries(tools)) {
      const paramStr = data.params ? `: ${data.params}` : '';
      lines.push(`  [${name}${paramStr}]`);
      lines.push(`    → ${data.desc}`);
    }
  }

  lines.push('');
  lines.push('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  lines.push('Use the exact [tool_name: param=value] syntax shown above.');

  return lines.join('\n');
}

function listAllCategories() {
  const cats = Object.entries(REGISTRY).map(([name, data]) =>
    `  ${name}: ${Object.keys(data.tools).length} tools`
  );
  return [
    '📚 TOOL REGISTRY — All Categories:',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    ...cats,
    '',
    'Usage: [search_tools: query=CATEGORY_OR_KEYWORD]',
    'Examples:',
    '  [search_tools: query=roles]',
    '  [search_tools: query=ban]',
    '  [search_tools: query=schedule message]'
  ].join('\n');
}

module.exports = { searchTools, REGISTRY };
