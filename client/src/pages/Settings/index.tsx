import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { getSession, clearSession } from "@/lib/auth";
import { toast } from "@/hooks/use-toast";
import {
  cl,
  ACCENT,
  Divider,
  SectionLabel,
  ToggleSwitch,
  ColorSwatch,
  ThemeCard,
  FontToggle,
  Dropdown,
} from "./SharedComponents";
import { ProfileTab, NotificationTab, AccountTab } from "./TabComponents";
import { BillingTab } from "./BillingTab";
import { useUiPrefs, setUiPrefs } from "@/lib/ui-prefs";
function applyTheme(theme: "light" | "dark") {
  if (theme === "dark")
    document.documentElement.setAttribute("data-app-theme", "dark");
  else document.documentElement.removeAttribute("data-app-theme");
  localStorage.setItem("app-theme", theme);
  window.dispatchEvent(
    new CustomEvent("app-theme-change", { detail: { theme } }),
  );
}
const WIDTH_OPTIONS = [
  { key: "compact", value: "760px", label: "Compact" },
  { key: "comfortable", value: "960px", label: "Comfortable" },
  { key: "wide", value: "1200px", label: "Wide" },
  { key: "full", value: "100%", label: "Full" },
];
function applyContentWidth(value: string) {
  document.documentElement.style.setProperty("--page-max-width", value);
  localStorage.setItem("content-width", value);
}
function applyLang(lang: string) {
  localStorage.setItem("ui-lang", lang);
  window.dispatchEvent(new CustomEvent("lang-change", { detail: { lang } }));
}
const themeMap: Record<string, "light" | "dark"> = {
  light: "light",
  dark: "dark",
  system: "light",
};

const SWATCHES = [
  { key: "black", value: "#000000" },
  { key: "blue", value: "#007AFF" },
  { key: "purple", value: "#AF52DE" },
  { key: "pink", value: "#FF2D55" },
  { key: "red", value: "#FF3B30" },
  { key: "orange", value: "#FF9500" },
  { key: "yellow", value: "#FFCC00" },
  { key: "green", value: "#34C759" },
];

function swatchKeyForHex(hex: string | null): string | null {
  if (!hex) return null;
  return SWATCHES.find((s) => s.value.toLowerCase() === hex.toLowerCase())?.key ?? "custom";
}
export default function SettingsPage({ onClose }: { onClose?: () => void }) {
  const [activeTab, setActiveTab] = useState("Appearance");
  const [interfaceTheme, setInterfaceTheme] = useState(() => {
    const saved = localStorage.getItem("app-theme");
    return saved === null ? "dark" : saved;
  });
  // REAL applied preferences (accent color, transparent sidebar, sidebar
  // feature, font scale) — stored, synced and applied by lib/ui-prefs.
  const uiPrefs = useUiPrefs();
  const transparentSidebar = uiPrefs.transparentSidebar;
  const sidebarFeature = uiPrefs.sidebarFeature;
  const fontStyle = uiPrefs.fontScale;
  const selectedColor = uiPrefs.accentColor ? (swatchKeyForHex(uiPrefs.accentColor) ?? "custom") : "none";
  const [language, setLanguage] = useState(
    () => localStorage.getItem("ui-lang") || "en",
  );
  const [contentWidth, setContentWidth] = useState(
    () => localStorage.getItem("content-width") || "960px",
  );
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("app-theme");
    return saved === null ? true : saved === "dark";
  });
  const session = getSession();
  const user = session?.user;
  const savePrefs = (theme: string, lang: string) => {
    const session = getSession();
    if (session?.token) {
      fetch("/api/user/preferences", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ theme, language: lang }),
      }).catch(() => {});
    }
  };
  const handleInterfaceChange = (val: string) => {
    setInterfaceTheme(val);
    const mapped = themeMap[val] || "light";
    setIsDark(mapped === "dark");
    applyTheme(mapped);
    savePrefs(mapped, language);
    toast({ title: "Saved", description: "Theme updated" });
  };
  const handleLangChange = (val: string) => {
    setLanguage(val);
    applyLang(val);
    savePrefs(themeMap[interfaceTheme] || "light", val);
    toast({ title: "Saved", description: "Language updated" });
  };
  const handleWidthChange = (val: string) => {
    setContentWidth(val);
    applyContentWidth(val);
  };
  const tabs = ["Profile", "Appearance", "Notification", "Account", "Billing"];
  const swatches = SWATCHES;
  return (
    <div
      className="flex flex-col h-full w-full"
      style={{ background: "hsl(var(--card))" }}
    >
      {" "}
      <div
        className="sticky top-0 z-10 pt-4 pb-1 px-5"
        style={{ background: "hsl(var(--card))" }}
      >
        {" "}
        <div className="flex items-center justify-between">
          {" "}
          <h1
            className="text-[22px] font-bold"
            style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
          >
            Settings
          </h1>{" "}
          {onClose && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full flex items-center justify-center transition-colors hover:bg-black/10"
              style={{ color: cl(isDark, "#8E8E93", "#8E8E93") }}
            >
              {" "}
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="w-5 h-5"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>{" "}
            </button>
          )}{" "}
        </div>{" "}
        <div
          className="flex gap-5 mt-2 pb-3 border-b"
          style={{ borderColor: cl(isDark, "#E5E5EA", "#38383A") }}
        >
          {" "}
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className="relative pb-1.5 text-[13px] font-medium transition-colors"
              style={{
                color:
                  activeTab === tab
                    ? cl(isDark, "#1C1C1E", "#FFFFFF")
                    : "#8E8E93",
              }}
            >
              {" "}
              {tab}{" "}
              {activeTab === tab && (
                <motion.div
                  layoutId="tab-underline"
                  className="absolute bottom-0 left-0 right-0 h-[3px] rounded-full"
                  style={{ background: ACCENT }}
                  transition={{ duration: 0.2, ease: "easeOut" }}
                />
              )}{" "}
            </button>
          ))}{" "}
        </div>{" "}
      </div>{" "}
      <div className="flex-1 overflow-y-auto no-scrollbar px-5 py-4 space-y-5">
        {" "}
        {activeTab === "Appearance" && (
          <>
            {" "}
            <div>
              {" "}
              <SectionLabel
                title="Theme Color"
                subtitle="Personalize your dashboard using your brand palette"
                isDark={isDark}
              />{" "}
              <div className="flex items-center gap-2.5 flex-wrap">
                {" "}
                {swatches.map((c) => (
                  <ColorSwatch
                    key={c.key}
                    color={c.value}
                    selected={selectedColor === c.key}
                    onClick={() => setUiPrefs({ accentColor: c.value })}
                    isDark={isDark}
                  />
                ))}{" "}
                <ColorSwatch
                  selected={false}
                  onClick={() => setUiPrefs({ accentColor: null })}
                  custom
                  isDark={isDark}
                />{" "}
              </div>{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div>
              {" "}
              <SectionLabel
                title="Interface Theme"
                subtitle="Select or customize your UI theme"
                isDark={isDark}
              />{" "}
              <div className="flex gap-2.5">
                {" "}
                <ThemeCard
                  label="Light"
                  selected={interfaceTheme === "light"}
                  onClick={() => handleInterfaceChange("light")}
                  isDark={isDark}
                  preview={
                    <div
                      className="rounded-lg overflow-hidden"
                      style={{
                        background: "#F5F5F7",
                        border: "1px solid #E5E5EA",
                      }}
                    >
                      {" "}
                      <div className="h-1.5 bg-white" />
                      <div className="flex gap-1 p-1.5">
                        {" "}
                        <div className="w-4 h-2 rounded-sm bg-white" />{" "}
                        <div className="flex-1 space-y-1">
                          <div
                            className="h-1 rounded-full w-3/4"
                            style={{ background: "#D1D1D6" }}
                          />
                          <div
                            className="h-1 rounded-full w-1/2"
                            style={{ background: "#E5E5EA" }}
                          />
                        </div>{" "}
                      </div>{" "}
                    </div>
                  }
                />{" "}
                <ThemeCard
                  label="Dark"
                  selected={interfaceTheme === "dark"}
                  onClick={() => handleInterfaceChange("dark")}
                  isDark={isDark}
                  preview={
                    <div
                      className="rounded-lg overflow-hidden"
                      style={{
                        background: "#1C1C1E",
                        border: "1px solid #2C2C2E",
                      }}
                    >
                      {" "}
                      <div
                        className="h-1.5"
                        style={{ background: "#2C2C2E" }}
                      />
                      <div className="flex gap-1 p-1.5">
                        {" "}
                        <div
                          className="w-4 h-2 rounded-sm"
                          style={{ background: "#2C2C2E" }}
                        />{" "}
                        <div className="flex-1 space-y-1">
                          <div
                            className="h-1 rounded-full w-3/4"
                            style={{ background: "#3A3A3C" }}
                          />
                          <div
                            className="h-1 rounded-full w-1/2"
                            style={{ background: "#48484A" }}
                          />
                        </div>{" "}
                      </div>{" "}
                    </div>
                  }
                />{" "}
                <ThemeCard
                  label="System"
                  selected={interfaceTheme === "system"}
                  onClick={() => handleInterfaceChange("system")}
                  isDark={isDark}
                  preview={
                    <div
                      className="rounded-lg overflow-hidden"
                      style={{ border: "1px solid #E5E5EA" }}
                    >
                      {" "}
                      <div className="flex">
                        {" "}
                        <div
                          className="flex-1 p-1.5"
                          style={{ background: "#F5F5F7" }}
                        >
                          <div
                            className="h-1 rounded-full w-full"
                            style={{ background: "#D1D1D6" }}
                          />
                        </div>{" "}
                        <div
                          className="flex-1 p-1.5"
                          style={{ background: "#1C1C1E" }}
                        >
                          <div
                            className="h-1 rounded-full w-full"
                            style={{ background: "#3A3A3C" }}
                          />
                        </div>{" "}
                      </div>{" "}
                      <div
                        className="flex justify-center py-1.5"
                        style={{ background: "#F5F5F7" }}
                      >
                        {" "}
                        <div
                          className="w-3 h-3 rounded-full"
                          style={{
                            background:
                              "linear-gradient(135deg, #F5F5F7 50%, #1C1C1E 50%)",
                            border: "1px solid #D1D1D6",
                          }}
                        />{" "}
                      </div>{" "}
                    </div>
                  }
                />{" "}
              </div>{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div className="flex items-center justify-between">
              {" "}
              <div className="flex-1 min-w-0">
                {" "}
                <div
                  className="text-[15px] font-semibold"
                  style={{ color: cl(isDark, "#1C1C1E", "#FFFFFF") }}
                >
                  Transparent Sidebar
                </div>{" "}
                <div
                  className="text-[13px] mt-0.5"
                  style={{ color: "#8E8E93" }}
                >
                  Make sidebar background transparent
                </div>{" "}
              </div>{" "}
              <ToggleSwitch
                enabled={transparentSidebar}
                onChange={(v) => setUiPrefs({ transparentSidebar: v })}
                isDark={isDark}
              />{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div>
              {" "}
              <SectionLabel
                title="Content Width"
                subtitle="Set how wide pages appear on large screens"
                isDark={isDark}
              />{" "}
              <div className="flex gap-2">
                {" "}
                {WIDTH_OPTIONS.map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => handleWidthChange(opt.value)}
                    className="flex-1 py-2 rounded-[10px] text-[13px] font-medium transition-all active:scale-95"
                    style={{
                      background:
                        contentWidth === opt.value
                          ? ACCENT
                          : cl(isDark, "#F2F2F7", "#3A3A3C"),
                      color:
                        contentWidth === opt.value
                          ? "#000000"
                          : cl(isDark, "#3A3A3C", "#EBEBF0"),
                    }}
                  >
                    {" "}
                    {opt.label}{" "}
                  </button>
                ))}{" "}
              </div>{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div>
              {" "}
              <SectionLabel
                title="Sidebar Feature"
                subtitle="Choose what to highlight in sidebar"
                isDark={isDark}
              />{" "}
              <Dropdown
                value={sidebarFeature}
                onChange={(v) => setUiPrefs({ sidebarFeature: v as "news" | "hidden" })}
                isDark={isDark}
                options={[
                  { value: "news", label: "News & announcements" },
                  { value: "hidden", label: "Hidden" },
                ]}
              />{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div>
              {" "}
              <SectionLabel
                title="Font Style"
                subtitle="Adjust text appearance"
                isDark={isDark}
              />{" "}
              <div className="flex gap-2">
                {" "}
                <FontToggle
                  label="Aa"
                  selected={fontStyle === "default"}
                  onClick={() => setUiPrefs({ fontScale: "default" })}
                  isDark={isDark}
                />{" "}
                <FontToggle
                  label="Aa"
                  selected={fontStyle === "medium"}
                  onClick={() => setUiPrefs({ fontScale: "medium" })}
                  isDark={isDark}
                />{" "}
                <FontToggle
                  label="Aa"
                  selected={fontStyle === "large"}
                  onClick={() => setUiPrefs({ fontScale: "large" })}
                  isDark={isDark}
                />{" "}
              </div>{" "}
            </div>{" "}
            <Divider isDark={isDark} />{" "}
            <div>
              {" "}
              <SectionLabel
                title="Language"
                subtitle="Choose interface language"
                isDark={isDark}
              />{" "}
              <Dropdown
                value={language}
                onChange={handleLangChange}
                isDark={isDark}
                icon={<span className="text-base leading-none">🇬🇧</span>}
                options={[
                  { value: "en", label: "🇬🇧 English" },
                  { value: "ar", label: "🇸🇦 العربية" },
                  { value: "fr", label: "🇫🇷 Français" },
                ]}
              />{" "}
            </div>{" "}
          </>
        )}{" "}
        {activeTab === "Profile" && (
          <ProfileTab isDark={isDark} session={session} />
        )}{" "}
        {activeTab === "Notification" && <NotificationTab isDark={isDark} />}{" "}
        {activeTab === "Account" && (
          <AccountTab isDark={isDark} session={session} />
        )}{" "}
        {activeTab === "Billing" && <BillingTab isDark={isDark} />}{" "}
        <div className="h-32" />{" "}
      </div>{" "}
    </div>
  );
}
