export interface ApplicationQuestion {
  id: string;
  text: string;
  type: "short" | "long";
  required: boolean;
}

export interface ApplicationPanel {
  id: string;
  name: string;
  channelId: string;
  reviewChannelId: string;
  managerRoles: string[];
  requiredRoles: string[];
  ignoredRoles: string[];
  addRolesOnAccept: string[];
  removeRolesOnAccept: string[];
  addRolesOnReject: string[];
  dmMessageOnAccept: string;
  dmMessageOnReject: string;
  blockAfterReject: boolean;
  blockAfterAccept: boolean;
  questions: ApplicationQuestion[];
  buttonLabel: string;
  buttonEmoji: string;
  blockedUsers?: string[];
}

export interface ApplicationsConfig {
  panels: ApplicationPanel[];
  updatedAt?: string;
}

export function defaultApplicationsConfig(): ApplicationsConfig {
  return {
    panels: [],
  };
}

export function mergeApplicationsConfig(stored: unknown): ApplicationsConfig {
  const base = defaultApplicationsConfig();
  if (!stored || typeof stored !== "object") return base;
  const s = stored as Record<string, any>;

  const panels = Array.isArray(s.panels) ? s.panels.map((p: any) => ({
    id: p.id || "panel_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: p.name || "",
    channelId: p.channelId || "",
    reviewChannelId: p.reviewChannelId || "",
    managerRoles: Array.isArray(p.managerRoles) ? p.managerRoles : [],
    requiredRoles: Array.isArray(p.requiredRoles) ? p.requiredRoles : [],
    ignoredRoles: Array.isArray(p.ignoredRoles) ? p.ignoredRoles : [],
    addRolesOnAccept: Array.isArray(p.addRolesOnAccept) ? p.addRolesOnAccept : [],
    removeRolesOnAccept: Array.isArray(p.removeRolesOnAccept) ? p.removeRolesOnAccept : [],
    addRolesOnReject: Array.isArray(p.addRolesOnReject) ? p.addRolesOnReject : [],
    dmMessageOnAccept: p.dmMessageOnAccept || "",
    dmMessageOnReject: p.dmMessageOnReject || "",
    blockAfterReject: typeof p.blockAfterReject === "boolean" ? p.blockAfterReject : false,
    blockAfterAccept: typeof p.blockAfterAccept === "boolean" ? p.blockAfterAccept : false,
    buttonLabel: p.buttonLabel || "تقديم / Apply",
    buttonEmoji: p.buttonEmoji || "📝",
    blockedUsers: Array.isArray(p.blockedUsers) ? p.blockedUsers : [],
    questions: Array.isArray(p.questions) ? p.questions.map((q: any) => ({
      id: q.id || "q_" + Math.random().toString(36).slice(2, 6),
      text: q.text || "",
      type: q.type === "long" ? "long" : "short",
      required: typeof q.required === "boolean" ? q.required : true,
    })) : [],
  })) : [];

  return {
    panels,
    updatedAt: s.updatedAt,
  };
}
