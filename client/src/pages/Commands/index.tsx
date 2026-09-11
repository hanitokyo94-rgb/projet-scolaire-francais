// Commands — the /commands section: a dark, neutral, card-based command
// manager per the exact spec. Page 1 is a scrollable vertical list of rows:
// small rounded-square glass icon at the start, bold command name with a
// category badge, faded gray description under it, and at the far end a
// capsule toggle plus a small fixed-width neutral "Manage" button. A search
// + filter bar (category or enabled state) sits on top. Toggling a row or
// editing its detail persists through /api/commands/*.
import { useMemo, useState } from "react";
import { useParams, useLocation } from "wouter";
import { Search } from "lucide-react";
import { motion } from "framer-motion";

import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import {
  mergeCommandsSettings,
  type CommandsSettings,
  type CommandCategory,
} from "@shared/config/commands-defaults";

/* ── per-category glass glyph ──────────────────────────────────────────── */

export const CATEGORY_ICON: Record<CommandCategory, string> = {
  moderation: "shield",
  utility: "nut",
  fun: "face-grin",
  leveling: "star",
  music: "headphones",
  economy: "wallet-content",
  ai: "magic-wand-sparkle",
};

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "الأوامر",
    desc: "قائمة أوامر البوت — فعّل أو عطّل أي أمر وتحكم بإعداداته بالتفصيل",
    active: "نشط",
    disabled: "معطل",
    saveSuccess: "تم حفظ إعدادات الأوامر بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    manage: "إدارة",
    searchPh: "ابحث عن أمر…",
    allCategories: "كل الفئات",
    allStates: "كل الحالات",
    enabledOnly: "المفعّلة فقط",
    disabledOnly: "المعطّلة فقط",
    categories: {
      moderation: "إشراف",
      utility: "أدوات",
      fun: "ترفيه",
      leveling: "مستويات",
      music: "موسيقى",
      economy: "اقتصاد",
      ai: "ذكاء اصطناعي",
    },
    commandsCount: (n: number, total: number) => `${n} من ${total} أمر`,
  },
  en: {
    title: "Commands",
    desc: "The bot's command list — enable or disable any command and fine-tune its settings",
    active: "Active",
    disabled: "Disabled",
    saveSuccess: "Commands settings saved successfully",
    saveError: "Failed to save settings",
    manage: "Manage",
    searchPh: "Search a command…",
    allCategories: "All categories",
    allStates: "All states",
    enabledOnly: "Enabled only",
    disabledOnly: "Disabled only",
    categories: {
      moderation: "Moderation",
      utility: "Utility",
      fun: "Fun",
      leveling: "Leveling",
      music: "Music",
      economy: "Economy",
      ai: "AI",
    },
    commandsCount: (n: number, total: number) => `${n} of ${total} commands`,
  },
} as const;

export function useCommandsT() {
  const { lang } = useTranslation();
  return (T as Record<string, (typeof T)["ar"]>)[lang] ?? T.ar;
}

export default function CommandsPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const [, navigate] = useLocation();
  const isAr = useTranslation().lang === "ar";
  const t = useCommandsT();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_commands");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [stateFilter, setStateFilter] = useState("all");

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<CommandsSettings>({
    endpoint: `/commands/settings/${guildId}`,
    defaultData: { commands: [] },
    enabled: Boolean(guildId),
    normalize: mergeCommandsSettings,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const categoryOptions = useMemo<SelectOption[]>(
    () => [
      { value: "all", label: t.allCategories },
      ...(Object.keys(t.categories) as CommandCategory[]).map((c) => ({
        value: c,
        label: t.categories[c],
      })),
    ],
    [t],
  );
  const stateOptions = useMemo<SelectOption[]>(
    () => [
      { value: "all", label: t.allStates },
      { value: "enabled", label: t.enabledOnly },
      { value: "disabled", label: t.disabledOnly },
    ],
    [t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (config.commands || []).filter((c) => {
      if (catFilter !== "all" && c.category !== catFilter) return false;
      if (stateFilter === "enabled" && !c.enabled) return false;
      if (stateFilter === "disabled" && c.enabled) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.descriptionAr.includes(q) ||
        c.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [config.commands, query, catFilter, stateFilter, t]);

  const set = (updater: (c: CommandsSettings) => CommandsSettings) => setConfig((c) => updater(c));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post("/commands/settings/update", { guildId, settings: config });
      commit(config);
      commitDirty(config);
      toast({ title: t.saveSuccess });
    } catch {
      toast({ variant: "destructive", title: "Error", description: t.saveError });
    } finally {
      setIsSaving(false);
    }
  };

  const reset = () => {
    if (initial) setConfig(() => initial);
  };

  if (loading) return <PageShell loading />;

  return (
    <PageShell>
      <PageHeader title={t.title} description={t.desc} />

      {readOnly && <ReadOnlyBanner />}

      {/* search & filter bar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[180px] max-w-sm">
          <Search size={14} className="absolute top-1/2 -translate-y-1/2 start-3" style={{ color: colors.sub }} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPh}
            className="h-10 w-full rounded-xl ps-9 pe-3 text-sm outline-none transition-colors focus:border-slate-400/60"
            style={{
              background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
              border: `1px solid ${colors.border}`,
              color: colors.text,
            }}
          />
        </div>
        <div className="w-44">
          <CustomSelect
            value={catFilter}
            onChange={(v) => setCatFilter(v || "all")}
            options={categoryOptions}
            placeholder={t.allCategories}
            searchPlaceholder={t.allCategories}
            emptyLabel={t.allCategories}
          />
        </div>
        <div className="w-40">
          <CustomSelect
            value={stateFilter}
            onChange={(v) => setStateFilter(v || "all")}
            options={stateOptions}
            placeholder={t.allStates}
            searchPlaceholder={t.allStates}
            emptyLabel={t.allStates}
          />
        </div>
        <span className="text-[11px] font-semibold ms-auto tabular-nums" style={{ color: colors.sub }}>
          {t.commandsCount(filtered.length, config.commands.length)}
        </span>
      </div>

      {/* scrollable vertical command rows */}
      <div className="space-y-2.5">
        {filtered.map((cmd) => (
          <div
            key={cmd.id}
            className="p-3.5 rounded-2xl flex items-center gap-3.5"
            style={{ background: colors.card, border: `1px solid ${colors.border}` }}
          >
            {/* small rounded-square glass icon on a lighter neutral tile */}
            <div
              className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
              style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                border: `1px solid ${colors.border}`,
              }}
            >
              <NucleoIcon name={CATEGORY_ICON[cmd.category]} size={20} />
            </div>

            {/* bold name + category badge, faded description under */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-sm" dir="ltr" style={{ color: colors.text }}>
                  /{cmd.name}
                </span>
                <span
                  className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-px rounded-md"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
                    color: colors.sub,
                    border: `1px solid ${colors.border}`,
                  }}
                >
                  {t.categories[cmd.category]}
                </span>
                {!cmd.enabled && (
                  <span
                    className="text-[9px] font-extrabold uppercase tracking-wide px-1.5 py-px rounded-md"
                    style={{ background: isDark ? "rgba(239,68,68,0.12)" : "rgba(239,68,68,0.08)", color: "#EF4444", border: "1px solid rgba(239,68,68,0.35)" }}
                  >
                    {t.disabled}
                  </span>
                )}
              </div>
              <p className="text-xs mt-0.5 truncate" style={{ color: colors.sub }}>
                {isAr ? cmd.descriptionAr : cmd.description}
              </p>
            </div>

            {/* capsule toggle + fixed-width Manage button */}
            <div className="flex items-center gap-2 shrink-0">
              <Switch
                checked={cmd.enabled}
                disabled={readOnly}
                onCheckedChange={(v) =>
                  set((c) => ({
                    ...c,
                    commands: c.commands.map((x) => (x.id === cmd.id ? { ...x, enabled: v } : x)),
                  }))
                }
                className="data-[state=checked]:bg-[#5865F2]"
              />
              <button
                type="button"
                onClick={() => navigate(`/dashboard/${guildId}/commands/${cmd.id}`)}
                className="h-9 w-24 rounded-xl text-xs font-bold transition-colors hover:brightness-110"
                style={{
                  background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                  border: `1px solid ${colors.border}`,
                  color: colors.text,
                }}
              >
                {t.manage}
              </button>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="py-12 text-center" style={{ border: `1.5px dashed ${isDark ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.12)"}`, borderRadius: 16 }}>
            <NucleoIcon name="magnifier" size={28} className="mx-auto mb-2 opacity-40" />
            <p className="text-xs font-medium" style={{ color: colors.sub }}>
              {isAr ? "لا توجد أوامر مطابقة" : "No matching commands"}
            </p>
          </div>
        )}
      </div>

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
