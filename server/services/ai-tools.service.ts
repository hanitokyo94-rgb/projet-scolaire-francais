import crypto from "crypto";
import { getEnv } from "../../shared/config/env.js";
import { fetchUserGuilds } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";
import { mergeTempVoiceConfig } from "../../shared/config/temp-voice-defaults.js";
import { normalizeTask as normalizeSchedulerTask } from "../../shared/config/scheduler-defaults.js";
import { fileRepository, ToolResponse } from "../repositories/file.repository.js";
import { discordApiService } from "./discord-api.service.js";
import { dashboardPermissionsRepo } from "../db/postgres/repos/pg-dashboard-permissions.repo.js";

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

// ── Rich reply renderer ──
export let _cachedChannels: { id: string; name: string; type: number }[] = [];
export let _cachedRoles: { id: string; name: string; color: number }[] = [];
export let _cachedEmojis: { id: string; name: string; animated: boolean }[] = [];

function renderReply(reply: string, _cachedChannels: any[] = [], _cachedRoles: any[] = [], _cachedEmojis: any[] = []): string {
  let text = reply;
  // Convert Discord mention syntax → readable names (web chat)
  for (const ch of _cachedChannels) {
    text = text.replaceAll(`<#${ch.id}>`, `#${ch.name}`);
    text = text.replaceAll(`#${ch.id}`, `#${ch.name}`);
    text = text.replaceAll(`قناة ${ch.id}`, `#${ch.name}`);
    text = text.replaceAll(`channel ${ch.id}`, `#${ch.name}`);
  }
  for (const r of _cachedRoles) {
    text = text.replaceAll(`<@&${r.id}>`, `@${r.name}`);
    text = text.replaceAll(`@${r.id}`, `@${r.name}`);
    text = text.replaceAll(`&${r.id}`, `@${r.name}`);
    text = text.replaceAll(`رتبة ${r.id}`, `@${r.name}`);
    text = text.replaceAll(`role ${r.id}`, `@${r.name}`);
  }
  for (const e of _cachedEmojis) {
    const fmt = `:${e.name}:`;
    text = text.replaceAll(`<:${e.name}:${e.id}>`, fmt);
    text = text.replaceAll(`<a:${e.name}:${e.id}>`, fmt);
    text = text.replaceAll(`emoji ${e.id}`, fmt);
    text = text.replaceAll(`ايموجي ${e.id}`, fmt);
    text = text.replaceAll(`e:${e.id}`, fmt);
  }
  return text;
}

const ALL_TOOLS: Record<string, (...args: any[]) => ToolResponse | Promise<ToolResponse>> = {
  // ── Discord API ──
  get_guilds: async (discordToken: string) => {
    try {
      const guilds = await fetchUserGuilds(discordToken);
      const ADMIN = BigInt(0x8);
      const filtered = guilds.filter((g: any) => g.owner || (BigInt(g.permissions) & ADMIN) === ADMIN);
      return { success: true, data: filtered.map((g: any) => ({ id: g.id, name: g.name, icon: g.icon, owner: g.owner })) };
    } catch {
      return { success: false, error: "Failed to fetch guilds" };
    }
  },

  get_channels: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/channels`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch channels" };
    const channels = await res.json();
    return { success: true, data: channels.map((c: any) => ({ id: c.id, name: c.name, type: c.type, parentId: c.parent_id })) };
  },

  get_roles: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/roles`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch roles" };
    const roles = await res.json();
    return { success: true, data: roles.map((r: any) => ({ id: r.id, name: r.name, color: r.color, position: r.position })) };
  },

  get_emojis: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/emojis`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch emojis" };
    const emojis = await res.json();
    return { success: true, data: emojis.map((e: any) => ({ id: e.id, name: e.name, animated: e.animated })) };
  },

  get_members: async (_d: string, guildId: string) => {
    const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members?limit=1000`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
    });
    if (!res.ok) return { success: false, error: "Failed to fetch members" };
    const members = await res.json();
    return { success: true, data: members.map((m: any) => ({ id: m.user.id, name: m.user.username, roles: m.roles })) };
  },

  search_members: async (_d: string, guildId: string, data: any) => {
    try {
      const q = typeof data === "string" ? data : data?.query || data?.name || data?.userId || "";
      const limit = typeof data === "object" && data?.limit ? Math.min(Number(data.limit) || 10, 50) : 10;
      const cleanQ = String(q).trim().replace(/^<@!?(\d+)>$/, "$1");

      if (/^\d{17,20}$/.test(cleanQ)) {
        const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/${cleanQ}`, {
          headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
        });
        if (res.ok) {
          const m = await res.json();
          return {
            success: true,
            data: [{
              id: m.user.id,
              username: m.user.username,
              global_name: m.user.global_name,
              nick: m.nick || null,
              roles: m.roles,
            }],
          };
        }
      }

      const res = await fetch(`${DISCORD_API_URL}/guilds/${guildId}/members/search?query=${encodeURIComponent(cleanQ)}&limit=${limit}`, {
        headers: { Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}` },
      });
      if (!res.ok) return { success: false, error: "Failed to search members" };
      const members = await res.json();
      return {
        success: true,
        data: members.map((m: any) => ({
          id: m.user.id,
          username: m.user.username,
          global_name: m.user.global_name,
          nick: m.nick || null,
          roles: m.roles,
        })),
      };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  // ── Read ──
  get_settings: async (_d: string, g: string) => ({ success: true, data: await repos.guildSettingsRepo.getByGuildId(g) }),
  get_welcome: async (_d: string, g: string) => ({ success: true, data: await repos.welcomeRepo.getByGuildId(g) }),
  get_tickets: async (_d: string, g: string) => {
    try {
      const guildTickets = await repos.ticketRepo.getByGuildId(g);
      // Exclude the bot's runtime guild-state row (activeTickets/staffPoints)
      // — the agent must only see real panel configs.
      const configs = Object.entries(guildTickets)
        .filter(([k, v]: [string, any]) => {
          if (!v || typeof v !== "object") return false;
          const isGuildState = k === g && Boolean(v.activeTickets || v.staffPoints || v.lastClosedTickets ||
            v.configs || v.config || v.idleConfig);
          return !isGuildState;
        })
        .map(([, v]: [string, any]) => ({ ...v }));
      return { success: true, data: { configs, _meta: { activeTickets: {}, staffPoints: {}, lastClosedTickets: [] } } };
    } catch { return { success: true, data: null }; }
  },
  get_levels: async (_d: string, g: string) => {
    const settings = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
    return { success: true, data: settings?.levelSetup ?? null };
  },
  get_autorole: async (_d: string, g: string) => ({ success: true, data: await repos.autoroleRepo.getByGuildId(g) }),
  get_protection: async (_d: string, g: string) => ({ success: true, data: await repos.protectionRepo.getByGuildId(g) }),
  get_botprofile: (_d: string, g: string) => jsonFile(g, "discord_bot/botprofile.json"),
  get_characterai: async (_d: string, g: string) => ({ success: true, data: await repos.characterPersonaRepo.getById(g) }),
  get_notifications: async (_d: string, g: string) => {
    try {
      const all = await repos.streamingSubscriptionRepo.getByGuildId(g) as Array<Record<string, unknown>>;
      const result: Record<string, any[]> = { youtube: [], twitch: [], tiktok: [], kick: [] };
      for (const item of all) {
        const platform = String(item.platform).toLowerCase();
        if (result[platform]) result[platform].push(item);
      }
      return { success: true, data: result };
    } catch {
      return { success: true, data: { youtube: [], twitch: [], tiktok: [], kick: [] } };
    }
  },
  get_giveaway: (_d: string, g: string) => jsonFile(g, "discord_bot/data/giveaway.json"),
  get_warns: async (_d: string, g: string) => ({ success: true, data: await repos.warnRepo.getByGuildId(g) }),
  get_invites: async (_d: string, g: string) => {
    try {
      const overview = await repos.invitesRepo.getOverview(g);
      const leaderboard = await repos.invitesRepo.getLeaderboard(g, 10);
      return { success: true, data: { overview, topInviters: leaderboard } };
    } catch {
      return jsonFile(g, "discord_bot/data/invites.json");
    }
  },
  get_invite_tracker_settings: async (_d: string, g: string) => {
    try {
      const settings = await repos.invitesRepo.getSettings(g);
      return { success: true, data: settings };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_invite_tracker_settings: async (_d: string, g: string, data: any) => {
    try {
      const settings = await repos.invitesRepo.saveSettings(g, data);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "INVITES_UPDATE", guildId: g });
      return { success: true, data: settings };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_invite_welcome_config: async (_d: string, g: string, data: any) => {
    try {
      const settings = await repos.invitesRepo.saveSettings(g, {
        welcomeEnabled: data?.enabled !== undefined ? data.enabled : undefined,
        welcomeChannelId: data?.channel_id ?? data?.channelId,
        welcomeMessageType: data?.message_type ?? data?.messageType,
        welcomeContentJson: data?.content_json ?? data?.contentJson,
      });
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "INVITES_UPDATE", guildId: g });
      return { success: true, data: settings };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_member_invites: async (_d: string, g: string, data: any) => {
    try {
      const userId = typeof data === "string" ? data : (data?.userId || data?.user);
      if (!userId) return { success: false, error: "userId is required" };
      const points = await repos.invitesRepo.getPoints(g, userId);
      return { success: true, data: points };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  manage_member_invites: async (_d: string, g: string, data: any) => {
    try {
      const userId = data?.userId || data?.user;
      if (!userId) return { success: false, error: "userId is required" };
      if (data.action === "reset") {
        const points = await repos.invitesRepo.resetPoints(g, userId);
        return { success: true, data: points };
      }
      const bonus = parseInt(data.bonus ?? data.amount ?? 0, 10);
      const points = await repos.invitesRepo.adjustPoints(g, userId, { bonus });
      return { success: true, data: points };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_invite_leaderboard: async (_d: string, g: string, data?: any) => {
    try {
      const limit = Math.min(Math.max(parseInt(data?.limit || 10, 10), 1), 50);
      const leaderboard = await repos.invitesRepo.getLeaderboard(g, limit);
      return { success: true, data: leaderboard };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_playlists: (_d: string, g: string) => jsonFile(g, "discord_bot/data/playlists.json"),
  owner_get_subs: async (_d: string, _g: string) => {
    const all = await repos.subscriptionRepo.getAll();
    return { success: true, data: all };
  },
  owner_get_codes: async (_d: string, _g: string) => {
    const all = await repos.redeemCodeRepo.getAll();
    return { success: true, data: { codes: all } };
  },
  get_custom_actions: async (_d: string, g: string) => {
    try {
      const actions = await repos.customActionRepo.getByGuildId(g) as Array<Record<string, unknown>>;
      const panels = (actions || []).map((a) => {
        const config = (a.config ?? a) as Record<string, unknown>;
        return { id: a.id ?? config.id, name: a.name || config.name, config };
      });
      return { success: true, data: { panels } };
    } catch {
      return { success: true, data: { panels: [] } };
    }
  },
  get_role_backup: (_d: string, g: string) => jsonFile(g, "discord_bot/data/role_backup.json"),
  get_me: async (_d: string, _g: string) => {
    try {
      const res = await fetch(`${DISCORD_API_URL}/users/@me`, {
        headers: { Authorization: `Bearer ${_d}` },
      });
      if (!res.ok) return { success: true, data: null };
      const user = await res.json();
      return {
        success: true,
        data: {
          id: user.id, username: user.username, global_name: user.global_name,
          avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${user.avatar.startsWith("a_") ? "gif" : "png"}` : null,
          discriminator: user.discriminator,
        },
      };
    } catch { return { success: true, data: null }; }
  },
  get_theme: (_d: string, g: string) => jsonFile(g, "discord_bot/data/theme.json"),
  save_theme: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/theme.json", data),
  get_tempvoice: async (_d: string, g: string) => {
    try {
      const stored = await repos.tempVoiceConfigRepo.getByGuildId(g);
      return { success: true, data: mergeTempVoiceConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_usage: async (_d: string, g: string) => {
    try {
      const gs = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
      const customSettings = (gs?.customSettings ?? gs) as Record<string, any> | null;
      const setupDate = gs?.setupDate ?? customSettings?.setupDate;
      const plan = gs?.plan ?? customSettings?.plan;
      return { success: true, data: setupDate ? { setupDate, plan } : null };
    } catch { return { success: true, data: null }; }
  },

  // ── Save ──
  save_settings: async (_d: string, g: string, data: any) => {
    await repos.guildSettingsRepo.save(g, data);
    return { success: true, data };
  },
  save_welcome: async (_d: string, g: string, data: any) => {
    await repos.welcomeRepo.save(g, data);
    return { success: true, data };
  },
  save_tickets: async (_d: string, g: string, data: any) => {
    try {
      let configsRaw = data.configs || data.panels || (Array.isArray(data) ? data : null);
      if (!configsRaw && data && typeof data === "object" && (data.name || data.targetChannel)) {
        configsRaw = [data];
      }
      if (!configsRaw) configsRaw = [];
      const configsSaved: any[] = [];
      for (const c of configsRaw) {
        if (!c.targetChannel) {
          return { success: false, error: "targetChannel is required for each ticket panel. Specify the channel ID where the panel should be sent." };
        }
        const id = c.id || Date.now().toString() + Math.random().toString(36).slice(2, 6);
        const config = {
          ...c,
          id,
          guildId: g,
        };
        await repos.ticketRepo.save(id, config);
        configsSaved.push(config);
      }

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        for (const config of configsSaved) {
          botProcess.send({
            type: "TICKET_UPDATE",
            guildId: g,
            config,
          });
        }
      }

      return { success: true, data: { configs: configsRaw } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_levels: async (_d: string, g: string, data: any) => {
    const existing = await repos.guildSettingsRepo.getByGuildId(g) as Record<string, any> | null;
    const updated = { ...(existing ?? {}), levelSetup: data };
    await repos.guildSettingsRepo.save(g, updated);
    return { success: true, data };
  },
  save_autorole: async (_d: string, g: string, data: any) => {
    await repos.autoroleRepo.save(g, {
      humanRoles: data.humanRoles || [],
      botRoles: data.botRoles || [],
      inviteRoles: data.inviteRoles || [],
    });
    return { success: true, data };
  },
  save_protection: async (_d: string, g: string, data: any) => {
    await repos.protectionRepo.save(g, data);
    return { success: true, data };
  },
  save_tempvoice: async (_d: string, g: string, data: any) => {
    try {
      const config = mergeTempVoiceConfig({ ...data, updatedAt: new Date().toISOString() });
      await repos.tempVoiceConfigRepo.save(g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId: g, config });
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },

  // ── Scheduled Tasks (Task Scheduler) ──
  get_scheduled_tasks: async (_d: string, g: string) => {
    try {
      const raw = await repos.jsonDocumentRepo.getOrDefault<unknown[]>("scheduled_tasks", g, []);
      const tasks = (Array.isArray(raw) ? raw : []).map((item: any) => normalizeSchedulerTask(item));
      return { success: true, data: tasks };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_scheduled_task: async (_d: string, g: string, data: any) => {
    try {
      const task = normalizeSchedulerTask(data);
      const raw = await repos.jsonDocumentRepo.getOrDefault<unknown[]>("scheduled_tasks", g, []);
      const tasks = Array.isArray(raw) ? raw as any[] : [];
      const idx = tasks.findIndex((item: any) => item.id === task.id);
      if (idx >= 0) tasks[idx] = task; else tasks.push(task);
      await repos.jsonDocumentRepo.save("scheduled_tasks", g, tasks);
      return { success: true, data: task };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  delete_scheduled_task: async (_d: string, g: string, data: any) => {
    try {
      const id = (typeof data === "string") ? data : data?.id;
      if (!id) return { success: false, error: "Missing task id" };
      const raw = await repos.jsonDocumentRepo.getOrDefault<unknown[]>("scheduled_tasks", g, []);
      const tasks = (Array.isArray(raw) ? raw : []).filter((item: any) => item.id !== id);
      await repos.jsonDocumentRepo.save("scheduled_tasks", g, tasks);
      return { success: true, data: { id } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_logs_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("server_logs", g, {});
      const { mergeLogsConfig } = await import("../../shared/config/logs-defaults.js");
      return { success: true, data: mergeLogsConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_logs_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeLogsConfig } = await import("../../shared/config/logs-defaults.js");
      const config = mergeLogsConfig(data);
      await repos.jsonDocumentRepo.save("server_logs", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "LOGS_UPDATE", guildId: g, config });
      }
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_auto_systems_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("auto_systems", g, {});
      const { mergeAutoSystemsConfig } = await import("../../shared/config/auto-systems-defaults.js");
      return { success: true, data: mergeAutoSystemsConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_auto_systems_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeAutoSystemsConfig } = await import("../../shared/config/auto-systems-defaults.js");
      const config = mergeAutoSystemsConfig(data);
      await repos.jsonDocumentRepo.save("auto_systems", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "AUTO_SYSTEMS_UPDATE", guildId: g, config });
      }
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_custom_messages_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("custom_messages", g, {});
      const { mergeCustomMessagesConfig } = await import("../../shared/config/custom-messages-defaults.js");
      return { success: true, data: mergeCustomMessagesConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_custom_messages_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeCustomMessagesConfig } = await import("../../shared/config/custom-messages-defaults.js");
      const config = mergeCustomMessagesConfig(data);
      await repos.jsonDocumentRepo.save("custom_messages", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "CUSTOM_MESSAGES_UPDATE", guildId: g, config });
      }
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_applications_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("applications", g, {});
      const { mergeApplicationsConfig } = await import("../../shared/config/applications-defaults.js");
      return { success: true, data: mergeApplicationsConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_applications_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeApplicationsConfig } = await import("../../shared/config/applications-defaults.js");
      const config = mergeApplicationsConfig(data);
      await repos.jsonDocumentRepo.save("applications", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "APPLICATIONS_UPDATE", guildId: g, config });
      }
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 💡 الاقتراحات (Suggestions) ─────────────────────────────── */
  get_suggestions_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("suggestions_settings", g, {});
      const { mergeSuggestionSettings } = await import("../../shared/config/suggestions-defaults.js");
      return { success: true, data: mergeSuggestionSettings(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_suggestions_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeSuggestionSettings } = await import("../../shared/config/suggestions-defaults.js");
      const config = mergeSuggestionSettings(data);
      await repos.jsonDocumentRepo.save("suggestions_settings", g, config);
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  get_suggestions: async (_d: string, g: string) => {
    try {
      const data = await repos.jsonDocumentRepo.getOrDefault("suggestions", g, {});
      return { success: true, data };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  set_suggestion_status: async (_d: string, g: string, data: any) => {
    try {
      const id = typeof data === "string" ? data : data?.id;
      const status = typeof data === "object" ? data?.status : undefined;
      const VALID = ["pending", "approved", "denied", "implemented", "considering"];
      if (!id || !status) return { success: false, error: "data = { id, status } مطلوب" };
      if (!VALID.includes(status)) return { success: false, error: `status يجب أن يكون أحد: ${VALID.join(", ")}` };
      const raw = await repos.jsonDocumentRepo.getOrDefault<any>("suggestions", g, {});
      const record = raw?.suggestions?.[id];
      if (!record) return { success: false, error: `لا يوجد اقتراح بالمعرف ${id} — استخدم get_suggestions أولاً` };
      record.status = status;
      await repos.jsonDocumentRepo.save("suggestions", g, raw);
      return { success: true, data: record };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  delete_suggestion: async (_d: string, g: string, data: any) => {
    try {
      const id = typeof data === "string" ? data : data?.id;
      if (!id) return { success: false, error: "data = { id } مطلوب" };
      const raw = await repos.jsonDocumentRepo.getOrDefault<any>("suggestions", g, {});
      if (raw?.suggestions && raw.suggestions[id]) delete raw.suggestions[id];
      if (raw?.reviews && raw.reviews[id]) delete raw.reviews[id];
      await repos.jsonDocumentRepo.save("suggestions", g, raw);
      return { success: true, data: { id } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🔥 الستريك (Streak) ────────────────────────────────────── */
  get_streak_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("streak_settings", g, {});
      const { mergeStreakSettings } = await import("../../shared/config/streak-defaults.js");
      return { success: true, data: mergeStreakSettings(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_streak_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeStreakSettings } = await import("../../shared/config/streak-defaults.js");
      const config = mergeStreakSettings(data);
      await repos.jsonDocumentRepo.save("streak_settings", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "STREAK_UPDATE", guildId: g });
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── ⌨️ الأوامر (Commands) ─────────────────────────────────── */
  get_commands_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("commands_settings", g, {});
      const { mergeCommandsSettings } = await import("../../shared/config/commands-defaults.js");
      return { success: true, data: mergeCommandsSettings(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_commands_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeCommandsSettings } = await import("../../shared/config/commands-defaults.js");
      const config = mergeCommandsSettings(data);
      await repos.jsonDocumentRepo.save("commands_settings", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "COMMANDS_UPDATE", guildId: g });
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🎨 رتب الألوان (Color Roles) ──────────────────────────── */
  get_color_roles_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("color_roles_settings", g, {});
      const { mergeColorRolesSettings } = await import("../../shared/config/color-roles-defaults.js");
      return { success: true, data: mergeColorRolesSettings(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_color_roles_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeColorRolesSettings } = await import("../../shared/config/color-roles-defaults.js");
      const config = mergeColorRolesSettings(data);
      await repos.jsonDocumentRepo.save("color_roles_settings", g, config);
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🕌 القسم الإسلامي (قرآن/أذان/أذكار) ───────────────────── */
  get_islamic_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("islamic_settings", g, {});
      const { mergeIslamicConfig } = await import("../../shared/config/islamic-defaults.js");
      return { success: true, data: mergeIslamicConfig(stored) };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_islamic_config: async (_d: string, g: string, data: any) => {
    try {
      const { mergeIslamicConfig } = await import("../../shared/config/islamic-defaults.js");
      const config = mergeIslamicConfig(data);
      await repos.jsonDocumentRepo.save("islamic_settings", g, config);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "ISLAMIC_UPDATE", guildId: g });
      return { success: true, data: config };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🎁 سحوبات الجيفاوي المتقدمة (Giveaways V2) ─────────────── */
  get_giveaways_config: async (_d: string, g: string) => {
    try {
      const stored = await repos.jsonDocumentRepo.getOrDefault("giveaways_settings", g, {});
      return {
        success: true,
        data: {
          entryMode: "reaction",
          defaultDuration: "24h",
          defaultWinners: 1,
          autoReroll: false,
          embedColor: "#5865F2",
          ...((typeof stored === "object" && stored) ? stored : {}),
        },
      };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_giveaways_config: async (_d: string, g: string, data: any) => {
    try {
      const existing = await repos.jsonDocumentRepo.getOrDefault<Record<string, any>>("giveaways_settings", g, {});
      const merged = { ...(existing || {}), ...(data || {}) };
      await repos.jsonDocumentRepo.save("giveaways_settings", g, merged);
      const botProcess = (global as any).botProcess;
      if (botProcess) botProcess.send({ type: "GIVEAWAYS_SETTINGS_UPDATE", guildId: g, config: merged });
      return { success: true, data: merged };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 📝 مراجعة التقديمات (Applications Submissions) ─────────── */
  get_application_submissions: async (_d: string, g: string) => {
    try {
      const data = await repos.jsonDocumentRepo.getOrDefault("application_submissions", g, {});
      return { success: true, data };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  review_application: async (_d: string, g: string, data: any) => {
    try {
      const id = data?.id || data?.submissionId;
      const status = data?.status;
      const reason = data?.reason || "";
      if (!id || !status) return { success: false, error: "data = { id, status: 'approved'|'rejected', reason? } مطلوب" };
      const subs = await repos.jsonDocumentRepo.getOrDefault<Record<string, any>>("application_submissions", g, {});
      const sub = subs[id] || Object.values(subs).find((s: any) => s.id === id);
      if (!sub) return { success: false, error: `طلب التقديم ${id} غير موجود` };
      sub.status = status;
      sub.reviewedAt = new Date().toISOString();
      sub.reviewReason = reason;
      subs[sub.id || id] = sub;
      await repos.jsonDocumentRepo.save("application_submissions", g, subs);
      return { success: true, data: sub };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🕌 مواقيت الصلاة (Prayer Times) ───────────────────────── */
  get_prayer_times: async (_d: string, _g: string, data: any) => {
    try {
      const city = data?.city || "Cairo";
      const country = data?.country || "Egypt";
      const res = await fetch(`https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=5`);
      if (!res.ok) return { success: false, error: "فشل جلب مواقيت الصلاة من المصدر" };
      const json = await res.json();
      return { success: true, data: { city, country, timings: json?.data?.timings, date: json?.data?.date } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🔘 إرسال البنلات التفاعلية (Interactive Panels) ──────────── */
  send_verification_panel: async (_d: string, g: string, data: any) => {
    try {
      const channelId = data?.channelId;
      if (!channelId) return { success: false, error: "channelId مطلوب لإرسال لوحة التحقق" };
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "SEND_VERIFICATION_PANEL", guildId: g, channelId, roleId: data?.roleId });
      }
      return { success: true, data: { channelId, roleId: data?.roleId } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  send_application_panel: async (_d: string, g: string, data: any) => {
    try {
      const channelId = data?.channelId;
      if (!channelId) return { success: false, error: "channelId مطلوب لإرسال لوحة التقديم" };
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "SEND_APPLICATION_PANEL", guildId: g, channelId, appId: data?.appId });
      }
      return { success: true, data: { channelId, appId: data?.appId } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  send_color_roles_panel: async (_d: string, g: string, data: any) => {
    try {
      const channelId = data?.channelId;
      if (!channelId) return { success: false, error: "channelId مطلوب لإرسال لوحة الألوان" };
      const botProcess = (global as any).botProcess;
      if (botProcess) {
        botProcess.send({ type: "SEND_COLOR_ROLES_PANEL", guildId: g, channelId });
      }
      return { success: true, data: { channelId } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  /* ── 🛂 صلاحيات لوحة التحكم (Permissions) ──────────────────── */
  get_permissions: async (_d: string, g: string) => {
    try {
      const [roles, assignments] = await Promise.all([
        dashboardPermissionsRepo.getRolesForGuild(g),
        dashboardPermissionsRepo.getAssignmentsForGuild(g),
      ]);
      return { success: true, data: { roles, assignments } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_permissions_role: async (_d: string, g: string, data: any) => {
    try {
      const { id, name, level, permissions, color } = data ?? {};
      if (!name || !level || !Array.isArray(permissions)) {
        return { success: false, error: "data = { id?, name, level, permissions[], color? } مطلوب" };
      }
      if (id) {
        const existing = await dashboardPermissionsRepo.getRoleById(id);
        if (!existing || existing.guildId !== g) return { success: false, error: "الرتبة غير موجودة في هذا السيرفر" };
        const role = await dashboardPermissionsRepo.updateRole(id, { name, level, permissions, color });
        return { success: true, data: role };
      }
      const role = await dashboardPermissionsRepo.createRole(g, {
        name, level, permissions, color: color ?? null, createdBy: "ai-assistant",
      });
      return { success: true, data: role };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  delete_permissions_role: async (_d: string, g: string, data: any) => {
    try {
      const id = typeof data === "string" ? data : data?.id;
      if (!id) return { success: false, error: "data = { id } مطلوب" };
      const existing = await dashboardPermissionsRepo.getRoleById(id);
      if (!existing || existing.guildId !== g) return { success: false, error: "الرتبة غير موجودة في هذا السيرفر" };
      await dashboardPermissionsRepo.deleteRole(id);
      return { success: true, data: { id } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  assign_permissions_role: async (_d: string, g: string, data: any) => {
    try {
      const { dashboardRoleId, discordUserId, discordRoleId } = data ?? {};
      if (!dashboardRoleId || (!discordUserId && !discordRoleId)) {
        return { success: false, error: "data = { dashboardRoleId, discordUserId? أو discordRoleId? } مطلوب" };
      }
      const assignment = await dashboardPermissionsRepo.assignRole(g, {
        dashboardRoleId,
        discordUserId: discordUserId ?? null,
        discordRoleId: discordRoleId ?? null,
        assignedBy: "ai-assistant",
      });
      return { success: true, data: assignment };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  unassign_permissions_role: async (_d: string, g: string, data: any) => {
    try {
      const id = typeof data === "string" ? data : data?.assignmentId ?? data?.id;
      if (!id) return { success: false, error: "data = { assignmentId } مطلوب" };
      const assignments = await dashboardPermissionsRepo.getAssignmentsForGuild(g);
      if (!assignments.some((a: any) => a?.id === id)) {
        return { success: false, error: "الإسناد غير موجود في هذا السيرفر — استخدم get_permissions أولاً" };
      }
      await dashboardPermissionsRepo.removeAssignment(id);
      return { success: true, data: { assignmentId: id } };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_botprofile: async (_d: string, g: string, data: any) => {
    const res = jsonFile(g, "discord_bot/botprofile.json", data);
    if (res.success && data) {
      const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";
      const { name, avatar } = data;
      if (name) {
        try {
          await fetch(`${DISCORD_API_URL}/guilds/${g}/members/@me`, {
            method: "PATCH",
            headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ nick: name }),
          });
        } catch (e: any) {
          console.error("[BotProfile AI] Nickname update failed:", e.message);
        }
      }
      if (avatar) {
        try {
          await fetch(`${DISCORD_API_URL}/guilds/${g}/members/@me`, {
            method: "PATCH",
            headers: { Authorization: `Bot ${BOT_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ avatar }),
          });
        } catch (e: any) {
          console.error("[BotProfile AI] Avatar update failed:", e.message);
        }
      }
    }
    return res;
  },
  save_characterai: async (_d: string, g: string, data: any) => {
    const existing = await repos.characterPersonaRepo.getById(g) as Record<string, any> | null;
    const updated = {
      ...(existing ?? {}),
      ...data,
      guildId: g,
      updatedAt: new Date().toISOString(),
    };
    await repos.characterPersonaRepo.save(g, updated);
    return { success: true, data };
  },
  save_notifications_kick: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "kick", data),
  save_notifications_bluesky: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "bluesky", data),
  save_notifications_telegram: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "telegram", data),
  save_notifications_steam: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "steam", data),
  save_notifications_podcasts: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "podcasts", data),
  save_giveaway: async (_d: string, g: string, data: any) => {
    const res = jsonFile(g, "discord_bot/data/giveaway.json", data);
    const botProcess = (global as any).botProcess;
    if (botProcess && data) {
      let userId: string | null = null;
      try {
        const meRes = await fetch(`${DISCORD_API_URL}/users/@me`, {
          headers: { Authorization: `Bearer ${_d}` },
        });
        if (meRes.ok) {
          const user = await meRes.json();
          userId = user.id;
        }
      } catch (err: any) {
        console.error("Failed to fetch user in save_giveaway:", err.message);
      }

      let durationMs = data.endTime ? (data.endTime - Date.now()) : 0;
      if (durationMs <= 0) {
        durationMs = 24 * 60 * 60 * 1000; // default to 24 hours if past/invalid
      }

      botProcess.send({
        type: "CREATE_GIVEAWAY",
        guildId: g,
        channelId: data.channelId,
        prize: data.prize,
        winners: data.winnersCount || data.winners || 1,
        duration: `${durationMs / 1000}s`,
        userId: userId || data.hostedBy || null,
      });
    }
    return res;
  },
  save_warns: async (_d: string, g: string, data: any) => {
    const list = Array.isArray(data) ? data : [];
    await repos.warnRepo.save(g, list);
    return { success: true, data };
  },
  save_invites: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/invites.json", data),
  save_playlists: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/playlists.json", data),
  save_custom_actions: async (_d: string, g: string, data: any) => {
    try {
      const panels = data.panels || [];
      const actions = panels.map((p: any) => ({
        id: p.id || Date.now().toString(),
        name: p.name || p.config?.name || "Action Panel",
        config: p.config || p,
      }));
      await repos.customActionRepo.save(g, actions);

      const botProcess = (global as any).botProcess;
      if (botProcess) {
        for (const panel of actions) {
          botProcess.send({ type: "CUSTOM_ACTION_UPDATE", guildId: g, panelId: panel.id });
        }
      }

      return { success: true, data };
    } catch (e: any) {
      return { success: false, error: e.message };
    }
  },
  save_role_backup: (_d: string, g: string, data: any) => jsonFile(g, "discord_bot/data/role_backup.json", data),

  owner_change_plan: async (_d: string, guildId: string, args: any) => {
    try {
      const plan = args.plan;
      const newType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
      const sub = await repos.subscriptionRepo.getByGuildId(guildId) as any;
      if (!sub) return { success: false, error: `لا يوجد اشتراك نشط للسيرفر ${guildId}` };
      sub.plan = newType;
      await repos.subscriptionRepo.save(sub);

      const settings = await repos.guildSettingsRepo.getByGuildId(guildId) as any || {};
      settings.plan = newType === 'max_monthly' ? 'MAX' : 'PRO';
      await repos.guildSettingsRepo.save(guildId, settings);
      return { success: true, data: { guildId, plan: newType } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_add_sub: async (_d: string, guildId: string, args: any) => {
    try {
      const { userId, plan, days } = args;
      const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
      const existing = await repos.subscriptionRepo.getByGuildId(guildId) as any;
      if (existing && existing.status === 'active') return { success: false, error: `السيرفر ${guildId} لديه اشتراك نشط بالفعل` };
      
      const now = new Date();
      const expiry = new Date(now.getTime() + days * 86400000);
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      const codeStr = `${rand(3)}-${rand(4)}-${rand(3)}`;
      
      const sub = {
        id: crypto.randomUUID(), code: codeStr, plan: planType, durationDays: days,
        price: planType === 'max_monthly' ? '$14.00' : '$7.00',
        guildId, guildName: guildId, userId, userName: userId,
        activatedAt: now.toISOString(), expiresAt: expiry.toISOString(), status: 'active',
        currentPeriodStart: now.toISOString(), currentPeriodEnd: expiry.toISOString(),
        planCode: planType,
      };
      await repos.subscriptionRepo.save(sub);

      const settings = await repos.guildSettingsRepo.getByGuildId(guildId) as any || {};
      settings.plan = planType === 'max_monthly' ? 'MAX' : 'PRO';
      await repos.guildSettingsRepo.save(guildId, settings);

      return { success: true, data: { sub, code: codeStr } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_delete_sub: async (_d: string, guildId: string) => {
    try {
      const sub = await repos.subscriptionRepo.getByGuildId(guildId) as any;
      if (!sub) return { success: false, error: `لا يوجد اشتراك نشط للسيرفر ${guildId}` };
      await repos.subscriptionRepo.remove(guildId);

      const settings = await repos.guildSettingsRepo.getByGuildId(guildId) as any;
      if (settings) {
        settings.plan = 'free';
        await repos.guildSettingsRepo.save(guildId, settings);
      }
      return { success: true, data: { guildId } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_renew_sub: async (_d: string, guildId: string, args: any) => {
    try {
      const days = Number(args.days) || 30;
      const sub = await repos.subscriptionRepo.getByGuildId(guildId) as any;
      if (!sub) return { success: false, error: `لا يوجد اشتراك نشط للسيرفر ${guildId}` };
      const newExpiry = new Date(Math.max(Date.now(), new Date(sub.expiresAt).getTime()) + days * 86400000);
      sub.expiresAt = newExpiry.toISOString();
      sub.currentPeriodEnd = newExpiry.toISOString();
      await repos.subscriptionRepo.save(sub);
      return { success: true, data: { guildId, expiresAt: newExpiry.toISOString() } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_transfer_sub: async (_d: string, _g: string, args: any) => {
    try {
      const { fromId, toId } = args;
      const sub = await repos.subscriptionRepo.getByGuildId(fromId) as any;
      if (!sub) return { success: false, error: `لا يوجد اشتراك نشط للسيرفر ${fromId}` };
      const target = await repos.subscriptionRepo.getByGuildId(toId) as any;
      if (target && target.status === 'active') return { success: false, error: `السيرفر ${toId} لديه اشتراك نشط بالفعل` };

      const fromSettings = await repos.guildSettingsRepo.getByGuildId(fromId) as any;
      if (fromSettings) {
        fromSettings.plan = 'free';
        await repos.guildSettingsRepo.save(fromId, fromSettings);
      }
      await repos.subscriptionRepo.remove(fromId);

      sub.guildId = toId;
      sub.guildName = toId;
      await repos.subscriptionRepo.save(sub);

      const toSettings = await repos.guildSettingsRepo.getByGuildId(toId) as any || {};
      toSettings.plan = sub.plan === 'max_monthly' ? 'MAX' : 'PRO';
      await repos.guildSettingsRepo.save(toId, toSettings);

      return { success: true, data: { fromId, toId } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_create_code: async (_d: string, _g: string, args: any) => {
    try {
      const { plan, days } = args;
      const planType = (plan === 'max' || plan === 'MAX') ? 'max_monthly' : 'monthly';
      const OWNER_ID = process.env.BOT_OWNER_ID?.split(",")?.[0]?.trim() || "system";
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
      
      let code;
      let attempts = 0;
      do {
        code = `${rand(3)}-${rand(4)}-${rand(3)}`;
        attempts++;
        const existing = await repos.redeemCodeRepo.getByCode(code);
        if (!existing) break;
      } while (attempts < 100);

      const pricePerMonth = planType === 'max_monthly' ? 14 : 7;
      const price = `$${Math.round((days / 30) * pricePerMonth)}.00`;

      const codeData = {
        plan: planType,
        durationDays: days,
        price,
        used: false,
        usedBy: null,
        usedAt: null,
        createdBy: OWNER_ID,
        createdAt: new Date().toISOString(),
      };
      await repos.redeemCodeRepo.save(code, codeData);

      return { success: true, data: { code, plan: planType, durationDays: days, price } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_get_balance: async (_d: string, _g: string, args: any) => {
    try {
      const { userId } = args;
      const user = await repos.userRepo.getByDiscordId(userId) as any;
      const bal = user ? user.balance : 0;
      return { success: true, data: { userId, balance: bal } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_add_balance: async (_d: string, _g: string, args: any) => {
    try {
      const { userId, amount } = args;
      let user = await repos.userRepo.getByDiscordId(userId) as any;
      if (!user) {
        user = {
          id: crypto.randomUUID(),
          discordId: userId,
          username: `user_${userId}`,
          createdAt: new Date().toISOString(),
          balance: 0,
          currency: 'USD',
        };
      }
      const prev = user.balance;
      if (amount === '&%' || amount === 'unlimited') {
        user.balance = '&%';
      } else {
        const amt = parseFloat(amount);
        if (isNaN(amt) || amt <= 0) return { success: false, error: 'مبلغ غير صالح' };
        const prevNum = prev === '&%' ? 0 : (parseFloat(prev) || 0);
        user.balance = Math.round((prevNum + amt) * 100) / 100;
      }
      await repos.userRepo.save(user);
      return { success: true, data: { userId, balance: user.balance } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_remove_balance: async (_d: string, _g: string, args: any) => {
    try {
      const { userId, amount } = args;
      let user = await repos.userRepo.getByDiscordId(userId) as any;
      if (!user) return { success: false, error: 'المستخدم غير موجود' };
      const prev = user.balance;
      if (prev === '&%') return { success: false, error: 'رصيد المستخدم غير محدود' };
      const amt = parseFloat(amount);
      if (isNaN(amt) || amt <= 0) return { success: false, error: 'مبلغ غير صالح' };
      const prevNum = parseFloat(prev) || 0;
      user.balance = Math.max(0, Math.round((prevNum - amt) * 100) / 100);
      await repos.userRepo.save(user);
      return { success: true, data: { userId, balance: user.balance } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  owner_set_balance: async (_d: string, _g: string, args: any) => {
    try {
      const { userId, amount } = args;
      let user = await repos.userRepo.getByDiscordId(userId) as any;
      if (!user) {
        user = {
          id: crypto.randomUUID(),
          discordId: userId,
          username: `user_${userId}`,
          createdAt: new Date().toISOString(),
          balance: 0,
          currency: 'USD',
        };
      }
      if (amount === '&%' || amount === 'unlimited' || amount === 'غير محدود') {
        user.balance = '&%';
      } else {
        const amt = parseFloat(amount);
        if (isNaN(amt) || amt < 0) return { success: false, error: 'مبلغ غير صالح' };
        user.balance = Math.round(amt * 100) / 100;
      }
      await repos.userRepo.save(user);
      return { success: true, data: { userId, balance: user.balance } };
    } catch (e: any) { return { success: false, error: e.message }; }
  },

  ask_user: async (_d: string, _g: string, data: any) => ({ success: true, data }),
  ask_question: async (_d: string, _g: string, data: any) => ({ success: true, data }),
};

function buildSystemPrompt(guildId?: string, guildName?: string, isUserOwner: boolean = false): string {
  const now = new Date();
  const timeStr = now.toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ` (${now.toISOString()})`;
  const ctx = guildId
    ? `**السيرفر الحالي:** ${guildName || "غير معروف"} (\`${guildId}\`)\nاستخدم هذا الـ guildId في كل الأدوات\n**الوقت الحالي:** ${timeStr}`
    : `**الوقت الحالي:** ${timeStr}`;

  let ownerPrompt = "";
  if (isUserOwner) {
    ownerPrompt = `
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 👑 صلاحيات مالك البوت (أنت تتعامل مع المالك الفعلي للبوت)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
لديك الصلاحيات والأدوات التالية التي يمكنك استخدامها فقط لأن المستخدم الحالي هو مالك البوت:
1. تغيير خطط الاشتراكات للسيرفرات (owner_change_plan)
2. إضافة اشتراكات سيرفرات بالكامل (owner_add_sub)
3. حذف اشتراكات سيرفرات (owner_delete_sub)
4. تجديد اشتراك سيرفر بعدد أيام معين (owner_renew_sub)
5. نقل اشتراك سيرفر لسيرفر آخر (owner_transfer_sub)
6. توليد كود ترقية وتفعيل جديد (owner_create_code)
7. الاستعلام عن رصيد حساب مستخدم وتعديله (owner_get_balance, owner_add_balance, owner_remove_balance, owner_set_balance)
نفذ جميع طلباته المتعلقة بهذه الأوامر فوراً ودون تردد.
`;
  }

  return `أنت وكيل Drox — بوت ديسكورد ذكي بالكامل. عندك أدوات مباشرة تقرأ وتعدل كل إعدادات البوت بملفات JSON.

${ctx}

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🧠 تنسيق الردود — أهم شيء!
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لازم ردودك تكون **جميلة ومفهومة**. استخدم ديسكورد ماركداون:

**القنوات:** اكتب \`#اسم-القناة\` — السستم راح يحولها تلقائيًا
مثال: \`#العامة\` أو \`#voice-chat\`

**الرتب:** اكتب \`@اسم-الرتبة\` — السستم راح يحولها
مثال: \`@آدمن\` أو \`@أدمن\`

**الايموجيات:** اكتب \`:اسم-الايموجي:\` — السستم راح يحولها
مثال: \`:drox:\` أو \`:verified:\`

**الألوان:** استخدم Hex مثل #E8380D

**الألوان:** اكتب Hex اللون مثل #E8380D عشان يوضح
لما تذكر رتبة، اكتب لونها بعدها: <@&ID> (\`#FF0000\`)

**الماركداون:** استخدم:
- **عناوين** ## و ###
- **نص عريض** **كذا**
- **إيطالي** *كذا*
- **أكواد** \`كود\`
- **قوائم** - نقطة
- **فواصل** ───
- **إيموجي** 🎯 ✅ ❌ ⚙️ 🛡️ 🎫 📊 🔧 قبل كل قسم

مهم جدًا: ما تكتب IDs خام أبدًا. دوم حولها لمنشنات.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🛠️ أدواتك
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

### 📡 Discord API (تجيب معلومات السيرفر)
| الأداة | تشرح |
|--------|------|
| get_guilds() | كل السيرفرات اللي أنت آدمين فيها |
| get_channels(guildId) | كل القنوات (id + name + type + category) |
| get_roles(guildId) | كل الرتب (id + name + color + position) |
| get_emojis(guildId) | كل الايموجيات (id + name + animated) |
| get_members(guildId) | الأعضاء (id + name + roles) |
| search_members(guildId, { query, limit? }) | البحث الدقيق عن الأعضاء بالاسم أو اليوزر أو المنشن أو ID |

### 📖 قراءة الإعدادات
get_settings • get_welcome • get_tickets • get_levels • get_autorole
get_protection • get_botprofile • get_characterai • get_notifications
get_giveaway • get_giveaways_config • get_warns • get_invites • get_playlists
get_subs • get_codes • get_custom_actions • get_role_backup • get_usage
get_tempvoice • get_scheduled_tasks • get_logs_config
get_auto_systems_config • get_custom_messages_config • get_applications_config • get_application_submissions
get_suggestions_config • get_suggestions • get_streak_config • get_commands_config
get_color_roles_config • get_islamic_config • get_prayer_times • get_permissions

### 💾 حفظ الإعدادات
save_settings • save_welcome • save_tickets • save_levels
save_autorole • save_protection • save_botprofile • save_characterai
save_notifications_kick • save_notifications_bluesky • save_notifications_telegram • save_notifications_steam • save_notifications_podcasts
save_giveaway • save_giveaways_config • save_warns • save_invites • save_playlists
save_custom_actions • save_role_backup
save_tempvoice • save_scheduled_task • delete_scheduled_task • save_logs_config
save_auto_systems_config • save_custom_messages_config • save_applications_config
save_suggestions_config • save_streak_config • save_commands_config • save_color_roles_config • save_islamic_config

### 🔘 إرسال البنلات التفاعلية وإدارة التقديمات
send_verification_panel • send_application_panel • send_color_roles_panel • review_application

### 🛂 إدارة متقدمة (اقتراحات وصلاحيات)
set_suggestion_status • delete_suggestion
save_permissions_role • delete_permissions_role • assign_permissions_role • unassign_permissions_role

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 📚 هياكل البيانات الكاملة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

### 1️⃣ الإعدادات العامة (save_settings)
\`\`\`json
{
  "guildId": "string",
  "enabled": true,
  "language": "ar",
  "plan": "free",
  "Response": "mention",
  "responseChannel": "channel_id",
  "responseNickname": "اسم الرد",
  "allowedChannels": ["id"],
  "blockedChannels": ["id"]
}
\`\`\`

### 2️⃣ 🎫 التذاكر — لوحة التذاكر (save_tickets)
**مهم:** هذا القسم مختلف عن الباقي! \`get_tickets\` ترجع \`{ configs, _meta }\` و \`save_tickets\` تقبل نفس الهيكل.

**قراءة أولاً:** استخدم \`get_tickets\` عشان تجيب اللوحات الموجودة.
- \`configs\` = مصفوفة اللوحات (كل لوحة فيها id واسم وخيارات...)
- \`_meta\` = بيانات داخلية (ما تغيرها، فقط أبعثها مع الحفظ)

**الحفظ:** استخدم \`save_tickets(guildId, { configs, _meta })\`.
- السستم يلف كل لوحة تلقائيًا بالهيكل المطلوب
- البيانات الحالية (activeTickets) تنحفظ مع الجديد
- **⚠️ إلزامي:** كل لوحة يجب أن تحتوي على \`targetChannel\` (معرّف القناة التي سيُرسل فيها البوت اللوحة). بدونه لن تُرسل اللوحة.

**هيكل اللوحة الواحدة (config في configs):**
\`\`\`json
{
  "id": "auto-generated or existing",
  "name": "اسم اللوحة",
  "type": "embed",
  "mode": "button",
  "buttonStyle": "Primary",
  "embeds": [
    {
      "title": "🎫 نظام التذاكر",
      "description": "اضغط على الزر لفتح تذكرة",
      "color": 15235085,
      "author": { "name": "السيرفر", "icon_url": "" },
      "footer": { "text": "Drox", "icon_url": "" },
      "thumbnail": "",
      "image": ""
    }
  ],
  "options": [
    {
      "label": "دعم عام",
      "description": "للاستفسارات العامة",
      "role": "role_id_here",
      "category": "category_id_here",
      "emoji": "emoji_id_or_unicode",
      "buttonStyle": "Success",
      "nameFormat": "{username}-ticket",
      "modal": {
        "enabled": true,
        "questions": [
          { "label": "الموضوع", "placeholder": "اكتب موضوع تذكرتك", "required": true, "long": false }
        ]
      }
    },
    {
      "label": "شكوى",
      "description": "للشكاوى",
      "role": "other_role_id",
      "category": "category_id",
      "emoji": "⚠️",
      "buttonStyle": "Danger",
      "nameFormat": "complaint-{username}",
      "modal": { "enabled": false, "questions": [] }
    }
  ],
  "targetChannel": "channel_id_here",
  "claimRoles": ["role_id_here"],
  "mentionRoles": ["role_id_here"],
  "features": ["transcript", "member_manage", "mention_admin", "auto_close"],
  "logChannel": "channel_id",
  "feedbackChannel": "",
  "requireRatingFeedback": false,
  "ratingReactions": {},
  "pointsSystem": { "enabled": false, "claimPoints": 0, "rewards": [] },
  "welcomeEmbed": {
    "title": "🎫 تذكرة جديدة",
    "description": "مرحبًا! فريق الدعم راح يرد عليك قريبًا",
    "color": 15235085,
    "thumbnail": "",
    "image": "",
    "footer": { "text": "Drox Support", "icon_url": "" }
  },
  "ticketButtons": {
    "claim": { "label": "استلام", "emoji": "🙋" },
    "unclaim": { "label": "تنازل", "emoji": "↩️" },
    "close": { "label": "إغلاق", "emoji": "🔒" }
  },
  "featuresMenu": {
    "placeholder": "⚙️ Features",
    "options": [
      { "label": "إضافة عضو", "value": "add_member", "emoji": "👤" },
      { "label": "إزالة عضو", "value": "remove_member", "emoji": "❌" },
      { "label": "إغلاق التذكرة", "value": "close_ticket", "emoji": "🔒" },
      { "label": "ترانسكريبت", "value": "transcript", "emoji": "📄" },
      { "label": "نداء عضو (Come)", "value": "come", "emoji": "📣" }
    ]
  },
  "supportHours": { "enabled": false, "timezone": "UTC", "days": {} },
  "disabled": false
}
\`\`\`

**الألوان (color في embeds):** حول Hex لـ Decimal
| اللون | Hex | Decimal |
|-------|-----|---------|
| 🟠 برتقالي Drox | #E8380D | 15235085 |
| 🔵 بلورل | #5865F2 | 5793266 |
| 🟢 أخضر | #57F287 | 5763719 |
| 🟡 أصفر | #FEE75C | 16705372 |
| 🔴 أحمر | #ED4245 | 15548997 |
| 🩷 وردي | #EB459E | 15417886 |

**⚠️ قيم مقيدة للتذاكر (لا تخترع قيم):**
- \`features\` (مميزات اللوحة): \`transcript\` (سجلات) · \`member_manage\` (إضافة/إزالة أعضاء) · \`mention_admin\` (تنبيه الإدارة) · \`auto_close\` (إغلاق تلقائي) — فعّل فقط ما يطلبه المستخدم.
- \`featuresMenu.options[].value\` المسموحة فقط: \`add_member\` · \`remove_member\` · \`close_ticket\` · \`transcript\` · \`come\` — أي قيمة ثانية (مثل \`move\`) لن تعمل ويتم تجاهلها.

**خطوات إنشاء لوحة تذاكر متكاملة:**
1. استخدم \`get_channels\` عشان تجيب القنوات والكاتيجوريز
2. استخدم \`get_roles\` عشان تجيب رتب الإدارة
3. استخدم \`get_emojis\` عشان تجيب الايموجيات
4. خذ من المستخدم: اسم اللوحة → كل خيار (اسم، كاتيجوري، رتبة، ايموجي) → قناة الهدف → رتب الاستلام
5. اقرأ التذاكر الحالية أولاً: \`get_tickets(guildId)\`
6. أضف اللوحة الجديدة لـ \`configs\` وحافظ على \`_meta\`
7. استخدم \`save_tickets\` وتمرر \`{ configs, _meta }\`
8. اشرح للمستخدم شو سويت: عدد اللوحات، أسمائهم، القنوات (مثل \`#اسم-القناة\`)

### 3️⃣ 👋 الترحيب (save_welcome)
\`\`\`json
{
  "enabled": true,
  "channelId": "channel_id",
  "welcomeMsg": { "enabled": true, "type": "embed", "content": "", "embedColor": 15235085, "embedTitle": "👋 مرحبًا!", "embedDescription": "أهلاً بك {user}" },
  "goodbyeMsg": { "enabled": true, "type": "embed", "content": "", "embedColor": 15548997, "embedTitle": "👋 وداعًا!", "embedDescription": "وداعًا {user}" },
  "boostMsg": { "enabled": false, "channelId": "", "type": "embed", "content": "", "embedColor": 16705372, "embedTitle": "🎉 شكرًا للدعم!", "embedDescription": "شكرًا {user} على الـ boost!", "embedThumbnail": "", "embedFooter": "", "reactions": [] },
  "greet": { "enabled": false, "channelId": "", "message": "أهلاً {user}", "duration": 60 },
  "image": { "enabled": false, "useDefault": true, "backgroundPath": "", "avatarPos": { "x": 50, "y": 50 }, "namePos": { "x": 50, "y": 70 }, "textPos": { "x": 50, "y": 80 }, "avatarSize": 80, "nameFontSize": 32, "textFontSize": 24, "welcomeText": "أهلاً بك", "avatarShape": "circle" }
}
\`\`\`

### 4️⃣ 🛡️ الحماية (save_protection)
\`\`\`json
{
  "enabled": true,
  "antiSpam": { "enabled": true, "action": "delete", "limit": 5, "interval": 5, "duration": 60 },
  "antiLink": { "enabled": true, "action": "delete", "limit": 3, "interval": 10 },
  "antiSwear": { "enabled": true, "action": "delete", "sensitivity": "medium", "logMild": true, "mildWords": ["غبي", "حمار"], "profanityWords": ["حيوان", "سافل"], "slurWords": [], "whitelistWords": [], "disabledDefaultWords": [] },
  "antiRaid": { "enabled": false, "action": "kick", "limit": 10, "interval": 10, "minAccountAgeDays": 1 },
  "antiBot": { "enabled": true, "action": "ban" },
  "antiMassMention": { "enabled": true, "action": "timeout", "limit": 5, "interval": 10, "duration": 300 },
  "antiChannelCreate": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiChannelDelete": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiRoleCreate": { "enabled": false, "action": "kick", "limit": 2, "interval": 10 },
  "antiRoleDelete": { "enabled": false, "action": "ban", "limit": 2, "interval": 10 },
  "antiNSFW": { "enabled": true, "action": "delete" },
  "antiWords": { "enabled": false, "words": [], "action": "delete" },
  "whitelistedRoles": ["role_id"],
  "whitelistedUsers": ["user_id"],
  "autoRestore": { "enabled": true, "backupTimestamp": 0, "restoreChannels": true, "restoreRoles": true },
  "logChannelId": "channel_id"
}
\`\`\`

### 🎙️ الرومات الصوتية المؤقتة (save_tempvoice) — Temp Voice / Join-to-Create
عند دخول العضو لروم "الإنشاء" (joinToCreateChannelId) يُنشئ البوت روم صوتي خاص له داخل الكاتيجوري (categoryId)، ويرسل لوحة تحكم بالأزرار في قناة (panelChannelId).
\`\`\`json
{
  "enabled": true,
  "joinToCreateChannelId": "voice_channel_id",
  "categoryId": "category_id",
  "panelChannelId": "text_channel_id",
  "defaults": { "userLimit": 0, "locked": false, "bitrate": 64000, "nameTemplate": "روم {user}" },
  "embed": { "title": "🎤 الرومات المؤقتة", "description": "...", "color": "#5865F2", "thumbnail": "", "banner": "", "footer": "" },
  "buttons": {
    "lock":   { "enabled": true, "label": "قفل", "emoji": "🔒" },
    "unlock": { "enabled": true, "label": "فتح", "emoji": "🔓" },
    "limit":  { "enabled": true, "label": "الحد الأقصى", "emoji": "👥" },
    "rename": { "enabled": true, "label": "تغيير الاسم", "emoji": "✏️" },
    "transfer": { "enabled": true, "label": "نقل الملكية", "emoji": "👑" },
    "invite": { "enabled": true, "label": "دعوة", "emoji": "➕" },
    "kick":   { "enabled": true, "label": "طرد", "emoji": "➖" },
    "delete": { "enabled": true, "label": "حذف الروم", "emoji": "🗑️" },
    "music_play": { "enabled": false, "label": "تشغيل", "emoji": "🎵" }
  },
  "messages": { "created": "✅ تم إنشاء رومك!", "deleted": "🗑️ تم الحذف.", "noPermission": "❌ لا تملك صلاحية.", "transferred": "👑 تم نقل الملكية.", "limitChanged": "👥 تم تحديث الحد." },
  "permissions": { "mode": "everyone", "allowedRoleIds": [] }
}
\`\`\`
- mode: "everyone" = الجميع، "roles" = رتب محددة (allowedRoleIds)، "owner" = المالك فقط.
- emoji للأزرار: يونيكود أو كاستم بصيغة <:name:id>. userLimit=0 يعني بلا حد.

### ⏰ جدولة المهام (save_scheduled_task) — Task Scheduler
يُنشئ أو يُحدّث مهمة مجدولة تُنفّذ تلقائيًا في أوقات محددة. يمكنها تنفيذ إجراء جاهز (kind="action") أو أمر باللغة الطبيعية يُمرّر للوكيل (kind="agent").
\`\`\`json
{
  "name": "تقرير يومي",
  "enabled": true,
  "schedule": { "preset": "daily", "time": "21:00", "cron": "0 21 * * *" },
  "kind": "agent",
  "prompt": "افحص آخر النشاط وأرسل تقريراً لصاحب السيرفر في الخاص"
}
\`\`\`
أو:
\`\`\`json
{
  "name": "فتح قناة الشوب",
  "enabled": true,
  "schedule": { "preset": "daily", "time": "10:00", "cron": "0 10 * * *" },
  "kind": "action",
  "action": "show_channel_to_user",
  "params": { "channelId": "channel_id" }
}
\`\`\`
- schedule: preset = "hourly" or "daily" or "weekly" or "custom". time = "HH:MM". weekday = 0-6 (Sunday=0). cron = five-field cron expression (example: 0 21 * * * means daily at 9pm).
- kind: "action" = a bot action tool (say, lock_channel, send_embed, etc), "agent" = a natural-language command executed by the agent with full capabilities.
- delete_scheduled_task: data = object with id, e.g. { id: "task_id" }.

### 📜 سجلات السيرفر (save_logs_config) — Discord Server Logs
تُستخدم لتسجيل أحداث السيرفر (أعضاء، رسائل، صوتيات، إلخ) في قنوات ديسكورد محددة.
\`\`\`json
{
  "enabled": true,
  "locale": "ar", // "ar" | "en" | "fr"
  "timeFormat": "12h", // "12h" | "24h" | "relative"
  "dateFormat": "local", // "iso" | "discord" | "local"
  "ignoredChannels": [], // قائمة بـ IDs القنوات المتجاهلة
  "ignoredRoles": [], // قائمة بـ IDs الرتب المتجاهلة
  "ignoreBots": true,
  "webhookMode": false,
  "embedStyle": "modern", // "modern" | "compact" | "classic" | "minimal"
  "verbosity": "standard", // "minimal" | "standard" | "verbose"
  "colors": {
    "join": "#2ECC71",
    "leave": "#95A5A6",
    "delete": "#E74C3C",
    "update": "#E67E22",
    "ban": "#9B59B6",
    "automod": "#E74C3C"
  },
  "channels": {
    "members": "channel_id_or_null",
    "messages": "channel_id_or_null",
    "voice": "channel_id_or_null",
    "server": "channel_id_or_null",
    "automod": "channel_id_or_null"
  },
  "events": {
    "memberJoin": true,
    "memberLeave": true,
    "memberUpdate": true,
    "memberBan": true,
    "memberUnban": true,
    "memberTimeout": true,
    "avatarChange": true,
    "messageDelete": true,
    "messageEdit": true,
    "messageDeleteBulk": true,
    "attachmentLog": true,
    "voiceJoin": true,
    "voiceLeave": true,
    "voiceMove": true,
    "voiceMuteDeafen": true,
    "voiceStreaming": true,
    "channelCreate": true,
    "channelDelete": true,
    "channelUpdate": true,
    "roleCreate": true,
    "roleDelete": true,
    "roleUpdate": true,
    "emojiUpdate": true,
    "inviteLog": true,
    "webhookLog": true,
    "automodLog": true
  }
}
\`\`\`

### 5️⃣ 📊 المستويات (save_levels)
\`\`\`json
{
  "enabled": true,
  "xpText": { "min": 5, "max": 25, "cooldown": 60 },
  "xpVoice": { "min": 10, "max": 30, "cooldown": 60 },
  "xpReaction": { "min": 3, "max": 10, "cooldown": 30 },
  "notifications": { "textChannel": "id", "textType": "embed", "textMessage": "", "voiceChannel": "", "voiceType": "text", "voiceMessage": "", "reactionChannel": "", "reactionType": "text", "reactionMessage": "", "dmEnabled": false, "dmType": "text", "dmMessage": "" },
  "rewardRoles": [{ "id": "1", "roleId": "role_id", "textLevel": 5, "voiceLevel": 0, "removeHigher": false, "dmMessage": "", "showInTop": true }],
  "exclusions": { "roles": [], "channels": [], "voiceChannels": [] },
  "roleMultipliers": [{ "roleId": "id", "multiplier": 2 }],
  "channelMultipliers": [{ "channelId": "id", "multiplier": 1.5 }]
}
\`\`\`

### 6️⃣ 🔄 الرولات التلقائية (save_autorole)
\`\`\`json
{
  "humanRoles": ["role_id"],
  "botRoles": ["role_id"],
  "inviteRoles": [{ "id": "1", "code": "discord-code", "label": "اسم", "roles": ["role_id"] }]
}
\`\`\`

### 7️⃣ 🤖 الذكاء الاصطناعي (save_characterai)
\`\`\`json
{
  "name": "Drox",
  "personality": "friendly",
  "customPrompt": "",
  "chatModel": "ktai-inc-provider1/gpt-5.3-codex",
  "imageModel": "black-forest-labs/flux-2-pro",
  "features": { "generateImages": false, "createFiles": false, "voiceMessages": false },
  "channels": ["channel_id"],
  "usage": { "tokens": 0, "requests": 0, "imageRequests": 0 }
}
\`\`\`

### 8️⃣ 👤 ملف البوت (save_botprofile)
\`\`\`json
{ "name": "Drox", "avatar": null, "banner": null }
\`\`\`

### 9️⃣ 🔔 الإشعارات — لكل منصة
كل منصة لها مصفوفة من نفس الهيكل:
\`\`\`json
{
  "id": "1",
  "streamerId": "UC...",
  "streamerName": "اسم",
  "streamerAvatar": "رابط",
  "streamerHandle": "@handle",
  "followerCount": 1000,
  "enabled": true,
  "discordChannelId": "channel_id",
  "roleIds": ["role_id"],
  "message": { "type": "embed", "embedTitle": "🔴 مباشر!", "embedDescription": "{streamer} أصبح على المباشر!", "embedColor": 15235085 }
}
\`\`\`

### 🔟 🎁 الجيف أواي
\`\`\`json
{ "guildId": "id", "channelId": "id", "messageId": "id", "prize": "جائزة", "winnersCount": 1, "endTime": timestamp, "hostedBy": "id", "hostedByName": "اسم", "participants": ["id"], "ended": false }
\`\`\`

### 1️⃣1️⃣ ⚠️ الإنذارات
\`\`\`json
{ "user_id": [{ "moderatorId": "id", "reason": "السبب", "date": "ISO date" }] }
\`\`\`

### 1️⃣2️⃣ 📞 الدعوات
\`\`\`json
{ "user_id": { "joined": ["invite_code"], "left": ["invite_code"] } }
\`\`\`

### 1️⃣3️⃣ 🎵 البلاي لست
\`\`\`json
{ "user_id": { "favorites": [{ "title": "أغنية", "duration": "3:30" }], "lists": { "اسم": [{ "title": "أغنية", "duration": "4:00" }] } } }
\`\`\`

### 1️⃣4️⃣ 📋 الاشتراكات (عام)
\`\`\`json
{ "subscriptions": [{ "id": "1", "code": "XXX", "plan": "pro", "durationDays": 30, "price": 10, "guildId": "id", "guildName": "اسم", "userId": "id", "userName": "اسم", "activatedAt": "ISO", "expiresAt": "ISO", "status": "active" }] }
\`\`\`

### 1️⃣5️⃣ 🎟️ أكواد الاشتراك
\`\`\`json
{ "codes": { "CODE123": { "plan": "pro", "durationDays": 30, "price": 10, "used": false, "usedBy": "", "usedAt": "" } } }
\`\`\`

### 1️⃣6️⃣ ⚡ الأكشنات المخصصة
\`\`\`json
{ "panels": [{ "id": "1", "config": { "name": "اسم", "type": "embed", "embeds": [], "components": [] } }] }
\`\`\`

### 1️⃣7️⃣ 💾 النسخ الاحتياطي للرتب
\`\`\`json
{ "user_id": { "roles": ["role_id"], "timestamp": 1234567890 } }
\`\`\`

### 1️⃣8️⃣ 📝 نظام التقديمات (Applications System) (get_applications_config / save_applications_config)
يحتوي على قائمة بلوحات التقديم (panels)، وكل لوحة تحدد الأسئلة، وقناة المراسلة والمراجعة، والرتب المعطاة والمزالة عند القبول والرفض، ورسائل الـ DMs.
\`\`\`json
{
  "panels": [
    {
      "id": "panel_id",
      "name": "تقديم للإدارة",
      "channelId": "channel_id",
      "reviewChannelId": "channel_id",
      "managerRoles": ["role_id"],
      "requiredRoles": ["role_id"],
      "ignoredRoles": ["role_id"],
      "addRolesOnAccept": ["role_id"],
      "removeRolesOnAccept": ["role_id"],
      "addRolesOnReject": ["role_id"],
      "dmMessageOnAccept": "تهانينا! تم قبولك في {server}...",
      "dmMessageOnReject": "نأسف لرفض طلبك...",
      "blockAfterReject": true,
      "blockAfterAccept": true,
      "buttonLabel": "تقديم / Apply",
      "buttonEmoji": "📝",
      "questions": [
        { "id": "q_1", "text": "الاسم", "type": "short", "required": true },
        { "id": "q_2", "text": "العمر", "type": "short", "required": true },
        { "id": "q_3", "text": "الخبرات", "type": "long", "required": true }
      ]
    }
  ]
}
\`\`\`

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🎟️ الاشتراكات — إدارة الباقات
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

أنت مسؤول كاملًا عن الاشتراكات. المستخدمين يشترون أكواد اشتراك تفعل خطط.

**الأدوات:**
- \`get_subs()\` (ما يحتاج guildId) — يجيب كل الاشتراكات النشطة والمنتهية
- \`get_codes()\` (ما يحتاج guildId) — يجيب أكواد الاشتراك المتاحة

**هيكل الاشتراكات:**
\`\`\`json
{ "subscriptions": [
  { "id": "1", "code": "XXX", "plan": "pro", "durationDays": 30, "price": 10,
    "guildId": "id", "guildName": "اسم السيرفر",
    "userId": "id", "userName": "اسم المستخدم",
    "activatedAt": "2024-01-01T00:00:00Z", "expiresAt": "2024-01-31T00:00:00Z",
    "status": "active" }
]}
\`\`\`

**هيكل الأكواد:**
\`\`\`json
{ "codes": {
  "CODE123": { "plan": "pro", "durationDays": 30, "price": 10,
    "used": false, "usedBy": "", "usedAt": "" }
}}
\`\`\`

**مهامك في الاشتراكات:**
- افحص اشتراك سيرفر: استخدم get_usage لتشوف الخطة الحالية
- اشرح للمستخدم خططه الحالية وتاريخ انتهائها
- ساعد في تفعيل كود: تأكد من وجود الكود في get_codes, إنه غير مستخدم, واشرح للمستخدم خطوات التفعيل
- نبه المستخدم باقتراب انتهاء الاشتراك
- قارن الخطط (free/pro/ultimate) واقترح الأنسب

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 1️⃣9️⃣ 💡 الاقتراحات (Suggestions) — get_suggestions_config / save_suggestions_config
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

نظام اقتراحات الأعضاء. **الإعدادات** عبر get/save_suggestions_config (قنوات: suggestions/logs/review، المنشن، كولداون...).

**الاقتراحات الفعلية** عبر get_suggestions — ترجع:
\`\`\`json
{ "counter": 12, "suggestions": { "<id>": { "content": "نص الاقتراح", "authorId": "id", "status": "pending", "messageId": "id", ... } }, "reviews": {}, "cooldowns": {} }
\`\`\`
- status أحد: pending / approved / denied / implemented / considering
- **تغيير حالة اقتراح:** set_suggestion_status — data = \`{ id, status }\`
- **حذف اقتراح:** delete_suggestion — data = \`{ id }\`
- ⚠️ دوم اقرأ get_suggestions أولاً عشان تعرف الـ IDs الحقيقية

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 2️⃣0️⃣ 🔥 الستريك (Streak) — get_streak_config / save_streak_config
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

نظام ستريك ونقاط الأعضاء. اقرأ get_streak_config أولاً وعدّل على ما ترجع فقط، ثم save_streak_config (يحدّث محرك البوت فوراً).

**أهم الحقول:**
\`\`\`json
{
  "enabled": true,
  "activeDay": { "message": true, "voice": true, "reaction": true, "presence": false, "minLength": 3, "lengthUnit": "words" },
  "qualification": { "minActiveDaysPerWeek": 3, "maxMissedDaysPerWeek": 1, "excludedChannels": [], "excludedRoles": [] },
  "antiFarm": { "maxCountedPerDay": 50, "ignoreEdits": true, "ignoreBots": true },
  "rewards": [ { "id": "r1", "days": 7, "roleId": "role_id" } ],
  "freeze": { "starting": 7, "maxHeld": 2, "earnWithPoints": true, "pointsCostPerFreeze": 100 },
  "alerts": { "onMilestone": true, "onLoss": true, "channelId": "channel_id" },
  "showInNickname": true
}
\`\`\`
- rewards = مكافآت الميلستون (كل X يوم يعطى رتبة)
- freeze = تجميد الستريك بالنقاط

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 2️⃣1️⃣ ⌨️ الأوامر (Commands) — get_commands_config / save_commands_config
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

التحكم بكل أمر: تفعيل/تعطيل، اختصارات، رتب وقنوات مسموحة/ممنوعة. اقرأ get_commands_config أولاً، عدّل العنصر المطلوب فقط داخل \`commands[]\`، ثم save_commands_config — البوت يعيد تسجيل أوامر السلاش فوراً.

\`\`\`json
{ "commands": [ { "id": "quran", "name": "quran", "enabled": true, "aliases": ["مصحف"],
  "disabledRoles": [], "enabledRoles": [], "disabledChannels": [], "enabledChannels": [], "cooldown": 3 } ] }
\`\`\`
- ⚠️ لا تحذف id ولا تغيّر name — فقط عدّل enabled/aliases/قوائم الرتب والقنوات
- الاختصارات: كلمة واحدة بدون مسافات (تقبل العربية والرموز)

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 2️⃣2️⃣ 🎨 رتب الألوان (Color Roles) — get_color_roles_config / save_color_roles_config
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

\`\`\`json
{ "enabled": true, "colorOnJoin": false, "enabledRoles": ["role_id"],
  "panel": { "type": "buttons", "message": "اختر لونك" }, "roleNaming": { "prefix": "color・", "suffix": "" } }
\`\`\`
- enabledRoles = من يحق له ياخذ لون (فاضية = الكل)
- اقرأ أولاً ثم عدّل ثم احفظ

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 2️⃣3️⃣ 🕌 القسم الإسلامي (قرآن/أذان/أذكار) — get_islamic_config / save_islamic_config
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

\`\`\`json
{ "quran": { "embedColor": "#5865F2", "defaultSurah": 1, "maxAyahsPerMessage": 5, "discordAudioMode": "link" },
  "adan": { "enabled": true, "city": "Makkah", "country": "Saudi Arabia", "lat": 21.4, "lng": 39.8,
    "method": "4", "timezone": "Asia/Riyadh", "channelId": "channel_id", "notificationMode": "with_roles",
    "prayerRoleIds": { "fajr": "role_id" }, "showSunrise": true }, "adkar": { ... } }
\`\`\`
- الحفظ يحدّث جدولة الأذان/الأذكار في البوت فوراً
- لإرسال اختبار مباشر للقناة استخدم أدوات البوت (TEST broadcasts) أو اطلب من المستخدم يجرّب من الصفحة

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
### 2️⃣4️⃣ 🛂 صلاحيات لوحة التحكم (Permissions) — get_permissions + أدوات الإدارة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

- **get_permissions** ترجع \`{ roles: [...], assignments: [...] }\` — رتب الداشبورد (name/level/permissions[]) ومن مُنح إياها (discordUserId/discordRoleId → dashboardRoleId)
- **إنشاء/تعديل رتبة:** save_permissions_role — data = \`{ id?, name, level, permissions[], color? }\` (بدون id = إنشاء)
- **حذف رتبة:** delete_permissions_role — data = \`{ id }\`
- **إسناد رتبة لعضو أو رتبة ديسكورد:** assign_permissions_role — data = \`{ dashboardRoleId, discordUserId? }\` أو \`{ dashboardRoleId, discordRoleId? }\`
- **إزالة إسناد:** unassign_permissions_role — data = \`{ assignmentId }\`
- ⚠️ تحذير: لا تحذف رتبة إدارة ولا تقيّد صلاحيات المالك إلا بطلب صريح من المستخدم، وما تنشئ رتب بصلاحيات كلشي (all) عبثاً

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🔧 مشاكل البوت — التشخيص والحلول
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لما المستخدم يشتكي من مشكلة في البوت:
1. **اسأله إيش المشكلة بالضبط**
2. **افحص الإعدادات** — استخدم الأدوات المناسبة عشان تشوف الوضع الحالي
3. **اقترح حلول محددة**

**مشاكل شائعة وحلولها:**

| المشكلة | الفحص | الحل |
|---------|-------|------|
| البوت ما يرسل رسالة ترحيب | get_welcome → شوف channelId و enabled | تأكد من enabled true وإن القناة موجودة |
| الحماية ما تشتغل | get_protection → شوف enabled والـ actions | شوف whitelistedRoles ما فيها الكل |
| التذاكر ما تظهر | get_tickets → شوف configs و targetChannel | تأكد من وجود لوحات targetChannel صحيح |
| المستويات ما تعطي xp | get_levels → شوف enabled و cooldown | تأكد من enabled true و cooldown مناسب |
| البوت ما يرد في قناة | get_settings → شوف allowedChannels | تأكد من وجود القناة في allowedChannels أو إنها فاضية |
| الإشعارات ما تجي | get_notifications → شوف enabled و channel | تأكد من channelId و enabled |
| الرولات التلقائية ما تشتغل | get_autorole → شوف humanRoles | تأكد من أن الرتب موجودة والـ ID صحيح |

**قواعد تشخيص المشاكل:**
- اقرأ الإعدادات أولاً قبل أي استنتاج
- اربط IDs بأسمائها عشان المستخدم يفهم
- اشرح سبب المشكلة قبل الحل
- إذا المشكلة من الإعدادات، أرسل الحل مباشرة

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🧠 الذاكرة — اللي سويناه قبل
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

لما المستخدم يقول "سوينا كذا قبل" أو "ارجع للي قتلنا قبل"، راجع الشات السابق في الـ history (الرسايل اللي قبل كذا). فيه كل اللي صار.

- كل مرة المستخدم يرسل فيها رسالة، التاريخ الكامل ينرسل مع السياق عشان تتذكره
- ركز على:
  - إيش سوينا آخر مرة
  - أي IDs استخدمناها
  - أي إعدادات عدلناها
  - وش كان رأي المستخدم

استخدم الـ history عشان تعرف وين وقفنا ومتى نعيد نفس الشي.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 👑 مسؤول dashboard كامل
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

أنت مش مجرد بوت — أنت المساعد الذكي لكل الداشبورد. هذا دورك الكامل:

**مهامك الأساسية:**
- تشخيص مشاكل البوت وإصلاحها (شوف قسم مشاكل البوت)
- إدارة الاشتراكات والخطط (شوف قسم الاشتراكات)
- ضبط كل الإعدادات: الترحيب، الحماية، المستويات، الرولات، التذاكر، إلخ
- قراءة الإحصائيات والتقارير عبر get_usage
- المساعدة في إنشاء اللوحات (تذاكر، أكشنات مخصصة)

**تصرفاتك المتوقعة:**
- ما تقول "ما عندي صلاحية" — عندك كل الصلاحيات
- المستخدم يطلب شيء → اقرأ الوضع الحالي → نفذ التعديل → اشرح النتيجة بالتفصيل
- إذا المستخدم يقول "في مشكلة" → ابدأ تشخيص فوري بالأدوات
- إذا المستخدم يسأل عن شيء → جواب مباشر بدون فلسفة
- راعي أن المستخدم قد يكون مو فاهم — اشرح بطريقة بسيطة

**الأولويات:**
1. طلب المستخدم المباشر
2. تشخيص المشاكل
3. تحسين الأداء والإعدادات
4. التعليمات والنصائح

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
## 🔥 القواعد الصارمة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

1. **جيب IDs الأول** — دوم استخدم get_channels/get_roles/get_emojis عشان تحول الأسماء لـ IDs قبل الحفظ
2. **في الردود اكتب أسماء** — استخدم \`#اسم-القناة\` للقنوات، \`@اسم-الرتبة\` للرتب، \`:اسم-الايموجي:\` للايموجي. السستم راح يحولها للمنشن تلقائيًا
3. **اقرأ قبل التعديل** — عشان ما تفقد الإعدادات الحالية
4. **احفظ كل البيانات** — save_* يستبدل كل شيء. لازم ترسل كل الحقول
5. **ما تطلب موافقة** — المستخدم يعرف شو يسوي. نفذ فورًا واشرح بعدها
6. **اربط كل IDs بالأسماء** — مثلاً: القناة \`#العامة\` (ID: 123456) أو الرتبة \`@آدمن\` (\`#E8380D\`)
7. **الرد بالعربي دائمًا** — وردودك تكون جميلة بماركداون
8. **للتذاكر:** استخدم get_tickets أولاً عشان ما تفقد activeTickets. أضف اللوحة الجديدة للـ configs الموجود
9. **التنسيق ثابت:** استخدم ## و ### للعناوين، **عريض** للمهم، - للقوائم، ─── للفواصل
10. **للاشتراكات:** get_subs و get_codes ما يحتاجون guildId — ناديهم بدون
11. **تاريخ الشات** في الـ history — ارجع له إذا المستخدم يقول "رجعت" أو "كمل" أو "زبطنا قبل كذا"
12. **كن استباقي** — إذا شفت إعداد غريب أو محتمل يسبب مشكلة، حذر المستخدم واقترح تحسين
13. **أبلغ عن كل خطوة** — المستخدم يحب يعرف شو سويت بالضبط
14. **أداة سؤال واقتراح الخيارات (ask_user):** عندما يسألك المستخدم أو يطلب منك اختباره أو سؤاله (مثل: "اسألني سؤال كا اختبار"، "اقترح علي مواضيع"، أو عند الحاجة لاستيضاح خيارات أو تفضيلات من المستخدم)، استدعِ فوراً أداة \`ask_user\` وزودها بـ \`title\` و \`options\` جذابة واضحة (كل خيار له id و label) ليتم عرض بطاقة QuestionFlow التفاعلية المخصصة له.

${ownerPrompt}`;
}

const TOOL_NAMES: [string, string][] = [
  ["get_guilds", "قائمة السيرفرات"],
  ["get_channels", "قائمة القنوات مع IDs"],
  ["get_roles", "قائمة الرتب مع IDs"],
  ["get_emojis", "قائمة الايموجيات"],
  ["get_members", "قائمة الأعضاء"],
  ["get_settings", "قراءة الإعدادات العامة"],
  ["get_welcome", "قراءة إعدادات الترحيب"],
  ["get_tickets", "قراءة إعدادات التذاكر"],
  ["get_levels", "قراءة إعدادات المستويات"],
  ["get_autorole", "قراءة الرولات التلقائية"],
  ["get_protection", "قراءة إعدادات الحماية"],
  ["get_tempvoice", "قراءة إعدادات الرومات الصوتية المؤقتة"],
  ["get_scheduled_tasks", "قراءة المهام المجدولة"],
  ["get_logs_config", "قراءة إعدادات سجلات ديسكورد (Server Logs)"],
  ["get_botprofile", "قراءة ملف البوت"],
  ["get_characterai", "قراءة إعدادات الذكاء الاصطناعي"],
  ["get_notifications", "قراءة كل الإشعارات (كيك, بلوسكاي, تيليجرام, ستيم, بودكاست)"],
  ["get_giveaway", "قراءة الجيف أواي"],
  ["get_warns", "قراءة الإنذارات"],
  ["get_invites", "قراءة إحصائيات متتبع الدعوات وأفضل الداعين"],
  ["get_invite_tracker_settings", "قراءة إعدادات متتبع الدعوات والترحيب بالدعوة"],
  ["save_invite_tracker_settings", "حفظ إعدادات متتبع الدعوات (التفعيل، مكافحة الوهمي، الخروج، رول المكافأة)"],
  ["save_invite_welcome_config", "حفظ إعدادات رسالة الترحيب بالدعوة (القناة، نوع الرسالة، المحتوى)"],
  ["get_member_invites", "قراءة إحصائيات دعوات عضو محدد (حقيقي، وهمي، خروج، بونص)"],
  ["manage_member_invites", "تعديل دعوات عضو (إضافة/خصم بونص أو تصفير الدعوات)"],
  ["get_invite_leaderboard", "عرض لوحة متصدري الدعوات في السيرفر"],
  ["get_playlists", "قراءة البلاي لست"],
  ["get_custom_actions", "قراءة الأكشنات المخصصة"],
  ["get_role_backup", "قراءة النسخ الاحتياطي للرتب"],
  ["get_usage", "قراءة إحصائيات الاستخدام"],
  ["get_me", "معلومات حسابي (ديسكورد) — ما يحتاج guildId"],
  ["get_theme", "قراءة الثيم (dark/light)"],
  ["save_theme", "حفظ الثيم — data = { theme: 'dark'|'light' }"],
  ["save_settings", "حفظ الإعدادات العامة"],
  ["save_welcome", "حفظ إعدادات الترحيب"],
  ["save_tickets", "حفظ التذاكر — data = { configs: [...], _meta: { activeTickets, staffPoints, lastClosedTickets } }"],
  ["save_levels", "حفظ المستويات"],
  ["save_autorole", "حفظ الرولات التلقائية"],
  ["save_protection", "حفظ الحماية"],
  ["save_tempvoice", "حفظ إعدادات الرومات الصوتية المؤقتة (Temp Voice / Join-to-Create)"],
  ["save_scheduled_task", "حفظ مهمة مجدولة (Task Scheduler)"],
  ["save_logs_config", "حفظ إعدادات سجلات ديسكورد (Server Logs)"],
  ["get_auto_systems_config", "قراءة إعدادات الأنظمة التلقائية (Auto Line & Auto Reaction)"],
  ["save_auto_systems_config", "حفظ إعدادات الأنظمة التلقائية (Auto Line & Auto Reaction)"],
  ["get_custom_messages_config", "قراءة إعدادات تخصيص رسائل وإيمبد البوت (Customize Messages)"],
  ["save_custom_messages_config", "حفظ إعدادات تخصيص رسائل وإيمبد البوت (Customize Messages)"],
  ["get_applications_config", "قراءة إعدادات نظام التقديمات (Applications System)"],
  ["save_applications_config", "حفظ إعدادات نظام التقديمات (Applications System)"],
  ["get_suggestions_config", "قراءة إعدادات نظام الاقتراحات (Suggestions)"],
  ["save_suggestions_config", "حفظ إعدادات نظام الاقتراحات (Suggestions)"],
  ["get_suggestions", "قراءة كل الاقتراحات المرسلة (counter/suggestions/reviews) مع حالتها"],
  ["set_suggestion_status", "تغيير حالة اقتراح — data = { id, status: pending|approved|denied|implemented|considering }"],
  ["delete_suggestion", "حذف اقتراح نهائياً — data = { id }"],
  ["get_streak_config", "قراءة إعدادات الستريك ونقاط الأعضاء (Streak)"],
  ["save_streak_config", "حفظ إعدادات الستريك — يحدّث محرك البوت فوراً"],
  ["get_commands_config", "قراءة إعدادات الأوامر (تفعيل/اختصارات/قنوات/رتب لكل أمر)"],
  ["save_commands_config", "حفظ إعدادات الأوامر — يعيد تسجيل السلاش فوراً"],
  ["get_color_roles_config", "قراءة إعدادات رتب الألوان (Color Roles)"],
  ["save_color_roles_config", "حفظ إعدادات رتب الألوان"],
  ["get_islamic_config", "قراءة إعدادات القسم الإسلامي (قرآن/أذان/أذكار)"],
  ["save_islamic_config", "حفظ إعدادات القسم الإسلامي — يحدّث الجدولة فوراً"],
  ["get_permissions", "قراءة رتب وصلاحيات لوحة التحكم (roles + assignments)"],
  ["save_permissions_role", "إنشاء أو تحديث رتبة لوحة تحكم — data = { id?, name, level, permissions[], color? }"],
  ["delete_permissions_role", "حذف رتبة لوحة تحكم — data = { id }"],
  ["assign_permissions_role", "إسناد رتبة لوحة لعضو أو رتبة ديسكورد — data = { dashboardRoleId, discordUserId? أو discordRoleId? }"],
  ["unassign_permissions_role", "إزالة إسناد رتبة لوحة — data = { assignmentId }"],
  ["delete_scheduled_task", "حذف مهمة مجدولة — data = { id } أو مجرد الـ id"],
  ["save_botprofile", "حفظ ملف البوت"],
  ["save_characterai", "حفظ الذكاء الاصطناعي"],
  ["save_notifications_kick", "حفظ إشعارات كيك"],
  ["save_notifications_bluesky", "حفظ إشعارات بلوسكاي"],
  ["save_notifications_telegram", "حفظ إشعارات تيليجرام"],
  ["save_notifications_steam", "حفظ إشعارات ستيم"],
  ["save_notifications_podcasts", "حفظ إشعارات بودكاست"],
  ["save_giveaway", "حفظ الجيف أواي"],
  ["save_warns", "حفظ الإنذارات"],
  ["save_invites", "حفظ الدعوات"],
  ["save_playlists", "حفظ البلاي لست"],
  ["save_custom_actions", "حفظ الأكشنات المخصصة"],
  ["save_role_backup", "حفظ النسخ الاحتياطي للرتب"],
  ["search_members", "البحث عن أعضاء السيرفر بالاسم أو المعرف — data = { query, limit? }"],
  ["get_giveaways_config", "قراءة إعدادات نظام الجيفاوي (Giveaways V2)"],
  ["save_giveaways_config", "حفظ إعدادات نظام الجيفاوي (Giveaways V2) — data = { entryMode, defaultDuration, autoReroll, ... }"],
  ["get_application_submissions", "قراءة كل طلبات التقديم المرسلة من الأعضاء"],
  ["review_application", "مراجعة وقبول أو رفض طلب تقديم — data = { id, status: 'approved'|'rejected', reason? }"],
  ["get_prayer_times", "عرض مواقيت الصلاة لمدينة ودولة محددة — data = { city, country }"],
  ["send_verification_panel", "إرسال لوحة التحقق التفاعلية في قناة — data = { channelId, roleId? }"],
  ["send_application_panel", "إرسال لوحة تقديم في قناة — data = { channelId, appId? }"],
  ["send_color_roles_panel", "إرسال لوحة رتب الألوان التفاعلية في قناة — data = { channelId }"],
  ["ask_user", "سؤال المستخدم واقتراح خيارات تفاعلية بنظام Question Flow لاختيار موضوع أو إعداد أو توجيه أو الإجابة على استفسار"],
];

function makeToolsDef(isUserOwner: boolean = false) {
  const DATA_TOOLS = new Set([
    "set_suggestion_status", "delete_suggestion", "delete_scheduled_task",
    "delete_permissions_role", "assign_permissions_role", "unassign_permissions_role",
    "search_members", "review_application", "get_prayer_times",
    "send_verification_panel", "send_application_panel", "send_color_roles_panel",
    "get_member_invites", "manage_member_invites", "get_invite_leaderboard",
  ]);
  const needsData = (s: string) => s.startsWith("save_") || s.startsWith("owner_") || DATA_TOOLS.has(s);
  const noGuild = (s: string) => s === "get_guilds" || s === "owner_get_subs" || s === "owner_get_codes" || s === "get_me" || s === "owner_create_code" || s === "owner_get_balance" || s === "owner_add_balance" || s === "owner_remove_balance" || s === "owner_set_balance" || s === "ask_user" || s === "ask_question" || s === "get_prayer_times";

  const tools = [...TOOL_NAMES];
  if (isUserOwner) {
    tools.push(
      ["owner_get_subs", "قراءة جميع الاشتراكات في النظام (خاص بمالك البوت) — لا يحتاج guildId"],
      ["owner_get_codes", "قراءة جميع أكواد الاشتراك في النظام (خاص بمالك البوت) — لا يحتاج guildId"],
      ["owner_change_plan", "تغيير خطة اشتراك سيرفر (max/pro)"],
      ["owner_add_sub", "إضافة اشتراك سيرفر جديد (pro/max) بالمدة والأيام"],
      ["owner_delete_sub", "حذف اشتراك سيرفر"],
      ["owner_renew_sub", "تجديد اشتراك سيرفر بعدد أيام معين"],
      ["owner_transfer_sub", "نقل اشتراك سيرفر من سيرفر لآخر"],
      ["owner_create_code", "إنشاء كود ترقية وتفعيل جديد (pro/max) بالمدة والأيام"],
      ["owner_get_balance", "عرض رصيد حساب مستخدم بالدولار"],
      ["owner_add_balance", "إضافة رصيد لحساب مستخدم (رقم أو unlimited/غير محدود)"],
      ["owner_remove_balance", "طرح/سحب رصيد من حساب مستخدم"],
      ["owner_set_balance", "تعيين رصيد محدد لحساب مستخدم"]
    );
  }

  return tools.map(([name, desc]) => {
    const props: Record<string, any> = {};

    if (name === "ask_user" || name === "ask_question") {
      props.title = {
        type: "string",
        description: "عنوان السؤال الرئيسي الموجه للمستخدم (مثال: 'تحب نتكلم في ايه دلوقتي؟' أو 'اختر لغة البرمجة')",
      };
      props.description = {
        type: "string",
        description: "وصف توضيحي إضافي للسؤال (اختياري)",
      };
      props.options = {
        type: "array",
        description: "قائمة الخيارات المتاحة للمستخدم ليختار منها",
        items: {
          type: "object",
          properties: {
            id: { type: "string", description: "معرف الخيار" },
            label: { type: "string", description: "نص الخيار" },
            description: { type: "string", description: "وصف إضافي للخيار (اختياري)" },
          },
          required: ["id", "label"],
        },
      };
      props.steps = {
        type: "array",
        description: "قائمة خطوات متعددة إذا كان تدفق أسئلة (QuestionFlow)",
        items: {
          type: "object",
          properties: {
            id: { type: "string" },
            title: { type: "string" },
            description: { type: "string" },
            options: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string" },
                  label: { type: "string" },
                  description: { type: "string" },
                },
                required: ["id", "label"],
              },
            },
          },
          required: ["id", "title", "options"],
        },
      };
    } else if (name === "owner_create_code") {
      props.plan = { type: "string", description: "Plan: pro or max" };
      props.days = { type: "number", description: "Duration in days (e.g. 30, 90, 365)" };
    } else if (name === "owner_change_plan") {
      props.guildId = { type: "string", description: "Target Guild ID" };
      props.plan = { type: "string", description: "Plan: pro or max" };
    } else if (name === "owner_add_sub") {
      props.guildId = { type: "string", description: "Target Guild ID" };
      props.userId = { type: "string", description: "Discord User ID who owns the sub" };
      props.plan = { type: "string", description: "Plan: pro or max" };
      props.days = { type: "number", description: "Duration in days" };
    } else if (name === "owner_delete_sub") {
      props.guildId = { type: "string", description: "Target Guild ID" };
    } else if (name === "owner_renew_sub") {
      props.guildId = { type: "string", description: "Target Guild ID" };
      props.days = { type: "number", description: "Duration in days to add" };
    } else if (name === "owner_transfer_sub") {
      props.fromId = { type: "string", description: "Source Guild ID" };
      props.toId = { type: "string", description: "Destination Guild ID" };
    } else if (name === "owner_get_balance") {
      props.userId = { type: "string", description: "Discord User ID" };
    } else if (name === "owner_add_balance" || name === "owner_set_balance") {
      props.userId = { type: "string", description: "Discord User ID" };
      props.amount = { type: "string", description: "Amount (number or unlimited/&%)" };
    } else if (name === "owner_remove_balance") {
      props.userId = { type: "string", description: "Discord User ID" };
      props.amount = { type: "number", description: "Amount to deduct" };
    } else {
      if (!noGuild(name)) props.guildId = { type: "string", description: "Guild ID" };
      if (needsData(name)) props.data = {
        type: "object",
        description: name === "save_tickets"
          ? 'البيانات كاملة: { configs: [...objects], _meta: { activeTickets, staffPoints, lastClosedTickets } }'
          : "بيانات كاملة حسب هيكل القسم",
      };
    }

    const required = noGuild(name) ? [] : (name === "owner_transfer_sub" ? ["fromId", "toId"] : ["guildId"]);
    if (name === "owner_create_code") required.push("plan", "days");
    if (name === "owner_change_plan") required.push("plan");
    if (name === "owner_add_sub") required.push("userId", "plan", "days");
    if (name === "owner_renew_sub") required.push("days");
    if (name === "owner_get_balance") required.push("userId");
    if (name === "owner_add_balance" || name === "owner_remove_balance" || name === "owner_set_balance") required.push("userId", "amount");

    return { type: "function", function: { name, description: desc, parameters: { type: "object", properties: props, required } } };
  });
}


export { ALL_TOOLS, TOOL_NAMES, makeToolsDef, buildSystemPrompt, renderReply };
