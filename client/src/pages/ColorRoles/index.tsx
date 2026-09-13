// ColorRoles — the /colors section: a dark, card-based Color Roles config
// page per the exact spec — partial-width tab switcher (Colors | Image),
// rounded cards with bold titles + faded gray subtitles, Color-on-Join
// toggle row, Enabled Roles, Send Color Panel (real Discord send), the
// horizontal Quick Start Templates carousel (swipe/snap + fade edges + dots
// + arrows), Role Naming with live preview, Hierarchy, Limits, Cooldown,
// Custom Palette Builder ("Save as Template"), a live Discord-style panel
// preview, Auto-Cleanup, and Permissions Override.
import { useMemo, useRef, useState } from "react";
import { useParams } from "wouter";
import { Dices, Send, Save, Plus, X, Eye, Trash2 } from "lucide-react";

import { api } from "@/lib/api";
import droxBrandLogo from "@/pages/drox.png";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SectionCard, SaveBar, ProLockedArea, ProLockedTitle } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import {
  defaultColorRolesSettings,
  mergeColorRolesSettings,
  COLOR_ROLE_TEMPLATES,
  type ColorRolesSettings,
  type ColorTemplate,
} from "@shared/config/color-roles-defaults";
import {
  FieldShell,
  Segmented,
  NumberField,
  ColorField,
  ToggleRow,
} from "../SuggestionsSettings/settings-ui";

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "ألوان الرتب",
    desc: "نظام Color Roles — لوحة الألوان، القوالب، التسمية، والصلاحيات",
    active: "نشط",
    disabled: "معطل",
    tabs: { colors: "Colors", image: "Image" },
    chooseChannel: "اختر قناة…",
    chooseRole: "اختر دور…",
    noResults: "لا توجد نتائج",
    saveSuccess: "تم حفظ إعدادات الألوان بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    onJoin: {
      title: "Color on Join",
      desc: "من ينضم وهو يحمل رتبة مسموحة يحصل على لون تلقائياً",
    },
    enabledRoles: {
      title: "Enabled Roles",
      desc: "الأدوار المسموح لها بأخذ لون — اتركها فارغة ليسمح للجميع",
      add: "اختر دوراً لإضافته…",
    },
    panel: {
      title: "Send Color Panel",
      desc: "نص لوحة الألوان ونوعها — وأرسلها لقناة حقيقية في ديسكورد",
      type: "نوع اللوحة",
      typeHint: "الأزرار تظهر كبطاقات قابلة للنقر، والتفاعلات كإيموجي تحت الرسالة",
      buttons: "الأزرار",
      reactions: "التفاعلات",
      message: "نص اللوحة",
      messageHint: "الرسالة التي تظهر فوق أزرار/تفاعلات الألوان",
      channel: "القناة",
      send: "إرسال",
      sent: "تم إرسال لوحة الألوان إلى القناة 🎨",
      sendFail: "تعذر إرسال اللوحة",
      noChannel: "اختر قناة أولاً",
    },
    templates: {
      title: "Quick Start Templates",
      desc: "لوحات جاهزة — اسحب يميناً/يساراً واستعرض القوالب",
      count: "عدد الألوان",
      random: "ألوان عشوائية",
      randomized: "تم توليد ألوان عشوائية في اللوحة المخصصة",
      applied: "تم تطبيق قالب",
      custom: "مخصص",
    },
    naming: {
      title: "Role Naming",
      desc: "نمط تسمية أدوار الألوان تلقائياً — بادئة قبل الاسم أو لاحقة بعده",
      prefix: "البادئة",
      suffix: "اللاحقة",
      previewLabel: "معاينة اسم الدور",
      colorName: "أحمر",
    },
    hierarchy: {
      title: "Hierarchy Position",
      desc: "مكان أدوار الألوان من ترتيب الأدوار في السيرفر",
      position: "الاتجاه",
      above: "فوق الدور",
      below: "تحت الدور",
      role: "الدور المرجعي",
      roleHint: "تُرتَّب أدوار الألوان فوق أو تحت هذا الدور",
    },
    limit: {
      title: "Color Limit",
      desc: "أقصى عدد أدوار ألوان يمكن للسيرفر إنشائه",
      roles: "لون",
    },
    cooldown: {
      title: "Cooldown",
      desc: "فترة الانتظار بين تغييرات اللون لكل عضو",
      minutes: "دقيقة",
    },
    palette: {
      title: "Custom Palette Builder",
      desc: "ابنِ لوحتك الخاصة — أضف دوائر ألوان أو احذفها يدوياً",
      add: "أضف لوناً",
      saveTpl: "حفظ كقالب",
      tplName: "اسم القالب…",
      saved: "تم حفظ القالب في قائمة Quick Start",
      maxColors: "وصلت الحد الأقصى للألوان",
      empty: "أضف ألواناً من زر الإضافة أو طبّق قالباً جاهزاً",
      del: "حذف القالب",
    },
    preview: {
      title: "Preview Panel",
      desc: "معاينة حية لشكل اللوحة كما ستظهر في ديسكورد",
    },
    cleanup: {
      title: "Auto-Cleanup",
      desc: "حذف أدوار الألوان تلقائياً عندما لا يستخدمها أي عضو",
    },
    override: {
      title: "Permissions Override",
      desc: "أدوار أو قنوات مستثناة من نظام الألوان",
      roles: "أدوار مستثناة",
      channels: "قنوات مستثناة",
      rolesPh: "اختر دوراً لاستثنائه…",
      channelsPh: "اختر قناة لاستثنائها…",
    },
    image: {
      title: "Color Image",
      desc: "ترويسة لوحة الألوان المصوّرة — العنوان ولونه وخلفية الصورة",
      colorsTitle: "عنوان الألوان",
      colorsTitleHint: "النص الذي يظهر أعلى لوحة الصورة",
      titleColor: "لون العنوان",
      titleColorHint: "لون نص عنوان اللوحة",
      bgType: "نوع الخلفية",
      bgTypeHint: "شفافة، صورة جانبية مصغرة، أو صورة بعرض كامل",
      transparent: "Transparent",
      image: "Image",
      fullImage: "Full Image",
      imageUrl: "رابط الصورة",
      imageUrlHint: "رابط مباشر لصورة الخلفية",
    },
  },
  en: {
    title: "Color Roles",
    desc: "Color Roles system — palette, templates, naming and permissions",
    active: "Active",
    disabled: "Disabled",
    tabs: { colors: "Colors", image: "Image" },
    chooseChannel: "Choose a channel…",
    chooseRole: "Choose a role…",
    noResults: "No results",
    saveSuccess: "Color roles settings saved successfully",
    saveError: "Failed to save settings",
    onJoin: {
      title: "Color on Join",
      desc: "Members joining with an allowed role get a color automatically",
    },
    enabledRoles: {
      title: "Enabled Roles",
      desc: "Roles allowed to claim a color — leave empty for everyone",
      add: "Pick a role to add…",
    },
    panel: {
      title: "Send Color Panel",
      desc: "Panel text and type — publish it to a real Discord channel",
      type: "Panel Type",
      typeHint: "Buttons render as clickable cards, reactions as emoji under the message",
      buttons: "Buttons",
      reactions: "Reactions",
      message: "Panel Message",
      messageHint: "The message shown above the color buttons/reactions",
      channel: "Channel",
      send: "Send",
      sent: "Color panel sent to the channel 🎨",
      sendFail: "Failed to send panel",
      noChannel: "Pick a channel first",
    },
    templates: {
      title: "Quick Start Templates",
      desc: "Ready palettes — swipe left/right to browse templates",
      count: "Color count",
      random: "Random Colors",
      randomized: "Random colors generated into your custom palette",
      applied: "Template applied",
      custom: "Custom",
    },
    naming: {
      title: "Role Naming",
      desc: "Automatic color-role naming — a prefix before or suffix after the color",
      prefix: "Prefix",
      suffix: "Suffix",
      previewLabel: "Role name preview",
      colorName: "Red",
    },
    hierarchy: {
      title: "Hierarchy Position",
      desc: "Where color roles sit in the server role order",
      position: "Direction",
      above: "Above role",
      below: "Below role",
      role: "Reference role",
      roleHint: "Color roles are ordered just above or below this role",
    },
    limit: {
      title: "Color Limit",
      desc: "Maximum number of color roles the server can create",
      roles: "colors",
    },
    cooldown: {
      title: "Cooldown",
      desc: "Wait time between color changes per member",
      minutes: "min",
    },
    palette: {
      title: "Custom Palette Builder",
      desc: "Build your own palette — add or remove color circles manually",
      add: "Add color",
      saveTpl: "Save as Template",
      tplName: "Template name…",
      saved: "Template saved to Quick Start",
      maxColors: "Maximum colors reached",
      empty: "Add colors with the button or apply a ready template",
      del: "Delete template",
    },
    preview: {
      title: "Preview Panel",
      desc: "Live preview of the panel exactly as it appears in Discord",
    },
    cleanup: {
      title: "Auto-Cleanup",
      desc: "Automatically delete color roles no member is using",
    },
    override: {
      title: "Permissions Override",
      desc: "Roles or channels excluded from the color system",
      roles: "Excluded roles",
      channels: "Excluded channels",
      rolesPh: "Pick a role to exclude…",
      channelsPh: "Pick a channel to exclude…",
    },
    image: {
      title: "Color Image",
      desc: "The image-panel header — title, its color and the background",
      colorsTitle: "Colors Title",
      colorsTitleHint: "The text shown at the top of the image panel",
      titleColor: "Title Color",
      titleColorHint: "The color of the panel title text",
      bgType: "Background Type",
      bgTypeHint: "Transparent, a small thumbnail, or a full-width image",
      transparent: "Transparent",
      image: "Image",
      fullImage: "Full Image",
      imageUrl: "Image URL",
      imageUrlHint: "A direct link to the background image",
    },
  },
} as const;

type Lang = keyof typeof T;

/* ── page ─────────────────────────────────────────────────────────────── */

export default function ColorRolesPage() {
  const { colors, isDark } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as Record<string, (typeof T)["en"]>)[lang] ?? T.en;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_colors");
  const { hasProAccess: colorsPro, loading: colorsPlanLoading } = useGuildPlan(guildId);
  const premiumLocked = !colorsPlanLoading && !colorsPro;
  const { locked: onJoinLocked } = useGate("colors", "colors.onJoin", premiumLocked);
  const { locked: paletteLocked } = useGate("colors", "colors.palette", premiumLocked);
  const { locked: cleanupLocked } = useGate("colors", "colors.cleanup", premiumLocked);
  const { locked: imageLocked } = useGate("colors", "colors.image");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [tab, setTab] = useState<"colors" | "image">("colors");
  const [sending, setSending] = useState(false);
  const [sendChannel, setSendChannel] = useState("");
  const [randomCount, setRandomCount] = useState(8);
  const [tplName, setTplName] = useState("");

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<ColorRolesSettings>({
    endpoint: `/colors/settings/${guildId}`,
    defaultData: defaultColorRolesSettings(),
    enabled: Boolean(guildId),
    normalize: mergeColorRolesSettings,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);

  const channelOptions = useMemo<SelectOption[]>(
    () =>
      allChannels
        .filter((c) => [0, 5].includes(Number(c.type)))
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );
  const roleOptions = useMemo<SelectOption[]>(
    () => roles.map((r) => ({ value: r.id, label: r.name })),
    [roles],
  );

  const set = (updater: (c: ColorRolesSettings) => ColorRolesSettings) =>
    setConfig((c) => updater(c));

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post("/colors/settings/update", { guildId, settings: config });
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

  const sendPanel = async () => {
    if (!sendChannel) {
      toast({ variant: "destructive", title: t.panel.noChannel });
      return;
    }
    setSending(true);
    try {
      await api.post("/colors/panel/send", { guildId, channelId: sendChannel });
      toast({ title: t.panel.sent });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: t.panel.sendFail,
        description: e?.response?.data?.error || undefined,
      });
    } finally {
      setSending(false);
    }
  };

  const applyTemplate = (tpl: ColorTemplate) => {
    set((c) => ({ ...c, customColors: [...tpl.colors] }));
    toast({ title: `${t.templates.applied} — ${tpl.name}` });
  };

  const randomColors = () => {
    const n = Math.max(3, Math.min(25, randomCount || 8));
    const out: string[] = [];
    const step = 360 / n;
    const base = Math.floor(Math.random() * 360);
    for (let i = 0; i < n; i++) {
      const h = Math.round((base + i * step) % 360);
      const s = 62 + Math.round(Math.random() * 30);
      const l = 48 + Math.round(Math.random() * 14);
      out.push(hslToHex(h, s, l));
    }
    set((c) => ({ ...c, customColors: out }));
    toast({ title: t.templates.randomized });
  };

  const saveTemplate = () => {
    const name = tplName.trim() || t.templates.custom;
    if (config.customColors.length === 0) return;
    set((c) => ({
      ...c,
      customTemplates: [
        { name, colors: [...c.customColors] },
        ...c.customTemplates.filter((x) => x.name !== name),
      ].slice(0, 24),
    }));
    setTplName("");
    toast({ title: t.palette.saved });
  };

  if (loading || guildDataLoading) return <PageShell loading />;

  return (
    <PageShell>
      <PageHeader
        title={t.title}
        description={t.desc}
        actions={
          <div className="flex items-center gap-2">
            <span
              className="font-semibold text-xs"
              style={{ color: config.enabled ? colors.text : colors.sub }}
            >
              {config.enabled ? t.active : t.disabled}
            </span>
            <Switch
              checked={config.enabled}
              disabled={readOnly}
              onCheckedChange={(v) => set((c) => ({ ...c, enabled: v }))}
              className="data-[state=checked]:bg-[#5865F2]"
            />
          </div>
        }
      />

      {readOnly && <ReadOnlyBanner />}

      {/* partial-width tab switcher — active option raised + rounded */}
      <div
        className="inline-flex rounded-xl p-1 gap-1 max-w-[300px]"
        style={{
          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.045)",
          border: `1px solid ${colors.border}`,
        }}
      >
        {(["colors", "image"] as const).map((k) => {
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className="flex-1 h-9 px-6 rounded-lg text-sm font-bold transition-all"
              style={
                active
                  ? { background: colors.card, color: colors.text, border: `1px solid ${colors.border}`, boxShadow: "0 1px 5px rgba(0,0,0,0.22)" }
                  : { color: colors.sub, border: "1px solid transparent" }
              }
            >
              {t.tabs[k]}
            </button>
          );
        })}
      </div>

      {tab === "colors" ? (
        <div className="space-y-6">
          {/* ── Color on Join (Premium only) ── */}
          <SectionCard
            title={
              <ProLockedTitle
                locked={onJoinLocked}
                feature={t.onJoin.title}
                title={t.onJoin.title}
              />
            }
            description={t.onJoin.desc}
          >
            <ProLockedArea locked={premiumLocked} feature={t.onJoin.title}>
              <div className="flex items-center justify-end">
                <Switch
                  checked={config.colorOnJoin}
                  disabled={readOnly}
                  onCheckedChange={(v) => set((c) => ({ ...c, colorOnJoin: v }))}
                  className="data-[state=checked]:bg-[#5865F2] shrink-0"
                />
              </div>
            </ProLockedArea>
          </SectionCard>

          {/* ── Enabled Roles ── */}
          <SectionCard title={t.enabledRoles.title} description={t.enabledRoles.desc}>
            <RoleChips
              values={config.enabledRoles}
              options={roleOptions}
              placeholder={t.enabledRoles.add}
              disabled={readOnly}
              colors={colors}
              onChange={(next) => set((c) => ({ ...c, enabledRoles: next }))}
            />
          </SectionCard>

          {/* ── Send Color Panel ── */}
          <SectionCard title={t.panel.title} description={t.panel.desc}>
            <div className="space-y-5">
              <FieldShell label={t.panel.type} hint={t.panel.typeHint}>
                <Segmented
                  value={config.panel.type}
                  onChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, type: v } }))}
                  disabled={readOnly}
                  options={[
                    { value: "buttons" as const, label: t.panel.buttons },
                    { value: "reactions" as const, label: t.panel.reactions },
                  ]}
                />
              </FieldShell>
              <FieldShell label={t.panel.message} hint={t.panel.messageHint}>
                <textarea
                  value={config.panel.message}
                  disabled={readOnly}
                  onChange={(e) => set((c) => ({ ...c, panel: { ...c.panel, message: e.target.value } }))}
                  rows={3}
                  className="w-full rounded-xl p-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:cursor-not-allowed disabled:opacity-50 resize-y"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
                    border: `1px solid ${colors.border}`,
                    color: colors.text,
                  }}
                />
              </FieldShell>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <FieldShell label={t.panel.channel}>
                    <CustomSelect
                      value={sendChannel}
                      onChange={(v) => setSendChannel(v || "")}
                      disabled={readOnly}
                      options={channelOptions}
                      placeholder={t.chooseChannel}
                      searchPlaceholder={t.chooseChannel}
                      emptyLabel={t.noResults}
                    />
                  </FieldShell>
                </div>
                <button
                  type="button"
                  disabled={readOnly || sending}
                  onClick={sendPanel}
                  className="h-10 w-28 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-40 shrink-0 mb-0"
                  style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text, alignSelf: "flex-end" }}
                >
                  <Send size={14} />
                  {sending ? "…" : t.panel.send}
                </button>
              </div>
            </div>
          </SectionCard>

          {/* ── Quick Start Templates — horizontal carousel ── */}
          <TemplatesCarousel
            t={t}
            config={config}
            set={set}
            readOnly={readOnly}
            colors={colors}
            isDark={isDark}
            isAr={isAr}
            randomCount={randomCount}
            setRandomCount={setRandomCount}
            onRandom={randomColors}
            onApply={applyTemplate}
          />

          {/* ── Role Naming + Hierarchy ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title={t.naming.title} description={t.naming.desc}>
              <div className="space-y-5">
                <div className="grid grid-cols-2 gap-4">
                  <FieldShell label={t.naming.prefix}>
                    <input
                      value={config.roleNaming.prefix}
                      disabled={readOnly}
                      onChange={(e) => set((c) => ({ ...c, roleNaming: { ...c.roleNaming, prefix: e.target.value } }))}
                      className="h-10 w-full rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                      style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                    />
                  </FieldShell>
                  <FieldShell label={t.naming.suffix}>
                    <input
                      value={config.roleNaming.suffix}
                      disabled={readOnly}
                      onChange={(e) => set((c) => ({ ...c, roleNaming: { ...c.roleNaming, suffix: e.target.value } }))}
                      className="h-10 w-full rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                      style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                    />
                  </FieldShell>
                </div>
                <div>
                  <div className="text-[11px] font-semibold mb-2" style={{ color: colors.sub }}>{t.naming.previewLabel}</div>
                  <div
                    className="h-10 rounded-xl px-3 flex items-center gap-2 text-sm font-bold"
                    style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px dashed ${colors.border}` }}
                  >
                    <span className="w-3.5 h-3.5 rounded-full shrink-0" style={{ background: "#EF4444" }} />
                    <span style={{ color: colors.text }}>
                      {config.roleNaming.prefix}
                      <span style={{ color: "#EF4444" }}>{t.naming.colorName}</span>
                      {config.roleNaming.suffix}
                    </span>
                  </div>
                </div>
              </div>
            </SectionCard>

            <SectionCard title={t.hierarchy.title} description={t.hierarchy.desc}>
              <div className="space-y-5">
                <FieldShell label={t.hierarchy.position}>
                  <Segmented
                    value={config.hierarchy.position}
                    onChange={(v) => set((c) => ({ ...c, hierarchy: { ...c.hierarchy, position: v } }))}
                    disabled={readOnly}
                    options={[
                      { value: "above" as const, label: t.hierarchy.above },
                      { value: "below" as const, label: t.hierarchy.below },
                    ]}
                  />
                </FieldShell>
                <FieldShell label={t.hierarchy.role} hint={t.hierarchy.roleHint}>
                  <CustomSelect
                    value={config.hierarchy.roleId ?? ""}
                    onChange={(v) => set((c) => ({ ...c, hierarchy: { ...c.hierarchy, roleId: v || null } }))}
                    disabled={readOnly}
                    options={roleOptions}
                    placeholder={t.chooseRole}
                    searchPlaceholder={t.chooseRole}
                    emptyLabel={t.noResults}
                  />
                </FieldShell>
              </div>
            </SectionCard>
          </div>

          {/* ── Limits + Cooldown ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SectionCard title={t.limit.title} description={t.limit.desc}>
              <NumberField
                value={config.colorLimit}
                onChange={(v) => set((c) => ({ ...c, colorLimit: v }))}
                min={1}
                max={250}
                suffix={t.limit.roles}
                disabled={readOnly}
              />
            </SectionCard>
            <SectionCard title={t.cooldown.title} description={t.cooldown.desc}>
              <NumberField
                value={config.cooldownMinutes}
                onChange={(v) => set((c) => ({ ...c, cooldownMinutes: v }))}
                min={0}
                max={10080}
                suffix={t.cooldown.minutes}
                disabled={readOnly}
              />
            </SectionCard>
          </div>

          {/* ── Palette builder + live preview ── */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <div className="lg:col-span-3">
              <SectionCard
                title={
                  <ProLockedTitle
                    locked={premiumLocked}
                    feature={t.palette.title}
                    title={t.palette.title}
                  />
                }
                description={t.palette.desc}
              >
                <ProLockedArea locked={paletteLocked} feature={t.palette.title}>
                <div className="space-y-4">
                  {config.customColors.length === 0 && (
                    <p className="text-xs text-center py-4" style={{ color: colors.sub }}>{t.palette.empty}</p>
                  )}
                  <div className="flex flex-wrap gap-2.5">
                    {config.customColors.map((hex, i) => (
                      <div key={`${hex}-${i}`} className="relative group">
                        <span
                          className="w-9 h-9 rounded-full block transition-transform group-hover:scale-110"
                          style={{ background: hex, border: "2px solid rgba(255,255,255,0.25)", boxShadow: "inset 0 2px 4px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.3)" }}
                          title={hex}
                        />
                        {!readOnly && (
                          <button
                            type="button"
                            aria-label="remove"
                            onClick={() => set((c) => ({ ...c, customColors: c.customColors.filter((_, j) => j !== i) }))}
                            className="absolute -top-1.5 -end-1.5 w-[18px] h-[18px] rounded-full bg-red-500 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex"
                          >
                            <X size={9} />
                          </button>
                        )}
                      </div>
                    ))}
                    {!readOnly && config.customColors.length < 40 && (
                      <ColorAskButton
                        label={t.palette.add}
                        onPick={(hex) => {
                          set((c) => ({ ...c, customColors: [...c.customColors, hex] }));
                        }}
                        colors={colors}
                        isDark={isDark}
                      />
                    )}
                  </div>
                  {!readOnly && (
                    <div className="flex items-end gap-2 pt-1 flex-wrap">
                      <div className="flex-1 max-w-[220px] min-w-[150px]">
                        <input
                          value={tplName}
                          onChange={(e) => setTplName(e.target.value)}
                          placeholder={t.palette.tplName}
                          className="h-10 w-full rounded-xl px-3 text-xs outline-none transition-colors focus:border-slate-400/60"
                          style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                        />
                      </div>
                      <button
                        type="button"
                        disabled={readOnly || config.customColors.length === 0}
                        onClick={saveTemplate}
                        className="h-10 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors hover:brightness-110 disabled:opacity-40"
                        style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        <Save size={13} />
                        {t.palette.saveTpl}
                      </button>
                    </div>
                  )}
                </div>
                </ProLockedArea>
              </SectionCard>
            </div>
            <div className="lg:col-span-2">
              <PanelPreview t={t} config={config} colors={colors} isDark={isDark} />
            </div>
          </div>

          {/* ── Auto-Cleanup (Premium only) ── */}
          <SectionCard
            title={
              <ProLockedTitle
                locked={cleanupLocked}
                feature={t.cleanup.title}
                title={t.cleanup.title}
              />
            }
            description={t.cleanup.desc}
          >
            <ProLockedArea locked={premiumLocked} feature={t.cleanup.title}>
              <ToggleRow
                label={t.cleanup.title}
                checked={config.autoCleanup}
                onChange={(v) => set((c) => ({ ...c, autoCleanup: v }))}
                disabled={readOnly}
                last
              />
            </ProLockedArea>
          </SectionCard>

          {/* ── Permissions Override ── */}
          <SectionCard title={t.override.title} description={t.override.desc}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
              <FieldShell label={t.override.roles}>
                <RoleChips
                  values={config.permissions.excludedRoles}
                  options={roleOptions}
                  placeholder={t.override.rolesPh}
                  disabled={readOnly}
                  colors={colors}
                  onChange={(next) => set((c) => ({ ...c, permissions: { ...c.permissions, excludedRoles: next } }))}
                />
              </FieldShell>
              <FieldShell label={t.override.channels}>
                <RoleChips
                  values={config.permissions.excludedChannels}
                  options={channelOptions}
                  placeholder={t.override.channelsPh}
                  disabled={readOnly}
                  colors={colors}
                  onChange={(next) => set((c) => ({ ...c, permissions: { ...c.permissions, excludedChannels: next } }))}
                />
              </FieldShell>
            </div>
          </SectionCard>
        </div>
      ) : (
        /* ── Image tab ── */
        <div className="space-y-6">
          <ProLockedArea locked={imageLocked} plan="PRO" feature="اللوحة المصورة">
          <SectionCard title={t.image.title} description={t.image.desc}>
            <div className="space-y-5">
              <FieldShell label={t.image.colorsTitle} hint={t.image.colorsTitleHint}>
                <input
                  value={config.image.title}
                  disabled={readOnly}
                  onChange={(e) => set((c) => ({ ...c, image: { ...c.image, title: e.target.value } }))}
                  className="h-10 w-full rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                  style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                />
              </FieldShell>
              <FieldShell label={t.image.titleColor} hint={t.image.titleColorHint}>
                <ColorField
                  color={config.image.titleColor}
                  onChange={(v) => set((c) => ({ ...c, image: { ...c.image, titleColor: v } }))}
                  disabled={readOnly}
                />
              </FieldShell>
              <FieldShell label={t.image.bgType} hint={t.image.bgTypeHint}>
                <Segmented
                  value={config.image.backgroundType}
                  onChange={(v) => set((c) => ({ ...c, image: { ...c.image, backgroundType: v } }))}
                  disabled={readOnly}
                  options={[
                    { value: "transparent" as const, label: t.image.transparent },
                    { value: "image" as const, label: t.image.image },
                    { value: "full_image" as const, label: t.image.fullImage },
                  ]}
                />
              </FieldShell>
              {config.image.backgroundType !== "transparent" && (
                <FieldShell label={t.image.imageUrl} hint={t.image.imageUrlHint}>
                  <input
                    dir="ltr"
                    value={config.image.imageUrl}
                    disabled={readOnly}
                    onChange={(e) => set((c) => ({ ...c, image: { ...c.image, imageUrl: e.target.value } }))}
                    placeholder="https://…"
                    className="h-10 w-full rounded-xl px-3 text-sm outline-none transition-colors focus:border-slate-400/60 disabled:opacity-50"
                    style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                  />
                </FieldShell>
              )}
              <PanelPreview t={t} config={config} colors={colors} isDark={isDark} imageMode />
            </div>
          </SectionCard>
          </ProLockedArea>
        </div>
      )}

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}

/* ── role/channel chips fed by a dropdown (multi-select grammar) ──────── */
function RoleChips({
  values,
  options,
  placeholder,
  disabled,
  colors,
  onChange,
}: {
  values: string[];
  options: SelectOption[];
  placeholder: string;
  disabled?: boolean;
  colors: any;
  onChange: (next: string[]) => void;
}) {
  const labelOf = (id: string) => options.find((o) => o.value === id)?.label || id;
  const remaining = options.filter((o) => !values.includes(o.value));
  return (
    <div className="space-y-2.5">
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((id) => (
            <span
              key={id}
              className="h-8 ps-3 pe-1.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold"
              style={{ background: "rgba(128,128,128,0.1)", border: `1px solid ${colors.border}`, color: colors.text }}
            >
              {labelOf(id)}
              <button
                type="button"
                disabled={disabled}
                aria-label="remove"
                onClick={() => onChange(values.filter((x) => x !== id))}
                className="w-5 h-5 rounded-md flex items-center justify-center transition-colors hover:bg-red-500/15 disabled:opacity-40"
              >
                <X size={11} className="text-red-400" />
              </button>
            </span>
          ))}
        </div>
      )}
      <CustomSelect
        value=""
        onChange={(v) => {
          if (v && !values.includes(v)) onChange([...values, v]);
        }}
        disabled={disabled}
        options={remaining}
        placeholder={placeholder}
        searchPlaceholder={placeholder}
        emptyLabel="—"
      />
    </div>
  );
}

/* ── small "+ color" chip that opens a color picker popover ───────────── */
function ColorAskButton({
  label,
  onPick,
  colors,
  isDark,
}: {
  label: string;
  onPick: (hex: string) => void;
  colors: any;
  isDark: boolean;
}) {
  const [hex, setHex] = useState("#F59E0B");
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="h-9 min-w-[92px] px-3 rounded-full flex items-center gap-2 text-xs font-bold transition-colors"
        style={{ border: `1.5px dashed ${colors.border}`, color: colors.sub }}
      >
        <Plus size={13} />
        {label}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute z-50 top-11 start-0 p-3 w-[230px] rounded-2xl shadow-2xl space-y-2"
            style={{ background: isDark ? "#1B1C1F" : "#ffffff", border: `1px solid ${colors.border}` }}
          >
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg shrink-0" style={{ background: hex, border: `1px solid ${colors.border}` }} />
              <input
                dir="ltr"
                value={hex}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9A-Fa-f]{6}$/.test(v)) setHex(v.toLowerCase());
                }}
                maxLength={7}
                className="flex-1 h-8 rounded-lg px-2 text-xs font-bold uppercase text-center outline-none"
                style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}`, color: colors.text }}
              />
            </div>
            <input
              type="color"
              value={hex}
              onChange={(e) => setHex(e.target.value)}
              className="w-full h-9 rounded-lg cursor-pointer bg-transparent"
            />
            <button
              type="button"
              onClick={() => {
                onPick(hex.toLowerCase());
                setOpen(false);
              }}
              className="w-full h-8 rounded-lg text-xs font-bold"
              style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
            >
              +
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ── Quick Start Templates — horizontal snap carousel ─────────────────── */
function TemplatesCarousel({
  t,
  config,
  set,
  readOnly,
  colors,
  isDark,
  isAr,
  randomCount,
  setRandomCount,
  onRandom,
  onApply,
}: {
  t: (typeof T)["en"];
  config: ColorRolesSettings;
  set: (u: (c: ColorRolesSettings) => ColorRolesSettings) => void;
  readOnly: boolean;
  colors: any;
  isDark: boolean;
  isAr: boolean;
  randomCount: number;
  setRandomCount: (n: number) => void;
  onRandom: () => void;
  onApply: (tpl: ColorTemplate) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  const allTemplates = useMemo(
    () => [...config.customTemplates, ...COLOR_ROLE_TEMPLATES],
    [config.customTemplates],
  );

  const CARD_W = 272; // card width (260) + gap (12)
  const pages = Math.max(1, allTemplates.length);

  const scrollByCards = (dir: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = dir * CARD_W * (isAr ? -1 : 1);
    el.scrollBy({ left: step, behavior: "smooth" });
  };

  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const idx = Math.round(Math.abs(el.scrollLeft) / CARD_W);
    setPage(Math.min(pages - 1, idx));
  };

  const goTo = (i: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    const target = i * CARD_W * (isAr ? -1 : 1);
    el.scrollTo({ left: target, behavior: "smooth" });
  };

  return (
    <SectionCard
      title={t.templates.title}
      description={t.templates.desc}
      actions={
        <div className="flex items-center gap-2">
          <div className="w-[86px]">
            <NumberField
              value={randomCount}
              onChange={setRandomCount}
              min={3}
              max={25}
              disabled={readOnly}
            />
          </div>
          <button
            type="button"
            disabled={readOnly}
            onClick={onRandom}
            className="h-10 px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all hover:brightness-110 disabled:opacity-40 shrink-0"
            style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
          >
            <Dices size={14} />
            {t.templates.random}
          </button>
        </div>
      }
    >
      <div className="relative">
        {/* fade gradients on both edges */}
        <div
          className="pointer-events-none absolute inset-y-0 start-0 w-10 z-10"
          style={{ background: isDark ? "linear-gradient(90deg, #1B1B1E 12%, transparent)" : "linear-gradient(90deg, #ffffff 12%, transparent)" }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 end-0 w-10 z-10"
          style={{ background: isDark ? "linear-gradient(-90deg, #1B1B1E 12%, transparent)" : "linear-gradient(-90deg, #ffffff 12%, transparent)" }}
        />
        {/* arrows */}
        <button
          type="button"
          aria-label="prev"
          onClick={() => scrollByCards(-1)}
          className="absolute top-1/2 -translate-y-1/2 start-[-14px] z-20 w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-110"
          style={{ background: isDark ? "#26272B" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
        >
          <span className={isAr ? "" : "rotate-180"}>›</span>
        </button>
        <button
          type="button"
          aria-label="next"
          onClick={() => scrollByCards(1)}
          className="absolute top-1/2 -translate-y-1/2 end-[-14px] z-20 w-8 h-8 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-110"
          style={{ background: isDark ? "#26272B" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
        >
          <span className={isAr ? "rotate-180" : ""}>›</span>
        </button>

        <div
          ref={scrollerRef}
          onScroll={onScroll}
          className="flex gap-3 overflow-x-auto snap-x snap-mandatory py-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {allTemplates.map((tpl, i) => {
            const isCustom = i < config.customTemplates.length;
            return (
              <div
                key={`${tpl.name}-${i}`}
                className="snap-center shrink-0 w-[260px] p-4 rounded-2xl flex flex-col gap-3"
                style={{
                  background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
                  border: `1px solid ${colors.border}`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold" style={{ color: colors.text }}>{tpl.name}</span>
                  {isCustom && (
                    <button
                      type="button"
                      aria-label={t.palette.del}
                      title={t.palette.del}
                      disabled={readOnly}
                      onClick={() => set((c) => ({ ...c, customTemplates: c.customTemplates.filter((x) => x.name !== tpl.name) }))}
                      className="w-6 h-6 rounded-md flex items-center justify-center transition-colors hover:bg-red-500/15 disabled:opacity-40"
                    >
                      <Trash2 size={11} className="text-red-400" />
                    </button>
                  )}
                </div>
                <div className="flex-1 flex items-center justify-center gap-1.5 flex-wrap py-1">
                  {tpl.colors.map((c, j) => (
                    <span
                      key={`${c}-${j}`}
                      className="w-6 h-6 rounded-full"
                      style={{ background: c, border: "1.5px solid rgba(255,255,255,0.3)", boxShadow: "inset 0 1px 3px rgba(255,255,255,0.45)" }}
                      title={c}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => onApply(tpl)}
                  className="w-full h-9 rounded-xl text-xs font-bold transition-all hover:brightness-110 disabled:opacity-40"
                  style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
                >
                  Apply
                </button>
              </div>
            );
          })}
        </div>

        {/* dots indicator */}
        <div className="flex items-center justify-center gap-1.5 mt-3 flex-wrap">
          {allTemplates.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`go ${i + 1}`}
              onClick={() => goTo(i)}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === page ? 18 : 6,
                background: i === page ? "#F59E0B" : "rgba(128,128,128,0.35)",
              }}
            />
          ))}
        </div>
      </div>
    </SectionCard>
  );
}

/* ── live Discord-style panel preview ─────────────────────────────────── */
function PanelPreview({
  t,
  config,
  colors,
  isDark,
  imageMode = false,
}: {
  t: (typeof T)["en"];
  config: ColorRolesSettings;
  colors: any;
  isDark: boolean;
  imageMode?: boolean;
}) {
  const title = imageMode ? config.image.title : "ألوان السيرفر";
  const accent = config.image.titleColor || "#F59E0B";
  return (
    <SectionCard title={t.preview.title} description={t.preview.desc}>
      {/* mock Discord window */}
      <div
        className="rounded-xl p-3.5 relative overflow-hidden"
        style={{ background: "#313338", border: "1px solid rgba(255,255,255,0.08)" }}
        dir="rtl"
      >
        <div className="flex gap-3">
          {/* bot avatar — Drox brand mark */}
          <img
            src={droxBrandLogo}
            alt="Drox"
            className="w-9 h-9 rounded-full shrink-0 object-cover"
            style={{ background: "#1E1F22", border: "1px solid rgba(255,255,255,0.10)" }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1">
              <span className="text-[13px] font-bold text-white">Dorx</span>
              <span className="text-[9px] font-bold px-1 py-px rounded bg-[#5865F2] text-white">BOT</span>
              <span className="text-[10px] text-[#949BA4]">12:30</span>
            </div>
            {/* embed */}
            <div
              className="rounded-md p-3 relative"
              style={{ background: "#2B2D31", borderInlineStart: `4px solid ${accent}` }}
            >
              {config.image.backgroundType === "image" && config.image.imageUrl ? (
                <img
                  src={config.image.imageUrl}
                  alt=""
                  className="w-20 h-20 rounded object-cover mb-2"
                  onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
                />
              ) : null}
              <div className="text-[13px] font-bold mb-1" style={{ color: accent }}>
                🎨 {title}
              </div>
              <div className="text-[11.5px] text-[#DBDEE1] whitespace-pre-wrap leading-relaxed">
                {config.panel.message}
              </div>
              {config.image.backgroundType === "full_image" && config.image.imageUrl ? (
                <img
                  src={config.image.imageUrl}
                  alt=""
                  className="w-full h-24 object-cover rounded mt-2"
                  onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
                />
              ) : null}

              {/* components preview */}
              {config.panel.type === "buttons" ? (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {config.customColors.slice(0, 10).map((c, i) => (
                    <span
                      key={`${c}-${i}`}
                      className="h-7 px-2.5 rounded-md bg-[#4E5058] flex items-center gap-1.5 text-[10.5px] font-bold text-white"
                    >
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />
                      لون {i + 1}
                    </span>
                  ))}
                  {config.customColors.length > 10 && (
                    <span className="text-[10px] text-[#949BA4] self-center">+{config.customColors.length - 10}</span>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                  {config.customColors.slice(0, 8).map((c, i) => (
                    <span
                      key={`${c}-${i}`}
                      className="h-6 px-2 rounded-full bg-[#2B2D31] border border-[#4E5058] flex items-center gap-1 text-[11px]"
                    >
                      🎨<span className="text-[#DBDEE1] tabular-nums">{i + 1}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 mt-2.5 text-[10px]" style={{ color: colors.sub }}>
        <Eye size={11} />
        {t.preview.desc}
      </div>
    </SectionCard>
  );
}

/* ── utils ────────────────────────────────────────────────────────────── */
function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(255 * x).toString(16).padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}
