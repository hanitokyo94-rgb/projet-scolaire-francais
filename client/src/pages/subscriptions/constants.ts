export interface CreditsProps {
  agentData: any;
  lang: string;
}

export type Step = "plans" | "server" | "pay" | "redeem" | "success";

export const PLANS = [
  {
    id: "pro", name: "PRO", nameAr: "PRO",
    monthlyPrice: 7, yearlyPrice: 70,
    desc: { ar: "للأفراد والمجتمعات الصغيرة", en: "For individuals & small communities" },
    descYearly: { ar: "للأفراد والمجتمعات الصغيرة", en: "For individuals & small communities" },
    features: ["100 actions/day", "Full server management", "Image generation", "Ticket system"],
    featuresAr: ["100 إجراء/يوم", "إدارة كاملة للسيرفر", "توليد صور", "نظام تذاكر"],
  },
  {
    id: "max", name: "MAX", nameAr: "MAX",
    monthlyPrice: 14, yearlyPrice: 140,
    desc: { ar: "القوة الكاملة بلا حدود", en: "Full power, no limits" },
    descYearly: { ar: "القوة الكاملة بلا حدود", en: "Full power, no limits" },
    features: ["Unlimited actions", "AI characters", "Advanced vision", "Priority support", "Everything unlocked"],
    featuresAr: ["لا نهائي إجراءات", "شخصيات ذكاء اصطناعي", "تحليل صور متقدم", "أولوية الدعم", "كل شيء مفتوح"],
  },
];

export const ERROR_MSGS: Record<string, { en: string; ar: string }> = {
  invalid_code:       { en: "Invalid code",                    ar: "الكود غير صحيح" },
  code_used:          { en: "Code already used",               ar: "أخذت هذا الرمز سابقاً" },
  already_subscribed: { en: "Server already has subscription", ar: "السيرفر لديه اشتراك مسبقاً" },
};

export function formatDate(iso: string, isAr: boolean) {
  return new Date(iso).toLocaleDateString(isAr ? "ar-SA" : "en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function daysLeft(iso: string) {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86400000));
}
