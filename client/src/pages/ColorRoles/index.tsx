// ColorRoles — the /colors page, gradient-showcase edition.
// Colors tab: enable, Color-on-Join, enabled roles, Send Color Panel (REAL
// Components V2 send), the named-gradient palette editor, role naming,
// hierarchy, limits, cooldown, the Panel design (Components V2) editor with
// the color controls edited INSIDE it (like the Streak panel), auto-cleanup
// and permissions override.
// Showcase tab: the fully canvas-drawn Gradient Text Showcase (vanilla JS
// engine — animated numbered gradients, user backgrounds, WCAG contrast
// check with Auto-fix, PNG/WebM export, one-click "use as panel image").
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams } from "wouter";
import { Send, Plus, X, Eye, Trash2, Palette, RotateCcw } from "lucide-react";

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
import { ColorPickerPanel } from "@/components/ui/color-picker";
import { Switch } from "@/components/ui/switch";
import {
  defaultColorRolesSettings,
  mergeColorRolesSettings,
  GRADIENT_PRESETS,
  buildColorPanelControls,
  type ColorRolesSettings,
  type ColorTemplate,
  type ColorLabelMode,
} from "@shared/config/color-roles-defaults";
import {
  FieldShell,
  Segmented,
  NumberField,
  ToggleRow,
} from "../SuggestionsSettings/settings-ui";
import { EmbedEditor, type EmbedData } from "@/components/embed-editor/EmbedEditor";
import { GradientShowcase } from "./components/GradientShowcase";
import { ColorPanelControlsEditor, type ColorPanelControlsState } from "./components/ColorPanelControlsEditor";

/* ── i18n ─────────────────────────────────────────────────────────────── */

const T = {
  ar: {
    title: "ألوان الرتب",
    desc: "نظام Color Roles — معرض تدرجات الكانفس، لوحة الاختيار، والتسمية والصلاحيات",
    active: "نشط",
    disabled: "معطل",
    tabs: { colors: "Colors", showcase: "Showcase" },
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
      desc: "نص اللوحة ونوع التحكم — وتُرسل كرسالة Components V2 حقيقية بالصورة والأزرار",
      mode: "طريقة النشر",
      modeV2: "Components V2",
      modeImage: "صورة فقط",
      modeV2Hint: "رسالة V2 كاملة: صورة المعرض داخل الحاوية + أزرار/قائمة التدرجات",
      modeImageHint: "بنر الألوان PNG/GIF + أزرار/قائمة اختيار التدرجات — بدون حاوية V2 وبدون نص",
      modeImageNoImage: "ولّد صورة المعرض أولاً من تاب Showcase (PNG أو GIF) ثم أرسل",
      type: "نوع التحكم",
      typeHint: "الأزرار بترقيم/أسماء/إيموجي، أو قائمة منسدلة بخيارات التدرجات",
      buttons: "الأزرار",
      select: "قائمة منسدلة",
      message: "نص اللوحة",
      messageHint: "يظهر أعلى صورة المعرض وأزرار/قائمة الألوان — يُستخدم في وضع Components V2 فقط",
      channel: "القناة",
      send: "إرسال",
      sent: "تم إرسال لوحة الألوان 🎨",
      sendFail: "تعذر إرسال اللوحة",
      noChannel: "اختر قناة أولاً",
      needImage: "لم تُحدد صورة معرض — سيُرسل البانل بدون صورة (يمكنك توليدها من تاب Showcase)",
    },
    gradients: {
      title: "Gradient Palette",
      desc: "تدرجات اللوحة المسماة — تُرسم على الكانفس بترقيم وتُمنح كرتب حسب اختيار العضو",
      name: "اسم التدرج",
      colors: "الألوان",
      add: "إضافة تدرج",
      newName: "اسم التدرج…",
      needName: "اكتب اسماً للتدرج أولاً",
      needColors: "أضف لونين على الأقل",
      added: "تمت إضافة التدرج",
      reset: "استعادة التدرجات الافتراضية",
      resetDone: "تمت استعادة التدرجات الافتراضية",
      empty: "أضف تدرجاً واحداً على الأقل — يظهر كل شيء على الكانفس تلقائياً",
      maxItems: "الحد الأقصى 25 تدرجاً (حد ديسكورد للأزرار/الخيارات)",
    },
    design: {
      title: "Panel design (Components V2)",
      desc: "صمّم جسم اللوحة داخل محرر Components V2 — أزرار التدرجات والقائمة تُحرَّر من داخل المحرر",
      custom: "تصميم مخصص",
      default: "التصميم الافتراضي",
      reset: "إعادة التصميم الافتراضي",
      imageModeOff: "وضع النشر الحالي «صورة فقط» — محرر Components V2 غير مستخدم. أعِد الطريقة إلى Components V2 لتصميم اللوحة.",
      hint: "⬇️ أزرار/قائمة التدرجات تظهر داخل المعاينة — اضغط أي عنصر لتعديل نصه وإيموجيه ولونه من داخل المحرر مباشرة",
    },
    naming: {
      title: "Role Naming",
      desc: "نمط تسمية أدوار الألوان تلقائياً — بادئة قبل اسم التدرج أو لاحقة بعده",
      prefix: "البادئة",
      suffix: "اللاحقة",
      previewLabel: "معاينة اسم الدور",
      colorName: "Bloody Mary",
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
      desc: "أقصى عدد أعضاء لكل رتبة لون واحدة",
      roles: "عضو",
    },
    cooldown: {
      title: "Cooldown",
      desc: "فترة الانتظار بين تغييرات اللون لكل عضو",
      minutes: "دقيقة",
    },
    showcase: {
      title: "Gradient Text Showcase",
      desc: "معرض التدرجات مرسوم بالكامل على canvas — مرقّم ومتحرك مع فحص تباين وتصدير PNG/WebM",
      setDone: "تم توليد الصورة وربطها باللوحة — احفظ ثم أرسل اللوحة",
      setFail: "تعذر رفع الصورة",
    },
    preview: {
      title: "Preview Panel",
      desc: "معاينة حية لشكل اللوحة كما ستظهر في ديسكورد",
      imageOnly: "بنر الألوان مع أزرار/قائمة الاختيار — بدون حاوية وبدون نص",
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
  },
  en: {
    title: "Color Roles",
    desc: "Color Roles system — canvas gradient showcase, claim panel, naming and permissions",
    active: "Active",
    disabled: "Disabled",
    tabs: { colors: "Colors", showcase: "Showcase" },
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
      desc: "Panel text and control type — sent as a REAL Components V2 message with the image + controls",
      mode: "Publish mode",
      modeV2: "Components V2",
      modeImage: "Image only",
      modeV2Hint: "A full V2 message: the showcase image inside the container + gradient buttons / select menu",
      modeImageHint: "The PNG/GIF colors banner + gradient buttons / select menu — no V2 container, no text",
      modeImageNoImage: "Generate the showcase image first (Showcase tab, PNG or GIF) — then send",
      type: "Control type",
      typeHint: "Buttons numbered / named / emoji, or a select menu of the gradients",
      buttons: "Buttons",
      select: "Select menu",
      message: "Panel Message",
      messageHint: "Shown above the showcase image and the color controls — used in Components V2 mode only",
      channel: "Channel",
      send: "Send",
      sent: "Color panel sent 🎨",
      sendFail: "Failed to send panel",
      noChannel: "Pick a channel first",
      needImage: "No showcase image set — the panel will be sent without an image (generate one from the Showcase tab)",
    },
    gradients: {
      title: "Gradient Palette",
      desc: "The named gradients — drawn numbered on the canvas and claimed as roles",
      name: "Gradient name",
      colors: "Colors",
      add: "Add gradient",
      newName: "Gradient name…",
      needName: "Type a gradient name first",
      needColors: "Add at least two colors",
      added: "Gradient added",
      reset: "Restore default gradients",
      resetDone: "Default gradients restored",
      empty: "Add at least one gradient — everything renders on the canvas automatically",
      maxItems: "Maximum 25 gradients (Discord buttons/options limit)",
    },
    design: {
      title: "Panel design (Components V2)",
      desc: "Design the panel body inside the Components V2 editor — gradient buttons/menu edited in place",
      custom: "Custom design",
      default: "Default design",
      reset: "Reset to default design",
      imageModeOff: "Publish mode is currently «Image only» — the Components V2 editor is not used. Switch the mode back to design the panel.",
      hint: "⬇️ Gradient buttons/menu render inside the preview — click any of them to edit label, emoji and style right inside the editor",
    },
    naming: {
      title: "Role Naming",
      desc: "Automatic color-role naming — a prefix before or suffix after the gradient name",
      prefix: "Prefix",
      suffix: "Suffix",
      previewLabel: "Role name preview",
      colorName: "Bloody Mary",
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
      desc: "Maximum members per single color role",
      roles: "members",
    },
    cooldown: {
      title: "Cooldown",
      desc: "Wait time between color changes per member",
      minutes: "min",
    },
    showcase: {
      title: "Gradient Text Showcase",
      desc: "The gradient showcase drawn entirely on canvas — numbered, animated, with contrast check and PNG/WebM export",
      setDone: "Showcase image generated and attached to the panel — save, then send the panel",
      setFail: "Failed to upload the image",
    },
    preview: {
      title: "Preview Panel",
      desc: "Live preview of the panel exactly as it appears in Discord",
      imageOnly: "Colors banner + buttons / select menu — no container, no text",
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
  const { locked: gradientsLocked } = useGate("colors", "colors.palette", premiumLocked);
  const { locked: cleanupLocked } = useGate("colors", "colors.cleanup", premiumLocked);
  const { locked: showcaseLocked } = useGate("colors", "colors.image");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);
  const [tab, setTab] = useState<"colors" | "showcase">("colors");
  const [sending, setSending] = useState(false);
  const [sendChannel, setSendChannel] = useState("");
  const [uploadingShowcase, setUploadingShowcase] = useState(false);

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<ColorRolesSettings>({
    endpoint: `/colors/settings/${guildId}`,
    defaultData: defaultColorRolesSettings(),
    enabled: Boolean(guildId),
    normalize: mergeColorRolesSettings,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const { roles, channels: allChannels, loading: guildDataLoading, error: guildDataError, reload: reloadGuildData } = useGuildData(guildId);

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
      await api.post("/colors/panel/send", {
        guildId,
        channelId: sendChannel,
        // Always hand the CURRENT panel image to the sender — the server
        // resolves and persists it, so an unsaved showcase image still ships.
        imageUrl: config.panel.image || undefined,
      });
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

  /** Showcase canvas → PNG data URL or GIF blob → upload → config.panel.image. */
  const useShowcaseAsPanelImage = async (data: string | Blob, filename: string) => {
    try {
      setUploadingShowcase(true);
      const blob = typeof data === "string" ? await (await fetch(data)).blob() : data;
      const fd = new FormData();
      fd.append("file", blob, filename);
      fd.append("guildId", guildId || "");
      fd.append("category", "gallery");
      const qs = guildId ? `?guildId=${encodeURIComponent(guildId)}` : "";
      const res = await api.post(`/upload${qs}`, fd);
      const raw = res.data?.url || res.data?.path;
      if (typeof raw !== "string" || !raw.trim()) throw new Error("no url");
      const url = /^(https?:|data:|blob:)/i.test(raw)
        ? raw
        : new URL(raw, window.location.origin).toString();
      set((c) => ({ ...c, panel: { ...c.panel, image: url } }));
      toast({ title: t.showcase.setDone });
    } catch {
      toast({ variant: "destructive", title: t.showcase.setFail });
    } finally {
      setUploadingShowcase(false);
    }
  };

  const panelControlsState: ColorPanelControlsState = {
    type: config.panel.type,
    labelMode: config.panel.labelMode,
    showReset: config.panel.showReset,
    selectPlaceholder: config.panel.selectPlaceholder,
    custom: config.panel.custom,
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

      {/* channels/roles failed to load from Discord — say so + retry */}
      {guildDataError && (
        <div
          className="rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
          style={{ background: "rgba(242,63,67,0.08)", border: "1px solid rgba(242,63,67,0.35)" }}
        >
          <span className="text-xs font-bold" style={{ color: colors.text }}>
            {isAr
              ? "تعذر تحميل القنوات والرتب من ديسكورد — تحقق من اتصال البوت بالسيرفر ثم أعد المحاولة"
              : "Couldn't load channels & roles from Discord — check the bot is still in the server, then retry"}
          </span>
          <button
            type="button"
            onClick={() => reloadGuildData()}
            className="h-8 px-3 rounded-lg text-[11px] font-bold text-white transition-all hover:brightness-110"
            style={{ background: "#5865F2" }}
          >
            {isAr ? "إعادة المحاولة" : "Retry"}
          </button>
        </div>
      )}

      {/* partial-width tab switcher — active option raised + rounded */}
      <div
        className="inline-flex rounded-xl p-1 gap-1 max-w-[300px]"
        style={{
          background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.045)",
          border: `1px solid ${colors.border}`,
        }}
      >
        {(["colors", "showcase"] as const).map((k) => {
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
              <FieldShell label={t.panel.mode} hint={config.panel.mode === "image" ? t.panel.modeImageHint : t.panel.modeV2Hint}>
                <Segmented
                  value={config.panel.mode}
                  onChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, mode: v } }))}
                  disabled={readOnly}
                  options={[
                    { value: "v2" as const, label: t.panel.modeV2 },
                    { value: "image" as const, label: t.panel.modeImage },
                  ]}
                />
              </FieldShell>
              <FieldShell label={t.panel.type} hint={t.panel.typeHint}>
                <Segmented
                  value={config.panel.type}
                  onChange={(v) => set((c) => ({ ...c, panel: { ...c.panel, type: v } }))}
                  disabled={readOnly}
                  options={[
                    { value: "buttons" as const, label: t.panel.buttons },
                    { value: "select" as const, label: t.panel.select },
                  ]}
                />
              </FieldShell>
              {/* panel text is a V2-mode feature — image-only sends NO text */}
              {config.panel.mode !== "image" && (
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
              )}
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
              {config.panel.mode === "image" && !config.panel.image && (
                <p className="text-[11px] flex items-center gap-1.5 font-bold text-[#F0B232]">
                  <Eye size={12} />
                  {t.panel.modeImageNoImage}
                </p>
              )}
              {config.panel.mode === "v2" && !config.panel.image && (
                <p className="text-[11px] flex items-center gap-1.5" style={{ color: colors.sub }}>
                  <Eye size={12} />
                  {t.panel.needImage}
                </p>
              )}
            </div>
          </SectionCard>

          {/* ── Gradient Palette editor ── */}
          <GradientPaletteEditor
            t={t}
            gradients={config.gradients}
            readOnly={readOnly}
            locked={gradientsLocked}
            premiumLocked={premiumLocked}
            colors={colors}
            isDark={isDark}
            isAr={isAr}
            onChange={(next) => set((c) => ({ ...c, gradients: next }))}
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
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ background: "linear-gradient(90deg, #FF512F, #DD2476)" }}
                    />
                    <span style={{ color: colors.text }}>
                      {config.roleNaming.prefix}
                      <span style={{ color: "#DD2476" }}>{t.naming.colorName}</span>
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

          {/* ── Panel body design — Components V2 editor with inline controls ── */}
          <SectionCard
            title={
              <span className="flex items-center gap-2">
                <Palette size={15} style={{ color: "#5865F2" }} />
                {t.design.title}
              </span>
            }
            description={t.design.desc}
          >
            <div className="space-y-4">
              <div
                className="inline-flex items-center gap-2 h-7 px-3 rounded-full text-[11px] font-bold"
                style={{
                  background: config.panel.design ? "rgba(88,101,242,0.14)" : isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
                  color: config.panel.design ? "#5865F2" : colors.sub,
                }}
              >
                {config.panel.design ? t.design.custom : t.design.default}
              </div>
              {config.panel.design && !readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    const next = { ...config.panel };
                    delete (next as Record<string, unknown>).design;
                    set((c) => ({ ...c, panel: next }));
                  }}
                  className="h-9 px-4 rounded-xl text-[11px] font-bold transition-all active:scale-95 flex items-center gap-1.5"
                  style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", color: colors.text, border: `1px solid ${colors.border}` }}
                >
                  <RotateCcw size={12} />
                  {t.design.reset}
                </button>
              )}
              <p className="text-[11px] leading-relaxed" style={{ color: colors.sub }}>
                {t.design.hint}
              </p>
              {config.panel.mode === "image" && (
                <p
                  className="rounded-xl p-3 text-[11px] font-bold leading-relaxed"
                  style={{ background: "rgba(240,178,50,0.10)", border: "1px solid rgba(240,178,50,0.35)", color: colors.text }}
                >
                  {t.design.imageModeOff}
                </p>
              )}
              <div className={config.panel.mode === "image" ? "opacity-50 pointer-events-none select-none" : ""}>
                <EmbedEditor
                  value={{
                    mode: "v2",
                    isComponentsV2: true,
                    color: "#5865F2",
                    fields: [],
                    componentsV2: config.panel.design,
                  }}
                  onChange={(emb: EmbedData) => set((c) => ({ ...c, panel: { ...c.panel, design: emb.componentsV2 } }))}
                  supportedModes={["v2"]}
                  config={{
                    isAr,
                    botName: "Drox Bot",
                    placeholders: [],
                    showContent: false,
                    showAuthor: false,
                    showThumbnail: true,
                    showImage: true,
                    showFooter: true,
                    showFields: false,
                    showTimestampToggle: true,
                    // The bot owns the image role in this panel — it appends
                    // panel.image (the canvas showcase) as a media gallery at
                    // the end of the container, so the manual upload hides.
                    hideImageWhenChildren: true,
                  }}
                >
                  <ColorPanelControlsEditor
                    value={panelControlsState}
                    onChange={(patch) =>
                      set((c) => {
                        const next: typeof c.panel = { ...c.panel };
                        if (patch.type !== undefined) next.type = patch.type;
                        if (patch.labelMode !== undefined) next.labelMode = patch.labelMode;
                        if (patch.showReset !== undefined) next.showReset = patch.showReset;
                        if (patch.selectPlaceholder !== undefined) next.selectPlaceholder = patch.selectPlaceholder;
                        if (patch.custom !== undefined) next.custom = patch.custom;
                        return { ...c, panel: next };
                      })
                    }
                    gradients={config.gradients}
                    guildId={guildId || ""}
                    isAr={isAr}
                    readOnly={readOnly}
                  />
                </EmbedEditor>
              </div>
            </div>
          </SectionCard>

          {/* ── Preview ── */}
          <PanelPreview t={t} config={config} colors={colors} />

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
        /* ── Showcase tab — the canvas gradient showcase ── */
        <div className="space-y-6">
          <ProLockedArea locked={showcaseLocked} plan="PRO" feature="Gradient Showcase">
            <SectionCard title={t.showcase.title} description={t.showcase.desc}>
              <GradientShowcase
                gradients={config.gradients}
                colors={colors}
                isDark={isDark}
                isAr={isAr}
                readOnly={readOnly || uploadingShowcase}
                onUseAsPanelImage={useShowcaseAsPanelImage}
              />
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

/* ── single color chip with a picker popover (used by gradient rows) ──── */
function ColorChip({
  hex,
  disabled,
  isDark,
  colors,
  isAr,
  onChange,
  onRemove,
}: {
  hex: string;
  disabled?: boolean;
  isDark: boolean;
  colors: any;
  isAr: boolean;
  onChange: (hex: string) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(hex);
  const anchorRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative group">
      <button
        ref={anchorRef}
        type="button"
        disabled={disabled}
        onClick={() => {
          setDraft(hex);
          setOpen((v) => !v);
        }}
        className="w-8 h-8 rounded-full block transition-transform hover:scale-110 disabled:opacity-50"
        style={{ background: hex, border: "2px solid rgba(255,255,255,0.25)", boxShadow: "inset 0 2px 4px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.3)" }}
        title={hex}
      />
      {!disabled && (
        <button
          type="button"
          aria-label="remove"
          onClick={onRemove}
          className="absolute -top-1.5 -end-1.5 w-[18px] h-[18px] rounded-full bg-red-500 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hidden md:flex"
        >
          <X size={9} />
        </button>
      )}
      {!disabled && (
        <PortalPopover anchorRef={anchorRef} open={open} onClose={() => setOpen(false)}>
          <ColorPickerPanel value={draft} onChange={(c) => setDraft(c.toLowerCase())} isAr={isAr} />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(draft.toLowerCase());
                setOpen(false);
              }}
              className="flex-1 h-8 rounded-lg text-xs font-bold"
              style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)", border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`, color: colors.text }}
            >
              ✓
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-10 h-8 rounded-lg text-xs font-bold"
              style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", color: colors.sub }}
            >
              ✕
            </button>
          </div>
        </PortalPopover>
      )}
    </div>
  );
}

/* ── Gradient Palette editor — named gradients, editable in place ─────── */
function GradientPaletteEditor({
  t,
  gradients,
  readOnly,
  locked,
  premiumLocked,
  colors,
  isDark,
  isAr,
  onChange,
}: {
  t: (typeof T)["en"];
  gradients: ColorTemplate[];
  readOnly: boolean;
  locked: boolean;
  premiumLocked: boolean;
  colors: any;
  isDark: boolean;
  isAr: boolean;
  onChange: (next: ColorTemplate[]) => void;
}) {
  const [newName, setNewName] = useState("");
  const [newA, setNewA] = useState("#FF512F");
  const [newB, setNewB] = useState("#DD2476");
  const { toast } = useToast();

  const addGradient = () => {
    const name = newName.trim();
    if (!name) {
      toast({ variant: "destructive", title: t.gradients.needName });
      return;
    }
    if (gradients.length >= 25) {
      toast({ variant: "destructive", title: t.gradients.maxItems });
      return;
    }
    onChange([...gradients, { name, colors: [newA.toLowerCase(), newB.toLowerCase()] }]);
    setNewName("");
    toast({ title: t.gradients.added });
  };

  const patchGradient = (i: number, patch: Partial<ColorTemplate>) =>
    onChange(gradients.map((g, j) => (j === i ? { ...g, ...patch } : g)));

  const btnStyle: React.CSSProperties = {
    background: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.05)",
    border: `1px solid ${isDark ? "rgba(255,255,255,0.28)" : "rgba(0,0,0,0.22)"}`,
    color: colors.text,
  };

  /* horizontal swipe row — one line of cards, drag with the mouse
     (touch devices use native swipe scrolling). Delta-based scrollLeft
     adjustment works identically in RTL and LTR. */
  const rowRef = useRef<HTMLDivElement>(null);
  const drag = useRef({ down: false, startX: 0, startScroll: 0 });

  /* a freshly appended gradient card lands at the END of the swipe row —
     auto-reveal it instead of leaving it out of view */
  const prevCount = useRef(gradients.length);
  useEffect(() => {
    const el = rowRef.current;
    if (el && gradients.length > prevCount.current) {
      el.lastElementChild?.scrollIntoView({ behavior: "smooth", inline: "end", block: "nearest" });
    }
    prevCount.current = gradients.length;
  }, [gradients.length]);
  const onRowPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return; // touch → native swipe
    if ((e.target as HTMLElement).closest("input,button,label")) return; // keep controls interactive
    const el = rowRef.current;
    if (!el) return;
    drag.current = { down: true, startX: e.clientX, startScroll: el.scrollLeft };
    e.preventDefault();
  };
  const onRowPointerMove = (e: React.PointerEvent) => {
    const el = rowRef.current;
    if (!el || !drag.current.down) return;
    el.scrollLeft = drag.current.startScroll - (e.clientX - drag.current.startX);
  };
  const endRowDrag = () => {
    drag.current.down = false;
  };

  return (
    <SectionCard
      title={
        <ProLockedTitle locked={locked} feature={t.gradients.title} title={t.gradients.title} />
      }
      description={t.gradients.desc}
      actions={
        !readOnly && gradients.length > 0 && gradients.length < 25 ? (
          <button
            type="button"
            onClick={() => {
              onChange(GRADIENT_PRESETS.map((g) => ({ name: g.name, colors: [...g.colors] })));
              toast({ title: t.gradients.resetDone });
            }}
            className="h-9 px-3 rounded-xl text-[11px] font-bold flex items-center gap-1.5 transition-all hover:brightness-110"
            style={btnStyle}
          >
            <RotateCcw size={12} />
            {t.gradients.reset}
          </button>
        ) : undefined
      }
    >
      <ProLockedArea locked={premiumLocked} feature={t.gradients.title}>
        <div className="space-y-4">
          {gradients.length === 0 && (
            <p className="text-xs text-center py-4" style={{ color: colors.sub }}>{t.gradients.empty}</p>
          )}
          <div
            ref={rowRef}
            onPointerDown={onRowPointerDown}
            onPointerMove={onRowPointerMove}
            onPointerUp={endRowDrag}
            onPointerLeave={endRowDrag}
            onDragStart={(e) => e.preventDefault()}
            className="flex items-stretch gap-2.5 overflow-x-auto pb-1.5 -mx-1 px-1 cursor-grab active:cursor-grabbing [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {gradients.map((g, i) => (
              <div
                key={`${g.name}-${i}`}
                className="w-[212px] shrink-0 snap-start rounded-xl p-3 flex flex-col gap-2"
                style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.025)", border: `1px solid ${colors.border}` }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-extrabold w-5 shrink-0 tabular-nums" style={{ color: colors.sub }}>
                    {i + 1}.
                  </span>
                  <input
                    value={g.name}
                    disabled={readOnly}
                    maxLength={60}
                    onChange={(e) => patchGradient(i, { name: e.target.value })}
                    className="h-8 flex-1 min-w-0 rounded-lg px-2 text-[11px] font-bold outline-none focus:ring-2 focus:ring-ring/20 disabled:opacity-50"
                    style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
                  />
                  {!readOnly && (
                    <button
                      type="button"
                      aria-label="remove gradient"
                      onClick={() => onChange(gradients.filter((_, j) => j !== i))}
                      className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors hover:bg-red-500/15 shrink-0"
                    >
                      <Trash2 size={12} className="text-red-400" />
                    </button>
                  )}
                </div>
                <span
                  className="h-7 rounded-lg w-full"
                  style={{ background: `linear-gradient(90deg, ${g.colors.join(", ")})`, border: `1px solid ${colors.border}` }}
                  aria-hidden
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {g.colors.map((hex, j) => (
                    <ColorChip
                      key={`${hex}-${j}`}
                      hex={hex}
                      disabled={readOnly}
                      isDark={isDark}
                      colors={colors}
                      isAr={isAr}
                      onChange={(next) =>
                        patchGradient(i, { colors: g.colors.map((c, k) => (k === j ? next : c)) })
                      }
                      onRemove={() =>
                        g.colors.length > 2 &&
                        patchGradient(i, { colors: g.colors.filter((_, k) => k !== j) })
                      }
                    />
                  ))}
                  {!readOnly && g.colors.length < 12 && (
                    <ColorAskButton
                      label="+"
                      onPick={(hex) => patchGradient(i, { colors: [...g.colors, hex] })}
                      colors={colors}
                      isDark={isDark}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
          {!readOnly && gradients.length < 25 && (
            <div className="rounded-xl p-3 flex flex-col sm:flex-row sm:items-center gap-3" style={{ border: `1.5px dashed ${colors.border}` }}>
              <span className="text-xs font-extrabold w-6 shrink-0 opacity-50" style={{ color: colors.sub }}>
                {gradients.length + 1}.
              </span>
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t.gradients.newName}
                maxLength={60}
                className="h-9 sm:w-44 w-full rounded-lg px-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-ring/20 shrink-0"
                style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#ffffff", border: `1px solid ${colors.border}`, color: colors.text }}
              />
              <div className="flex items-center gap-2 flex-wrap flex-1">
                <label className="h-8 px-2 rounded-lg flex items-center gap-2 text-[11px] font-bold cursor-pointer" style={btnStyle}>
                  <input type="color" value={newA} onChange={(e) => setNewA(e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent" />
                  <span dir="ltr">{newA}</span>
                </label>
                <span className="text-[11px]" style={{ color: colors.sub }}>→</span>
                <label className="h-8 px-2 rounded-lg flex items-center gap-2 text-[11px] font-bold cursor-pointer" style={btnStyle}>
                  <input type="color" value={newB} onChange={(e) => setNewB(e.target.value)} className="w-6 h-6 rounded cursor-pointer bg-transparent" />
                  <span dir="ltr">{newB}</span>
                </label>
                <button
                  type="button"
                  onClick={addGradient}
                  className="h-9 px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 text-white transition-all hover:brightness-110 sm:ms-auto"
                  style={{ background: "#5865F2" }}
                >
                  <Plus size={13} />
                  {t.gradients.add}
                </button>
              </div>
            </div>
          )}
          {gradients.length >= 25 && (
            <p className="text-[11px]" style={{ color: colors.sub }}>{t.gradients.maxItems}</p>
          )}
        </div>
      </ProLockedArea>
    </SectionCard>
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
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const [hex, setHex] = useState("#F59E0B");
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  return (
    <div className="relative">
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors"
        style={{ border: `1.5px dashed ${colors.border}`, color: colors.sub }}
      >
        <Plus size={13} />
        {label !== "+" && label}
      </button>
      <PortalPopover anchorRef={anchorRef} open={open} onClose={() => setOpen(false)}>
        <ColorPickerPanel
          value={hex}
          onChange={(c) => setHex(c.toLowerCase())}
          isAr={isAr}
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
      </PortalPopover>
    </div>
  );
}

/* ── fixed-position portal popover — survives every overflow-x-auto /
   overflow-hidden ancestor (the palette swipe row used to clip the color
   picker inside the card frame so it could not be seen or scrolled to) ── */
function PortalPopover({
  anchorRef,
  open,
  onClose,
  width = 256,
  children,
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
}) {
  const [pos, setPos] = useState({ top: -9999, left: -9999 });
  useLayoutEffect(() => {
    if (!open) return;
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const estH = 370; // picker card ≈ 350px + confirm row
    let top = r.bottom + 6;
    if (top + estH > window.innerHeight - 8) {
      const above = r.top - estH - 6;
      top = above >= 8 ? above : Math.max(8, window.innerHeight - estH - 8);
    }
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    setPos({ top, left });
  }, [open, anchorRef, width]);
  if (!open) return null;
  return createPortal(
    <>
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="fixed z-50 space-y-2" style={{ top: pos.top, left: pos.left, width }}>
        {children}
      </div>
    </>,
    document.body,
  );
}

/* ── live Discord-style panel preview (Components V2 shape) ───────────── */
function PanelPreview({
  t,
  config,
  colors,
}: {
  t: (typeof T)["en"];
  config: ColorRolesSettings;
  colors: any;
}) {
  const controls = useMemo(
    () =>
      buildColorPanelControls({
        gradients: config.gradients,
        panel: {
          type: config.panel.type,
          labelMode: config.panel.labelMode,
          showReset: config.panel.showReset,
          selectPlaceholder: config.panel.selectPlaceholder,
          custom: config.panel.custom,
        },
      } as any),
    [config.gradients, config.panel],
  );
  const btnBg = (style: string) =>
    style === "primary" ? "#5865F2" : style === "success" ? "#248046" : style === "danger" ? "#DA373C" : "#4E5058";

  const accent = config.image.titleColor || "#5865F2";

  return (
    <div className="space-y-2.5">
      {/* mock Discord window — no extra card frame around it */}
      <div
        className="rounded-xl p-3.5 relative overflow-hidden"
        style={{ background: "#313338", border: "1px solid rgba(255,255,255,0.08)" }}
        dir="rtl"
      >
        <div className="flex gap-3">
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
            {config.panel.mode === "image" ? (
              /* image-only publish mode — banner attachment + the same
                 interactive controls as V2; NO text in this mode */
              <div className="space-y-1.5">
                {config.panel.image ? (
                  <img
                    src={config.panel.image}
                    alt=""
                    className="w-full rounded-lg object-cover max-h-72"
                    onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
                  />
                ) : (
                  <div
                    className="rounded-lg p-6 text-center text-[11px] font-bold"
                    style={{ background: "#2B2D31", border: "1.5px dashed #3F4147", color: "#949BA4" }}
                  >
                    {t.panel.modeImageNoImage}
                  </div>
                )}
                <DiscordControls controls={controls} btnBg={btnBg} />
                <div className="text-[10px] text-[#949BA4]">{t.preview.imageOnly}</div>
              </div>
            ) : (
              <>
                {/* V2 container — body only; the control rows are appended
                    AFTER the container exactly like the real payload */}
                <div
                  className="rounded-md p-3 space-y-2.5"
                  style={{ background: "#2B2D31", borderInlineStart: `4px solid ${accent}` }}
                >
                  {config.panel.message && (
                    <div className="text-[12.5px] text-[#DBDEE1] whitespace-pre-wrap leading-relaxed">
                      {config.panel.message}
                    </div>
                  )}
                  {config.panel.image && (
                    <img
                      src={config.panel.image}
                      alt=""
                      className="w-full rounded object-cover max-h-44"
                      onError={(e) => ((e.target as HTMLImageElement).style.display = "none")}
                    />
                  )}
                </div>
                <div className="pt-0.5">
                  <DiscordControls controls={controls} btnBg={btnBg} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px]" style={{ color: colors.sub }}>
        <Eye size={11} />
        {t.preview.desc}
      </div>
    </div>
  );
}

function chunkButtons<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/* ── the interactive control rows (buttons / select menu + reset), shared
   by both publish-mode previews — the select option list is fully
   browsable (scrollable) like Discord's real dropdown ────────────────── */
function DiscordControls({
  controls,
  btnBg,
}: {
  controls: ReturnType<typeof buildColorPanelControls>;
  btnBg: (style: string) => string;
}) {
  return (
    <div className="space-y-1.5" dir="ltr">
      {controls.select ? (
        <div>
          <div className="h-9 px-2.5 rounded-md flex items-center justify-between" style={{ background: "#1E1F22", border: "1px solid #3F4147" }}>
            <span className="text-[11px] text-[#949BA4] truncate">{controls.select.placeholder}</span>
            <span className="text-[#949BA4]">▾</span>
          </div>
          {/* every option visible & scrollable — nothing hidden in a frame */}
          <div className="rounded-md mt-1 overflow-y-auto max-h-44" style={{ border: "1px solid #3F4147" }}>
            {controls.select.options.map((o, i) => (
              <div
                key={o.value}
                className="px-2.5 py-1.5 flex items-center gap-2"
                style={{ background: i % 2 ? "#2B2D31" : "#232428", borderTop: i > 0 ? "1px solid #3F4147" : "none" }}
              >
                <span className="text-[12px]">{o.emoji && !o.emoji.startsWith("<") ? o.emoji : "🎨"}</span>
                <span className="min-w-0">
                  <span className="block text-[11px] text-[#DBDEE1] truncate">{o.label}</span>
                  {o.desc && <span className="block text-[9.5px] text-[#949BA4] truncate" dir="ltr">{o.desc}</span>}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {chunkButtons(controls.buttons, 5).map((row, ri) => (
            <div key={ri} className="flex flex-wrap gap-1.5">
              {row.map((b) => (
                <span
                  key={b.customId}
                  className="h-7 px-2.5 rounded-md flex items-center gap-1.5 text-[10.5px] font-bold text-white"
                  style={{ background: btnBg(b.style) }}
                >
                  {b.emoji && !b.emoji.startsWith("<") && <span>{b.emoji}</span>}
                  {b.label && <span>{b.label}</span>}
                </span>
              ))}
            </div>
          ))}
        </>
      )}
      {controls.reset && (
        <div className="flex flex-wrap gap-1.5">
          <span className="h-7 px-2.5 rounded-md flex items-center gap-1.5 text-[10.5px] font-bold text-white" style={{ background: "#DA373C" }}>
            🗑️ {controls.reset.label}
          </span>
        </div>
      )}
    </div>
  );
}
