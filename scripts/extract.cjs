const fs = require('fs');

const content = fs.readFileSync('server/routes/ai-agent.routes.ts', 'utf8');

const repositoriesCode = `import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';

const BASE_PATH = process.cwd();

export interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}

export class FileRepository {
  public jsonFile(guildId: string, relPath: string, data?: any): ToolResponse {
    const fullPath = join(BASE_PATH, relPath);
    if (data !== undefined) {
      let all: Record<string, any> = {};
      if (existsSync(fullPath)) {
        try { all = JSON.parse(readFileSync(fullPath, "utf-8")); } catch {}
      }
      all[guildId] = data;
      writeFileSync(fullPath, JSON.stringify(all, null, 2));
      return { success: true, data };
    }
    if (!existsSync(fullPath)) return { success: true, data: null };
    try {
      const all = JSON.parse(readFileSync(fullPath, "utf-8"));
      return { success: true, data: all[guildId] || null };
    } catch { return { success: true, data: null }; }
  }

  public jsonFileGlobal(relPath: string, data?: any): ToolResponse {
    const fullPath = join(BASE_PATH, relPath);
    if (data !== undefined) {
      writeFileSync(fullPath, JSON.stringify(data, null, 2));
      return { success: true, data };
    }
    if (!existsSync(fullPath)) return { success: true, data: null };
    try { return { success: true, data: JSON.parse(readFileSync(fullPath, "utf-8")) }; }
    catch { return { success: true, data: null }; }
  }
}

export const fileRepository = new FileRepository();
`;

fs.writeFileSync('server/repositories/file.repository.ts', repositoriesCode);

const discordApiServiceCode = `const DISCORD_API_URL = "https://discord.com/api/v10";

export class DiscordApiService {
  public async getChannels(guildId: string) {
    const res = await fetch(\`\${DISCORD_API_URL}/guilds/\${guildId}/channels\`, {
      headers: { Authorization: \`Bot \${process.env.DISCORD_BOT_TOKEN}\` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch channels" };
    const channels = await res.json();
    return { success: true, data: channels.map((c: any) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })) };
  }

  public async getRoles(guildId: string) {
    const res = await fetch(\`\${DISCORD_API_URL}/guilds/\${guildId}/roles\`, {
      headers: { Authorization: \`Bot \${process.env.DISCORD_BOT_TOKEN}\` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch roles" };
    const roles = await res.json();
    return { success: true, data: roles.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position })) };
  }

  public async getEmojis(guildId: string) {
    const res = await fetch(\`\${DISCORD_API_URL}/guilds/\${guildId}/emojis\`, {
      headers: { Authorization: \`Bot \${process.env.DISCORD_BOT_TOKEN}\` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch emojis" };
    const emojis = await res.json();
    return { success: true, data: emojis.map((e: any) => ({ id: e.id, name: e.name, animated: e.animated })) };
  }

  public async getMembers(guildId: string) {
    const res = await fetch(\`\${DISCORD_API_URL}/guilds/\${guildId}/members?limit=1000\`, {
      headers: { Authorization: \`Bot \${process.env.DISCORD_BOT_TOKEN}\` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch members" };
    const members = await res.json();
    return { success: true, data: members.map((m: any) => ({ id: m.user.id, name: m.user.username, roles: m.roles })) };
  }

  public async getMe(discordToken: string) {
    try {
      const res = await fetch(\`\${DISCORD_API_URL}/users/@me\`, {
        headers: { Authorization: \`Bearer \${discordToken}\` },
      });
      if (!res.ok) return { success: true, data: null };
      const user = await res.json();
      return {
        success: true,
        data: {
          id: user.id, username: user.username, global_name: user.global_name,
          avatar: user.avatar ? \`https://cdn.discordapp.com/avatars/\${user.id}/\${user.avatar}.\${user.avatar.startsWith("a_") ? "gif" : "png"}\` : null,
          discriminator: user.discriminator,
        },
      };
    } catch { return { success: true, data: null }; }
  }
}

export const discordApiService = new DiscordApiService();
`;

fs.writeFileSync('server/services/discord-api.service.ts', discordApiServiceCode);

let aiToolsCode = content.substring(
  content.indexOf('// ── Rich reply renderer ──'),
  content.indexOf('export function registerAiAgentRoutes')
);

// We need to inject imports at the top
aiToolsCode = `import crypto from "crypto";
import { getEnv } from "../../shared/config/env.js";
import { fetchUserGuilds } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";
import { mergeTempVoiceConfig } from "../../shared/config/temp-voice-defaults.js";
import { normalizeTask as normalizeSchedulerTask } from "../../shared/config/scheduler-defaults.js";
import { fileRepository, ToolResponse } from "../repositories/file.repository.js";
import { discordApiService } from "./discord-api.service.js";

const DISCORD_API_URL = "https://discord.com/api/v10";

function jsonFile(guildId: string, relPath: string, data?: any) {
  return fileRepository.jsonFile(guildId, relPath, data);
}

function jsonFileGlobal(relPath: string, data?: any) {
  return fileRepository.jsonFileGlobal(relPath, data);
}

async function saveNotificationsPlatform(guildId: string, platform: string, data: any): Promise<ToolResponse> {
  try {
    const existing = await repos.streamingSubscriptionRepo.getByGuildId(guildId) as Array<Record<string, unknown>>;
    const platformExisting = existing.filter((s) => s.platform === platform);
    for (const item of platformExisting) {
      if (item.id) await repos.streamingSubscriptionRepo.remove(item.id as string);
    }
    const list = Array.isArray(data) ? data : [];
    for (const item of list) {
      const id = item.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      await repos.streamingSubscriptionRepo.save({
        ...item,
        id,
        guildId,
        platform,
      });
    }
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

` + aiToolsCode;

aiToolsCode = aiToolsCode.replace('  get_channels: async (_d: string, guildId: string) => {\n    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {\n      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },\n    });\n    if (!res.ok) return { success: false, error: "Failed to fetch channels" };\n    const channels = await res.json();\n    return { success: true, data: channels.map((c: any) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })) };\n  },', '  get_channels: async (_d: string, guildId: string) => discordApiService.getChannels(guildId),');

aiToolsCode = aiToolsCode.replace('  get_roles: async (_d: string, guildId: string) => {\n    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {\n      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },\n    });\n    if (!res.ok) return { success: false, error: "Failed to fetch roles" };\n    const roles = await res.json();\n    return { success: true, data: roles.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position })) };\n  },', '  get_roles: async (_d: string, guildId: string) => discordApiService.getRoles(guildId),');

aiToolsCode = aiToolsCode.replace('  get_emojis: async (_d: string, guildId: string) => {\n    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {\n      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },\n    });\n    if (!res.ok) return { success: false, error: "Failed to fetch emojis" };\n    const emojis = await res.json();\n    return { success: true, data: emojis.map((e: any) => ({ id: e.id, name: e.name, animated: e.animated })) };\n  },', '  get_emojis: async (_d: string, guildId: string) => discordApiService.getEmojis(guildId),');

aiToolsCode = aiToolsCode.replace('  get_members: async (_d: string, guildId: string) => {\n    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {\n      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },\n    });\n    if (!res.ok) return { success: false, error: "Failed to fetch members" };\n    const members = await res.json();\n    return { success: true, data: members.map((m: any) => ({ id: m.user.id, name: m.user.username, roles: m.roles })) };\n  },', '  get_members: async (_d: string, guildId: string) => discordApiService.getMembers(guildId),');

aiToolsCode = aiToolsCode.replace(/  get_me: async \(_d: string, _g: string\) => {[^}]+} catch { return { success: true, data: null }; }\n  },/, '  get_me: async (_d: string, _g: string) => discordApiService.getMe(_d),');


aiToolsCode += `\nexport { ALL_TOOLS, TOOL_NAMES, makeToolsDef, buildSystemPrompt, renderReply };\n`;
// We also need to export _cachedChannels etc or allow AiAgentService to override them.
// Let's modify renderReply to accept caches.

aiToolsCode = aiToolsCode.replace('let _cachedChannels:', 'export let _cachedChannels:');
aiToolsCode = aiToolsCode.replace('let _cachedRoles:', 'export let _cachedRoles:');
aiToolsCode = aiToolsCode.replace('let _cachedEmojis:', 'export let _cachedEmojis:');

aiToolsCode = aiToolsCode.replace('function renderReply(reply: string): string', 'function renderReply(reply: string, _cachedChannels: any[] = [], _cachedRoles: any[] = [], _cachedEmojis: any[] = []): string');
aiToolsCode = aiToolsCode.replace('for (const ch of _cachedChannels)', 'for (const ch of _cachedChannels)');

fs.writeFileSync('server/services/ai-tools.service.ts', aiToolsCode);
console.log("Services written!");
