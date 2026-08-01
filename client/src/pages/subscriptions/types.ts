import { Plan } from "@/hooks/usePlans";

export type Step = "plans" | "server" | "pay" | "redeem" | "success";

export interface CreditsProps {
  agentData: any;
  lang: string;
}

export interface ActivatedSub {
  guildName: string;
  code: string;
  activatedAt: string;
  expiresAt: string;
}

export interface ExistingSub {
  plan: string;
  expiresAt: string;
}

export interface FreeTrial {
  code: string;
  activated: boolean;
  guildId: string;
}
