import crypto from "crypto";
import { repos } from "../../shared/repos/registry.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";

/**
 * AI conversation checkpoints.
 *
 * Before the AI agent applies any change to a guild we snapshot every piece of
 * guild configuration it knows how to write (dashboard repos + json-document
 * namespaces). Each snapshot is stored as a "checkpoint" scoped to the
 * conversation, and can be restored later from the chat UI with a single call.
 */

const NS = "ai_checkpoints";
const MAX_PER_CONVERSATION = 15;

const listKey = (conversationId: string) => `conv:${conversationId}`;

const load = async (conversationId: string): Promise<any[]> => {
  const raw = await pgJsonDocuments.getOrDefault<unknown[]>(NS, listKey(conversationId), []);
  return Array.isArray(raw) ? (raw as any[]) : [];
};

const save = (conversationId: string, checkpoints: any[]) =>
  pgJsonDocuments.save(NS, listKey(conversationId), checkpoints);

/** Every dashboard settings domain the AI's save_* tools can mutate. */
export async function snapshotGuildSettings(guildId: string): Promise<Record<string, unknown>> {
  const doc = (key: string, fallback: any = {}) =>
    repos.jsonDocumentRepo.getOrDefault<unknown>(key, guildId, fallback);

  const [settings, welcome, autorole, protection, tempvoice, persona, warns, actions, tickets, scheduled, logs, autoSystems, customMessages, applications] =
    await Promise.all([
      repos.guildSettingsRepo.getByGuildId(guildId),
      repos.welcomeRepo.getByGuildId(guildId),
      repos.autoroleRepo.getByGuildId(guildId),
      repos.protectionRepo.getByGuildId(guildId),
      repos.tempVoiceConfigRepo.getByGuildId(guildId),
      repos.characterPersonaRepo.getById(guildId),
      repos.warnRepo.getByGuildId(guildId),
      repos.customActionRepo.getByGuildId(guildId),
      repos.ticketRepo.getByGuildId(guildId),
      doc("scheduled_tasks", []),
      doc("server_logs"),
      doc("auto_systems"),
      doc("custom_messages"),
      doc("applications"),
    ]);

  return {
    guildSettings: settings ?? null,
    welcome: welcome ?? null,
    autorole: autorole ?? null,
    protection: protection ?? null,
    tempVoiceConfig: tempvoice ?? null,
    characterPersona: persona ?? null,
    warns: warns ?? null,
    customActions: actions ?? null,
    tickets: tickets ?? null,
    scheduledTasks: scheduled ?? null,
    logsConfig: logs ?? null,
    autoSystemsConfig: autoSystems ?? null,
    customMessagesConfig: customMessages ?? null,
    applicationsConfig: applications ?? null,
  };
}

/** Write a snapshot back through the same repos the tools use. */
export async function restoreGuildSettings(guildId: string, snapshot: Record<string, unknown>): Promise<void> {
  const doc = (key: string, data: unknown) => repos.jsonDocumentRepo.save(key, guildId, data);

  const tasks: Promise<unknown>[] = [];
  if (snapshot.guildSettings != null) tasks.push(repos.guildSettingsRepo.save(guildId, snapshot.guildSettings));
  if (snapshot.welcome != null) tasks.push(repos.welcomeRepo.save(guildId, snapshot.welcome));
  if (snapshot.autorole != null) tasks.push(repos.autoroleRepo.save(guildId, snapshot.autorole));
  if (snapshot.protection != null) tasks.push(repos.protectionRepo.save(guildId, snapshot.protection));
  if (snapshot.tempVoiceConfig != null) tasks.push(repos.tempVoiceConfigRepo.save(guildId, snapshot.tempVoiceConfig));
  if (snapshot.characterPersona != null) tasks.push(repos.characterPersonaRepo.save(guildId, snapshot.characterPersona));
  if (snapshot.warns != null) tasks.push(repos.warnRepo.save(guildId, snapshot.warns));
  if (Array.isArray(snapshot.customActions)) tasks.push(repos.customActionRepo.save(guildId, snapshot.customActions));
  if (snapshot.tickets && typeof snapshot.tickets === "object") {
    for (const [id, config] of Object.entries(snapshot.tickets as Record<string, any>)) {
      if (config && typeof config === "object") {
        tasks.push(repos.ticketRepo.save(id, { ...config, id, guildId }));
      }
    }
  }
  if (snapshot.scheduledTasks != null) tasks.push(doc("scheduled_tasks", snapshot.scheduledTasks));
  if (snapshot.logsConfig != null) tasks.push(doc("server_logs", snapshot.logsConfig));
  if (snapshot.autoSystemsConfig != null) tasks.push(doc("auto_systems", snapshot.autoSystemsConfig));
  if (snapshot.customMessagesConfig != null) tasks.push(doc("custom_messages", snapshot.customMessagesConfig));
  if (snapshot.applicationsConfig != null) tasks.push(doc("applications", snapshot.applicationsConfig));
  await Promise.all(tasks);

  // Push live config updates to the bot process, mirroring the save_* tools.
  const botProcess = (global as any).botProcess;
  if (botProcess) {
    if (snapshot.logsConfig) botProcess.send({ type: "LOGS_UPDATE", guildId, config: snapshot.logsConfig });
    if (snapshot.tempVoiceConfig) botProcess.send({ type: "TEMP_VOICE_UPDATE", guildId, config: snapshot.tempVoiceConfig });
    if (snapshot.tickets && typeof snapshot.tickets === "object") {
      for (const config of Object.values(snapshot.tickets as Record<string, any>)) {
        if (config && typeof config === "object") botProcess.send({ type: "TICKET_UPDATE", guildId, config });
      }
    }
    if (Array.isArray(snapshot.customActions)) {
      for (const panel of snapshot.customActions as any[]) {
        const panelId = panel?.id || panel?.config?.id;
        if (panelId) botProcess.send({ type: "CUSTOM_ACTION_UPDATE", guildId, panelId });
      }
    }
  }
}

export interface CheckpointMeta {
  id: string;
  timestamp: string;
  messageCount: number;
}

export class CheckpointService {
  public async createCheckpoint(
    conversationId: string,
    guildId: string,
    messageCount: number
  ): Promise<CheckpointMeta | null> {
    try {
      const settings = await snapshotGuildSettings(guildId);
      const checkpoint = {
        id: crypto.randomUUID(),
        conversationId,
        guildId,
        timestamp: new Date().toISOString(),
        messageCount,
        settings,
      };
      const all = await load(conversationId);
      all.push(checkpoint);
      // Keep the newest MAX_PER_CONVERSATION checkpoints (FIFO).
      const trimmed = all.slice(-MAX_PER_CONVERSATION);
      await save(conversationId, trimmed);
      return { id: checkpoint.id, timestamp: checkpoint.timestamp, messageCount };
    } catch (err) {
      console.error("[Checkpoint] create failed:", err);
      return null;
    }
  }

  public async listCheckpoints(conversationId: string): Promise<CheckpointMeta[]> {
    const all = await load(conversationId);
    return all.map((c) => ({ id: c.id, timestamp: c.timestamp, messageCount: c.messageCount ?? 0 }));
  }

  public async restoreCheckpoint(conversationId: string, checkpointId: string): Promise<boolean> {
    const all = await load(conversationId);
    const checkpoint = all.find((c) => c.id === checkpointId);
    if (!checkpoint || !checkpoint.settings) return false;
    await restoreGuildSettings(checkpoint.guildId, checkpoint.settings);
    return true;
  }
}

export const checkpointService = new CheckpointService();
