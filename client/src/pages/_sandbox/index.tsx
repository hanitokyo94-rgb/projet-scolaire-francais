import { useState } from "react";
import { Users, Bot, Shield, Bell, Plus, Sun, Moon, Languages, Hash, Smile } from "lucide-react";
import {
  PageShell,
  PageHeader,
  SectionCard,
  SettingRow,
  SaveBar,
  SubTabs,
  EmptyState,
  ErrorState,
  TagMultiSelect,
  RuleCard,
} from "@/components/dashboard";
import { CustomSelect } from "@/components/ui/custom-select";
import { EmojiPickerModal } from "@/components/ui/emoji-picker-modal";
import { useTranslation } from "@/hooks/use-translation";

// Visual sandbox for the Phase 3 shared dashboard layer. Not linked in the
// sidebar — reachable at /_sandbox to eyeball every component in light/dark/RTL.
export default function SandboxPage() {
  const { _, lang } = useTranslation();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toggle, setToggle] = useState(true);
  const [tab, setTab] = useState("overview");
  const [selected, setSelected] = useState("all");
  const [tags, setTags] = useState<string[]>(["general", "welcome"]);
  const [keywords, setKeywords] = useState<string[]>(["hello"]);
  const [ruleOn, setRuleOn] = useState(true);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emoji, setEmoji] = useState("😀");

  const toggleTheme = () => {
    const current = document.documentElement.getAttribute("data-app-theme") === "dark";
    const next = current ? "light" : "dark";
    if (next === "dark") document.documentElement.setAttribute("data-app-theme", "dark");
    else document.documentElement.removeAttribute("data-app-theme");
    localStorage.setItem("app-theme", next);
    window.dispatchEvent(new CustomEvent("app-theme-change", { detail: { theme: next } }));
  };

  const toggleLang = () => {
    const next = lang === "ar" ? "en" : "ar";
    localStorage.setItem("ui-lang", next);
    window.dispatchEvent(new CustomEvent("lang-change", { detail: { lang: next } }));
  };

  const handleSave = () => {
    setSaving(true);
    setTimeout(() => { setSaving(false); setDirty(false); }, 800);
  };

  return (
    <PageShell maxWidth="2xl">
      <PageHeader
        title={_("معرض المكوّنات", "Component Sandbox", "Bac à sable")}
        description={_("طبقة Phase 3 البصرية المشتركة", "Phase 3 shared visual layer", "Couche visuelle Phase 3")}
        icon={<Shield className="w-5 h-5" />}
        actions={
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="w-9 h-9 rounded-xl flex items-center justify-center bg-brand/10 text-brand">
              <Sun className="w-4 h-4 dark:hidden" />
              <Moon className="w-4 h-4 hidden dark:block" />
            </button>
            <button onClick={toggleLang} className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold bg-brand/10 text-brand">
              <Languages className="w-4 h-4" />
              {lang.toUpperCase()}
            </button>
          </div>
        }
      />

      <SubTabs
        tabs={[
          { key: "overview", label: _("عام", "Overview", "Aperçu") },
          { key: "security", label: _("الحماية", "Security", "Sécurité"), icon: <Shield className="w-3.5 h-3.5" /> },
          { key: "alerts", label: _("التنبيهات", "Alerts", "Alertes"), icon: <Bell className="w-3.5 h-3.5" /> },
        ]}
        active={tab}
        onChange={setTab}
      />

      <SectionCard
        title={_("رتب البشر", "Human Roles", "Rôles")}
        description={_("تُضاف تلقائياً للأعضاء الجدد", "Added to new members automatically", "Ajouté automatiquement")}
        icon={<Users className="w-[18px] h-[18px]" />}
        iconColor="#4ade80"
        accent
      >
        <SettingRow
          label={_("استرجاع الرتب", "Restore Roles", "Restaurer")}
          hint={_("يعيد الرتب للعضو عند رجوعه", "Give roles back on rejoin", "Rendre les rôles")}
        >
          <button
            onClick={() => { setToggle((t) => !t); setDirty(true); }}
            className="relative w-11 h-6 rounded-full transition-all"
            style={{ background: toggle ? "hsl(var(--brand))" : "rgba(120,120,120,0.3)" }}
          >
            <span className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all" style={{ left: toggle ? "calc(100% - 22px)" : "2px" }} />
          </button>
        </SettingRow>
      </SectionCard>

      <SectionCard title={_("البوتات", "Bots", "Bots")} icon={<Bot className="w-[18px] h-[18px]" />} iconColor="#5865f2"
        actions={<button onClick={() => setDirty(true)} className="flex items-center gap-1.5 h-8 rounded-xl px-3 text-xs font-semibold bg-brand/10 text-brand"><Plus className="w-3.5 h-3.5" />{_("إضافة", "Add", "Ajouter")}</button>}>
        <EmptyState description={_("اضغط إضافة لإنشاء عنصر", "Click Add to create an item", "Cliquez pour créer")} />
      </SectionCard>

      <SectionCard title={_("حالة الخطأ", "Error State", "Erreur")}>
        <ErrorState onRetry={() => setDirty(false)} />
      </SectionCard>

      {/* ── Phase 4 large shared components ── */}
      <SectionCard title={_("مكوّنات Phase 4", "Phase 4 Components", "Composants Phase 4")} accent>
        <SettingRow label={_("قائمة منسدلة", "Custom Select", "Sélecteur")} stacked>
          <CustomSelect
            value={selected}
            onChange={(v) => { setSelected(v); setDirty(true); }}
            options={[
              { value: "all", label: _("كل الرسائل", "All Messages", "Tous") },
              { value: "keyword", label: _("كلمة مفتاحية", "Keyword", "Mot-clé") },
              { value: "counter", label: _("عدّاد", "Counter", "Compteur") },
            ]}
          />
        </SettingRow>

        <SettingRow label={_("اختيار متعدد (قائمة)", "Multi-select (options)", "Multi-sélection")} stacked>
          <TagMultiSelect
            value={tags}
            onChange={(v) => { setTags(v); setDirty(true); }}
            options={[
              { value: "general", label: "# general", icon: <Hash className="w-4 h-4" /> },
              { value: "welcome", label: "# welcome", icon: <Hash className="w-4 h-4" /> },
              { value: "logs", label: "# logs", icon: <Hash className="w-4 h-4" /> },
            ]}
          />
        </SettingRow>

        <SettingRow label={_("اختيار متعدد (نص حر)", "Multi-select (free text)", "Texte libre")} stacked>
          <TagMultiSelect value={keywords} onChange={(v) => { setKeywords(v); setDirty(true); }} />
        </SettingRow>

        <SettingRow label={_("منتقي الإيموجي", "Emoji picker", "Émoji")}>
          <button
            onClick={() => setEmojiOpen(true)}
            className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-sm bg-brand/10 text-brand"
          >
            <Smile className="w-4 h-4" /> {emoji}
          </button>
        </SettingRow>
      </SectionCard>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <RuleCard
          title={_("قاعدة الترحيب", "Welcome rule", "Règle de bienvenue")}
          subtitle={_("القنوات: # general", "Channels: # general", "Salons : # general")}
          badge={{ label: _("كل الرسائل", "All Messages", "Tous"), color: "#E8380D" }}
          enabled={ruleOn}
          onToggle={(v) => { setRuleOn(v); setDirty(true); }}
          onEdit={() => setDirty(true)}
          onDelete={() => setDirty(true)}
        />
      </div>

      <EmojiPickerModal open={emojiOpen} onClose={() => setEmojiOpen(false)} onSelect={(e) => { setEmoji(e); setDirty(true); }} />

      <SaveBar dirty={dirty} saving={saving} onSave={handleSave} onReset={() => setDirty(false)} />
    </PageShell>
  );
}
