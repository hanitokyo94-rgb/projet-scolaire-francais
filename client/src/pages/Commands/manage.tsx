// Commands manage — the /commands/:cmdId detail page per the exact spec:
// a small back arrow at the start, a large bold command title with a faded
// gray sub-description, a full-width Command Aliases input card, a 2×2 grid
// of small cards (Disabled/Enabled Roles and Disabled/Enabled Channels —
// each a short title over a matching dropdown), one long Auto-delete card
// with three thin-divider rows (toggle at the far edge, circular info icon
// by the label), plus the creative extras: cooldown numeric field, required
// Discord permission dropdown and 7/30-day usage counters.
import { useEffect, useMemo, useState } from "react";
import { useParams, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Info, Plus } from "lucide-react";

import { NucleoIcon } from "@/components/sidebar/nucleoIcons";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "@/hooks/use-translation";
import { usePermissions } from "@/hooks/use-permissions";
import { useGuildData } from "@/hooks/useGuildData";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useDirtyState } from "@/hooks/useDirtyState";
import { useAppTheme } from "@/lib/use-app-theme";
import { PageShell, PageHeader, SectionCard, SaveBar, ProLockedArea, ProLockedTitle } from "@/components/dashboard";
import { useGuildPlan } from "@/hooks/useGuildPlan";
import { useGate, useFreeLimit } from "@/hooks/use-premium-gates";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { ColorPickerButton } from "@/components/ui/color-picker";
import { Switch } from "@/components/ui/switch";
import { FieldShell, NumberField } from "../SuggestionsSettings/settings-ui";
import {
  mergeCommandsSettings,
  DEFAULT_PERMISSION_OPTIONS,
  type CommandsSettings,
  type CommandSettingsEntry,
} from "@shared/config/commands-defaults";
import { CATEGORY_ICON } from "./index";

const T = {
  ar: {
    back: "رجوع",
    notFound: "الأمر غير موجود",
    saveSuccess: "تم حفظ إعدادات الأمر بنجاح",
    saveError: "تعذّر حفظ الإعدادات",
    aliasesTitle: "أسماء بديلة للأمر",
    aliasesDesc: "اختصارات إضافية تستدعي نفس الأمر — اكتب الاختصار ثم اضغط Enter أو زر الإضافة (حتى 10)",
    aliasesPh: "اكتب اختصاراً…",
    aliasesAdd: "إضافة",
    aliasesInvalid: "اختصار غير صالح — كلمة واحدة من 1 إلى 32 حرفاً بدون مسافات (عربي أو أي لغة أو رموز أو إيموجي)",
    aliasesDup: "هذا الاختصار مضاف بالفعل",
    aliasesMax: "الحد الأقصى 10 اختصارات لكل أمر",
    aliasesHint: "اكتب الاختصار في أي روم كتابي — بدون بريفكس أو معه (@البوت أو !) — وينفّذ الأمر فوراً، ويدعم العربي وأي لغة. الاختصارات تعمل كنص عادي فقط ولا تُنشأ منها أوامر سلاش.",
    rolesTitle: "الأدوار",
    rolesDisabled: "الأدوار الممنوعة",
    rolesEnabled: "الأدوار المسموحة",
    rolesDisabledHint: "لن يستجيب الأمر لأصحاب هذه الأدوار",
    rolesEnabledHint: "عند التحديد لا يستجيب الأمر إلا لأصحابها",
    pickRole: "اختر دوراً…",
    channelsTitle: "القنوات",
    channelsDisabled: "القنوات الممنوعة",
    channelsEnabled: "القنوات المسموحة",
    channelsDisabledHint: "لن يستجيب الأمر في هذه القنوات",
    channelsEnabledHint: "عند التحديد لا يستجيب الأمر إلا فيها",
    pickChannel: "اختر قناة…",
    autoDeleteTitle: "الحذف التلقائي",
    autoDeleteDesc: "ماذا يحذف البوت تلقائياً بعد تنفيذ الأمر",
    adInvoker: "حذف رسالة استدعاء الأمر تلقائياً",
    adInvokerHint: "يحذف رسالة العضو التي كتب فيها الأمر فور التنفيذ",
    adOriginal: "الحذف التلقائي مع حذف الرسالة الأصلية",
    adOriginalHint: "يحذف الرسالة الأصلية التي رد عليها البوت إن وجدت",
    adReply: "حذف رد البوت تلقائياً بعد مدة محددة",
    adReplyHint: "يحذف رد البوت بعد انقضاء المدة بالثواني",
    seconds: "ث",
    replyStyleTitle: "أسلوب الرد",
    replyStyleDesc: "كيف يظهر رد البوت عند تنفيذ الأمر من الشات (الاختصارات أو البريفكس)",
    replyToggle: "الرد على رسالة المستخدم الأصلية",
    replyToggleHint: "عند التفعيل يظهر رد البوت كـ Reply مرتبط برسالة العضو التي استدعت الأمر؛ عند الإيقاف يُرسل الرد كرسالة مستقلة بدون رد. أوامر السلاش تظهر دائماً كرد تفاعلي افتراضياً في ديسكورد.",
    cooldownTitle: "فترة الانتظار",
    cooldownDesc: "مهلة استخدام الأمر لكل عضو بالثواني",
    permTitle: "الصلاحية المطلوبة",
    permDesc: "صلاحية ديسكورد إضافية لاستخدام الأمر",
    permNone: "بدون صلاحية إضافية",
    usageTitle: "إحصائيات الاستخدام",
    usageDesc: "عدد مرات استخدام الأمر",
    last7: "آخر 7 أيام",
    last30: "آخر 30 يوماً",
    times: "مرة",
  },
  en: {
    back: "Back",
    notFound: "Command not found",
    saveSuccess: "Command settings saved successfully",
    saveError: "Failed to save settings",
    aliasesTitle: "Command Aliases",
    aliasesDesc: "Extra shortcuts that trigger the same command — type one and press Enter or the Add button (up to 10)",
    aliasesPh: "Type an alias…",
    aliasesAdd: "Add",
    aliasesInvalid: "Invalid alias — one word, 1–32 chars, no spaces (Arabic, any language, symbols or emoji)",
    aliasesDup: "Alias already added",
    aliasesMax: "Maximum of 10 aliases per command",
    aliasesHint: "Type the alias in any text room — no prefix needed (@Bot or ! also work) — and the command runs instantly. Supports Arabic and any language. Aliases work as plain text only — they are NOT registered as slash commands.",
    rolesTitle: "Roles",
    rolesDisabled: "Disabled Roles",
    rolesEnabled: "Enabled Roles",
    rolesDisabledHint: "The command ignores members with these roles",
    rolesEnabledHint: "When set, only these roles can use the command",
    pickRole: "Pick a role…",
    channelsTitle: "Channels",
    channelsDisabled: "Disabled Channels",
    channelsEnabled: "Enabled Channels",
    channelsDisabledHint: "The command ignores these channels",
    channelsEnabledHint: "When set, the command only works in these",
    pickChannel: "Pick a channel…",
    autoDeleteTitle: "Auto-delete",
    autoDeleteDesc: "What the bot deletes automatically after the command runs",
    adInvoker: "Delete the command invocation automatically",
    adInvokerHint: "Deletes the member's message right after execution",
    adOriginal: "Auto-delete along with the original message",
    adOriginalHint: "Deletes the original message the bot replied to, if any",
    adReply: "Delete the bot reply automatically after a set time",
    adReplyHint: "Deletes the bot's reply after the duration in seconds",
    seconds: "s",
    replyStyleTitle: "Reply Style",
    replyStyleDesc: "How the bot's response appears when the command runs from chat (aliases or prefix)",
    replyToggle: "Reply to the original user message",
    replyToggleHint: "When on, the bot's response is a Discord reply referencing the invoking message; when off, it is sent as a standalone message. Slash commands always appear as interaction replies natively.",
    cooldownTitle: "Cooldown per member",
    cooldownDesc: "Per-member wait time in seconds",
    permTitle: "Required permission",
    permDesc: "Extra Discord permission needed to use the command",
    permNone: "No extra permission",
    usageTitle: "Usage stats",
    usageDesc: "How many times the command was used",
    last7: "Last 7 days",
    last30: "Last 30 days",
    times: "times",
  },
} as const;

export default function CommandManagePage() {
  const { colors, isDark } = useAppTheme();
  const { guildId, cmdId } = useParams<{ guildId: string; cmdId: string }>();
  const { hasProAccess, loading: planLoading } = useGuildPlan(guildId);
  // Custom per-command cooldown is Premium only; the global default stays free.
  const { locked: cooldownLocked } = useGate("commands", "commands.cooldown", !planLoading && !hasProAccess);
  // Auto-delete section — admin-overridable gate (dormant while mode === "default").
  const { locked: autoDeleteLocked } = useGate("commands", "commands.autoDelete", false);
  const [, navigate] = useLocation();
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  const t = (T as Record<string, (typeof T)["ar"]>)[lang] ?? T.ar;
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_commands");
  const { toast } = useToast();
  const [isSaving, setIsSaving] = useState(false);

  const { data: config, setData: setConfig, initial, loading, commit } = useGuildConfig<CommandsSettings>({
    endpoint: `/commands/settings/${guildId}`,
    defaultData: { commands: [] },
    enabled: Boolean(guildId),
    normalize: mergeCommandsSettings,
  });
  const { dirty, commit: commitDirty } = useDirtyState(config, initial);

  const { roles, channels: allChannels, loading: guildDataLoading } = useGuildData(guildId);

  const roleOptions = useMemo<SelectOption[]>(() => roles.map((r) => ({ value: r.id, label: r.name })), [roles]);
  const channelOptions = useMemo<SelectOption[]>(
    () =>
      allChannels
        .filter((c) => [0, 5].includes(Number(c.type)))
        .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [allChannels],
  );
  const permOptions = useMemo<SelectOption[]>(
    () => DEFAULT_PERMISSION_OPTIONS.map((p) => ({ value: p, label: p === "" ? t.permNone : p.replace(/([a-z])([A-Z])/g, "$1 $2") })),
    [t],
  );

  const cmd: CommandSettingsEntry | undefined = (config.commands || []).find((c) => c.id === cmdId);

  const set = (updater: (c: CommandsSettings) => CommandsSettings) => setConfig((c) => updater(c));
  const patchCmd = (patch: Partial<CommandSettingsEntry>) =>
    set((c) => ({ ...c, commands: c.commands.map((x) => (x.id === cmdId ? { ...x, ...patch } : x)) }));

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

  if (loading || guildDataLoading) return <PageShell loading />;

  if (!cmd) {
    return (
      <PageShell>
        <div className="py-16 text-center">
          <NucleoIcon name="circle-question" size={34} className="mx-auto mb-3 opacity-40" />
          <p className="text-sm font-bold" style={{ color: colors.text }}>{t.notFound}</p>
        </div>
      </PageShell>
    );
  }

  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  return (
    <PageShell>
      {/* header: back arrow + big bold name + faded sub-description */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => navigate(`/dashboard/${guildId}/commands`)}
          aria-label={t.back}
          className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors hover:brightness-110 shrink-0"
          style={{
            background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${colors.border}`,
            color: colors.text,
          }}
        >
          <BackArrow size={16} />
        </button>
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
          style={{
            background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
            border: `1px solid ${colors.border}`,
          }}
        >
          <NucleoIcon name={CATEGORY_ICON[cmd.category]} size={22} />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold tracking-tight truncate" dir="ltr" style={{ color: colors.text }}>
            /{cmd.name}
          </h1>
          <p className="text-[13px] mt-0.5 truncate" style={{ color: colors.sub }}>
            {isAr ? cmd.descriptionAr : cmd.description}
          </p>
        </div>
      </div>

      {readOnly && <ReadOnlyBanner />}

      {/* Command Aliases card — chip input: type + Enter/Add commits a chip, × removes.
          The old single-input round-tripped join(" ") ↔ split and ate every
          separator, so a second alias could never be typed. */}
      <SectionCard title={t.aliasesTitle} description={t.aliasesDesc}>
        <AliasesInput
          aliases={cmd.aliases}
          onChange={(aliases) => patchCmd({ aliases })}
          readOnly={readOnly}
          isDark={isDark}
          colors={colors}
          t={t}
        />
        <p className="text-[10px] leading-relaxed mt-2" style={{ color: colors.sub }}>{t.aliasesHint}</p>
      </SectionCard>

      {/* 2×2 grid: disabled/enabled roles + disabled/enabled channels */}
      <div className="space-y-3">
        <div className="font-bold text-sm" style={{ color: colors.text }}>{t.rolesTitle}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SmallPickCard
            title={t.rolesDisabled}
            hint={t.rolesDisabledHint}
            value={cmd.disabledRoles}
            options={roleOptions}
            placeholder={t.pickRole}
            onChange={(ids) => patchCmd({ disabledRoles: ids })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
          <SmallPickCard
            title={t.rolesEnabled}
            hint={t.rolesEnabledHint}
            value={cmd.enabledRoles}
            options={roleOptions}
            placeholder={t.pickRole}
            onChange={(ids) => patchCmd({ enabledRoles: ids })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
        </div>
        <div className="font-bold text-sm pt-1" style={{ color: colors.text }}>{t.channelsTitle}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <SmallPickCard
            title={t.channelsDisabled}
            hint={t.channelsDisabledHint}
            value={cmd.disabledChannels}
            options={channelOptions}
            placeholder={t.pickChannel}
            onChange={(ids) => patchCmd({ disabledChannels: ids })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
          <SmallPickCard
            title={t.channelsEnabled}
            hint={t.channelsEnabledHint}
            value={cmd.enabledChannels}
            options={channelOptions}
            placeholder={t.pickChannel}
            onChange={(ids) => patchCmd({ enabledChannels: ids })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
        </div>
      </div>

      {/* Auto-delete — one long card, three thin-divider rows */}
      <SectionCard
        title={
          <ProLockedTitle
            locked={autoDeleteLocked}
            feature="الحذف التلقائي للرسائل"
            title={t.autoDeleteTitle}
          />
        }
        description={t.autoDeleteDesc}
      >
        <ProLockedArea locked={autoDeleteLocked} feature="الحذف التلقائي للرسائل">
        <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
          <ADRow
            label={t.adInvoker}
            hint={t.adInvokerHint}
            checked={cmd.autoDelete.deleteInvoker}
            onChange={(v) => patchCmd({ autoDelete: { ...cmd.autoDelete, deleteInvoker: v } })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
          <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
          <ADRow
            label={t.adOriginal}
            hint={t.adOriginalHint}
            checked={cmd.autoDelete.deleteOriginal}
            onChange={(v) => patchCmd({ autoDelete: { ...cmd.autoDelete, deleteOriginal: v } })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
          />
          <div style={{ height: 1, background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)" }} />
          <ADRow
            label={t.adReply}
            hint={t.adReplyHint}
            checked={cmd.autoDelete.deleteReply}
            onChange={(v) => patchCmd({ autoDelete: { ...cmd.autoDelete, deleteReply: v } })}
            isDark={isDark}
            colors={colors}
            readOnly={readOnly}
            trailing={
              cmd.autoDelete.deleteReply ? (
                <div className="w-28" dir="ltr">
                  <NumberField
                    value={cmd.autoDelete.deleteReplyAfterSeconds}
                    onChange={(v) => patchCmd({ autoDelete: { ...cmd.autoDelete, deleteReplyAfterSeconds: v } })}
                    min={1}
                    max={3600}
                    suffix={t.seconds}
                    disabled={readOnly}
                  />
                </div>
              ) : undefined
            }
          />
        </div>
        </ProLockedArea>
      </SectionCard>

      {/* Reply style — whether the bot's chat-triggered response is a Discord
          reply to the invoking message or a standalone message (slash replies
          always reference the interaction natively). */}
      <SectionCard title={t.replyStyleTitle} description={t.replyStyleDesc}>
        <ADRow
          label={t.replyToggle}
          hint={t.replyToggleHint}
          checked={cmd.replyToInvocation !== false}
          onChange={(v) => patchCmd({ replyToInvocation: v })}
          isDark={isDark}
          colors={colors}
          readOnly={readOnly}
        />
      </SectionCard>

      {/* Quran Command Specific Settings */}
      {cmd.id === "quran" && (
        <SectionCard
          title={isAr ? "إعدادات أمر القرآن الخاصة (/quran)" : "Quran Command Settings (/quran)"}
          description={
            isAr
              ? "تخصيص مظهر ورسائل أمر /quran في ديسكورد، الأزرار التفاعلية، والسورة الافتراضية"
              : "Customize Discord /quran embed appearance, interactive action buttons, and defaults"
          }
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Embed Color */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
                  {isAr ? "لون الـ Embed الافتراضي" : "Default Embed Color"}
                </label>
                <div className="flex items-center gap-2">
                  <ColorPickerButton
                    value={cmd.islamicSettings?.embedColor || "#10b981"}
                    disabled={readOnly}
                    onChange={(c) =>
                      patchCmd({
                        islamicSettings: {
                          ...(cmd.islamicSettings || {
                            embedColor: "#10b981",
                            defaultSurah: 1,
                            showTafsirButton: true,
                            showReciterButton: true,
                            maxAyahsPerMessage: 5,
                            discordAudioMode: "link",
                          }),
                          embedColor: c,
                        },
                      })
                    }
                    compact
                    align="start"
                    isAr={isAr}
                    className="w-10 h-10 justify-center px-0"
                  />
                  <input
                    type="text"
                    value={cmd.islamicSettings?.embedColor || "#10b981"}
                    disabled={readOnly}
                    onChange={(e) =>
                      patchCmd({
                        islamicSettings: {
                          ...(cmd.islamicSettings || {
                            embedColor: "#10b981",
                            defaultSurah: 1,
                            showTafsirButton: true,
                            showReciterButton: true,
                            maxAyahsPerMessage: 5,
                            discordAudioMode: "link",
                          }),
                          embedColor: e.target.value,
                        },
                      })
                    }
                    dir="ltr"
                    className="h-10 flex-1 rounded-xl px-3 text-xs font-mono outline-none border transition-all"
                    style={{
                      background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                      borderColor: colors.border,
                      color: colors.text,
                    }}
                  />
                </div>
              </div>

              {/* Default Surah */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
                  {isAr ? "السورة الافتراضية (رقم السورة 1 - 114)" : "Default Surah (Number 1 - 114)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={114}
                  value={cmd.islamicSettings?.defaultSurah ?? 1}
                  disabled={readOnly}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(114, parseInt(e.target.value, 10) || 1));
                    patchCmd({
                      islamicSettings: {
                        ...(cmd.islamicSettings || {
                          embedColor: "#10b981",
                          defaultSurah: 1,
                          showTafsirButton: true,
                          showReciterButton: true,
                          maxAyahsPerMessage: 5,
                          discordAudioMode: "link",
                        }),
                        defaultSurah: val,
                      },
                    });
                  }}
                  className="w-full h-10 rounded-xl px-3.5 text-xs outline-none border transition-all font-mono"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Max Ayahs per Message */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
                  {isAr ? "الحد الأقصى للآيات في الرسالة الواحدة (1 - 15)" : "Max Ayahs per Message (1 - 15)"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={cmd.islamicSettings?.maxAyahsPerMessage ?? 5}
                  disabled={readOnly}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(15, parseInt(e.target.value, 10) || 5));
                    patchCmd({
                      islamicSettings: {
                        ...(cmd.islamicSettings || {
                          embedColor: "#10b981",
                          defaultSurah: 1,
                          showTafsirButton: true,
                          showReciterButton: true,
                          maxAyahsPerMessage: 5,
                          discordAudioMode: "link",
                        }),
                        maxAyahsPerMessage: val,
                      },
                    });
                  }}
                  className="w-full h-10 rounded-xl px-3.5 text-xs outline-none border transition-all font-mono"
                  style={{
                    background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
                    borderColor: colors.border,
                    color: colors.text,
                  }}
                />
              </div>

              {/* Audio Mode */}
              <div>
                <label className="text-xs font-semibold block mb-1.5" style={{ color: colors.text }}>
                  {isAr ? "طريقة تشغيل الصوت" : "Audio Delivery Mode"}
                </label>
                <CustomSelect
                  value={cmd.islamicSettings?.discordAudioMode || "link"}
                  onChange={(val) =>
                    patchCmd({
                      islamicSettings: {
                        ...(cmd.islamicSettings || {
                          embedColor: "#10b981",
                          defaultSurah: 1,
                          showTafsirButton: true,
                          showReciterButton: true,
                          maxAyahsPerMessage: 5,
                          discordAudioMode: "link",
                        }),
                        discordAudioMode: val as "link" | "voice",
                      },
                    })
                  }
                  options={[
                    { value: "link", label: isAr ? "زر رابط الاستماع المباشر (Link Button)" : "Direct Web Audio Link" },
                    { value: "voice", label: isAr ? "التشغيل في الروم الصوتي (Voice Channel)" : "Stream in Voice Channel" },
                  ]}
                  disabled={readOnly}
                />
              </div>
            </div>

            {/* Buttons Toggles */}
            <div className="space-y-3 pt-3 border-t" style={{ borderColor: colors.border }}>
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold block" style={{ color: colors.text }}>
                    {isAr ? "إظهار زر التفسير الميسر" : "Show Tafsir Button"}
                  </span>
                  <p className="text-[11px]" style={{ color: colors.sub }}>
                    {isAr ? "يسمح للأعضاء بقراءة تفسير الميسر المعتمد بضغطة زر واحدة" : "Allows members to view QuranEnc tafsir on click"}
                  </p>
                </div>
                <Switch
                  checked={cmd.islamicSettings?.showTafsirButton !== false}
                  disabled={readOnly}
                  onCheckedChange={(checked) =>
                    patchCmd({
                      islamicSettings: {
                        ...(cmd.islamicSettings || {
                          embedColor: "#10b981",
                          defaultSurah: 1,
                          showTafsirButton: true,
                          showReciterButton: true,
                          maxAyahsPerMessage: 5,
                          discordAudioMode: "link",
                        }),
                        showTafsirButton: checked,
                      },
                    })
                  }
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: colors.border }}>
                <div>
                  <span className="text-xs font-semibold block" style={{ color: colors.text }}>
                    {isAr ? "إظهار زر اختيار القارئ والصوت" : "Show Reciter / Audio Button"}
                  </span>
                  <p className="text-[11px]" style={{ color: colors.sub }}>
                    {isAr ? "إتاحة زر في رسالة القرآن لاختيار القارئ أو الاستماع المباشر" : "Interactive button to select reciter and listen"}
                  </p>
                </div>
                <Switch
                  checked={cmd.islamicSettings?.showReciterButton !== false}
                  disabled={readOnly}
                  onCheckedChange={(checked) =>
                    patchCmd({
                      islamicSettings: {
                        ...(cmd.islamicSettings || {
                          embedColor: "#10b981",
                          defaultSurah: 1,
                          showTafsirButton: true,
                          showReciterButton: true,
                          maxAyahsPerMessage: 5,
                          discordAudioMode: "link",
                        }),
                        showReciterButton: checked,
                      },
                    })
                  }
                />
              </div>
            </div>
          </div>
        </SectionCard>
      )}

      {/* creative extras: cooldown + required permission + usage stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SectionCard
          title={
            <ProLockedTitle
              locked={cooldownLocked}
              feature={t.cooldownTitle}
              title={t.cooldownTitle}
            />
          }
          description={t.cooldownDesc}
        >
          <ProLockedArea locked={cooldownLocked} feature={t.cooldownTitle}>
            <div className="w-44">
              <NumberField
                value={cmd.cooldownSeconds}
                onChange={(v) => patchCmd({ cooldownSeconds: v })}
                min={0}
                max={3600}
                suffix={t.seconds}
                disabled={readOnly}
              />
            </div>
          </ProLockedArea>
        </SectionCard>
        <SectionCard title={t.permTitle} description={t.permDesc}>
          <CustomSelect
            value={cmd.requiredPermission}
            onChange={(v) => patchCmd({ requiredPermission: v || "" })}
            options={permOptions}
            placeholder={t.permNone}
            searchPlaceholder={t.permNone}
            emptyLabel={t.permNone}
            disabled={readOnly}
          />
        </SectionCard>
      </div>

      <SectionCard title={t.usageTitle} description={t.usageDesc}>
        <div className="grid grid-cols-2 gap-3">
          <div
            className="p-4 rounded-2xl text-center"
            style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
          >
            <div className="text-2xl font-extrabold tabular-nums" style={{ color: colors.text }}>{cmd.usage7d}</div>
            <div className="text-[11px] font-semibold mt-1" style={{ color: colors.sub }}>{t.last7}</div>
          </div>
          <div
            className="p-4 rounded-2xl text-center"
            style={{ background: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}
          >
            <div className="text-2xl font-extrabold tabular-nums" style={{ color: colors.text }}>{cmd.usage30d}</div>
            <div className="text-[11px] font-semibold mt-1" style={{ color: colors.sub }}>{t.last30}</div>
          </div>
        </div>
      </SectionCard>

      {!readOnly && <SaveBar dirty={dirty} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}

/* ── aliases chip input: type + Enter/Add commits a chip, × removes ────── */

const ALIAS_MAX = 10; // must match the bot's per-command registration cap (gates.js)
// Chat-trigger aliases accept ANY language (Arabic, symbols, emoji…).
// One rule only: a single word, no whitespace, 1–32 chars. Aliases that also
// match Discord's slash-name rules additionally register as slash commands.
const ALIAS_RE = /^\S{1,32}$/;

function AliasesInput({
  aliases,
  onChange,
  readOnly,
  isDark,
  colors,
  t,
}: {
  aliases: string[];
  onChange: (aliases: string[]) => void;
  readOnly?: boolean;
  isDark: boolean;
  colors: any;
  t: (typeof T)["ar"];
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Auto-clear the validation message shortly after it appears.
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(null), 2600);
    return () => clearTimeout(id);
  }, [error]);

  /** Commit one or more comma-separated drafts as sanitized alias chips. */
  const commit = (raw: string) => {
    const parts = raw
      .split(",")
      .map((p) => p.trim().toLowerCase().replace(/^\//, "").replace(/\s+/g, "_").replace(/^[!\\.]+/, ""))
      .filter(Boolean);
    if (!parts.length) return;
    let next = [...aliases];
    for (const name of parts) {
      if (!ALIAS_RE.test(name)) setError(t.aliasesInvalid);
      else if (next.includes(name)) setError(t.aliasesDup);
      else if (next.length >= ALIAS_MAX) { setError(t.aliasesMax); break; }
      else next = [...next, name];
    }
    if (next.length !== aliases.length) onChange(next);
    setDraft("");
  };

  const atMax = aliases.length >= ALIAS_MAX;

  return (
    <div className="space-y-2">
      <div
        className="min-h-[46px] p-2 rounded-xl flex flex-wrap items-center gap-1.5 transition-colors focus-within:border-slate-400/60"
        style={{
          background: isDark ? "rgba(255,255,255,0.04)" : "#ffffff",
          border: `1px solid ${colors.border}`,
        }}
        dir="ltr"
      >
        {aliases.map((alias) => (
          <span
            key={alias}
            className="h-7 pl-2.5 pr-1 rounded-full flex items-center gap-1 text-[11px] font-semibold"
            style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}`, color: colors.text }}
          >
            {alias}
            <button
              type="button"
              disabled={readOnly}
              onClick={() => onChange(aliases.filter((x) => x !== alias))}
              className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
              style={{ color: colors.sub }}
            >
              ×
            </button>
          </span>
        ))}
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commit(draft);
            } else if (e.key === "Backspace" && !draft && aliases.length) {
              onChange(aliases.slice(0, -1));
            }
          }}
          onBlur={() => { if (draft.trim()) commit(draft); }}
          placeholder={aliases.length ? "" : t.aliasesPh}
          disabled={readOnly || atMax}
          maxLength={40}
          className="flex-1 min-w-[110px] h-8 bg-transparent px-1.5 text-sm outline-none disabled:opacity-50"
          style={{ color: colors.text }}
        />
        <span className="text-[10px] font-bold tabular-nums px-1 select-none shrink-0" style={{ color: colors.sub }}>
          {aliases.length}/{ALIAS_MAX}
        </span>
        <button
          type="button"
          onClick={() => commit(draft)}
          disabled={readOnly || atMax || !draft.trim()}
          className="h-8 px-3 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors hover:brightness-110 disabled:opacity-40 shrink-0"
          style={{
            background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
            border: `1px solid ${colors.border}`,
            color: colors.text,
          }}
        >
          <Plus size={12} />
          {t.aliasesAdd}
        </button>
      </div>
      {error ? (
        <p className="text-[11px] font-semibold" style={{ color: "#EF4444" }}>{error}</p>
      ) : atMax ? (
        <p className="text-[11px] font-medium" style={{ color: colors.sub }}>{t.aliasesMax}</p>
      ) : null}
    </div>
  );
}

/* ── 2×2 small pick card: short title over a matching dropdown ─────────── */

function SmallPickCard({
  title,
  hint,
  value,
  options,
  placeholder,
  onChange,
  isDark,
  colors,
  readOnly,
}: {
  title: string;
  hint: string;
  value: string[];
  options: SelectOption[];
  placeholder: string;
  onChange: (ids: string[]) => void;
  isDark: boolean;
  colors: any;
  readOnly?: boolean;
}) {
  return (
    <div
      className="p-3.5 rounded-2xl space-y-2"
      style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.02)", border: `1px solid ${colors.border}` }}
    >
      <div className="font-semibold text-xs" style={{ color: colors.text }}>{title}</div>
      <CustomSelect
        value=""
        onChange={(v) => {
          if (v && !value.includes(v)) onChange([...value, v]);
        }}
        options={options.filter((o) => !value.includes(o.value))}
        placeholder={placeholder}
        searchPlaceholder={placeholder}
        emptyLabel={placeholder}
        disabled={readOnly}
      />
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {value.map((id) => {
            const label = options.find((o) => o.value === id)?.label || id;
            return (
              <span
                key={id}
                className="h-7 pl-2.5 pr-1 rounded-full flex items-center gap-1 text-[11px] font-semibold"
                style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}`, color: colors.text }}
              >
                {label}
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => onChange(value.filter((x) => x !== id))}
                  className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-red-500/15 disabled:opacity-30"
                  style={{ color: colors.sub }}
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}
      <p className="text-[10px] leading-relaxed" style={{ color: colors.sub }}>{hint}</p>
    </div>
  );
}

/* ── auto-delete row: label + circular info icon, toggle at the edge ───── */

function ADRow({
  label,
  hint,
  checked,
  onChange,
  isDark,
  colors,
  readOnly,
  trailing,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  isDark: boolean;
  colors: any;
  readOnly?: boolean;
  trailing?: React.ReactNode;
}) {
  const { lang } = useTranslation();
  const isAr = lang === "ar";
  return (
    <div className="p-3.5 flex items-center gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold text-xs" style={{ color: colors.text }}>{label}</span>
          <span
            title={hint}
            className="w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 cursor-help"
            style={{ background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.sub }}
          >
            <Info size={9} />
          </span>
        </div>
        {hint && <p className="text-[10.5px] mt-0.5 leading-relaxed" style={{ color: colors.sub }}>{hint}</p>}
      </div>
      {trailing}
      <Switch
        checked={checked}
        disabled={readOnly}
        onCheckedChange={onChange}
        className="data-[state=checked]:bg-[#5865F2] shrink-0"
      />
    </div>
  );
}
