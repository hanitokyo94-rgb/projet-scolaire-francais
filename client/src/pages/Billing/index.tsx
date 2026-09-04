import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CreditCard,
  Zap,
  History,
  BarChart3,
  LayoutGrid,
  Gift,
  TrendingUp,
} from "lucide-react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useTranslation } from "@/hooks/use-translation";
import { PageShell, PageHeader } from "@/components/dashboard";
import { BRAND_ORANGE } from "@/lib/brand";

// ── The 7 pre-built tab components ────────────────────────────────────────────
import { OverviewTab }       from "./components/OverviewTab";
import { TopUpTab }          from "./components/TopUpTab";
import { RedeemCreditTab }   from "./components/RedeemCreditTab";
import { CreditHistoryTab }  from "./components/CreditHistoryTab";
import { UsageLogsTab }      from "./components/UsageLogsTab";
import { AnalyticsTab }      from "./components/AnalyticsTab";
import { PlanComparisonTab } from "./components/PlanComparisonTab";

const ORANGE = BRAND_ORANGE;

// ── Tab definitions ────────────────────────────────────────────────────────────
type TabId = "overview" | "topup" | "redeem" | "history" | "logs" | "analytics" | "plans";

interface TabDef {
  id: TabId;
  labelAr: string;
  labelEn: string;
  icon: React.ReactNode;
}

const TABS: TabDef[] = [
  { id: "overview",   labelAr: "نظرة عامة",    labelEn: "Overview",      icon: <LayoutGrid  className="w-3.5 h-3.5" /> },
  { id: "topup",      labelAr: "شحن الرصيد",    labelEn: "Top-Up",        icon: <Zap         className="w-3.5 h-3.5" /> },
  { id: "redeem",     labelAr: "استرداد كود",   labelEn: "Redeem Code",   icon: <Gift        className="w-3.5 h-3.5" /> },
  { id: "history",    labelAr: "سجل الرصيد",    labelEn: "Credit History",icon: <History     className="w-3.5 h-3.5" /> },
  { id: "logs",       labelAr: "سجل الاستهلاك", labelEn: "Usage Logs",    icon: <BarChart3   className="w-3.5 h-3.5" /> },
  { id: "analytics",  labelAr: "التحليلات",      labelEn: "Analytics",     icon: <TrendingUp  className="w-3.5 h-3.5" /> },
  { id: "plans",      labelAr: "مقارنة الخطط",   labelEn: "Plans",         icon: <CreditCard  className="w-3.5 h-3.5" /> },
];

// ── Main page ──────────────────────────────────────────────────────────────────
export default function BillingPage() {
  const { colors } = useAppTheme();
  const { isAr, _ } = useTranslation();
  const [activeTab, setActiveTab] = useState<TabId>("overview");

  return (
    <PageShell maxWidth="4xl">
      <PageHeader
        icon={<CreditCard className="w-5 h-5" />}
        title={_("الفواتير والرصيد", "Billing & Credits")}
        description={_(
          "رصيد الذكاء الاصطناعي، شحن الرصيد، سجل الاستهلاك، والمقارنة بين الخطط.",
          "AI credits, top-ups, usage history, and plan comparison."
        )}
      />

      {/* ── Tab bar ──────────────────────────────────────────────────────────── */}
      <div
        className="flex gap-1 overflow-x-auto pb-1 scrollbar-none"
        style={{ borderBottom: `1px solid ${colors.border}` }}
        dir={isAr ? "rtl" : "ltr"}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold whitespace-nowrap rounded-t-lg transition-all shrink-0"
              style={{
                color: isActive ? ORANGE : colors.sub,
                borderBottom: isActive ? `2px solid ${ORANGE}` : "2px solid transparent",
                background: isActive ? `${ORANGE}0a` : "transparent",
              }}
            >
              {tab.icon}
              {isAr ? tab.labelAr : tab.labelEn}
            </button>
          );
        })}
      </div>

      {/* ── Tab content ──────────────────────────────────────────────────────── */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="pt-2"
        >
          {activeTab === "overview"  && <OverviewTab />}
          {activeTab === "topup"     && <TopUpTab />}
          {activeTab === "redeem"    && <RedeemCreditTab />}
          {activeTab === "history"   && <CreditHistoryTab />}
          {activeTab === "logs"      && <UsageLogsTab />}
          {activeTab === "analytics" && <AnalyticsTab />}
          {activeTab === "plans"     && <PlanComparisonTab />}
        </motion.div>
      </AnimatePresence>
    </PageShell>
  );
}
