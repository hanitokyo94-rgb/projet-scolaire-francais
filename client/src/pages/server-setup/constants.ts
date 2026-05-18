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
  };
  return t[lang] || t.en;
}
