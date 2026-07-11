import { useCallback, useMemo, useState } from "react";
import {
  Send, Loader2, Sparkles, Trophy, ShieldCheck, ListOrdered, BellRing, Ticket,
} from "lucide-react";
import { useParams } from "wouter";
import { api } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SectionCard, SubTabs, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { CustomSelect, type SelectOption } from "@/components/ui/custom-select";
import { Switch } from "@/components/ui/switch";
import { SmartTextarea } from "@/components/ui/smart-textarea";
import { defaultCustomMessagesConfig, CustomMessagesConfig } from "../../../../shared/config/custom-messages-defaults";
import {
  EmbedEditor, type EmbedData, emptyEmbed, sectionToEmbed, applyEmbedToSection,
} from "@/components/embed-editor/EmbedEditor";

const GIVEAWAY_PLACEHOLDERS = [
  { value: "{prize}", descAr: "الجائزة", descEn: "The prize name" },
  { value: "{participants_count}", descAr: "عدد المشاركين", descEn: "Total entry counts" },
  { value: "{winners_count}", descAr: "عدد الفائزين", descEn: "Winners count" },
  { value: "{ends_at_relative}", descAr: "الوقت المتبقي نسبي", descEn: "Relative time left" },
  { value: "{ends_at_full}", descAr: "تاريخ النهاية بالكامل", descEn: "Full end timestamp" },
  { value: "{host}", descAr: "منظم الهدية", descEn: "The host user mention" },
];
const LEVEL_PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو", descEn: "Mentions user" },
  { value: "{level}", descAr: "المستوى الجديد", descEn: "The new level" },
];
const VERIFY_PLACEHOLDERS = [
  { value: "{user}", descAr: "منشن العضو", descEn: "Mentions user" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
];
const TICKET_CLOSE_PLACEHOLDERS = [
  { value: "{ticket}", descAr: "اسم التذكرة", descEn: "The ticket channel name" },
  { value: "{category}", descAr: "اسم القسم", descEn: "The ticket category" },
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{opened_at}", descAr: "وقت الفتح", descEn: "Opened timestamp" },
  { value: "{closed_at}", descAr: "وقت الإغلاق", descEn: "Closed timestamp" },
  { value: "{duration}", descAr: "مدة فتح التذكرة", descEn: "Ticket open duration" },
  { value: "{claimers}", descAr: "من استلم التذكرة", descEn: "Staff members who claimed" },
];
const MODERATION_PLACEHOLDERS = [
  { value: "{server}", descAr: "اسم السيرفر", descEn: "Server name" },
  { value: "{reason}", descAr: "السبب", descEn: "Reason" },
  { value: "{duration}", descAr: "المدة", descEn: "Duration" },
];

type TabId = "giveaway" | "levelUp" | "verify" | "leaderboard" | "moderation" | "ticketClose";

export default function CustomizeMsgPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { colors } = useAppTheme();
  const { toast } = useToast();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_custom_messages");
  const { isAr, _ } = useTranslation();

  const [isSaving, setIsSaving] = useState(false);
  const [isSendingVerify, setIsSendingVerify] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("giveaway");

  const normalize = useCallback(
    (raw: CustomMessagesConfig) => ({ ...defaultCustomMessagesConfig(), ...raw }),
    [],
  );
  const {
    data: settings, setData: setSettings, initial, loading: configLoading, commit: commitConfig,
  } = useGuildConfig<CustomMessagesConfig>({
    endpoint: `/custom-messages/${guildId}`,
    defaultData: defaultCustomMessagesConfig(),
    enabled: Boolean(guildId),
    normalize,
  });
  const { dirty: hasChanges, commit: commitDirty } = useDirtyState(settings, initial);

  const { channels, loading: guildDataLoading } = useGuildData(guildId);
  const channelOptions = useMemo<SelectOption[]>(
    () => channels
      .filter((c) => [0, 4, 5].includes(Number(c.type)))
      .map((c) => ({ value: c.id, label: `#${c.name}` })),
    [channels],
  );

  const persist = useCallback(async () => {
    await api.post(`/custom-messages/update`, { guildId, settings });
  }, [guildId, settings]);

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await persist();
      commitConfig(settings);
      commitDirty(settings);
      toast({
        title: _("✔️ تم الحفظ بنجاح", "✔️ Saved successfully"),
        description: _("تم تحديث إعدادات الرسائل وإرسالها للبوت تلقائياً.", "Message settings updated and broadcasted to the bot."),
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: _("❌ فشل الحفظ", "❌ Save failed"), description: e.response?.data?.error || e.message });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => { if (initial) setSettings(() => initial); };

  const handleSendVerifyPanel = async () => {
    if (!guildId || readOnly) return;
    if (!settings.verify.channelId) {
      toast({
        variant: "destructive",
        title: _("⚠️ الرجاء تحديد قناة التفعيل", "⚠️ Please select a verification channel"),
        description: _("يجب اختيار القناة التي ترغب في إرسال لوحة التفعيل إليها أولاً.", "You must pick the destination channel first."),
      });
      return;
    }
    setIsSendingVerify(true);
    try {
      if (hasChanges) { await persist(); commitConfig(settings); commitDirty(settings); }
      await api.post(`/custom-messages/send-verify`, { guildId });
      toast({
        title: _("🚀 تم إرسال لوحة التفعيل", "🚀 Verification Panel Dispatched"),
        description: _("تم إرسال لوحة التحقق والتفعيل إلى القناة المحددة بنجاح.", "The verification embed panel was sent successfully."),
      });
    } catch (e: any) {
      toast({ variant: "destructive", title: _("❌ فشل الإرسال", "❌ Dispatch failed"), description: e.response?.data?.error || e.message });
    } finally {
      setIsSendingVerify(false);
    }
  };

  const updateSection = (section: keyof CustomMessagesConfig, key: string, val: any) => {
    setSettings((s) => ({ ...s, [section]: { ...(s[section] as object), [key]: val } }));
  };

  if (configLoading || guildDataLoading) return <PageShell maxWidth="5xl" loading />;

  const activeSection = settings[activeTab as keyof CustomMessagesConfig];
  const activeEmbed = activeTab !== "moderation" ? sectionToEmbed(activeSection) : emptyEmbed();
  const handleEmbedChange = (newEmbed: EmbedData) => {
    setSettings((prev) => ({ ...prev, [activeTab]: applyEmbedToSection(activeSection, newEmbed) }));
  };

  const getPlaceholders = () => {
    switch (activeTab) {
      case "giveaway": return GIVEAWAY_PLACEHOLDERS;
      case "levelUp": return LEVEL_PLACEHOLDERS;
      case "verify": return VERIFY_PLACEHOLDERS;
      case "ticketClose": return TICKET_CLOSE_PLACEHOLDERS;
      default: return [];
    }
  };

  const tabs = [
    { key: "giveaway", label: _("لوحة الهدايا", "Giveaways"), icon: <Sparkles className="w-4 h-4" /> },
    { key: "levelUp", label: _("ترقية المستوى", "Level Up"), icon: <Trophy className="w-4 h-4" /> },
    { key: "verify", label: _("نظام التفعيل", "Verification"), icon: <ShieldCheck className="w-4 h-4" /> },
    { key: "leaderboard", label: _("لوحة المتصدرين", "Leaderboard"), icon: <ListOrdered className="w-4 h-4" /> },
    { key: "moderation", label: _("رسائل الإدارة (DM)", "Moderation DMs"), icon: <BellRing className="w-4 h-4" /> },
    { key: "ticketClose", label: _("تقييم التذاكر", "Ticket Ratings"), icon: <Ticket className="w-4 h-4" /> },
  ];

  const modRows: { key: string; enabledKey: string; msgKey: string; label: string }[] = [
    { key: "warn", enabledKey: "warnEnabled", msgKey: "warnMessage", label: _("رسالة التحذير (Warn DM)", "Warning Notification") },
    { key: "mute", enabledKey: "muteEnabled", msgKey: "muteMessage", label: _("رسالة الكتم (Mute DM)", "Mute/Timeout Notification") },
    { key: "kick", enabledKey: "kickEnabled", msgKey: "kickMessage", label: _("رسالة الطرد (Kick DM)", "Kick Notification") },
    { key: "ban", enabledKey: "banEnabled", msgKey: "banMessage", label: _("رسالة البان (Ban DM)", "Ban Notification") },
  ];

  return (
    <PageShell maxWidth="5xl">
      <PageHeader
        icon={<Sparkles className="w-5 h-5" />}
        title={_("تخصيص رسائل النظام", "Customize System Messages")}
        description={_("تحكم في رسائل ومظهر إيمبيدات البوت بالكامل لتناسب هوية سيرفرك.", "Fully customize embed style, text and structure to match your server.")}
        actions={
          activeTab === "verify" && !readOnly ? (
            <button
              onClick={handleSendVerifyPanel}
              disabled={isSendingVerify}
              className="flex items-center gap-2 px-4 h-10 rounded-xl text-white font-semibold text-sm transition-all bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
            >
              {isSendingVerify ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {_("إرسال لوحة التفعيل", "Dispatch Verify Panel")}
            </button>
          ) : undefined
        }
      />

      {readOnly && <ReadOnlyBanner />}

      <SubTabs tabs={tabs} active={activeTab} onChange={(k) => setActiveTab(k as TabId)} />

      {activeTab === "moderation" ? (
        <SectionCard
          title={_("رسائل الأعضاء عند العقوبات (DM)", "Moderation DM Notifications")}
          description={_("إرسال رسائل خاصة تلقائية للأعضاء عند اتخاذ إجراءات إدارية ضدهم.", "DM banned, kicked, warned, or muted users automatically.")}
          icon={<BellRing className="w-[18px] h-[18px]" />}
        >
          <div className="space-y-4">
            {modRows.map((row) => (
              <div key={row.key} className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0" style={{ borderColor: colors.border }}>
                <div className="flex justify-between items-center">
                  <label className="text-sm font-semibold" style={{ color: colors.text }}>{row.label}</label>
                  <Switch
                    checked={(settings.moderation as any)[row.enabledKey]}
                    disabled={readOnly}
                    onCheckedChange={(val) => updateSection("moderation", row.enabledKey, val)}
                  />
                </div>
                {(settings.moderation as any)[row.enabledKey] && (
                  <SmartTextarea
                    value={(settings.moderation as any)[row.msgKey]}
                    onChange={(val) => updateSection("moderation", row.msgKey, val)}
                    rows={2}
                    placeholders={MODERATION_PLACEHOLDERS}
                    isAr={isAr}
                  />
                )}
              </div>
            ))}
            <div className="text-xs p-3 rounded-lg leading-relaxed" style={{ background: "rgba(0,0,0,0.15)", color: colors.sub }}>
              <strong>{_("المتغيرات المتاحة للخاص:", "Available DM placeholders:")}</strong>{" "}
              <code>{"{server}"}</code> • <code>{"{reason}"}</code> • <code>{"{duration}"}</code>
            </div>
          </div>
        </SectionCard>
      ) : (
        <div className="space-y-4">
          {activeTab === "levelUp" && (
            <SectionCard>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium" style={{ color: colors.text }}>{_("تفعيل رسالة الترقية", "Enable Level Up Messages")}</span>
                <Switch checked={settings.levelUp.enabled} disabled={readOnly} onCheckedChange={(val) => updateSection("levelUp", "enabled", val)} />
              </div>
            </SectionCard>
          )}

          {activeTab === "verify" && (
            <SectionCard>
              <div className="grid md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs" style={{ color: colors.sub }}>{_("قناة التفعيل", "Verify Channel")}</span>
                  <CustomSelect
                    value={settings.verify.channelId || ""}
                    onChange={(v) => updateSection("verify", "channelId", v)}
                    options={channelOptions}
                    placeholder={_("اختر القناة...", "Select channel...")}
                    disabled={readOnly}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs" style={{ color: colors.sub }}>{_("رتبة التفعيل المعطاة", "Granted Verification Role")}</span>
                  <input
                    type="text"
                    placeholder="Role ID"
                    value={settings.verify.roleId || ""}
                    disabled={readOnly}
                    onChange={(e) => updateSection("verify", "roleId", e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ background: "rgba(0,0,0,0.15)", border: `1px solid ${colors.border}`, color: colors.text }}
                  />
                </div>
                <div className="space-y-1.5">
                  <span className="text-xs" style={{ color: colors.sub }}>{_("رسالة النجاح المؤقتة", "Ephemeral Success Message")}</span>
                  <input
                    type="text"
                    value={settings.verify.successMessage || ""}
                    disabled={readOnly}
                    onChange={(e) => updateSection("verify", "successMessage", e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                    style={{ background: "rgba(0,0,0,0.15)", border: `1px solid ${colors.border}`, color: colors.text }}
                  />
                </div>
              </div>
            </SectionCard>
          )}

          {activeTab === "ticketClose" && (
            <SectionCard>
              <div className="space-y-1.5">
                <span className="text-xs" style={{ color: colors.sub }}>{_("سؤال التقييم", "Rating Prompt Text")}</span>
                <input
                  type="text"
                  value={settings.ticketClose.ratingPrompt || ""}
                  disabled={readOnly}
                  onChange={(e) => updateSection("ticketClose", "ratingPrompt", e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                  style={{ background: "rgba(0,0,0,0.15)", border: `1px solid ${colors.border}`, color: colors.text }}
                />
              </div>
            </SectionCard>
          )}

          {(activeTab !== "levelUp" || settings.levelUp.enabled) && (
            <EmbedEditor
              value={activeEmbed}
              onChange={handleEmbedChange}
              config={{
                isAr,
                botName: "Dorx Bot",
                placeholders: getPlaceholders(),
                showContent: activeTab !== "leaderboard",
                showAuthor: true,
                showThumbnail: true,
                showImage: activeTab === "verify",
                showFooter: true,
                showFields: activeTab !== "verify",
                showTimestampToggle: true,
              }}
            />
          )}
        </div>
      )}

      {!readOnly && <SaveBar dirty={hasChanges} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
