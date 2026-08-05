import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import {
  Shield,
  Activity,
  Database,
  Key,
  Music,
  Settings,
  Server,
  Ban,
  FileText,
  Lock,
  Users,
  Ticket,
  DollarSign,
  Percent,
  Crown,
  LayoutDashboard,
  LogOut,
} from "lucide-react";
import { useAdminApi } from "./hooks/useAdminApi";
import { OverviewTab } from "./components/OverviewTab";
import { AIModelsTab } from "./components/AIModelsTab";
import { ModelRegistryTab } from "./components/ModelRegistryTab";
import { ProvidersTab } from "./components/ProvidersTab";
import { LavalinkTab } from "./components/LavalinkTab";
import { BotConfigTab } from "./components/BotConfigTab";
import { GuildsTab } from "./components/GuildsTab";
import { BansTab } from "./components/BansTab";
import { AuditLogTab } from "./components/AuditLogTab";
import { UsersTab } from "./components/UsersTab";
import { CodesTab } from "./components/CodesTab";
import { PlansTab } from "./components/PlansTab";
import { PricingTab } from "./components/PricingTab";
import { DiscountCodesTab } from "./components/DiscountCodesTab";
import { BillingConfigTab } from "./components/BillingConfigTab";
const TAB_GROUPS = [
  {
    title: "لوحة البيانات",
    items: [
      { id: "overview", label: "نظرة عامة (Overview)", icon: LayoutDashboard },
    ],
  },
  {
    title: "إعدادات الذكاء الاصطناعي",
    items: [
      { id: "models", label: "حالة النماذج (Model Status)", icon: Activity },
      { id: "registry", label: "سجل النماذج (Model Registry)", icon: Database },
      {
        id: "providers",
        label: "مزودي الذكاء الاصطناعي (AI Providers)",
        icon: Key,
      },
      { id: "lavalink", label: "عقد لافالين (Lavalink Nodes)", icon: Music },
    ],
  },
  {
    title: "الخطط والفوترة",
    items: [
      { id: "plans", label: "الخطط والحدود (Plans)", icon: Crown },
      { id: "pricing", label: "التسعير والرسوم (Pricing)", icon: DollarSign },
      { id: "discounts", label: "أكواد الخصم (Discount Codes)", icon: Percent },
      {
        id: "billing-config",
        label: "تكوين الفوترة (Billing Config)",
        icon: Settings,
      },
    ],
  },
  {
    title: "المجتمع والسيرفرات",
    items: [
      { id: "guilds", label: "السيرفرات (Guilds)", icon: Server },
      { id: "codes", label: "أكواد الاشتراكات (Sub Codes)", icon: Ticket },
      { id: "users", label: "المستخدمين (Users)", icon: Users },
      { id: "bans", label: "قائمة الحظر (User Bans)", icon: Ban },
    ],
  },
  {
    title: "النظام والتقارير",
    items: [
      { id: "config", label: "إعدادات البوت (Bot Config)", icon: Settings },
      { id: "logs", label: "سجل الرقابة (Audit Logs)", icon: FileText },
    ],
  },
];
export default function AdminPanelPage() {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("overview");
  const api = useAdminApi();
  // Auth check
  const { data: me, isLoading, isError } = api.useAdminProfile(); // Queries loaded in parallel for overview and tabs const { data: logs = [] } = api.useLogs(100); const { data: bans = [] } = api.useBans(); const { data: guilds = [] } = api.useGuilds(); const { data: users = [] } = api.useAdminUsers(); const { data: models = [] } = api.useAIModels(); // Redirect non-admins useEffect(() => { if (isError) { navigate("/dashboard"); } }, [isError, navigate]); if (isLoading) { return ( <div className="flex items-center justify-center h-screen bg-background"> <div className="w-8 h-8 border-3 border-card-border border-t-[#006bff] rounded-full animate-spin" /> </div> ); } if (isError || !me) return null; return ( <div className="flex flex-col md:flex-row min-h-screen bg-background text-foreground" dir="rtl"> {/* Admin Sidebar */} <div className="w-full md:w-72 border-l border-card-border bg-card shrink-0 flex flex-col justify-between py-6 px-4 md:sticky md:top-0 md:h-screen"> <div className="space-y-6 overflow-y-auto pr-1"> {/* Header */} <div className="flex items-center gap-3 border-b pb-4 border-card-border" dir="ltr"> <div className="w-10 h-10 rounded-xl bg-[#006bff]/10 text-[#006bff] flex items-center justify-center shrink-0"> <Shield size={20} /> </div> <div className="min-w-0"> <h1 className="text-sm font-bold text-foreground truncate">Global Admin Panel</h1> <p className="text-[10px] text-muted-foreground flex items-center gap-1"> <Lock size={8} /> Restricted Admin • {me.username || me.discordId} </p> </div> </div> {/* Grouped Navigation */} <div className="space-y-5"> {TAB_GROUPS.map((group, idx) => ( <div key={idx} className="space-y-2"> <p className="text-[10px] font-bold text-muted-foreground px-2 uppercase tracking-wider text-right"> {group.title} </p> <div className="space-y-1"> {group.items.map((item) => { const isActive = activeTab === item.id; return ( <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${ isActive ? "bg-[#006bff]/10 text-[#006bff] border border-[#006bff]/20 font-bold" : "text-muted-foreground hover:bg-muted/50 hover:text-foreground border border-transparent" }`} > <item.icon size={14} className="shrink-0" /> <span className="truncate">{item.label}</span> </button> ); })} </div> </div> ))} </div> </div> {/* Exit Button */} <div className="pt-4 border-t border-card-border mt-auto"> <button onClick={() => navigate("/dashboard")} className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold text-red-500 bg-red-500/5 hover:bg-red-500/10 border border-red-500/10 transition-all" > <LogOut size={14} /> <span>الخروج من الإدارة</span> </button> </div> </div> {/* Main Content Area */} <div className="flex-1 min-w-0 bg-[#0d0d0f] p-6 md:p-8 overflow-y-auto"> <div className="max-w-6xl mx-auto space-y-6" dir="ltr"> {/* Active Tab rendering */} {activeTab === "overview" && ( <OverviewTab logs={logs} bans={bans} guilds={guilds} users={users} models={models} /> )} {activeTab === "models" && <AIModelsTab />} {activeTab === "registry" && <ModelRegistryTab />} {activeTab === "providers" && <ProvidersTab />} {activeTab === "lavalink" && <LavalinkTab />} {activeTab === "config" && <BotConfigTab />} {activeTab === "guilds" && <GuildsTab />} {activeTab === "codes" && <CodesTab />} {activeTab === "users" && <UsersTab />} {activeTab === "bans" && <BansTab />} {activeTab === "logs" && <AuditLogTab />} {activeTab === "plans" && <PlansTab />} {activeTab === "pricing" && <PricingTab />} {activeTab === "discounts" && <DiscountCodesTab />} {activeTab === "billing-config" && <BillingConfigTab />} </div> </div> </div> );

}
