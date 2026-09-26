import type { EmbedData } from "@/components/embed-editor/EmbedEditor";

export interface InviteTrackerSettings {
  enabled: boolean;
  minAccountAgeDays: number;
  countLeaves: boolean;
  rewardRoleId?: string | null;
  rewardThreshold?: number;
  rewardRoles?: Array<{ roleId: string; threshold: number }>;
  welcomeEnabled: boolean;
  welcomeChannelId?: string | null;
  welcomeMessageType: "text_only" | "classic" | "v2";
  welcomeContentJson: EmbedData | any;
}

export interface MemberInvitePoints {
  guildId: string;
  userId: string;
  regular: number;
  fake: number;
  leaves: number;
  bonus: number;
  total: number;
  net: number;
  user?: {
    username?: string;
    displayName?: string;
    avatar?: string | null;
  } | null;
  updatedAt?: string | null;
}

export interface InviteOverviewData {
  totalJoins: number;
  activeInviters: number;
  leaves: number;
  fake: number;
  bonus: number;
  netInvites?: number;
  topInviter?: { userId: string; net: number } | null;
  leaderboard: MemberInvitePoints[];
}

export const defaultInviteTrackerSettings: InviteTrackerSettings = {
  enabled: true,
  minAccountAgeDays: 3,
  countLeaves: true,
  rewardRoleId: null,
  rewardThreshold: 5,
  rewardRoles: [],
  welcomeEnabled: false,
  welcomeChannelId: null,
  welcomeMessageType: "classic",
  welcomeContentJson: {
    mode: "classic",
    color: "#3b82f6",
    title: "عضو جديد انضم للسيرفر! 🎉",
    description: "أهلاً بك {user} في **{guild.name}**!\nأنت العضو رقم **#{member.count}** في السيرفر.\nتمت دعوتك بواسطة: {inviter} (لديه الآن **{inviter.count}** دعوة)",
    footerText: "{guild.name} • Invite Tracker",
  },
};
