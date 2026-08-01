import {
  Check,
  X,
  Crown,
  Infinity as InfinityIcon,
  Sparkles,
} from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { useBillingApi } from "../hooks/useBillingApi";
import type { Plan } from "../types";
const COMPARISON_ROWS = [
  {
    key: "trial",
    labelEn: "Free Trial Duration",
    labelAr: "مدة التجربة المجانية",
    valueKey: "trialDays",
  },
  {
    key: "credit",
    labelEn: "AI Credit Grant",
    labelAr: "رصيد الذكاء الاصطناعي",
    valueKey: "creditGrant",
  },
  {
    key: "renewal",
    labelEn: "Credit Renewal",
    labelAr: "تجديد الرصيد",
    valueKey: "creditRenewal",
  },
  {
    key: "aiChars",
    labelEn: "AI Characters",
    labelAr: "شخصيات ذكاء اصطناعي",
    valueKey: "features.aiCharacters",
  },
  {
    key: "botCustom",
    labelEn: "Bot Customization",
    labelAr: "تخصيص البوت",
    valueKey: "features.botCustomization",
  },
  {
    key: "protection",
    labelEn: "Advanced Protection",
    labelAr: "حماية متقدمة",
    valueKey: "features.advancedProtection",
  },
  {
    key: "ticketPanels",
    labelEn: "Ticket Panels",
    labelAr: "لوحات التذاكر",
    valueKey: "limits.ticketPanel",
  },
  {
    key: "appPanels",
    labelEn: "Application Panels",
    labelAr: "لوحات التطبيقات",
    valueKey: "limits.applicationPanel",
  },
  {
    key: "modelTiers",
    labelEn: "AI Model Tiers",
    labelAr: "فئات نماذج الذكاء",
    valueKey: "allowedModelTiers",
  },
  {
    key: "dataTransfer",
    labelEn: "Data Transfer",
    labelAr: "نقل البيانات",
    valueKey: "features.dataTransfer",
  },
  {
    key: "topup",
    labelEn: "Top-Up Credits",
    labelAr: "شحن رصيد",
    valueKey: "topup",
  },
  {
    key: "discountCodes",
    labelEn: "Discount Codes",
    labelAr: "أكواد الخصم",
    valueKey: "discountCodes",
  },
  {
    key: "creditCodes",
    labelEn: "Credit Codes",
    labelAr: "أكواد الرصيد",
    valueKey: "creditCodes",
  },
];
export function PlanComparisonTab() {
  const { colors } = useAppTheme();
  const { isAr, t } = useTranslation();
  const billingApi = useBillingApi();
  const { data: plans = [], isLoading } = billingApi.usePlans();
  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        {" "}
        <div className="ap-spinner" />{" "}
      </div>
    );
  } // Sort: free_trial, free, pro/monthly, max/max_monthly const sortedPlans = [...plans].sort((a, b) => a.sortOrder - b.sortOrder); const getValue = (plan: Plan, key: string) => { const parts = key.split("."); let value: any = plan; for (const p of parts) { value = value?.[p]; } return value; }; const renderCell = (plan: Plan, row: any) => { const val = getValue(plan, row.valueKey); // Special cases if (row.key === "credit") { return `$${Number(plan.creditGrant || 0)}`; } if (row.key === "renewal") { return plan.creditRenewal === "monthly" ? (isAr ? "شهري" : "Monthly") : plan.creditRenewal; } if (row.key === "modelTiers") { return Array.isArray(val) ? val.join(", ") : "—"; } if (row.key === "topup" || row.key === "discountCodes" || row.key === "creditCodes") { return <Check className="w-5 h-5 mx-auto" style={{ color: "#22c55e" }} />; } // Boolean features if (typeof val === "boolean") { return val ? ( <Check className="w-5 h-5 mx-auto" style={{ color: "#22c55e" }} /> ) : ( <X className="w-5 h-5 mx-auto" style={{ color: colors.sub, opacity: 0.3 }} /> ); } // Numeric limits if (typeof val === "number") { return val === -1 || val > 1000 ? (isAr ? "لا نهائي" : "Unlimited") : String(val); } return val || "—"; }; const getPlanIcon = (code: string) => { const c = code.toLowerCase(); if (c.includes("trial")) return <Sparkles className="w-5 h-5" />; if (c.includes("max")) return <InfinityIcon className="w-5 h-5" />; if (c.includes("pro") || c.includes("monthly")) return <Crown className="w-5 h-5" />; return null; }; const getPlanColor = (code: string) => { const c = code.toLowerCase(); if (c.includes("max")) return "#7c3aed"; if (c.includes("pro") || c.includes("monthly")) return "#006bff"; return colors.sub; }; return ( <div className="space-y-6"> <div className={isAr ? "text-right" : "text-left"}> <h3 className="text-lg font-bold" style={{ color: colors.text }}> {t("plan_comparison")} </h3> <p className="text-sm mt-1" style={{ color: colors.sub }}> {t("compare_all_available_plans")} </p> </div> <div className="overflow-x-auto"> <table className="w-full text-sm border-collapse"> <thead> <tr style={{ borderBottom: `2px solid ${colors.border}` }}> <th className={`pb-4 font-semibold sticky left-0 z-10 ${isAr ? "text-right" : "text-left"}`} style={{ background: colors.bg, color: colors.sub }} > {isAr ? "الميزة" : "Feature"} </th> {sortedPlans.map((plan) => ( <th key={plan.code} className="pb-4 px-4 text-center" style={{ color: colors.text }} > <div className="flex flex-col items-center gap-2"> <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: `${getPlanColor(plan.code)}15`, color: getPlanColor(plan.code) }} > {getPlanIcon(plan.code)} </div> <span className="font-bold">{plan.displayName || plan.name}</span> {plan.priceUsd > 0 && ( <span className="text-xs" style={{ color: colors.sub }}> ${plan.priceUsd}/mo </span> )} </div> </th> ))} </tr> </thead> <tbody> {COMPARISON_ROWS.map((row, i) => ( <tr key={row.key} style={{ borderBottom: `1px solid ${colors.border}`, background: i % 2 === 0 ? colors.bg : "transparent", }} > <td className={`py-3 font-medium sticky left-0 z-10 ${isAr ? "text-right" : "text-left"}`} style={{ background: i % 2 === 0 ? colors.bg : colors.card, color: colors.text }} > {isAr ? row.labelAr : row.labelEn} </td> {sortedPlans.map((plan) => ( <td key={plan.code} className="py-3 px-4 text-center" style={{ color: colors.text }} > {renderCell(plan, row)} </td> ))} </tr> ))} </tbody> </table> </div> </div> );
}
