export type ResponseMethod = "mention" | "channel" | "nickname";

export interface ServerSetupConfig {
  prefix: string;
  responseMethod: ResponseMethod;
  responseChannel: string;
  responseNickname: string;
  language: string;
  enabled: boolean;
  plan: string;
  preferredTier: string;
  allowedChannels: string[];
  blockedChannels: string[];
}

export const defaultServerSetup: ServerSetupConfig = {
  prefix: "!",
  responseMethod: "mention",
  responseChannel: "",
  responseNickname: "",
  language: "ar",
  enabled: true,
  plan: "free",
  preferredTier: "auto",
  allowedChannels: [],
  blockedChannels: [],
};

// The `/settings/get` endpoint returns a map keyed by guildId; `slice` is that
// guild's entry (or undefined when the guild has no saved settings yet).
export function normalizeServerSetup(slice: Record<string, unknown> | undefined): ServerSetupConfig {
  const g = slice ?? {};
  return {
    prefix: typeof g.prefix === "string" ? g.prefix : "!",
    responseMethod: (g.Response as ResponseMethod) || "mention",
    responseChannel: (g.responseChannel as string) || "",
    responseNickname: (g.responseNickname as string) || "",
    language: (g.language as string) || "ar",
    // enabled must mirror the bot's semantics exactly: the bot only disables
    // the agent on an EXPLICIT `false`, treating null/undefined as enabled.
    // `== null` (not `!== undefined`) keeps null-ish DB values on the enabled
    // side too, so the toggle can never show OFF while the bot actually runs.
    enabled: g.enabled == null ? true : Boolean(g.enabled),
    plan: (g.plan as string) || "free",
    preferredTier: (g.preferredTier as string) || "auto",
    allowedChannels: (g.allowedChannels as string[]) || [],
    blockedChannels: (g.blockedChannels as string[]) || [],
  };
}

// Maps the typed config back to the wire payload the backend expects.
export function serverSetupPayload(guildId: string, c: ServerSetupConfig) {
  return {
    guildId,
    prefix: (c.prefix || "").trim(),
    Response: c.responseMethod,
    responseChannel: c.responseChannel,
    responseNickname: c.responseNickname,
    enabled: c.enabled,
    language: c.language,
    plan: c.plan,
    preferredTier: c.preferredTier || "auto",
    allowedChannels: c.allowedChannels || [],
    blockedChannels: c.blockedChannels || [],
  };
}

export function getServerSetupT(lang: string) {
  const t: Record<string, {
    title: string;
    desc: string;
    save: string;
    saving: string;
    saved: string;
    error: string;
    lang: string;
    langDesc: string;
    response: string;
    responseDesc: string;
    plan: string;
    planDesc: string;
    tier: string;
    tierDesc: string;
    autoTier: string;
    free: string;
    pro: string;
    freeDesc: string;
    proDesc: string;
    maxDesc: string;
    noSub: string;
    upgrade: string;
    activeSub: string;
    allowedChannels: string;
    blockedChannels: string;
    allowedDesc: string;
    blockedDesc: string;
    channel: string;
    nickname: string;
    mention: string;
    prefix: string;
    prefixDesc: string;
  }> = {
    en: {
      title: "Settings", desc: "Manage your server bot configuration.", save: "Save Changes", saving: "Saving...", saved: "Saved", error: "Save Error",
      lang: "Language", langDesc: "Bot response language.", response: "Response Method", responseDesc: "How the bot interacts with users.",
      plan: "Plan", planDesc: "Current subscription plan.",
      tier: "AI Intelligence Level", tierDesc: "Choose the model tier for this server. Higher tiers offer more advanced thinking at proportional credit costs.",
      autoTier: "Automatic (Best Available for Plan)",
      free: "Free", pro: "PRO",
      freeDesc: "Lite: ×1 (دردشة وصور فقط)",
proDesc: "Pro: ×2 (دردشة + صور + إيموجي)",
maxDesc: "Ultra: ×3 (كل الميزات + إيموجي + صور)",
      noSub: "No active subscription", upgrade: "Upgrade to PRO", activeSub: "Active subscription",
      allowedChannels: "Allowed Channels", blockedChannels: "Blocked Channels",
      allowedDesc: "Bot only responds in these channels (leave empty for all)",
      blockedDesc: "Bot never responds in these channels",
      channel: "Channel", nickname: "Nickname", mention: "Mention",
      prefix: "Bot Prefix", prefixDesc: "Commands answer to slash, shortcuts and this prefix (e.g. !help). Leave empty to disable prefix commands.",
    },
    ar: {
      title: "الإعدادات", desc: "إدارة تكوين بوت السيرفر الخاص بك.", save: "حفظ التغييرات", saving: "جاري الحفظ...", saved: "تم الحفظ", error: "خطأ في الحفظ",
      lang: "اللغة", langDesc: "لغة استجابة البوت.", response: "طريقة الرد", responseDesc: "كيف يتفاعل البوت مع المستخدمين.",
      plan: "الخطة", planDesc: "خطة الاشتراك الحالية.",
      tier: "مستوى ذكاء النموذج (Model Tier)", tierDesc: "اختر مستوى الذكاء المفضل لسيرفرك. الفئات الأعلى توفر فهماً أعمق وتحليلاً أدق باستهلاك رصيد متناسب.",
      autoTier: "تلقائي (الأفضل المتاح لخطتك)",
      free: "مجاني", pro: "برو",
      freeDesc: "دردشة وتحليل صور فقط", proDesc: "أوامر إدارية كاملة + كل الميزات", maxDesc: "إجراءات لا نهائية + كل ميزات PRO",
      noSub: "لا يوجد اشتراك نشط", upgrade: "الترقية إلى PRO", activeSub: "اشتراك نشط",
      allowedChannels: "قنوات مسموحة", blockedChannels: "قنوات محظورة",
      allowedDesc: "البوت يستجيب فقط في هذه القنوات (اتركها فارغة للسماح بالكل)",
      blockedDesc: "البوت لا يستجيب في هذه القنوات أبداً",
      channel: "روم مخصص", nickname: "كنية مخصصة", mention: "عند المنشن",
      prefix: "بريفكس البوت", prefixDesc: "الأوامر تشتغل بسلاش وبالاختصارات وبالبريفكس (مثال: !help). اتركه فارغاً لتعطيل أوامر البريفكس.",
    },
    fr: {
      title: "Paramètres", desc: "Gérer la configuration du bot de votre serveur.", save: "Sauvegarder", saving: "Sauvegarde...", saved: "Enregistré", error: "Erreur de sauvegarde",
      lang: "Langue", langDesc: "Langue de réponse du bot.", response: "Méthode de Réponse", responseDesc: "Comment le bot interagit avec les utilisateurs.",
      plan: "Plan", planDesc: "Plan d'abonnement actuel.",
      tier: "Niveau d'Intelligence IA", tierDesc: "Choisissez le niveau d'intelligence IA adapté à vos besoins.",
      autoTier: "Automatique (Meilleur selon le forfait)",
      free: "Gratuit", pro: "PRO",
      freeDesc: "Chat et analyse d'images uniquement", proDesc: "Actions administratives complètes + toutes les fonctionnalités", maxDesc: "Actions illimitées + toutes les fonctionnalités PRO",
      noSub: "Aucun abonnement actif", upgrade: "Passer à PRO", activeSub: "Abonnement actif",
      allowedChannels: "Canaux Autorisés", blockedChannels: "Canaux Bloqués",
      allowedDesc: "Le bot répond uniquement dans ces canaux (laisser vide pour tous)",
      blockedDesc: "Le bot ne répond jamais dans ces canaux",
      channel: "Canal", nickname: "Surnom", mention: "Mention",
      prefix: "Préfixe du Bot", prefixDesc: "Les commandes répondent au slash, aux raccourcis et à ce préfixe (ex : !help). Laisser vide pour désactiver.",
    },
  };
  return t[lang] || t.en;
}
