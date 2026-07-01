import type { Express, Request, Response } from "express";
import crypto from "crypto";
import { getEnv } from "../../shared/config/env.js";
import { getDiscordToken, getSessionUser, fetchUserGuilds } from "../lib/auth.js";
import { repos } from "../../shared/repos/registry.js";
import { mergeTempVoiceConfig } from "../../shared/config/temp-voice-defaults.js";
import { normalizeTask as normalizeSchedulerTask } from "../../shared/config/scheduler-defaults.js";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { rateLimiter } from "../middleware/rate-limiter.js";

const DISCORD_API_URL = "https://discord.com/api/v10";
const BASE_PATH = process.cwd();

// 20 agent requests per minute per IP — prevents AI API cost exhaustion and DoS
const agentLimiter = rateLimiter({ windowMs: 60_000, maxRequests: 20, keyPrefix: "ai-agent" });

interface ToolResponse {
  success: boolean;
  data?: any;
  error?: string;
}

function jsonFile(guildId: string, relPath: string, data?: any): ToolResponse {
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

function jsonFileGlobal(relPath: string, data?: any): ToolResponse {
  const fullPath = join(BASE_PATH, relPath);
  if (data !== undefined) {
    writeFileSync(fullPath, JSON.stringify(data, null, 2));
    return { success: true, data };
  }
  if (!existsSync(fullPath)) return { success: true, data: null };
  try { return { success: true, data: JSON.parse(readFileSync(fullPath, "utf-8")) }; }
  catch { return { success: true, data: null }; }
}

function getNotificationsFiles(guildId: string) {
  const dir = join(BASE_PATH, "discord_bot");
  const platforms = ["youtube", "twitch", "tiktok", "kick"];
  const result: Record<string, any> = {};
  for (const plat of platforms) {
    const f = join(dir, `notifications_${guildId}_${plat}.json`);
    if (existsSync(f)) {
      try { result[plat] = JSON.parse(readFileSync(f, "utf-8")); }
      catch { result[plat] = []; }
    } else { result[plat] = []; }
  }
  return result;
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
let _cachedChannels: { id: string; name: string; type: number }[] = [];
let _cachedRoles: { id: string; name: string; color: number }[] = [];
let _cachedEmojis: { id: string; name: string; animated: boolean }[] = [];

function renderReply(reply: string): string {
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

  // ── Read ──
  get_settings: async (_d: string, g: string) => ({ success: true, data: await repos.guildSettingsRepo.getByGuildId(g) }),
  get_welcome: async (_d: string, g: string) => ({ success: true, data: await repos.welcomeRepo.getByGuildId(g) }),
  get_tickets: async (_d: string, g: string) => {
    try {
      const guildTickets = await repos.ticketRepo.getByGuildId(g);
      const configs = Object.values(guildTickets).map((t: any) => ({ ...t }));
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
  get_invites: (_d: string, g: string) => jsonFile(g, "discord_bot/data/invites.json"),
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
      const tasks = (Array.isArray(raw) ? raw : []).map((t: any) => normalizeSchedulerTask(t));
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
      const idx = tasks.findIndex((t: any) => t.id === task.id);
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
      const tasks = (Array.isArray(raw) ? raw : []).filter((t: any) => t.id !== id);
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
  save_notifications_youtube: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "youtube", data),
  save_notifications_twitch: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "twitch", data),
  save_notifications_tiktok: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "tiktok", data),
  save_notifications_kick: (_d: string, g: string, data: any) => saveNotificationsPlatform(g, "kick", data),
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
      const OWNER_ID = "1046437379935834152";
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

### 📖 قراءة الإعدادات
get_settings • get_welcome • get_tickets • get_levels • get_autorole
get_protection • get_botprofile • get_characterai • get_notifications
get_giveaway • get_warns • get_invites • get_playlists
get_subs • get_codes • get_custom_actions • get_role_backup • get_usage

### 💾 حفظ الإعدادات
save_settings • save_welcome • save_tickets • save_levels
save_autorole • save_protection • save_botprofile • save_characterai
save_notifications_youtube • save_notifications_twitch • save_notifications_tiktok • save_notifications_kick
save_giveaway • save_warns • save_invites • save_playlists
save_custom_actions • save_role_backup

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
    "placeholder": "اختر...",
    "options": [{ "label": "نقل", "value": "move", "emoji": "📂" }]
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
  "antiSwear": { "enabled": true, "action": "timeout", "words": ["كلمة1", "كلمة2"], "limit": 3, "interval": 10, "duration": 300 },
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
  ["get_notifications", "قراءة كل الإشعارات (يوتيوب, تويتش, تيك توك, كيك)"],
  ["get_giveaway", "قراءة الجيف أواي"],
  ["get_warns", "قراءة الإنذارات"],
  ["get_invites", "قراءة الدعوات"],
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
  ["delete_scheduled_task", "حذف مهمة مجدولة — data = { id } أو مجرد الـ id"],
  ["save_botprofile", "حفظ ملف البوت"],
  ["save_characterai", "حفظ الذكاء الاصطناعي"],
  ["save_notifications_youtube", "حفظ إشعارات يوتيوب"],
  ["save_notifications_twitch", "حفظ إشعارات تويتش"],
  ["save_notifications_tiktok", "حفظ إشعارات تيك توك"],
  ["save_notifications_kick", "حفظ إشعارات كيك"],
  ["save_giveaway", "حفظ الجيف أواي"],
  ["save_warns", "حفظ الإنذارات"],
  ["save_invites", "حفظ الدعوات"],
  ["save_playlists", "حفظ البلاي لست"],
  ["save_custom_actions", "حفظ الأكشنات المخصصة"],
  ["save_role_backup", "حفظ النسخ الاحتياطي للرتب"],
];

function makeToolsDef(isUserOwner: boolean = false) {
  const needsData = (s: string) => s.startsWith("save_") || s.startsWith("owner_");
  const noGuild = (s: string) => s === "get_guilds" || s === "owner_get_subs" || s === "owner_get_codes" || s === "get_me" || s === "owner_create_code" || s === "owner_get_balance" || s === "owner_add_balance" || s === "owner_remove_balance" || s === "owner_set_balance";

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

    if (name === "owner_create_code") {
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

export function registerAiAgentRoutes(app: Express) {
  // ─── Chat sessions endpoints ──────────────────────────────────
  app.get("/api/ai/conversations", async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const guildId = req.query.guildId as string;
    if (!guildId) return res.status(400).json({ error: "guildId is required" });

    try {
      const list = await repos.aiConversationRepo.getByGuildUser(guildId, user.discordId) as any[];
      const mapped = list.map(c => ({
        id: c._id,
        title: c.title || "New Chat",
        guildId: c.guildId,
        guildName: c.metadata?.guildName || "",
        createdAt: new Date(c.createdAt || Date.now()).getTime(),
        updatedAt: new Date(c.updatedAt || Date.now()).getTime(),
        totalMessages: c.totalMessages || 0,
        messages: [],
      }));
      res.json(mapped);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/ai/conversations/:id", async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;

    try {
      const conv = await repos.aiConversationRepo.getById(id) as any;
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      if (conv.userId !== user.discordId) return res.status(403).json({ error: "Forbidden" });

      const messages = await repos.aiConversationRepo.getMessages(id);
      res.json({
        id: conv._id,
        title: conv.title || "New Chat",
        guildId: conv.guildId,
        guildName: conv.metadata?.guildName || "",
        createdAt: new Date(conv.createdAt || Date.now()).getTime(),
        updatedAt: new Date(conv.updatedAt || Date.now()).getTime(),
        totalMessages: conv.totalMessages || messages.length,
        messages,
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/ai/conversations", async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { guildId, guildName } = req.body;
    if (!guildId) return res.status(400).json({ error: "guildId is required" });

    const id = req.body.id || crypto.randomUUID();

    try {
      const conv = {
        _id: id,
        guildId,
        userId: user.discordId,
        title: "New Chat",
        plan: "free",
        metadata: { guildName },
      };
      await repos.aiConversationRepo.save(id, conv);

      res.json({
        id,
        title: "New Chat",
        guildId,
        guildName,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        totalMessages: 0,
        messages: [],
      });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/ai/conversations/:id", async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });

    const { id } = req.params;

    try {
      const conv = await repos.aiConversationRepo.getById(id) as any;
      if (!conv) return res.status(404).json({ error: "Conversation not found" });
      if (conv.userId !== user.discordId) return res.status(403).json({ error: "Forbidden" });

      await repos.aiConversationRepo.delete(id);
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ─── Agent Generation Endpoint ────────────────────────────────
  app.post("/api/ai/agent", agentLimiter, async (req: Request, res: Response) => {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) return res.status(401).json({ error: "Unauthorized" });
    const token = auth.split(" ")[1];
    const user = await getSessionUser(token);
    if (!user) return res.status(401).json({ error: "Unauthorized" });
    const discordToken = await getDiscordToken(token);
    if (!discordToken) return res.status(401).json({ error: "No Discord token" });

    const { message, guildId, guildName, conversationId, history = [], stream } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message is required" });

    // ── SECURITY: Verify the caller has ADMINISTRATOR access to guildId ──────
    const ownerIds = (process.env.BOT_OWNER_ID || "1046437379935834152")
      .split(",")
      .map((id) => id.trim());
    const isUserOwner = user.discordId ? ownerIds.includes(user.discordId) : false;

    if (guildId && !isUserOwner) {
      try {
        const rawGuilds = await fetchUserGuilds(discordToken);
        const matchedGuild = rawGuilds.find((g: any) => g.id === guildId);
        const hasAdminAccess = matchedGuild &&
          (BigInt(matchedGuild.permissions) & BigInt(0x8)) === BigInt(0x8);
        if (!hasAdminAccess) {
          return res.status(403).json({ error: "Forbidden - You do not have admin access to this server" });
        }
      } catch {
        return res.status(403).json({ error: "Forbidden - Could not verify server access" });
      }
    }
    // ────────────────────────────────────────────────────────────────────────

    const env = getEnv();
    const apiKey = env.AI_API_KEY || env.KTAI_API_KEY || process.env.OPENROUTER_API_KEY;
    if (!apiKey) return res.status(500).json({ error: "AI API key not configured" });

    // Validate conversation access and load history if conversationId is provided
    let finalHistory = history;
    if (conversationId) {
      let conv = await repos.aiConversationRepo.getById(conversationId) as any;
      if (!conv) {
        conv = {
          _id: conversationId,
          guildId,
          userId: user.discordId,
          title: "New Chat",
          plan: "free",
          metadata: { guildName },
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        await repos.aiConversationRepo.save(conversationId, conv);
      }
      if (conv.userId !== user.discordId) return res.status(403).json({ error: "Forbidden" });

      const savedMsgs = await repos.aiConversationRepo.getMessages(conversationId) as any[];
      finalHistory = savedMsgs
        .filter((m) => m.role !== "assistant" || m.content || m.error)
        .map((m) => ({ role: m.role, content: m.content || "" }));

      // Save user message to database immediately
      const userMsg = {
        id: `user_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: "user",
        content: message,
        createdAt: new Date(),
      };
      await repos.aiConversationRepo.addMessage(conversationId, userMsg);
    }

    // isUserOwner is computed above before the guild access check
    const systemPrompt = buildSystemPrompt(guildId, guildName, isUserOwner);
    const toolsDef = makeToolsDef(isUserOwner);

    const SLEEP_MS = 800;

    const steps: any[] = [];

    async function multiRound(): Promise<{ reply: string }> {
      _cachedChannels = [];
      _cachedRoles = [];
      _cachedEmojis = [];
      const msgs: any[] = [
        { role: "system", content: systemPrompt },
        ...finalHistory,
        { role: "user", content: message },
      ];
      const MAX_ROUNDS = 6;
      let reply = "";
      let toolCount = 0;

      for (let round = 0; round < MAX_ROUNDS; round++) {
        if (stream && round > 0) {
          res.write(`data: ${JSON.stringify({ type: "thinking", round })}\n\n`);
          await new Promise(r => setTimeout(r, SLEEP_MS));
        }

        const response = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model: env.AI_MODEL,
            messages: msgs,
            tools: toolsDef,
            tool_choice: "auto",
            max_tokens: 4096,
            temperature: 0.7,
            stream: stream ? true : false,
          }),
        });
        if (!response.ok) return { reply: `AI API error: ${response.status}` };

        let contentAccumulator = "";
        let toolCalls: any[] = [];

        if (stream && response.body) {
          const decoder = new TextDecoder();
          let buffer = "";

          const getStreamIterable = (streamObj: any) => {
            if (Symbol.asyncIterator in streamObj) {
              return streamObj;
            }
            if (typeof streamObj.getReader === "function") {
              const reader = streamObj.getReader();
              return {
                async *[Symbol.asyncIterator]() {
                  try {
                    while (true) {
                      const { done, value } = await reader.read();
                      if (done) return;
                      yield value;
                    }
                  } finally {
                    reader.releaseLock();
                  }
                }
              };
            }
            throw new Error("Response body stream is not iterable");
          };

          const iterable = getStreamIterable(response.body);
          for await (const chunk of iterable) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              const cleaned = line.trim();
              if (!cleaned.startsWith("data: ")) continue;
              const dataStr = cleaned.slice(6).trim();
              if (dataStr === "[DONE]") continue;

              try {
                const parsed = JSON.parse(dataStr);
                const choice = parsed.choices?.[0];
                if (!choice) continue;

                const delta = choice.delta;
                if (!delta) continue;

                if (delta.content) {
                  contentAccumulator += delta.content;
                  res.write(`data: ${JSON.stringify({ type: "token", content: delta.content })}\n\n`);
                }

                if (delta.tool_calls) {
                  for (const tc of delta.tool_calls) {
                    const idx = tc.index;
                    if (idx === undefined) continue;
                    if (!toolCalls[idx]) {
                      toolCalls[idx] = {
                        id: tc.id || "",
                        type: tc.type || "function",
                        function: { name: tc.function?.name || "", arguments: tc.function?.arguments || "" }
                      };
                    } else {
                      if (tc.id) toolCalls[idx].id = tc.id;
                      if (tc.type) toolCalls[idx].type = tc.type;
                      if (tc.function) {
                        if (tc.function.name) toolCalls[idx].function.name += tc.function.name;
                        if (tc.function.arguments) toolCalls[idx].function.arguments += tc.function.arguments;
                      }
                    }
                  }
                }
              } catch (e) {}
            }
          }

          toolCalls = toolCalls.filter(Boolean);
          reply = contentAccumulator;
        } else {
          const data = await response.json();
          const choice = data.choices?.[0];
          if (!choice) return { reply: "No response from AI" };
          reply = choice.message?.content || "";
          toolCalls = choice.message?.tool_calls || [];
        }

        const assistantMsg: any = { role: "assistant" };
        if (reply) assistantMsg.content = reply;
        if (toolCalls.length > 0) assistantMsg.tool_calls = toolCalls;

        if (toolCalls.length === 0) break;

        msgs.push(assistantMsg);

        for (const call of toolCalls) {
          toolCount++;
          const fnName = call.function.name;
          let args: any = {};
          try { args = JSON.parse(call.function.arguments); } catch {}

          const stepLabel = fnName.replace(/_/g, " ");
          steps.push({ fn: fnName, label: stepLabel, status: "running" });

          if (stream) {
            res.write(`data: ${JSON.stringify({ type: "step", fn: fnName, content: stepLabel, round, toolCount })}\n\n`);
            await new Promise(r => setTimeout(r, SLEEP_MS));
          }

          const fn = ALL_TOOLS[fnName];
          if (!fn) {
            msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify({ success: false, error: "Tool not found" }) });
            
            const stepIdx = steps.findIndex(s => s.fn === fnName && s.status === "running");
            if (stepIdx !== -1) {
              steps[stepIdx].status = "error";
              steps[stepIdx].error = "Tool not found";
              steps[stepIdx].label = `❌ ${stepLabel}`;
            }

            if (stream) res.write(`data: ${JSON.stringify({ type: "tool_result", fn: fnName, success: false, error: "Tool not found" })}\n\n`);
            continue;
          }

          let result: ToolResponse;
          try {
            const isOwnerTool = fnName.startsWith("owner_");
            if (isOwnerTool && !isUserOwner) {
              result = { success: false, error: "Forbidden: Bot owner only" };
            } else {
              // SECURITY: Always use the request-level guildId — never allow tool args
              // to override it, preventing guild-switching attacks.
              const lockedGuildId = guildId;
              result = await fn(discordToken, lockedGuildId, args.data !== undefined ? args.data : args);
            }
          } catch (e: any) {
            result = { success: false, error: e.message };
          }

          const stepIdx = steps.findIndex(s => s.fn === fnName && s.status === "running");
          if (stepIdx !== -1) {
            steps[stepIdx].status = result.success ? "done" : "error";
            if (!result.success) steps[stepIdx].error = result.error;
            steps[stepIdx].label = result.success
              ? fnName.startsWith("get_") ? `📋 ${stepLabel}` : `✅ ${stepLabel}`
              : `❌ ${stepLabel}`;
          }

          if (result.success && result.data) {
            if (fnName === "get_channels" || result.data.channels) {
              _cachedChannels = result.data.channels || result.data;
            }
            if (fnName === "get_roles" || result.data.roles) {
              _cachedRoles = result.data.roles || result.data;
            }
            if (fnName === "get_emojis" || result.data.emojis) {
              _cachedEmojis = result.data.emojis || result.data;
            }
          }

          if (stream) {
            const label = result.success
              ? fnName.startsWith("get_") ? `📋 ${stepLabel}` : `✅ ${stepLabel}`
              : `❌ ${stepLabel}`;
            res.write(`data: ${JSON.stringify({ type: "tool_result", fn: fnName, content: label, success: result.success, error: result.error })}\n\n`);
          }

          msgs.push({ tool_call_id: call.id, role: "tool", name: fnName, content: JSON.stringify(result) });
        }

        if (stream) {
          res.write(`data: ${JSON.stringify({ type: "round_done", round })}\n\n`);
        }
      }

      // Save assistant message and update conversation metadata
      if (conversationId) {
        const assistantMsg = {
          id: `assistant_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          content: reply,
          steps,
          createdAt: new Date(),
        };
        await repos.aiConversationRepo.addMessage(conversationId, assistantMsg);

        const conv = await repos.aiConversationRepo.getById(conversationId) as any;
        if (conv) {
          conv.lastMessageAt = new Date();
          conv.totalMessages = (conv.totalMessages || 0) + 2;

          // If this is the first exchange (title is still default "New Chat"), generate a professional title using AI
          if (conv.title === "New Chat") {
            try {
              const titlePrompt = `Based on the following user message to an AI assistant, write a concise, professional title for the chat conversation. The title MUST be in the same language as the user's message (Arabic if the message is in Arabic, English if the message is in English). The title should be extremely short (2 to 5 words max). Do not include quotes, markdown formatting, or any extra text. Just return the clean title.

User Message: "${message}"`;

              const titleRes = await fetch(`${env.AI_BASE_URL}/chat/completions`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
                body: JSON.stringify({
                  model: env.AI_MODEL,
                  messages: [{ role: "user", content: titlePrompt }],
                  max_tokens: 30,
                  temperature: 0.5,
                }),
              });
              
              if (titleRes.ok) {
                const titleData = await titleRes.json();
                const rawTitle = titleData.choices?.[0]?.message?.content;
                if (rawTitle) {
                  const cleanTitle = rawTitle.replace(/["']/g, "").trim();
                  conv.title = cleanTitle;
                  if (stream) {
                    res.write(`data: ${JSON.stringify({ type: "title_update", title: cleanTitle })}\n\n`);
                  }
                }
              }
            } catch (e) {
              conv.title = message.slice(0, 30) + (message.length > 30 ? "..." : "");
            }
          }

          await repos.aiConversationRepo.save(conversationId, conv);
        }
      }

      return { reply: renderReply(reply) };
    }

    if (stream) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      });
      try {
        res.write(`data: ${JSON.stringify({ type: "thinking", round: 0 })}\n\n`);
        const { reply } = await multiRound();
        res.write(`data: ${JSON.stringify({ type: "summary", content: reply, done: true })}\n\n`);
      } catch (e: any) {
        res.write(`data: ${JSON.stringify({ type: "error", content: e.message })}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
      res.end();
    } else {
      try {
        const { reply } = await multiRound();
        res.json({ reply });
      } catch (e: any) {
        res.status(500).json({ error: e.message || "Internal error" });
      }
    }
  });

  app.get("/api/ai/models", (_req: Request, res: Response) => {
    const env = getEnv();
    res.json({ models: [{ id: env.AI_MODEL, name: "GPT-5.4 Nano", provider: "KTAI" }], defaultModel: env.AI_MODEL });
  });
}
