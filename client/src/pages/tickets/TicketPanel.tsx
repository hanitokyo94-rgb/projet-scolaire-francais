import { useState, useEffect } from "react";
import { useAppTheme } from "@/lib/use-app-theme";
import { useToast } from "@/hooks/use-toast";
import { TextureButton as Button } from "@/components/ui/texture-button";
import { Loader2, ChevronLeft } from "lucide-react";
import { Sparkles } from "@/components/ui/glass-icons";
import { api } from "@/lib/api";
import { SubTabs } from "@/components/dashboard";
import { useTranslation } from "@/hooks/use-translation";
import { TicketConfigProvider, useTicketConfig } from "./context/TicketConfigContext";
import { TicketAppearanceTab } from "./tabs/TicketAppearanceTab";
import { TicketOptionsTab } from "./tabs/TicketOptionsTab";
import { TicketPermissionsTab } from "./tabs/TicketPermissionsTab";
import { TicketPointsTab } from "./tabs/TicketPointsTab";
import { TicketFeaturesTab } from "./tabs/TicketFeaturesTab";
import { TicketDestinationTab } from "./tabs/TicketDestinationTab";
import { ProLockedArea } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate } from "@/hooks/use-premium-gates";

// ── Tab definitions ──────────────────────────────────────────────────────────
const EDITOR_TABS = [
  "appearance",
  "options",
  "permissions",
  "points",
  "features",
  "destination",
] as const;
type EditorTab = (typeof EDITOR_TABS)[number];

// ── Inner panel content (reads config from context) ──────────────────────────
function TicketPanelContent({
  guildId,
  panelToEdit,
  panelsCount,
  onSaved,
  onBack,
}: {
  guildId: string;
  panelToEdit: any | null;
  panelsCount: number;
  onSaved: () => void;
  onBack: () => void;
}) {
  const { isDark, colors } = useAppTheme();
  const { lang, isAr } = useTranslation();
  const { toast } = useToast();
  const { config } = useTicketConfig();

  // Pro gating
  const { hasProAccess, loading: planLoading } = useGuildPlan(guildId);
  const { locked: pointsLocked } = useGate("tickets", "tickets.points");

  const [isSaving, setIsSaving] = useState(false);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);

  const DRAFT_KEY = `ticket_draft_${guildId}`;

  // Auto-save draft
  useEffect(() => {
    if (!guildId) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ config, savedAt: Date.now() }));
      setAutoSaveLabel(isAr ? "💾 تم الحفظ التلقائي" : "💾 Auto-saved");
      const t = setTimeout(() => setAutoSaveLabel(null), 1800);
      return () => clearTimeout(t);
    } catch {}
  }, [config]);

  const [activeTab, setActiveTab] = useState<EditorTab>("appearance");

  const tabs = [
    { key: "appearance", label: isAr ? "المظهر" : "Appearance" },
    { key: "options",    label: isAr ? "الخيارات" : "Options" },
    { key: "permissions",label: isAr ? "الصلاحيات" : "Permissions" },
    { key: "points",     label: isAr ? "النقاط" : "Points" },
    { key: "features",   label: isAr ? "المميزات" : "Features" },
    { key: "destination",label: isAr ? "الإرسال" : "Destination" },
  ];

  const handleSave = async () => {
    if (!guildId) return;
    if (!config.targetChannel) {
      toast({
        variant: "destructive",
        title: isAr ? "يرجى تحديد قناة الإرسال" : "Please select a target channel",
      });
      // Switch to destination tab to guide the user
      setActiveTab("destination" as EditorTab);
      return;
    }
    setIsSaving(true);
    try {
      await api.post(`/tickets/${guildId}`, { config });
      localStorage.removeItem(DRAFT_KEY);
      toast({ title: isAr ? "تم الحفظ بنجاح!" : "Saved successfully!" });
      onSaved();
      onBack();
    } catch {
      toast({ variant: "destructive", title: "Error" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Back button + auto-save label row */}
      <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => { localStorage.removeItem(DRAFT_KEY); onBack(); }}
          className="rounded-full shrink-0"
          style={{ color: colors.text }}
        >
          <ChevronLeft className={isAr ? "rotate-180" : ""} />
        </Button>
        <div className={`flex-1 ${isAr ? "text-right" : "text-left"}`}>
          <h2 className="text-base font-semibold" style={{ color: colors.text }}>
            {panelToEdit
              ? (isAr ? "تعديل اللوحة" : "Edit Panel")
              : (isAr ? "إنشاء لوحة جديدة" : "New Panel")}
          </h2>
          {panelToEdit?.name && (
            <p className="text-xs" style={{ color: colors.sub }}>{panelToEdit.name}</p>
          )}
        </div>
        {autoSaveLabel && (
          <span
            className="text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0"
            style={{
              background: isDark ? "rgba(74,222,128,0.12)" : "rgba(22,163,74,0.10)",
              color: "#4ade80",
            }}
          >
            {autoSaveLabel}
          </span>
        )}
        {/* Save button (top right) */}
        <Button
          onClick={handleSave}
          disabled={isSaving}
          className="rounded-[10px] h-9 px-5 font-semibold gap-2 shrink-0"
          style={{ background: colors.text, color: colors.bg }}
        >
          {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {isAr ? "حفظ" : "Save"}
        </Button>
      </div>

      {/* Tab bar */}
      <SubTabs
        tabs={tabs}
        active={activeTab}
        onChange={(k) => setActiveTab(k as EditorTab)}
      />

      {/* Tab content */}
      <div className="space-y-4">
        {activeTab === "appearance"   && <TicketAppearanceTab />}
        {activeTab === "options"      && <TicketOptionsTab />}
        {activeTab === "permissions"  && <TicketPermissionsTab />}
        {activeTab === "points"       && (
          <ProLockedArea locked={pointsLocked} plan="PRO" feature={isAr ? "نظام النقاط" : "Points System"}>
            <TicketPointsTab />
          </ProLockedArea>
        )}
        {activeTab === "features"     && <TicketFeaturesTab />}
        {activeTab === "destination"  && <TicketDestinationTab />}
      </div>
    </div>
  );
}

// ── Public API: wraps content in the context provider ────────────────────────
interface TicketPanelProps {
  guildId: string;
  isAr: boolean;
  panelToEdit: any | null;
  panelsCount: number;
  onSaved: () => void;
  onBack: () => void;
}

export default function TicketPanel({
  guildId,
  isAr,
  panelToEdit,
  panelsCount,
  onSaved,
  onBack,
}: TicketPanelProps) {
  return (
    <TicketConfigProvider
      guildId={guildId}
      isAr={isAr}
      panelsCount={panelsCount}
      panelToEdit={panelToEdit}
    >
      <TicketPanelContent
        guildId={guildId}
        panelToEdit={panelToEdit}
        panelsCount={panelsCount}
        onSaved={onSaved}
        onBack={onBack}
      />
    </TicketConfigProvider>
  );
}
