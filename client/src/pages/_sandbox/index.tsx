import { useState } from "react";
import { Plus, Sun, Moon } from "lucide-react";
import { Bell, Bot, Hash, Languages, Shield, Smile, Users } from "@/components/ui/glass-icons";
import { SectionCard } from "@/components/ui/section-card";
import {
  PageShell,
  PageHeader,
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
import { QuickStart } from "@/pages/Applications/components/panels/QuickStart";
import { ProfileCustomizationPreview } from "./PCPreview"; // Visual sandbox for the Phase 3 shared dashboard layer. Not linked in the
// sidebar — reachable at /_sandbox to eyeball every component in light/dark/RTL.
export default function SandboxPage() {
  const { t, lang } = useTranslation();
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
    const current =
      document.documentElement.getAttribute("data-app-theme") === "dark";
    const next = current ? "light" : "dark";
    if (next === "dark")
      document.documentElement.setAttribute("data-app-theme", "dark");
    else document.documentElement.removeAttribute("data-app-theme");
    localStorage.setItem("app-theme", next);
    window.dispatchEvent(
      new CustomEvent("app-theme-change", { detail: { theme: next } }),
    );
  };
  const toggleLang = () => {
    const next = lang === "ar" ? "en" : "ar";
    localStorage.setItem("ui-lang", next);
    window.dispatchEvent(
      new CustomEvent("lang-change", { detail: { lang: next } }),
    );
  };
  const handleSave = () => {
    setSaving(true);
    setTimeout(() => {
      setSaving(false);
      setDirty(false);
    }, 800);
  };
  return (
    <PageShell maxWidth="2xl">
      {" "}
      <PageHeader
        title={t("component_sandbox")}
        description={t("phase_3_shared_visual")}
        icon={<Shield className="w-5 h-5" />}
        actions={
          <div className="flex items-center gap-2">
            {" "}
            <button
              onClick={toggleTheme}
              className="w-9 h-9 rounded-xl flex items-center justify-center bg-brand/10 text-brand"
            >
              {" "}
              <Sun className="w-4 h-4 dark:hidden" />{" "}
              <Moon className="w-4 h-4 hidden dark:block" />{" "}
            </button>{" "}
            <button
              onClick={toggleLang}
              className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-xs font-semibold bg-brand/10 text-brand"
            >
              {" "}
              <Languages className="w-4 h-4" /> {lang.toUpperCase()}{" "}
            </button>{" "}
          </div>
        }
      />{" "}
      <SubTabs
        tabs={[
          { key: "overview", label: t("overview") },
          {
            key: "security",
            label: t("security"),
            icon: <Shield className="w-3.5 h-3.5" />,
          },
          {
            key: "alerts",
            label: t("alerts"),
            icon: <Bell className="w-3.5 h-3.5" />,
          },
        ]}
        active={tab}
        onChange={setTab}
      />{" "}
      <SectionCard
        title={t("human_roles")}
        description={t("added_to_new_members")}
        icon={<Users className="w-[18px] h-[18px]" />}
        iconColor="#4ade80"
        accent
      >
        {" "}
        <SettingRow label={t("restore_roles")} hint={t("give_roles_back_on")}>
          {" "}
          <button
            onClick={() => {
              setToggle((item) => !item);
              setDirty(true);
            }}
            className="relative w-11 h-6 rounded-full transition-all"
            style={{
              background: toggle
                ? "hsl(var(--brand))"
                : "rgba(120,120,120,0.3)",
            }}
          >
            {" "}
            <span
              className="absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-all"
              style={{ left: toggle ? "calc(100% - 22px)" : "2px" }}
            />{" "}
          </button>{" "}
        </SettingRow>{" "}
      </SectionCard>{" "}
      <SectionCard
        title={t("bots")}
        icon={<Bot className="w-[18px] h-[18px]" />}
        iconColor="#5865f2"
        actions={
          <button
            onClick={() => setDirty(true)}
            className="flex items-center gap-1.5 h-8 rounded-xl px-3 text-xs font-semibold bg-brand/10 text-brand"
          >
            <Plus className="w-3.5 h-3.5" />
            {t("add_1")}
          </button>
        }
      >
        {" "}
        <EmptyState description={t("click_add_to_create")} />{" "}
      </SectionCard>{" "}
      <SectionCard title={t("error_state")}>
        {" "}
        <ErrorState onRetry={() => setDirty(false)} />{" "}
      </SectionCard>{" "}
      {/* ── Phase 4 large shared components ── */}{" "}
      <SectionCard title={t("phase_4_components")} accent>
        {" "}
        <SettingRow label={t("custom_select")} stacked>
          {" "}
          <CustomSelect
            value={selected}
            onChange={(v) => {
              setSelected(v);
              setDirty(true);
            }}
            options={[
              { value: "all", label: t("all_messages") },
              { value: "keyword", label: t("keyword") },
              { value: "counter", label: t("counter") },
            ]}
          />{" "}
        </SettingRow>{" "}
        <SettingRow label={t("multiselect_options")} stacked>
          {" "}
          <TagMultiSelect
            value={tags}
            onChange={(v) => {
              setTags(v);
              setDirty(true);
            }}
            options={[
              {
                value: "general",
                label: "# general",
                icon: <Hash className="w-4 h-4" />,
              },
              {
                value: "welcome",
                label: "# welcome",
                icon: <Hash className="w-4 h-4" />,
              },
              {
                value: "logs",
                label: "# logs",
                icon: <Hash className="w-4 h-4" />,
              },
            ]}
          />{" "}
        </SettingRow>{" "}
        <SettingRow label={t("multiselect_free_text")} stacked>
          {" "}
          <TagMultiSelect
            value={keywords}
            onChange={(v) => {
              setKeywords(v);
              setDirty(true);
            }}
          />{" "}
        </SettingRow>{" "}
        <SettingRow label={t("emoji_picker")}>
          {" "}
          <button
            onClick={() => setEmojiOpen(true)}
            className="h-9 px-3 rounded-xl flex items-center gap-1.5 text-sm bg-brand/10 text-brand"
          >
            {" "}
            <Smile className="w-4 h-4" /> {emoji}{" "}
          </button>{" "}
        </SettingRow>{" "}
      </SectionCard>{" "}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {" "}
        <RuleCard
          title={t("welcome_rule")}
          subtitle={t("channels_general")}
          badge={{ label: t("all_messages"), color: "#ffffff" }}
          enabled={ruleOn}
          onToggle={(v) => {
            setRuleOn(v);
            setDirty(true);
          }}
          onEdit={() => setDirty(true)}
          onDelete={() => setDirty(true)}
        />{" "}
      </div>{" "}
      <QuickStart onPick={() => setDirty(true)} onBlank={() => setDirty(true)} />
      <div dir="rtl" className="mt-10">
        <ProfileCustomizationPreview />
      </div>
      <EmojiPickerModal
        open={emojiOpen}
        onClose={() => setEmojiOpen(false)}
        onSelect={(e) => {
          setEmoji(e);
          setDirty(true);
        }}
      />{" "}
      <SaveBar
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onReset={() => setDirty(false)}
      />{" "}
    </PageShell>
  );
}
