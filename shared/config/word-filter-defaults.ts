// Word Filter Defaults & Severity Tiers configuration — shared by server, bot, and dashboard

export type SensitivityLevel = "low" | "medium" | "high";
export type WordSeverity = "mild" | "profanity" | "slur";

export interface DefaultWordFilterLists {
  mild: string[];
  profanity: string[];
  slur: string[];
}

export const DEFAULT_WORD_FILTER_LISTS: DefaultWordFilterLists = {
  mild: [
    // Arabic mild insults / teasing / name-calling
    "حمار",
    "غبي",
    "كلب",
    "وقح",
    "تافه",
    "سخيف",
    "ثور",
    "بقرة",
    "ابله",
    "يا رمة",
    "حقير",
    "يا جاهل",
    "احمق",
    "بغل",
    "يا بارد",
    "يا معتوه",
    // English mild insults
    "stupid",
    "idiot",
    "dumb",
    "fool",
    "loser",
    "shut up",
    "crap",
    "jerk",
    "moron",
    "clown",
    "trash",
    "noob",
  ],
  profanity: [
    // Arabic direct curses & profanity
    "ابن الكلب",
    "يلعن",
    "يلعنك",
    "يا حيوان",
    "سافل",
    "منحط",
    "قذر",
    "يا نجس",
    "الله يلعن",
    "تفو عليك",
    "ابن الحرام",
    "يا واطي",
    "يا خسيس",
    "الله ياخذك",
    "تفو",
    // English profanity
    "bitch",
    "bastard",
    "asshole",
    "bullshit",
    "damn",
    "dick",
    "piss",
    "dipshit",
    "prick",
    "son of a bitch",
  ],
  slur: [
    // Arabic severe profanity, sexual insults & slurs
    "شرموط",
    "شرموطة",
    "عرص",
    "ديوث",
    "منيوك",
    "كس اختك",
    "كس امك",
    "يلعن دينك",
    "يلعن ربك",
    "قحبة",
    "خول",
    "شاذ",
    "ابن الشرموطة",
    "زب",
    "طيز",
    "يلعن شرفك",
    "متناك",
    // English heavy slurs & sexual profanity
    "fuck",
    "fucking",
    "motherfucker",
    "cunt",
    "nigger",
    "nigga",
    "faggot",
    "whore",
    "slut",
    "cock",
    "pussy",
  ],
};

export const SENSITIVITY_LEVELS = [
  {
    id: "low" as SensitivityLevel,
    title: "منخفض (Low)",
    titleEn: "Low",
    badge: "تسامح عالي",
    desc: "يفلتر الشتائم الثقيلة والبذيئة فقط. يتجاهل الألفاظ الخفيفة والشتائم المعتادة بدون عقاب.",
    color: "#22c55e",
  },
  {
    id: "medium" as SensitivityLevel,
    title: "متوسط (Medium - موصى به)",
    titleEn: "Medium (Recommended)",
    badge: "متوازن",
    desc: "يفلتر السب الصريح والشتائم الثقيلة. الألفاظ الخفيفة (مثل حمار، غبي) تُسجل في السجل بدون عقاب.",
    color: "#eab308",
  },
  {
    id: "high" as SensitivityLevel,
    title: "مرتفع (High)",
    titleEn: "High",
    badge: "صارم جداً",
    desc: "فلترة صارمة وشاملة. يُعاقب على جميع الألفاظ بما فيها الألفاظ الخفيفة والمبتذلة.",
    color: "#ef4444",
  },
];

export function getDefaultWords(tier: WordSeverity): string[] {
  return DEFAULT_WORD_FILTER_LISTS[tier] || [];
}

export function getAllDefaultWords(): { word: string; severity: WordSeverity }[] {
  const result: { word: string; severity: WordSeverity }[] = [];
  for (const w of DEFAULT_WORD_FILTER_LISTS.mild) {
    result.push({ word: w, severity: "mild" });
  }
  for (const w of DEFAULT_WORD_FILTER_LISTS.profanity) {
    result.push({ word: w, severity: "profanity" });
  }
  for (const w of DEFAULT_WORD_FILTER_LISTS.slur) {
    result.push({ word: w, severity: "slur" });
  }
  return result;
}
