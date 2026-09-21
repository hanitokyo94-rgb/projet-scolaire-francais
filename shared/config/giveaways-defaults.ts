// Default Giveaways system configuration — shared by server, bot, and dashboard.
// One jsonb document per guild (jsonDocumentRepo key: "giveaways_settings").

export const GIVEAWAY_TEMPLATE_VARS = [
  "prize",
  "winners",
  "endsAt",
  "host",
  "channel",
] as const;

export interface GiveawayMessageTemplate {
  mode: "classic" | "v2" | "text_only" | "image_only";
  title: string;
  description: string;
  color: string;
  imageUrl: string;
  footerText: string;
  /** Optional top content line (classic embeds & plain messages). */
  content?: string;
  /** Authored Components V2 tree from the dashboard editor — sent as-is
   *  (with placeholders substituted) when mode is "v2". */
  componentsV2?: { version?: number; components: unknown[] } | null;
}

export interface GiveawaySettings {
  version: number;
  enabled: boolean;

  channels: {
    giveaway: string | null; // default channel for new giveaways
    logs: string | null;     // winners announcement & audit channel
  };

  permissions: {
    managerRole: string | null; // role allowed to create/manage giveaways (null = admin only)
    allowedRole: string | null; // role required to enter giveaways (null = everyone)
  };

  defaults: {
    durationMinutes: number; // default duration in minutes (default 60)
    winnersCount: number;    // default number of winners (default 1)
    emoji: string;           // reaction / entry emoji (default "🎉")
    entryMode: "reaction" | "button"; // entry mode: reaction only or button only (default "reaction")
  };

  features: {
    pingEveryone: boolean;      // ping @everyone when a giveaway starts
    dmWinners: boolean;         // send DM to winners
    requireMinAgeDays: number;  // min account age in days to prevent alts (0 = disabled)
    requireMinServerDays: number; // min server membership in days (0 = disabled)
    requireMinInvites: number;  // min invites required in server (0 = disabled)
    autoRerollIneligible: boolean; // auto pick alternative winner if chosen member does not meet requirements
    uniqueWinners: boolean;     // prevent same member winning multiple times in multi-winner giveaways
  };

  colors: {
    active: string; // active giveaway embed accent color (default "#5865F2")
    ended: string;  // ended giveaway embed accent color (default "#71717A")
  };

  messageTemplate: GiveawayMessageTemplate;

  updatedAt?: string;
}

export interface GiveawayRequirements {
  minInvites?: number;
  minAccountAgeDays?: number;
  minServerDays?: number;
  requiredRoleId?: string | null;
}

export interface GiveawayRecord {
  id: string; // messageId
  guildId: string;
  channelId: string;
  messageId: string;
  prize: string;
  winnersCount: number;
  endsAt: string; // ISO string
  createdAt: string; // ISO string
  endedAt?: string; // ISO string
  hostId?: string;
  hostTag?: string;
  requiredRoleId?: string | null;
  entryMode?: "reaction" | "button";
  requirements?: GiveawayRequirements;
  autoRerollIneligible?: boolean;
  disqualified?: Array<{ id: string; username?: string; reason: string }>;
  status: "active" | "ended" | "cancelled";
  winners?: Array<{ id: string; username: string; avatar?: string }>;
  participantsCount?: number;
}

export function defaultGiveawaySettings(): GiveawaySettings {
  return {
    version: 1,
    enabled: true,

    channels: {
      giveaway: null,
      logs: null,
    },

    permissions: {
      managerRole: null,
      allowedRole: null,
    },

    defaults: {
      durationMinutes: 60,
      winnersCount: 1,
      emoji: "🎉",
      entryMode: "reaction",
    },

    features: {
      pingEveryone: false,
      dmWinners: true,
      requireMinAgeDays: 0,
      requireMinServerDays: 0,
      requireMinInvites: 0,
      autoRerollIneligible: true,
      uniqueWinners: true,
    },

    colors: {
      active: "#5865F2",
      ended: "#71717A",
    },

    messageTemplate: {
      mode: "classic",
      title: "🎉 سحب جديد على {prize}!",
      description: "انقر للاشتراك في السحب!\n\n🎁 **الجائزة:** {prize}\n👥 **عدد الفائزين:** {winners}\n⏰ **ينتهي في:** {endsAt}",
      color: "#5865F2",
      imageUrl: "",
      footerText: "نتمنى التوفيق للجميع! • دوركس بوت",
    },
  };
}

export function mergeGiveawaySettings(raw: unknown): GiveawaySettings {
  const def = defaultGiveawaySettings();
  if (!raw || typeof raw !== "object") return def;
  const r = raw as Partial<GiveawaySettings>;

  const entryMode = r.defaults?.entryMode === "button" ? "button" : "reaction";

  return {
    version: typeof r.version === "number" ? r.version : def.version,
    enabled: typeof r.enabled === "boolean" ? r.enabled : def.enabled,

    channels: {
      giveaway: typeof r.channels?.giveaway === "string" ? r.channels.giveaway : def.channels.giveaway,
      logs: typeof r.channels?.logs === "string" ? r.channels.logs : def.channels.logs,
    },

    permissions: {
      managerRole: typeof r.permissions?.managerRole === "string" ? r.permissions.managerRole : def.permissions.managerRole,
      allowedRole: typeof r.permissions?.allowedRole === "string" ? r.permissions.allowedRole : def.permissions.allowedRole,
    },

    defaults: {
      durationMinutes: typeof r.defaults?.durationMinutes === "number" && r.defaults.durationMinutes > 0
        ? r.defaults.durationMinutes
        : def.defaults.durationMinutes,
      winnersCount: typeof r.defaults?.winnersCount === "number" && r.defaults.winnersCount > 0
        ? r.defaults.winnersCount
        : def.defaults.winnersCount,
      emoji: typeof r.defaults?.emoji === "string" && r.defaults.emoji.trim()
        ? r.defaults.emoji.trim()
        : def.defaults.emoji,
      entryMode,
    },

    features: {
      pingEveryone: typeof r.features?.pingEveryone === "boolean" ? r.features.pingEveryone : def.features.pingEveryone,
      dmWinners: typeof r.features?.dmWinners === "boolean" ? r.features.dmWinners : def.features.dmWinners,
      requireMinAgeDays: typeof r.features?.requireMinAgeDays === "number" && r.features.requireMinAgeDays >= 0
        ? r.features.requireMinAgeDays
        : def.features.requireMinAgeDays,
      requireMinServerDays: typeof r.features?.requireMinServerDays === "number" && r.features.requireMinServerDays >= 0
        ? r.features.requireMinServerDays
        : def.features.requireMinServerDays,
      requireMinInvites: typeof r.features?.requireMinInvites === "number" && r.features.requireMinInvites >= 0
        ? r.features.requireMinInvites
        : def.features.requireMinInvites,
      autoRerollIneligible: typeof r.features?.autoRerollIneligible === "boolean"
        ? r.features.autoRerollIneligible
        : def.features.autoRerollIneligible,
      uniqueWinners: typeof r.features?.uniqueWinners === "boolean" ? r.features.uniqueWinners : def.features.uniqueWinners,
    },

    colors: {
      active: typeof r.colors?.active === "string" && r.colors.active.startsWith("#") ? r.colors.active : def.colors.active,
      ended: typeof r.colors?.ended === "string" && r.colors.ended.startsWith("#") ? r.colors.ended : def.colors.ended,
    },

    messageTemplate: {
      mode: ["classic", "v2", "text_only", "image_only"].includes(r.messageTemplate?.mode as string)
        ? (r.messageTemplate!.mode as any)
        : def.messageTemplate.mode,
      title: typeof r.messageTemplate?.title === "string" ? r.messageTemplate.title : def.messageTemplate.title,
      description: typeof r.messageTemplate?.description === "string" ? r.messageTemplate.description : def.messageTemplate.description,
      color: typeof r.messageTemplate?.color === "string" && r.messageTemplate.color.startsWith("#") ? r.messageTemplate.color : def.messageTemplate.color,
      imageUrl: typeof r.messageTemplate?.imageUrl === "string" ? r.messageTemplate.imageUrl : def.messageTemplate.imageUrl,
      footerText: typeof r.messageTemplate?.footerText === "string" ? r.messageTemplate.footerText : def.messageTemplate.footerText,
      content: typeof r.messageTemplate?.content === "string" ? r.messageTemplate.content : undefined,
      componentsV2:
        r.messageTemplate?.componentsV2 &&
        typeof r.messageTemplate.componentsV2 === "object" &&
        Array.isArray((r.messageTemplate.componentsV2 as any).components)
          ? (r.messageTemplate.componentsV2 as any)
          : null,
    },

    updatedAt: r.updatedAt,
  };
}
