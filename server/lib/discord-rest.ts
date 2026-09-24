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
  staffMessageId?: string | null; // staff mirror card in the review channel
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

/* ── Components V2 JSON (raw REST form of the bot's containers) ──────────
   The bot posts suggestion cards as Components V2 containers; REST edits
   from the dashboard must send the same shape. IS_COMPONENTS_V2 = 1 << 15. */
export const IS_COMPONENTS_V2_FLAG = 1 << 15;

const V2_SEPARATOR = { type: 14, divider: true, spacing: 1 };

function v2HeaderSection(record: SuggestionRecord, header: string): Record<string, any> {
  const section: Record<string, any> = {
    type: 9,
    components: [{ type: 10, content: header }],
  };
  if (!record.anonymous && record.avatar) {
    section.accessory = { type: 11, media: { url: record.avatar } };
  }
  return section;
}

function v2SuggestionContainer(
  guildName: string,
  settings: SuggestionSettings,
  record: SuggestionRecord,
  header: string,
  opts: { withSelect?: boolean; withVoteButtons?: boolean } = {},
): Record<string, any> {
  const votes = record.votes?.up?.length || 0;
  const body =
    renderTemplate(settings.templates?.[record.status] || "", {
      user: record.anonymous ? "مجهول" : `<@${record.authorId}>`,
      number: record.id,
      content: record.content,
      server: guildName,
      votes,
    }) || record.content;

  const children: Record<string, any>[] = [
    v2HeaderSection(record, header),
    V2_SEPARATOR,
    { type: 10, content: body },
  ];
  if (record.imageUrl) {
    children.push({ type: 12, items: [{ media: { url: record.imageUrl } }] });
  }
  children.push(V2_SEPARATOR);
  children.push({
    type: 10,
    content: `-# ${STATUS_EMOJI[record.status] || ""} الحالة: **${STATUS_AR[record.status]}** • 👍 **${votes}** • <t:${Math.floor(new Date(record.createdAt || Date.now()).getTime() / 1000)}:R> • Dorx Suggestions`,
  });

  const method = (settings as any).type === "threads" ? "reactions" : settings.voting?.method;
  if (opts.withVoteButtons && method === "buttons") {
    children.push(voteButtonsRowJson(settings, record));
  }
  if (opts.withSelect) {
    children.push(statusSelectRowJson(record));
  }

  return {
    type: 17,
    accent_color: hexColor(settings.colors?.[record.status]),
    components: children,
  };
}

/** Raw REST emoji field: unicode passes through, a stored `<a?:name:id>` tag
    becomes `{ name, id, animated }` — Discord rejects `{ name: "<:x:1>" }`. */
export function restEmoji(emoji: string | undefined | null): Record<string, unknown> {
  const raw = emoji || "";
  const m = /^<a?:(\w+):(\d+)>$/.exec(raw.trim());
  if (m) return { name: m[1], id: m[2], animated: raw.trim().startsWith("<a:") };
  return { name: raw || "👍" };
}

function voteButtonsRowJson(settings: SuggestionSettings, record: SuggestionRecord) {
  const [upEmoji, downEmoji] = settings.voting?.emojis || ["👍", "👎"];
  return {
    type: 1,
    components: [
      {
        type: 2,
        style: 3,
        custom_id: "sg:vote:up",
        label: `أوافق ${record.votes?.up?.length || 0}`,
        emoji: restEmoji(upEmoji),
      },
      {
        type: 2,
        style: 4,
        custom_id: "sg:vote:down",
        label: `أعارض ${record.votes?.down?.length || 0}`,
        emoji: restEmoji(downEmoji),
      },
    ],
  };
}

function statusSelectRowJson(record: SuggestionRecord) {
  const statuses = Object.keys(STATUS_AR) as SuggestionStatus[];
  return {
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
  };
}

/** Public card (suggestions channel, NO status select) as a V2 PATCH payload. */
export function buildPublicCardV2Json(
  guildName: string,
  settings: SuggestionSettings,
  record: SuggestionRecord,
) {
  const header = record.anonymous
    ? `### ${STATUS_EMOJI[record.status] || ""} اقتراح #${record.id}\n**اقتراح مجهول**`
    : `### ${STATUS_EMOJI[record.status] || ""} اقتراح #${record.id}\n**${record.authorTag || "عضو"}**`;
  return {
    flags: IS_COMPONENTS_V2_FLAG,
    components: [
      v2SuggestionContainer(guildName, settings, record, header, { withVoteButtons: true }),
    ],
  };
}

/** Staff mirror card (review channel, carries the ONLY status select). */
export function buildStaffCardV2Json(
  guildName: string,
  settings: SuggestionSettings,
  record: SuggestionRecord,
) {
  const header = record.anonymous
    ? `### ${STATUS_EMOJI[record.status] || ""} اقتراح #${record.id}\n**اقتراح مجهول**`
    : `### ${STATUS_EMOJI[record.status] || ""} اقتراح #${record.id}\n**${record.authorTag || "عضو"}**`;
  return {
    flags: IS_COMPONENTS_V2_FLAG,
    components: [
      v2SuggestionContainer(guildName, settings, record, header, { withSelect: true }),
    ],
  };
}

/** Pending/resolved review-queue card as a V2 payload. */
export function buildReviewCardV2Json(
  settings: SuggestionSettings,
  review: {
    authorTag?: string | null;
    avatar?: string | null;
    content: string;
    imageUrl?: string | null;
    createdAt?: string;
    reviewId: string;
  },
  opts: { resolvedTitle?: string; resolvedColor?: string } = {},
) {
  const color = opts.resolvedColor ?? settings.colors?.pending ?? "#F59E0B";
  const children: Record<string, any>[] = [
    {
      type: 9,
      components: [
        {
          type: 10,
          content: `### ${opts.resolvedTitle || "🔎 اقتراح بانتظار المراجعة"}\n**${review.authorTag || "عضو"}**`,
        },
      ],
      ...(review.avatar ? { accessory: { type: 11, media: { url: review.avatar } } } : {}),
    },
    V2_SEPARATOR,
    { type: 10, content: String(review.content || "").slice(0, 4000) },
  ];
  if (review.imageUrl) {
    children.push({ type: 12, items: [{ media: { url: review.imageUrl } }] });
  }
  children.push(V2_SEPARATOR);
  children.push({
    type: 10,
    content: `-# صاحب الاقتراح: ${review.authorTag || "عضو"} • <t:${Math.floor(new Date(review.createdAt || Date.now()).getTime() / 1000)}:R>`,
  });
  if (!opts.resolvedTitle) {
    children.push({
      type: 1,
      components: [
        {
          type: 2,
          style: 3,
          custom_id: `sg:review:approve:${review.reviewId}`,
          label: "نشر الاقتراح",
          emoji: { name: "✅" },
        },
        {
          type: 2,
          style: 4,
          custom_id: `sg:review:deny:${review.reviewId}`,
          label: "رفض",
          emoji: { name: "❌" },
        },
      ],
    });
  }
  return {
    flags: IS_COMPONENTS_V2_FLAG,
    components: [{ type: 17, accent_color: hexColor(color), components: children }],
  };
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

/** Multipart message send — used for the image-only color panel so the
 *  showcase banner (PNG/GIF) is attached as a REAL file and renders as a
 *  plain image (and animates for GIFs). FormData must NOT get a manual
 *  Content-Type — fetch sets the multipart boundary itself. */
export async function sendMessageWithFiles<T = { id: string }>(
  channelId: string,
  payload: unknown,
  files: Array<{ name: string; data: Buffer; contentType: string }>,
): Promise<T> {
  const token = botToken();
  if (!token) throw new DiscordRestError("DISCORD_BOT_TOKEN is not configured", 500);
  const form = new FormData();
  form.append("payload_json", JSON.stringify(payload));
  for (const f of files) {
    const view = new Uint8Array(f.data.buffer, f.data.byteOffset, f.data.byteLength);
    form.append("files[]", new Blob([view], { type: f.contentType }), f.name);
  }
  const res = await fetch(`${API}/channels/${channelId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bot ${token}` },
    body: form,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new DiscordRestError(
      `Discord POST /channels/${channelId}/messages → ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`,
      res.status,
    );
  }
  const ct = res.headers.get("content-type") || "";
  return (ct.includes("application/json") ? res.json() : ((await res.text()) as unknown)) as T;
}

/** Discord reaction paths want `name:id` for custom emoji and the raw
    character for unicode — a stored tag like `<a:name:id>` must be converted,
    otherwise the URL encodes angle brackets and Discord 404s. */
export function reactionPathEmoji(emoji: string): string {
  const m = /^<a?:(\w+):(\d+)>$/.exec(emoji.trim());
  if (m) return `${m[1]}:${m[2]}`;
  return emoji;
}

export function addReaction(channelId: string, messageId: string, emoji: string) {
  return discordFetch(
    `/channels/${channelId}/messages/${messageId}/reactions/${encodeURIComponent(reactionPathEmoji(emoji))}/@me`,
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

export function fetchGuildMember(guildId: string, userId: string) {
  return discordFetch<{
    user?: { id: string; username: string; discriminator?: string; avatar?: string; bot?: boolean };
    roles: string[];
    joined_at: string;
  }>(`/guilds/${guildId}/members/${userId}`);
}

export function fetchGuildInvites(guildId: string) {
  return discordFetch<
    Array<{ code: string; uses: number; inviter?: { id: string; username: string } }>
  >(`/guilds/${guildId}/invites`);
}


