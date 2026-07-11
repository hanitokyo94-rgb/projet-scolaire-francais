export type ResponseMethod = "mention" | "channel" | "nickname";

export interface ServerSetupConfig {
  responseMethod: ResponseMethod;
  responseChannel: string;
  responseNickname: string;
  language: string;
  enabled: boolean;
  plan: string;
  allowedChannels: string[];
  blockedChannels: string[];
}

export const defaultServerSetup: ServerSetupConfig = {
  responseMethod: "mention",
  responseChannel: "",
  responseNickname: "",
  language: "ar",
  enabled: true,
  plan: "free",
  allowedChannels: [],
  blockedChannels: [],
};

// The `/settings/get` endpoint returns a map keyed by guildId; `slice` is that
// guild's entry (or undefined when the guild has no saved settings yet).
export function normalizeServerSetup(slice: Record<string, unknown> | undefined): ServerSetupConfig {
  const g = slice ?? {};
  return {
    responseMethod: (g.Response as ResponseMethod) || "mention",
    responseChannel: (g.responseChannel as string) || "",
    responseNickname: (g.responseNickname as string) || "",
    language: (g.language as string) || "ar",
    enabled: g.enabled !== undefined ? Boolean(g.enabled) : true,
    plan: (g.plan as string) || "free",
    allowedChannels: (g.allowedChannels as string[]) || [],
    blockedChannels: (g.blockedChannels as string[]) || [],
  };
}

// Maps the typed config back to the wire payload the backend expects.
export function serverSetupPayload(guildId: string, c: ServerSetupConfig) {
  return {
    guildId,
    Response: c.responseMethod,
    responseChannel: c.responseChannel,
    responseNickname: c.responseNickname,
    enabled: c.enabled,
    language: c.language,
    plan: c.plan,
    allowedChannels: c.allowedChannels || [],
    blockedChannels: c.blockedChannels || [],
  };
}

export function getServerSetupT(lang: string) {
  const t: Record<string, { title: string; desc: string; save: string; saving: string; saved: string; error: string; lang: string; langDesc: string; response: string; responseDesc: string; plan: string; planDesc: string; free: string; pro: string; freeDesc: string; proDesc: string; maxDesc: string; noSub: string; upgrade: string; activeSub: string; allowedChannels: string; blockedChannels: string; allowedDesc: string; blockedDesc: string; channel: string; nickname: string; mention: string }> = {
    en: {
      title: "Settings", desc: "Manage your server bot configuration.", save: "Save Changes", saving: "Saving...", saved: "Saved", error: "Save Error",
      lang: "Language", langDesc: "Bot response language.", response: "Response Method", responseDesc: "How the bot interacts with users.",
      plan: "Plan", planDesc: "Current subscription plan.", free: "Free", pro: "PRO",
      freeDesc: "Chat & image analysis only", proDesc: "Full admin actions + all features", maxDesc: "Unlimited actions + all PRO features",
      noSub: "No active subscription", upgrade: "Upgrade to PRO", activeSub: "Active subscription",
      allowedChannels: "Allowed Channels", blockedChannels: "Blocked Channels",
      allowedDesc: "Bot only responds in these channels (leave empty for all)",
      blockedDesc: "Bot never responds in these channels",
      channel: "Channel", nickname: "Nickname", mention: "Mention",
    },
    ar: {
      title: "الإعدادات", desc: "إدارة تكوين بوت السيرفر الخاص بك.", save: "حفظ التغييرات", saving: "جاري الحفظ...", saved: "تم الحفظ", error: "خطأ في الحفظ",
      lang: "اللغة", langDesc: "لغة استجابة البوت.", response: "طريقة الرد", responseDesc: "كيف يتفاعل البوت مع المستخدمين.",
      plan: "الخطة", planDesc: "خطة الاشتراك الحالية.", free: "مجاني", pro: "برو",
      freeDesc: "دردشة وتحليل صور فقط", proDesc: "أوامر إدارية كاملة + كل الميزات", maxDesc: "إجراءات لا نهائية + كل ميزات PRO",
      noSub: "لا يوجد اشتراك نشط", upgrade: "الترقية إلى PRO", activeSub: "اشتراك نشط",
      allowedChannels: "قنوات مسموحة", blockedChannels: "قنوات محظورة",
      allowedDesc: "البوت يستجيب فقط في هذه القنوات (اتركها فارغة للسماح بالكل)",
      blockedDesc: "البوت لا يستجيب في هذه القنوات أبداً",
      channel: "روم مخصص", nickname: "كنية مخصصة", mention: "عند المنشن",
    },
    fr: {
      title: "Paramètres", desc: "Gérer la configuration du bot de votre serveur.", save: "Sauvegarder", saving: "Sauvegarde...", saved: "Enregistré", error: "Erreur de sauvegarde",
      lang: "Langue", langDesc: "Langue de réponse du bot.", response: "Méthode de Réponse", responseDesc: "Comment le bot interagit avec les utilisateurs.",
      plan: "Plan", planDesc: "Plan d'abonnement actuel.", free: "Gratuit", pro: "PRO",
      freeDesc: "Chat et analyse d'images uniquement", proDesc: "Actions administratives complètes + toutes les fonctionnalités", maxDesc: "Actions illimitées + toutes les fonctionnalités PRO",
      noSub: "Aucun abonnement actif", upgrade: "Passer à PRO", activeSub: "Abonnement actif",
      allowedChannels: "Canaux Autorisés", blockedChannels: "Canaux Bloqués",
      allowedDesc: "Le bot répond uniquement dans ces canaux (laisser vide pour tous)",
      blockedDesc: "Le bot ne répond jamais dans ces canaux",
      channel: "Canal", nickname: "Surnom", mention: "Mention",
    },
  };
  return t[lang] || t.en;
}
