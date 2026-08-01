import {
  IllustrationSpeed,
  IllustrationImage,
  IllustrationSections,
  IllustrationLimits,
  IllustrationV4,
  IllustrationMaxUnlimited,
  IllustrationMaxPriority,
} from "./components/Illustrations";
export const getPROSlides = (isDark: boolean) => [
  {
    illustration: <IllustrationV4 isDark={isDark} />,
    titleAr: "الوكيل v4 — أذكى وأقوى",
    titleEn: "Agent v4 — Smarter & Stronger",
    descAr:
      "نسخة جديدة كلياً. يفكّر قبل ما ينفّذ، نسبة أخطاء شبه صفر، وينفذ أكثر من 300 إجراء في سيرفرك بضغطة واحدة.",
    descEn:
      "A completely new version. Thinks before it acts, near-zero error rate, and executes 300+ actions in your Discord server in one shot.",
    tagAr: "v4",
    tagEn: "v4",
  },
  {
    illustration: <IllustrationSpeed isDark={isDark} />,
    titleAr: "تنفيذ سريع — 10 أضعاف",
    titleEn: "Fast Execution — 10×",
    descAr:
      "نفّذ حتى 100 إجراء في طلب واحد. النسخة المجانية تقتصر على 10 إجراءات فقط.",
    descEn:
      "Execute up to 100 actions per request. The free plan is limited to only 10.",
    tagAr: "السرعة",
    tagEn: "Speed",
  },
  {
    illustration: <IllustrationImage isDark={isDark} />,
    titleAr: "تحليل الصور",
    titleEn: "Image Analysis",
    descAr: "أرسل صورة وسيفهمها البوت تماماً — متاح حصرياً لمشتركي Pro.",
    descEn:
      "Send an image and the bot understands it fully — exclusive to Pro subscribers.",
    tagAr: "الرؤية",
    tagEn: "Vision",
  },
  {
    illustration: <IllustrationSections isDark={isDark} />,
    titleAr: "أقسام إضافية مقفلة",
    titleEn: "Extra Locked Sections",
    descAr: "افتح أقساماً وإعدادات متقدمة غير متاحة في النسخة المجانية.",
    descEn:
      "Unlock advanced sections and settings unavailable in the free plan.",
    tagAr: "الوصول",
    tagEn: "Access",
  },
  {
    illustration: <IllustrationLimits isDark={isDark} />,
    titleAr: "بلا حدود يومية",
    titleEn: "No Daily Limits",
    descAr:
      "استخدم الذكاء الاصطناعي بحرية تامة — بلا سقف يومي ولا قيود على الاستخدام.",
    descEn:
      "Use AI without any daily cap or usage restrictions — complete freedom.",
    tagAr: "الحرية",
    tagEn: "Freedom",
  },
];
export const getMAXSlides = (isDark: boolean) => [
  {
    illustration: <IllustrationMaxUnlimited isDark={isDark} />,
    titleAr: "MAX ∞ — إجراءات بلا حدود",
    titleEn: "MAX ∞ — Unlimited Actions",
    descAr:
      "لا سقف يومي، لا قيود، لا توقف. باقة MAX تمنحك قوة لا محدودة لإدارة سيرفرك على مدار الساعة.",
    descEn:
      "No daily cap, no limits, no stopping. MAX plan gives you unlimited power to manage your server around the clock.",
    tagAr: "لا نهائي",
    tagEn: "Unlimited",
  },
  {
    illustration: <IllustrationMaxPriority isDark={isDark} />,
    titleAr: "أولوية قصوى + كل ميزات PRO",
    titleEn: "Top Priority + All PRO Features",
    descAr:
      "تحصل على كل ميزات باقة PRO وأكثر — معالجة أسرع وأولوية في التنفيذ.",
    descEn:
      "Get everything in PRO and more — faster processing and priority execution.",
    tagAr: "الأولوية",
    tagEn: "Priority",
  },
  {
    illustration: <IllustrationV4 isDark={isDark} />,
    titleAr: "300+ إجراء بدون توقف",
    titleEn: "300+ Actions Non-Stop",
    descAr:
      "نفّذ مئات الإجراءات الإدارية بدون أي قيود يومية — البوت يعمل بكامل طاقته طوال اليوم.",
    descEn:
      "Execute hundreds of admin actions without daily restrictions — the bot runs at full power all day.",
    tagAr: "الطاقة",
    tagEn: "Power",
  },
];
