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
} from "lucide-react";

import { useAdminApi } from "./hooks/useAdminApi";
import { AdminStatsBar } from "./components/AdminStatsBar";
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

const TABS = [
  { id: "models", label: "Model Status", icon: Activity },
  { id: "registry", label: "Model Registry", icon: Database },
  { id: "providers", label: "AI Providers", icon: Key },
  { id: "lavalink", label: "Lavalink Nodes", icon: Music },
  { id: "config", label: "Bot Config", icon: Settings },
  { id: "guilds", label: "Guilds", icon: Server },
  { id: "codes", label: "Subscription Codes", icon: Ticket },
  { id: "users", label: "Bot Users", icon: Users },
  { id: "bans", label: "User Bans", icon: Ban },
  { id: "logs", label: "Audit Logs", icon: FileText },
];

export default function AdminPanelPage() {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("models");

  const api = useAdminApi();
  
  // Auth check
  const { data: me, isLoading, isError } = api.useAdminProfile();

  // Stats queries loaded in parallel
  const { data: logs = [] } = api.useLogs(100);
  const { data: bans = [] } = api.useBans();
  const { data: guilds = [] } = api.useGuilds();

  // Redirect non-admins
  useEffect(() => {
    if (isError) {
      navigate("/dashboard");
    }
  }, [isError, navigate]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-background">
        <div className="ap-spinner" />
      </div>
    );
  }

  if (isError || !me) return null;

  return (
    <div className="ap-root pb-12" dir="ltr">
      <style>{`
        :root {
          --ap-bg: hsl(var(--background));
          --ap-surface: hsl(var(--card));
          --ap-border: hsl(var(--card-border));
          --ap-text: hsl(var(--foreground));
          --ap-muted: hsl(var(--muted-foreground));
          --ap-accent: #E8380D;
          --ap-accent-hover: #c62f0a;
        }
        .ap-root {
          min-height: 100vh;
          background: var(--ap-bg);
          color: var(--ap-text);
        }
        .ap-card {
          background: var(--ap-surface);
          border: 1px solid var(--ap-border);
          border-radius: 12px;
        }
        .ap-spinner {
          width: 32px;
          height: 32px;
          border: 3px solid var(--ap-border);
          border-top-color: var(--ap-accent);
          border-radius: 50%;
          animation: spin .7s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .ap-icon-box {
          width: 44px;
          height: 44px;
          border-radius: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .ap-icon-box.purple {
          background: rgba(232,56,13,.15);
          color: #E8380D;
        }
        .ap-icon-box.red {
          background: rgba(239,68,68,.15);
          color: #f87171;
        }
        .ap-icon-box.blue {
          background: rgba(59,130,246,.15);
          color: #60a5fa;
        }
        .ap-icon-box.amber {
          background: rgba(245,158,11,.15);
          color: #fbbf24;
        }
        .ap-input {
          background: rgba(255,255,255,.04);
          border: 1px solid var(--ap-border);
          border-radius: 8px;
          padding: 8px 12px;
          font-size: 13px;
          color: var(--ap-text);
          outline: none;
          transition: border-color .2s;
        }
        .ap-input:focus {
          border-color: var(--ap-accent);
        }
        select.ap-input {
          background-color: var(--ap-surface) !important;
          color: var(--ap-text) !important;
          cursor: pointer;
        }
        select.ap-input option {
          background-color: var(--ap-surface) !important;
          color: var(--ap-text) !important;
        }
        .ap-btn-danger {
          background: rgba(239,68,68,.15);
          color: #f87171;
          border: 1px solid rgba(239,68,68,0.3);
          padding: 8px 18px;
          border-radius: 8px;
          font-size: 13px;
          cursor: pointer;
          transition: background .2s;
        }
        .ap-btn-danger:hover:not(:disabled) {
          background: rgba(239,68,68,.25);
        }
        .ap-btn-danger:disabled {
          opacity: .5;
          cursor: not-allowed;
        }
        .ap-btn-ghost {
          display: flex;
          align-items: center;
          gap: 5px;
          background: transparent;
          border: 1px solid var(--ap-border);
          color: var(--ap-muted);
          padding: 6px 12px;
          border-radius: 8px;
          font-size: 12px;
          cursor: pointer;
          transition: all .2s;
        }
        .ap-btn-ghost:hover:not(:disabled) {
          border-color: rgba(255,255,255,.2);
          color: var(--ap-text);
        }
        .ap-tab {
          padding: 9px 16px;
          border-radius: 8px;
          font-size: 13px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          transition: all .2s;
          border: 1px solid transparent;
          color: var(--ap-muted);
          background: transparent;
        }
        .ap-tab:hover {
          background: rgba(255,255,255,.04);
          color: var(--ap-text);
        }
        .ap-tab.active {
          background: rgba(232,56,13,.15);
          color: #E8380D;
          border-color: rgba(232,56,13,.3);
        }
      `}</style>

      <div className="max-w-5xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <div className="ap-icon-box purple w-12 h-12">
            <Shield size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[var(--ap-text)]">Global Admin Panel</h1>
            <p className="text-xs text-[var(--ap-muted)] flex items-center gap-1">
              <Lock size={10} /> Restricted Admin Access • {me.username ?? me.discordId}
            </p>
          </div>
        </div>

        {/* Stats Grid */}
        <AdminStatsBar logs={logs} bans={bans} guilds={guilds} />

        {/* Tab Selector Nav */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-white/5 pb-3">
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`admin-tab-${t.id}`}
              className={`ap-tab ${activeTab === t.id ? "active" : ""}`}
              onClick={() => setActiveTab(t.id)}
            >
              <t.icon size={14} />
              {t.label}
            </button>
          ))}
        </div>

        {/* Render Tab Contents */}
        <div className="space-y-4">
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
        </div>
      </div>
    </div>
  );
}
