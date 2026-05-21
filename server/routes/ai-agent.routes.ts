import type { Express, Request, Response } from "express";
import { getEnv } from "../../shared/config/env.js";
import { getDiscordToken, getSessionUser } from "../lib/auth.js";
import { getSettings, getUsageData, saveSettings } from "../lib/getjson.js";
import { getProtectionSettings, saveProtectionSettings } from "../lib/protection.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}

const ALL_TOOLS: Record<string, (...args: any[]) => Promise<ToolResponse>> = {
  get_guilds: async (discordToken: string) => {
    const res = await fetch(`${DISCORD_API_URL}/users/@me/guilds`, {
      headers: { Authorization: `Bearer ${discordToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch guilds" };
    const guilds = await res.json();
    return { success: true, data: guilds.map((g: any) => ({ id: g.id, name: g.name, icon: g.icon, owner: g.owner, permissions: g.permissions })) };
  },

  get_guild_channels: async (_discordToken: string, guildId: string) => {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch channels" };
    const channels = await res.json();
    return { success: true, data: channels.map((c: any) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })) };
  },

  get_guild_roles: async (_discordToken: string, guildId: string) => {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch roles" };
    const roles = await res.json();
    return { success: true, data: roles.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position })) };
  },

  get_guild_emojis: async (_discordToken: string, guildId: string) => {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch emojis" };
    const emojis = await res.json();
    return { success: true, data: emojis.map((e: any) => ({ id: e.id, name: e.name, animated: e.animated, requireColons: e.require_colons })) };
  },

  get_guild_members: async (_discordToken: string, guildId: string) => {
    const botToken = process.env.DISCORD_BOT_TOKEN;
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
      headers: { Authorization: `Bot ${botToken}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch members" };
    const members = await res.json();
    return { success: true, data: members.map((m: any) => ({ id: m.user.id, name: m.user.username, roles: m.roles })) };
  },

  get_ticket_settings: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/ActionTools/ticket-store.json");
      if (!fs.existsSync(filePath)) return { success: true, data: [] };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || [] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_welcome_settings: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/welcome.json");
      if (!fs.existsSync(filePath)) return { success: true, data: null };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_level_settings: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/setup-level.json");
      if (!fs.existsSync(filePath)) return { success: true, data: null };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_autorole_settings: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/autorole.json");
      if (!fs.existsSync(filePath)) return { success: true, data: null };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_protection_settings: async (_discordToken: string, guildId: string) => {
    try {
      const data = await getProtectionSettings();
      const guildData = data[guildId];
      return { success: true, data: guildData || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_bot_profile: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/botprofile.json");
      if (!fs.existsSync(filePath)) return { success: true, data: null };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_character_ai: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/charactereai.json");
      if (!fs.existsSync(filePath)) return { success: true, data: null };
      const raw = fs.readFileSync(filePath, "utf-8");
      const all = JSON.parse(raw);
      return { success: true, data: all[guildId] || null };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_usage: async (_discordToken: string, guildId: string) => {
    try {
      const data = await getUsageData(guildId);
      return { success: true, data };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  get_notifications: async (_discordToken: string, guildId: string) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const notifDir = p.default.join(process.cwd(), "discord_bot/notifications");
      if (!fs.existsSync(notifDir)) return { success: true, data: {} };
      const result: Record<string, any> = {};
      for (const file of fs.readdirSync(notifDir)) {
        if (file.endsWith(".json")) {
          const platform = file.replace(".json", "");
          const raw = fs.readFileSync(p.default.join(notifDir, file), "utf-8");
          const all = JSON.parse(raw);
          result[platform] = all[guildId] || [];
        }
      }
      return { success: true, data: result };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_ticket_settings: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/ActionTools/ticket-store.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = Array.isArray(data) ? data : [data];
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_welcome_settings: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/welcome.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = data;
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_level_settings: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/setup-level.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = data;
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_autorole_settings: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/autorole.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = data;
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_protection_settings: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const all = await getProtectionSettings();
      all[guildId] = data;
      await saveProtectionSettings(all);
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_bot_profile: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/botprofile.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = data;
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  update_character_ai: async (_discordToken: string, guildId: string, data: any) => {
    try {
      const fs = await import("fs");
      const p = await import("path");
      const filePath = p.default.join(process.cwd(), "discord_bot/charactereai.json");
      let all: Record<string, any> = {};
      if (fs.existsSync(filePath)) {
        all = JSON.parse(fs.readFileSync(filePath, "utf-8"));
      }
      all[guildId] = data;
      fs.writeFileSync(filePath, JSON.stringify(all, null, 2));
      return { success: true, data: all[guildId] };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
};

function buildSystemPrompt(): string {
  return `You are an AI dashboard assistant with full access to a Discord server management dashboard. You can navigate, read settings, update configurations, and help manage servers.

AVAILABLE DASHBOARD SECTIONS AND WHAT THEY DO:

1. **Dashboard / Overview** - Main dashboard with server stats, member count, activity overview
2. **Server Setup** - Initial server configuration wizard
3. **Protection** - Anti-spam, anti-link, anti-swear, anti-raid, anti-bot, anti-mass-mention, anti-channel-create/delete, anti-role-delete, anti-NSFW. Each rule has action (delete/warn/timeout/kick/ban) and limits. Has whitelist, auto-restore, and log channel.
4. **Welcome** - Welcome/goodbye messages (text or embed), boost thank-you, welcome image with custom positioning. Settings: channel, message type, content, embed config, image config.
5. **Tickets** - Ticket panel system with 6-step wizard: appearance (name, message type, embed, buttons/dropdown), options (ticket types with emoji, colors, categories, roles, modal questions), permissions (claim roles, mention roles), points (points per claim, rank rewards), features (transcripts, member controls, admin alerts, auto-close, feedback, rating), destination (target channel, log channel, welcome embed, ticket buttons).
6. **Levels / XP** - XP system for text/voice/reactions with custom min/max/cooldown, reward roles with thresholds, level-up messages (text/embed, per-type channel), exclusions (roles/channels), multipliers (role/channel multipliers).
7. **Auto Role** - Auto-roles for humans and bots, restore roles on rejoin, invite-based roles (create invite rules with code + label + roles).
8. **Notifications** - Track YouTube, Twitch, Kick, TikTok streamers/channels. Each platform has search + add/update/remove.
9. **Bot Profile** - Bot nickname, avatar, banner per guild.
10. **Character AI** - AI character settings: name, personality, custom prompt, chat model, image model, features, channels.
11. **Custom Actions** - Custom action panels with triggers and responses.
12. **Rollback** - Create/restore/delete server backups (roles, channels, emojis).
13. **Usage** - Server usage analytics: daily/monthly/yearly actions, chart data.
14. **Settings** - User preferences and dashboard settings.

AVAILABLE TOOLS (functions you can call):
- get_guilds() - List all servers I manage
- get_guild_channels(guildId) - Get channels in a server
- get_guild_roles(guildId) - Get roles in a server
- get_guild_emojis(guildId) - Get emojis in a server
- get_guild_members(guildId) - Get members in a server
- get_ticket_settings(guildId) - Read ticket config
- get_welcome_settings(guildId) - Read welcome config
- get_level_settings(guildId) - Read level/XP config
- get_autorole_settings(guildId) - Read auto-role config
- get_protection_settings(guildId) - Read protection config
- get_bot_profile(guildId) - Read bot profile
- get_character_ai(guildId) - Read character AI config
- get_usage(guildId) - Read usage stats
- get_notifications(guildId) - Read all notification configs
- update_ticket_settings(guildId, data) - Save ticket config
- update_welcome_settings(guildId, data) - Save welcome config
- update_level_settings(guildId, data) - Save level config
- update_autorole_settings(guildId, data) - Save auto-role config
- update_protection_settings(guildId, data) - Save protection config
- update_bot_profile(guildId, data) - Save bot profile
- update_character_ai(guildId, data) - Save character AI config

You can also navigate the dashboard by including "action": {"type": "navigate", "path": "/dashboard/:guildId/section"} in your response.

IMPORTANT:
- Always call the appropriate tools to read settings before making changes
- Confirm with the user before making destructive changes
- When updating settings, preserve existing fields and only modify what the user asks
- For ticket setup, use update_ticket_settings with the full panel configuration
- You can set emojis, colors, roles, channels by their names/IDs
- Provide clear explanations of what you're doing`;
}

const TOOL_NAMES = [
  ["get_guilds", "List all servers the user manages", "{}"],
  ["get_guild_channels", "Get all channels in a server", "{guildId:'string'}"],
  ["get_guild_roles", "Get all roles in a server", "{guildId:'string'}"],
  ["get_guild_emojis", "Get all emojis in a server", "{guildId:'string'}"],
  ["get_guild_members", "Get members in a server (up to 1000)", "{guildId:'string'}"],
  ["get_ticket_settings", "Read ticket panel configuration", "{guildId:'string'}"],
  ["get_welcome_settings", "Read welcome/goodbye/boost/image configuration", "{guildId:'string'}"],
  ["get_level_settings", "Read level/XP system configuration", "{guildId:'string'}"],
  ["get_autorole_settings", "Read auto-role configuration", "{guildId:'string'}"],
  ["get_protection_settings", "Read protection/anti-rule configuration", "{guildId:'string'}"],
  ["get_bot_profile", "Read bot profile (nickname, avatar, banner)", "{guildId:'string'}"],
  ["get_character_ai", "Read character AI configuration", "{guildId:'string'}"],
  ["get_usage", "Get server usage statistics", "{guildId:'string'}"],
  ["get_notifications", "Get all notification configs (YT, Twitch, Kick, TikTok)", "{guildId:'string'}"],
  ["update_ticket_settings", "Update ticket panel configuration", "{guildId:'string',data:'object'}"],
  ["update_welcome_settings", "Update welcome/goodbye/boost/image config", "{guildId:'string',data:'object'}"],
  ["update_level_settings", "Update level/XP system configuration", "{guildId:'string',data:'object'}"],
  ["update_autorole_settings", "Update auto-role configuration", "{guildId:'string',data:'object'}"],
  ["update_protection_settings", "Update protection/anti-rule configuration", "{guildId:'string',data:'object'}"],
  ["update_bot_profile", "Update bot profile (nickname, avatar, banner)", "{guildId:'string',data:'object'}"],
  ["update_character_ai", "Update character AI configuration", "{guildId:'string',data:'object'}"],
];

function stripThinkTags(text: string): string {
  return text.replace(/```[\s\S]*?```/g, "").replace(/\\boxed\{[\s\S]*?\}/g, "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

function parseRichContent(text: string): { type: string; data: any }[] {
  const blocks: { type: string; data: any }[] = [];
  if (!text) return blocks;

  // Parse server lists
  const serverMatch = text.match(/\[servers:([\s\S]*?)\]/);
  if (serverMatch) {
    try { blocks.push({ type: "guild_list", data: JSON.parse(serverMatch[1]) }); } catch {}
  }

  // Parse channel lists
  const channelMatch = text.match(/\[channels:([\s\S]*?)\]/);
  if (channelMatch) {
    try { blocks.push({ type: "channel_list", data: JSON.parse(channelMatch[1]) }); } catch {}
  }

  // Parse role lists
  const roleMatch = text.match(/\[roles:([\s\S]*?)\]/);
  if (roleMatch) {
    try { blocks.push({ type: "role_list", data: JSON.parse(roleMatch[1]) }); } catch {}
  }

  // Parse emoji lists
  const emojiMatch = text.match(/\[emojis:([\s\S]*?)\]/);
  if (emojiMatch) {
    try { blocks.push({ type: "emoji_list", data: JSON.parse(emojiMatch[1]) }); } catch {}
  }

  return blocks;
}

function getGuildIcon(guild: any): string | null {
  if (guild.icon) return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${guild.icon.startsWith("a_") ? "gif" : "png"}`;
  return null;
}

async function* streamAIResponse(discordToken: string, guildId: string, message: string, history: any[], apiKey: string, baseUrl: string, model: string): AsyncGenerator<any> {
  const messages = [
    { role: "system", content: buildSystemPrompt() },
    ...history,
    { role: "user", content: message },
  ];

  const tools = TOOL_NAMES.map(([name, desc]) => {
    const withGuild = !name.startsWith("get_guilds");
    const withData = name.startsWith("update_");
    const props: Record<string, any> = {};
    if (withGuild) props.guildId = { type: "string" };
    if (withData) props.data = { type: "object", description: "The configuration data to save" };
    return {
      type: "function",
      ["function"]: {
        name,
        description: desc,
        parameters: {
          type: "object",
          properties: props,
          required: withGuild ? ["guildId"] as string[] : [],
        },
      },
    };
  });

  yield { type: "step", content: "Analyzing your request..." };

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: "auto",
      max_tokens: 4096,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    yield { type: "error", content: `AI API error: ${response.status}` };
    return;
  }

  const aiResponse = await response.json();
  const choice = aiResponse.choices?.[0];
  if (!choice) {
    yield { type: "error", content: "No AI response" };
    return;
  }

  let reply = choice.message?.content || "";
  let actions: any[] = [];
  const toolCalls = choice.message?.tool_calls || [];
  const toolResults: any[] = [];

  for (const call of toolCalls) {
    const fnName = call.function.name;
    let args: any = {};
    try { args = JSON.parse(call.function.arguments); } catch {}

    const toolFn = ALL_TOOLS[fnName];
    if (toolFn) {
      // Emit step event before calling tool
      const stepName = fnName.replace(/_/g, " ");
      yield { type: "step", content: `🔄 ${stepName}...` };

      const result = await toolFn(discordToken, args.guildId || guildId, args.data);
      toolResults.push({
        tool_call_id: call.id,
        role: "tool",
        name: fnName,
        content: JSON.stringify(result),
      });

      // Emit rich data if tool returned it
      if (result.success && result.data) {
        if (fnName === "get_guilds") {
          yield { type: "rich", block: { type: "guild_list", data: result.data } };
        } else if (fnName === "get_guild_channels") {
          yield { type: "rich", block: { type: "channel_list", data: result.data } };
        } else if (fnName === "get_guild_roles") {
          yield { type: "rich", block: { type: "role_list", data: result.data } };
        } else if (fnName === "get_guild_emojis") {
          yield { type: "rich", block: { type: "emoji_list", data: result.data } };
        }
      }

      if (result.success && args.action?.type === "navigate") {
        actions.push(args.action);
      }
    }
  }

  if (toolCalls.length > 0) {
    yield { type: "step", content: "📝 Generating summary..." };

    const followUpMessages = [
      ...messages,
      choice.message,
      ...toolResults,
      { role: "user", content: "Based on the tool results, provide a clear summary of what was done or found." },
    ];

    const followUpRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: followUpMessages,
        max_tokens: 2048,
        temperature: 0.5,
        stream: true,
      }),
    });

    if (followUpRes.ok && followUpRes.body) {
      const reader = followUpRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta?.content;
              if (delta) {
                reply += delta;
                yield { type: "token", content: delta };
              }
            } catch {}
          }
        }
      }
    } else if (followUpRes.ok) {
      const followUpData = await followUpRes.json();
      const fullContent = followUpData.choices?.[0]?.message?.content || "";
      reply = fullContent;
      yield { type: "token", content: fullContent };
    }
  }

  yield { type: "step", content: "✅ Done" };

  // Parse rich blocks from reply
  const richBlocks = parseRichContent(reply);
  for (const block of richBlocks) {
    yield { type: "rich", block };
  }

  // Clean reply for display
  const cleanReply = stripThinkTags(reply).trim();

  // Parse navigation actions
  const navMatch = reply.match(/\[action: navigate to (\/[^\]]+)\]/i);
  if (navMatch) {
    actions.push({ type: "navigate", path: navMatch[1] });
  }

  yield { type: "summary", content: cleanReply };
  if (actions.length > 0) {
    yield { type: "actions", actions };
  }
  yield { type: "done" };
}

export function registerAiAgentRoutes(app: Express) {
  app.post("/api/ai/agent", async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });

    const token = authHeader.split(" ")[1];
    const user = getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const discordToken = getDiscordToken(token);
    if (!discordToken) return res.status(401).json({ error: "No Discord token" });

    const { message, guildId, history = [], stream } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message is required" });

    const env = getEnv();
    const apiKey = env.AI_API_KEY || env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "AI API key not configured" });

    // If streaming requested, use SSE
    if (stream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });

      try {
        const gen = streamAIResponse(discordToken, guildId, message, history, apiKey, env.AI_BASE_URL, env.AI_MODEL);
        for await (const event of gen) {
          res.write(`data: ${JSON.stringify(event)}\n\n`);
        }
      } catch (error: any) {
        res.write(`data: ${JSON.stringify({ type: "error", content: error.message })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
      return;
    }

    // Non-streaming path (existing behavior)
    try {
      const messages = [
        { role: "system", content: buildSystemPrompt() },
        ...history,
        { role: "user", content: message },
      ];

      const tools = TOOL_NAMES.map(([name, desc]) => {
        const withGuild = !name.startsWith("get_guilds");
        const withData = name.startsWith("update_");
        const props: Record<string, any> = {};
        if (withGuild) props.guildId = { type: "string" };
        if (withData) props.data = { type: "object", description: "The configuration data to save" };
        return {
          type: "function",
          ["function"]: {
            name,
            description: desc,
            parameters: {
              type: "object",
              properties: props,
              required: withGuild ? ["guildId"] as string[] : [],
            },
          },
        };
      });

      const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          messages,
          tools: tools.length > 0 ? tools : undefined,
          tool_choice: "auto",
          max_tokens: 4096,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        return res.status(502).json({ error: `AI API error: ${response.status} ${errText}` });
      }

      const aiResponse = await response.json();
      const choice = aiResponse.choices?.[0];
      if (!choice) return res.status(502).json({ error: "No AI response" });

      let reply = choice.message?.content || "";
      let actions: any[] = [];
      const toolCalls = choice.message?.tool_calls || [];
      const toolResults: any[] = [];

      for (const call of toolCalls) {
        const fnName = call.function.name;
        let args: any = {};
        try { args = JSON.parse(call.function.arguments); } catch {}

        const toolFn = ALL_TOOLS[fnName];
        if (toolFn) {
          const result = await toolFn(discordToken, args.guildId || guildId, args.data);
          toolResults.push({
            tool_call_id: call.id,
            role: "tool",
            name: fnName,
            content: JSON.stringify(result),
          });
          if (result.success && args.action?.type === "navigate") actions.push(args.action);
        }
      }

      if (toolCalls.length > 0) {
        const followUpMessages = [
          ...messages,
          choice.message,
          ...toolResults,
          { role: "user", content: "Based on the tool results, provide a clear summary of what was done or found." },
        ];

        const followUpRes = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: env.AI_MODEL,
            messages: followUpMessages,
            max_tokens: 2048,
            temperature: 0.5,
          }),
        });

        if (followUpRes.ok) {
          const followUpData = await followUpRes.json();
          reply = followUpData.choices?.[0]?.message?.content || reply;
        }
      }

      const navMatch = reply.match(/\[action: navigate to (\/[^\]]+)\]/i);
      if (navMatch) actions.push({ type: "navigate", path: navMatch[1] });

      res.json({ reply, actions });
    } catch (error: any) {
      console.error("AI Agent error:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // GET endpoint for available models
  app.get("/api/ai/models", (_req: Request, res: Response) => {
    const env = getEnv();
    res.json({
      models: [
        { id: env.AI_MODEL, name: "GPT-5.4 Nano", provider: "KTAI" },
      ],
      defaultModel: env.AI_MODEL,
    });
  });
}
