// discord-rest.ts — server-side Discord REST pipeline for the suggestions
// system. The dashboard writes the DB record FIRST, then this module mirrors
// what the bot does in-process (re-color the embed, lock the thread, DM the
// author, write the audit line) over plain REST with the bot token.
//
// IMPORTANT (user requirement): a status change must NEVER post a new message
// into the suggestions room — the public embed is edited IN PLACE and the
// audit line goes to the configured LOG channel only.
import type { SuggestionSettings, SuggestionStatus } from "../../shared/config/suggestions-defaults.js";

const API = "https://discord.com/api/v10";

/* ── bot record shape (mirrors discord_bot/ActionTools/suggestions.js) ── */
export interface SuggestionRecord {
  id: number;
  messageId: string | null;
  threadId: string | null;
  authorId: string;
  authorTag: string;
  avatar: string | null;
  anonymous: boolean;
  content: string;
  imageUrl: string | null;
  status: SuggestionStatus;
  votes: { up: string[]; down: string[] };
  createdAt: string;
  thresholdNotified?: boolean;
}

export interface ReviewRecord {
  reviewId: string;
  messageId?: string | null;
  authorId: string;
  authorTag: string;
  avatar: string | null;
  content: string;
  imageUrl: string | null;
  createdAt: string;
}

export const STATUS_AR: Record<SuggestionStatus, string> = {
  pending: "قيد الانتظار",
  approved: "مقبول",
  denied: "مرفوض",
  implemented: "منفّذ",
  considering: "قيد الدراسة",
};
export const STATUS_EMOJI: Record<SuggestionStatus, string> = {
  pending: "⏳",
  approved: "✅",
  denied: "❌",
  implemented: "🚀",
  considering: "🤔",
};

/* ── low-level fetch ─────────────────────────────────────────────────── */
function botToken(): string {
  return process.env.DISCORD_BOT_TOKEN || "";
}

export class DiscordRestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function discordFetch<T = any>(
  path: string,
  init: RequestInit & { token?: string } = {},
): Promise<T> {
  const token = init.token ?? botToken();
  if (!token) throw new DiscordRestError("DISCORD_BOT_TOKEN is not configured", 500);
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new DiscordRestError(
      `Discord ${init.method || "GET"} ${path} → ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`,
      res.status,
    );
  }
  const ct = res.headers.get("content-type") || "";
  return (ct.includes("application/json") ? res.json() : ((await res.text()) as unknown)) as T;
}

/* ── template rendering (mirror of the bot's renderTemplate) ─────────── */
export function renderTemplate(
  tpl: string,
  vars: { user: string; number: number; content: string; server: string; votes: number },
): string {
  if (!tpl) return "";
  return tpl
    .replaceAll("{user}", vars.user)
    .replaceAll("{number}", String(vars.number))
    .replaceAll("{content}", vars.content)
    .replaceAll("{server}", vars.server)
    .replaceAll("{votes}", String(vars.votes));
}

function hexColor(hex: string | undefined): number {
  const n = parseInt(String(hex || "").replace("#", ""), 16);
  return Number.isFinite(n) ? n : 0xf59e0b;
}

/* ── embed + components (mirror of the bot's builders, REST JSON form) ── */
export function buildSuggestionEmbedJson(
  guildName: string,
  settings: SuggestionSettings,
  record: SuggestionRecord,
) {
  const votes = record.votes?.up?.length || 0;
  const description =
    renderTemplate(settings.templates?.[record.status] || "", {
      user: record.anonymous ? "مجهول" : `<@${record.authorId}>`,
      number: record.id,
      content: record.content,
      server: guildName,
      votes,
    }) || record.content;

  const embed: Record<string, any> = {
    color: hexColor(settings.colors?.[record.status]),
    title: `${STATUS_EMOJI[record.status] || ""} اقتراح #${record.id}`,
    description,
    footer: { text: `حالة الاقتراح: ${STATUS_AR[record.status]} • Dorx Suggestions` },
    timestamp: record.createdAt || new Date().toISOString(),
  };
  if (record.imageUrl) embed.image = { url: record.imageUrl };
  if (record.anonymous) {
    embed.author = { name: "اقتراح مجهول" };
  } else {
    embed.author = { name: record.authorTag || "عضو" };
    if (record.avatar) embed.author.icon_url = record.avatar;
  }
  return embed;
}

/** Voting buttons + status select — REST JSON components (identical
    customIds to the bot: sg:vote:up / sg:vote:down / sg:status). */
export function voteRowsJson(settings: SuggestionSettings, record: SuggestionRecord) {
  const rows: any[] = [];
  if (settings.voting?.method === "buttons") {
    rows.push({
      type: 1,
      components: [
        {
          type: 2,
          style: 3,
          custom_id: "sg:vote:up",
          label: `أوافق ${record.votes?.up?.length || 0}`,
          emoji: { name: "👍" },
        },
        {
          type: 2,
          style: 4,
          custom_id: "sg:vote:down",
          label: `أعارض ${record.votes?.down?.length || 0}`,
          emoji: { name: "👎" },
        },
      ],
    });
  }
  const statuses = Object.keys(STATUS_AR) as SuggestionStatus[];
  rows.push({
    type: 1,
    components: [
      {
        type: 3,
        custom_id: "sg:status",
        placeholder: "تغيير حالة الاقتراح (للإدارة)",
        options: statuses.map((s) => ({
          label: STATUS_AR[s],
          value: s,
          emoji: { name: STATUS_EMOJI[s] },
          default: record.status === s,
        })),
      },
    ],
  });
  return rows;
}

/* ── high-level actions (each is best-effort at call sites) ──────────── */

export function editMessage(channelId: string, messageId: string, payload: unknown) {
  return discordFetch(`/channels/${channelId}/messages/${messageId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function sendMessage(channelId: string, payload: unknown) {
  return discordFetch<{ id: string }>(`/channels/${channelId}/messages`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function addReaction(channelId: string, messageId: string, emoji: string) {
  return discordFetch(
    `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}/@me`,
    { method: "PUT" },
  );
}

export function startThreadFromMessage(
  channelId: string,
  messageId: string,
  name: string,
) {
  return discordFetch<{ id: string }>(
    `/channels/${channelId}/messages/${messageId}/threads`,
    {
      method: "POST",
      body: JSON.stringify({ name, auto_archive_duration: 1440 }),
    },
  );
}

export function lockThread(threadId: string) {
  return discordFetch(`/channels/${threadId}`, {
    method: "PATCH",
    body: JSON.stringify({ archived: true, locked: true }),
  });
}

export function createDmChannel(userId: string) {
  return discordFetch<{ id: string }>("/users/@me/channels", {
    method: "POST",
    body: JSON.stringify({ recipient_id: userId }),
  });
}

export async function sendDm(userId: string, content: string) {
  const dm = await createDmChannel(userId);
  return sendMessage(dm.id, { content });
}

export function fetchGuild(guildId: string) {
  return discordFetch<{ id: string; name: string }>(`/guilds/${guildId}`);
}

export function fetchMessage(channelId: string, messageId: string) {
  return discordFetch<any>(`/channels/${channelId}/messages/${messageId}`);
}

export function deleteMessage(channelId: string, messageId: string) {
  return discordFetch(`/channels/${channelId}/messages/${messageId}`, {
    method: "DELETE",
  });
}

export function fetchReactionUsers(
  channelId: string,
  messageId: string,
  emoji: string,
  limit = 100,
) {
  return discordFetch<
    Array<{ id: string; username: string; discriminator?: string; avatar?: string; bot?: boolean }>
  >(
    `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(emoji)}?limit=${limit}`,
  );
}

