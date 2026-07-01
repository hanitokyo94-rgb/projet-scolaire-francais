// Default configuration for Customize Messages (Giveaways, Level Up, Verification, Leaderboard, Moderation DMs, Ticket Ratings)

export interface GiveawayMessageConfig {
  entryMode: "reaction" | "button" | "both";
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
  buttonLabel: string;
  buttonColor: "Primary" | "Secondary" | "Success" | "Danger";
  buttonEmoji: string;
  endedTitle: string;
  endedDescription: string;
}

export interface LevelUpMessageConfig {
  enabled: boolean;
  type: "text" | "embed";
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
}

export interface VerificationMessageConfig {
  channelId: string;
  roleId: string;
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
  imageUrl: string;
  buttonLabel: string;
  buttonColor: "Primary" | "Secondary" | "Success" | "Danger";
  buttonEmoji: string;
  successMessage: string;
}

export interface LeaderboardMessageConfig {
  embedColor: string;
  embedTitle: string;
}

export interface ModerationDmMessagesConfig {
  warnEnabled: boolean;
  warnMessage: string;
  muteEnabled: boolean;
  muteMessage: string;
  kickEnabled: boolean;
  kickMessage: string;
  banEnabled: boolean;
  banMessage: string;
}

export interface TicketCloseMessageConfig {
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
  ratingPrompt: string;
}

export interface CustomMessagesConfig {
  version: number;
  giveaway: GiveawayMessageConfig;
  levelUp: LevelUpMessageConfig;
  verify: VerificationMessageConfig;
  leaderboard: LeaderboardMessageConfig;
  moderation: ModerationDmMessagesConfig;
  ticketClose: TicketCloseMessageConfig;
  updatedAt?: string;
}

export function defaultCustomMessagesConfig(): CustomMessagesConfig {
  return {
    version: 1,
    giveaway: {
      entryMode: "both",
      embedColor: "#FF6600",
      embedTitle: "## 🎉  G I V E A W A Y  🎉",
      embedDescription: `> 🏆 **الجائزة:** {prize}\n> 🎟️ **المشاركون:** **{participants_count}** شخص\n> 🏅 **عدد الفائزين:** **{winners_count}**\n> ⏰ **ينتهي:** {ends_at_relative} — {ends_at_full}\n> 👤 **بواسطة:** {host}`,
      buttonLabel: "شارك",
      buttonColor: "Primary",
      buttonEmoji: "🎉",
      endedTitle: "## 🎉 انتهت الهدية!",
      endedDescription: `> 🏆 **الجائزة:** {prize}\n> 🎊 **الفائزون:** {winners}\n> 🎟️ **المشاركون:** {participants_count} شخص\n> 👤 **بواسطة:** {host}`,
    },
    levelUp: {
      enabled: true,
      type: "embed",
      embedColor: "#E8380D",
      embedTitle: "## 🏆 Level Up!",
      embedDescription: "مبروك {user}! لقد ارتفع مستواك إلى **المستوى {level}** 🎉",
    },
    verify: {
      channelId: "",
      roleId: "",
      embedColor: "#5865F2",
      embedTitle: "## 👤 تفعيل الحساب | Verification",
      embedDescription: "اضغط على الزر أدناه لتفعيل حسابك والحصول على رتبة العضو 🎉",
      imageUrl: "",
      buttonLabel: "تفعيل الحساب",
      buttonColor: "Success",
      buttonEmoji: "👤",
      successMessage: "✅ **تم التحقق بنجاح!** مرحباً بك في السيرفر 🎉",
    },
    leaderboard: {
      embedColor: "#FF6B00",
      embedTitle: "## 🏆 أعلى المستويات في {server}",
    },
    moderation: {
      warnEnabled: true,
      warnMessage: "⚠️ لقد تم تحذيرك في سيرفر {server} بسبب: {reason}",
      muteEnabled: true,
      muteMessage: "🔇 لقد تم تقييدك في سيرفر {server} لمدة {duration} بسبب: {reason}",
      kickEnabled: true,
      kickMessage: "👢 لقد تم طردك من سيرفر {server} بسبب: {reason}",
      banEnabled: true,
      banMessage: "🔨 لقد تم حظرك من سيرفر {server} بسبب: {reason}",
    },
    ticketClose: {
      embedColor: "#5865F2",
      embedTitle: "## 🎫 تم إغلاق تذكرتك",
      embedDescription: "📋 **اسم التذكرة:** {ticket}\n🏷️ **نوع التذكرة:** {category}\n🏠 **السيرفر:** {server}\n\n🕐 **وقت الفتح:** {opened_at}\n🕒 **وقت الإغلاق:** {closed_at}\n⏱️ **المدة:** {duration}\n🙋‍♂️ **الدعم الفني:** {claimers}",
      ratingPrompt: "-# ⭐ قيّم تجربتك بالضغط على النجوم أدناه",
    },
  };
}

export function mergeCustomMessagesConfig(stored: unknown): CustomMessagesConfig {
  const base = defaultCustomMessagesConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  const getObj = (obj: any): Record<string, any> => (obj && typeof obj === "object" ? obj : {});

  const giveaway = getObj(s.giveaway);
  const levelUp = getObj(s.levelUp);
  const verify = getObj(s.verify);
  const leaderboard = getObj(s.leaderboard);
  const moderation = getObj(s.moderation);
  const ticketClose = getObj(s.ticketClose);

  return {
    version: s.version || base.version,
    giveaway: {
      entryMode: ["reaction", "button", "both"].includes(giveaway.entryMode) ? giveaway.entryMode : base.giveaway.entryMode,
      embedColor: giveaway.embedColor || base.giveaway.embedColor,
      embedTitle: typeof giveaway.embedTitle === "string" ? giveaway.embedTitle : base.giveaway.embedTitle,
      embedDescription: typeof giveaway.embedDescription === "string" ? giveaway.embedDescription : base.giveaway.embedDescription,
      buttonLabel: giveaway.buttonLabel || base.giveaway.buttonLabel,
      buttonColor: ["Primary", "Secondary", "Success", "Danger"].includes(giveaway.buttonColor) ? giveaway.buttonColor : base.giveaway.buttonColor,
      buttonEmoji: typeof giveaway.buttonEmoji === "string" ? giveaway.buttonEmoji : base.giveaway.buttonEmoji,
      endedTitle: typeof giveaway.endedTitle === "string" ? giveaway.endedTitle : base.giveaway.endedTitle,
      endedDescription: typeof giveaway.endedDescription === "string" ? giveaway.endedDescription : base.giveaway.endedDescription,
    },
    levelUp: {
      enabled: typeof levelUp.enabled === "boolean" ? levelUp.enabled : base.levelUp.enabled,
      type: levelUp.type === "text" ? "text" : base.levelUp.type,
      embedColor: levelUp.embedColor || base.levelUp.embedColor,
      embedTitle: typeof levelUp.embedTitle === "string" ? levelUp.embedTitle : base.levelUp.embedTitle,
      embedDescription: typeof levelUp.embedDescription === "string" ? levelUp.embedDescription : base.levelUp.embedDescription,
    },
    verify: {
      channelId: verify.channelId || base.verify.channelId,
      roleId: verify.roleId || base.verify.roleId,
      embedColor: verify.embedColor || base.verify.embedColor,
      embedTitle: typeof verify.embedTitle === "string" ? verify.embedTitle : base.verify.embedTitle,
      embedDescription: typeof verify.embedDescription === "string" ? verify.embedDescription : base.verify.embedDescription,
      imageUrl: verify.imageUrl || base.verify.imageUrl,
      buttonLabel: verify.buttonLabel || base.verify.buttonLabel,
      buttonColor: ["Primary", "Secondary", "Success", "Danger"].includes(verify.buttonColor) ? verify.buttonColor : base.verify.buttonColor,
      buttonEmoji: typeof verify.buttonEmoji === "string" ? verify.buttonEmoji : base.verify.buttonEmoji,
      successMessage: typeof verify.successMessage === "string" ? verify.successMessage : base.verify.successMessage,
    },
    leaderboard: {
      embedColor: leaderboard.embedColor || base.leaderboard.embedColor,
      embedTitle: typeof leaderboard.embedTitle === "string" ? leaderboard.embedTitle : base.leaderboard.embedTitle,
    },
    moderation: {
      warnEnabled: typeof moderation.warnEnabled === "boolean" ? moderation.warnEnabled : base.moderation.warnEnabled,
      warnMessage: typeof moderation.warnMessage === "string" ? moderation.warnMessage : base.moderation.warnMessage,
      muteEnabled: typeof moderation.muteEnabled === "boolean" ? moderation.muteEnabled : base.moderation.muteEnabled,
      muteMessage: typeof moderation.muteMessage === "string" ? moderation.muteMessage : base.moderation.muteMessage,
      kickEnabled: typeof moderation.kickEnabled === "boolean" ? moderation.kickEnabled : base.moderation.kickEnabled,
      kickMessage: typeof moderation.kickMessage === "string" ? moderation.kickMessage : base.moderation.kickMessage,
      banEnabled: typeof moderation.banEnabled === "boolean" ? moderation.banEnabled : base.moderation.banEnabled,
      banMessage: typeof moderation.banMessage === "string" ? moderation.banMessage : base.moderation.banMessage,
    },
    ticketClose: {
      embedColor: ticketClose.embedColor || base.ticketClose.embedColor,
      embedTitle: typeof ticketClose.embedTitle === "string" ? ticketClose.embedTitle : base.ticketClose.embedTitle,
      embedDescription: typeof ticketClose.embedDescription === "string" ? ticketClose.embedDescription : base.ticketClose.embedDescription,
      ratingPrompt: typeof ticketClose.ratingPrompt === "string" ? ticketClose.ratingPrompt : base.ticketClose.ratingPrompt,
    },
    updatedAt: s.updatedAt,
  };
}
