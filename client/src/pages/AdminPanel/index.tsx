import { useEffect } from "react";
import { useLocation, useSearch } from "wouter";
import { useAdminApi } from "./hooks/useAdminApi";
import { AdminAgentTab } from "./components/AdminAgentTab";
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
import { PremiumGatesTab } from "./components/PremiumGatesTab";
import { NewsTab } from "./components/NewsTab";
import { BlogTab } from "./components/BlogTab";
import { CustomizationTab } from "./components/CustomizationTab";
import "./admin-panel.css";

const VALID_TABS = [
  "agent",
  "overview",
  "models",
  "registry",
  "providers",
  "lavalink",
  "config",
  "guilds",
  "codes",
  "users",
  "bans",
  "logs",
  "plans",
  "pricing",
  "discounts",
  "billing-config",
  "premium-gates",
  "news",
  "blog",
  "customization",
] as const;

type TabId = (typeof VALID_TABS)[number];

export default function AdminPanelPage() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const rawTab = params.get("tab") ?? "agent";
  const activeTab: TabId = (VALID_TABS as readonly string[]).includes(rawTab)
    ? (rawTab as TabId)
    : "agent";

  const api = useAdminApi();

  // Auth check
  const { data: me, isLoading, isError } = api.useAdminProfile();
  const { data: logs = [] } = api.useLogs(100);
  const { data: bans = [] } = api.useBans();
  const { data: guilds = [] } = api.useGuilds();
  const { data: users = [] } = api.useAdminUsers();
  const { data: models = [] } = api.useAIModels();

  useEffect(() => {
    if (isError) {
      navigate("/dashboard");
    }
  }, [isError, navigate]);

  if (isLoading) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100%",
          background: "var(--ap-bg)",
        }}
      >
        <div className="ap-spinner" />
      </div>
    );
  }

  if (isError || !me) return null;

  // The agent chat is a full-screen page — it fills the viewport below the
  // dashboard header (no admin-panel padding / max-width chrome).
  const isAgentTab = activeTab === "agent";

  return (
    <div
      className="ap-root"
      style={
        isAgentTab
          ? { padding: 0, maxWidth: "none" }
          : { padding: "1.5rem", maxWidth: "80rem", margin: "0 auto" }
      }
    >
      {activeTab === "agent" && <AdminAgentTab />}
      {activeTab === "overview" && (
        <OverviewTab logs={logs} bans={bans} guilds={guilds} users={users} models={models} />
      )}
      {activeTab === "models" && <AIModelsTab />}
      {activeTab === "registry" && <ModelRegistryTab />}
      {activeTab === "providers" && <ProvidersTab />}
      {activeTab === "lavalink" && <LavalinkTab />}
      {activeTab === "config" && <BotConfigTab />}
      {activeTab === "guilds" && <GuildsTab />}
      {activeTab === "codes" && <CodesTab />}
      {activeTab === "users" && <UsersTab />}
      {activeTab === "bans" && <BansTab />}
      {activeTab === "logs" && <AuditLogTab />}
      {activeTab === "plans" && <PlansTab />}
      {activeTab === "pricing" && <PricingTab />}
      {activeTab === "discounts" && <DiscountCodesTab />}
      {activeTab === "billing-config" && <BillingConfigTab />}
      {activeTab === "premium-gates" && <PremiumGatesTab />}
      {activeTab === "news" && <NewsTab />}
      {activeTab === "blog" && <BlogTab />}
      {activeTab === "customization" && <CustomizationTab />}
    </div>
  );
}
