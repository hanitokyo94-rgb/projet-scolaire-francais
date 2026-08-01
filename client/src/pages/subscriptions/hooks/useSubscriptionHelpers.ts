import { Plan } from "@/hooks/usePlans";


export const formatFeatures = (features: Plan["features"], isAr: boolean): string[] => {
    const result: string[] = [];
    const limits = features.limits || {};
    const featureFlags = features.features || {};

    // Add credit info
    if (features.creditRenewal) {
      const renewal = features.creditRenewal === "monthly"
        ? (isAr ? "شهرياً" : "monthly")
        : features.creditRenewal === "yearly"
        ? (isAr ? "سنوياً" : "yearly")
        : (isAr ? "مرة واحدة" : "one-time");
      result.push(isAr ? `تجديد رصيد ${renewal}` : `Credit renewal ${renewal}`);
    }

    // Add panel limits
    const panelTypes = ["ticketPanel", "applicationPanel", "suggestionPanel"];
    panelTypes.forEach(key => {
      const val = limits[key];
      if (val && val > 0) {
        const label = key.replace("Panel", "");
        result.push(isAr ? `${val} لوحات ${label}` : `${val} ${label} panels`);
      }
    });

    // Add features
    if (featureFlags.aiCharacters) result.push(isAr ? "شخصيات ذكاء اصطناعي" : "AI Characters");
    if (featureFlags.botCustomization) result.push(isAr ? "تخصيص البوت" : "Bot Customization");
    if (featureFlags.advancedProtection) result.push(isAr ? "حماية متقدمة" : "Advanced Protection");

    return result.length ? result : [isAr ? "الميزات الأساسية" : "Basic features"];
  };
