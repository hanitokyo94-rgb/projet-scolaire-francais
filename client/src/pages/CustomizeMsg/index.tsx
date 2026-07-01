import { useState, useEffect } from "react";
import { useParams } from "wouter";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Sparkles, Trophy, ShieldCheck, ListOrdered, BellRing, Ticket, Save, Send, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { defaultCustomMessagesConfig, CustomMessagesConfig } from "../../../../shared/config/custom-messages-defaults";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { SmartTextarea } from "@/components/ui/smart-textarea";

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

const ORANGE = "#E8380D";

function authHeaders() {
  const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
  return { Authorization: `Bearer ${session.token}` };
}

export default function CustomizeMsgPage() {
  const { guildId } = useParams<{ guildId: string }>();
  const { isDark, colors } = useAppTheme();
  const { toast } = useToast();
  const perms = usePermissions(guildId);
  const readOnly = !perms.canManage("manage_custom_messages");

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  const _ = (ar: string, en: string) => (isAr ? ar : en);

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  const [settings, setSettings] = useState<CustomMessagesConfig>(defaultCustomMessagesConfig());
  const [initial, setInitial] = useState<CustomMessagesConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isSendingVerify, setIsSendingVerify] = useState(false);

  const [channels, setChannels] = useState<{ id: string; name: string; type: number }[]>([]);
  const [roles, setRoles] = useState<{ id: string; name: string }[]>([]);

  const [activeTab, setActiveTab] = useState<"giveaway" | "levelUp" | "verify" | "leaderboard" | "moderation" | "ticketClose">("giveaway");

  useEffect(() => {
    if (!guildId) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const [configRes, chRes, roRes] = await Promise.all([
          axios.get(`/api/custom-messages/${guildId}`, { headers: authHeaders() }).catch(() => ({ data: defaultCustomMessagesConfig() })),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: authHeaders() }).catch(() => ({ data: [] })),
          axios.get(`/api/guilds/${guildId}/roles`, { headers: authHeaders() }).catch(() => ({ data: [] })),
        ]);
        setSettings(configRes.data);
        setInitial(JSON.parse(JSON.stringify(configRes.data)));
        setChannels(Array.isArray(chRes.data) ? chRes.data.filter((c: any) => c.type === 0 || c.type === 4 || c.type === 5) : []); // text and news channels
        setRoles(Array.isArray(roRes.data) ? roRes.data : []);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [guildId]);

  const hasChanges = initial ? JSON.stringify(settings) !== JSON.stringify(initial) : false;

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await axios.post(
        `/api/custom-messages/update`,
        { guildId, settings },
        { headers: authHeaders() }
      );
      setInitial(JSON.parse(JSON.stringify(settings)));
      toast({
        title: _("✅ تم الحفظ بنجاح", "✅ Saved successfully"),
        description: _("تم تحديث إعدادات الرسائل وإرسالها للبوت تلقائياً.", "Message settings updated and broadcasted to the bot."),
      });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: _("❌ فشل الحفظ", "❌ Save failed"),
        description: e.response?.data?.error || e.message,
      });
    } finally {
      setIsSaving(false);
    }
  };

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
      if (hasChanges) {
        await axios.post(`/api/custom-messages/update`, { guildId, settings }, { headers: authHeaders() });
        setInitial(JSON.parse(JSON.stringify(settings)));
      }
      await axios.post(
        `/api/custom-messages/send-verify`,
        { guildId },
        { headers: authHeaders() }
      );
      toast({
        title: _("🚀 تم إرسال لوحة التفعيل", "🚀 Verification Panel Dispatched"),
        description: _("تم إرسال لوحة التحقق والتفعيل إلى القناة المحددة بنجاح.", "The verification embed panel was sent successfully."),
      });
    } catch (e: any) {
      toast({
        variant: "destructive",
        title: _("❌ فشل الإرسال", "❌ Dispatch failed"),
        description: e.response?.data?.error || e.message,
      });
    } finally {
      setIsSendingVerify(false);
    }
  };

  const updateSection = (section: keyof CustomMessagesConfig, key: string, val: any) => {
    setSettings((s) => ({
      ...s,
      [section]: {
        ...s[section],
        [key]: val,
      },
    }));
  };

  if (isLoading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" style={{ color: ORANGE }} />
        <p className="text-sm text-muted-foreground">{_("جاري تحميل الإعدادات...", "Loading configuration...")}</p>
      </div>
    );
  }

  const previewText = (template: string, type: typeof activeTab) => {
    if (!template) return "";
    let res = template;
    if (type === "giveaway") {
      res = res
        .replace(/{prize}/gi, "Nitro Classic 🎁")
        .replace(/{participants_count}/gi, "42")
        .replace(/{winners_count}/gi, "2")
        .replace(/{ends_at_relative}/gi, "بعد 4 ساعات")
        .replace(/{ends_at_full}/gi, new Date(Date.now() + 14400000).toLocaleString())
        .replace(/{host}/gi, "@Malek");
    } else if (type === "levelUp") {
      res = res
        .replace(/{user}/gi, "@Malek")
        .replace(/{level}/gi, "15");
    } else if (type === "moderation") {
      res = res
        .replace(/{server}/gi, "Dorx Hub")
        .replace(/{reason}/gi, "مخالفة شروط وقواعد الاستخدام")
        .replace(/{duration}/gi, "10 دقائق");
    } else if (type === "ticketClose") {
      res = res
        .replace(/{ticket}/gi, "ticket-malek")
        .replace(/{category}/gi, "الدعم الفني")
        .replace(/{server}/gi, "Dorx Hub")
        .replace(/{opened_at}/gi, new Date(Date.now() - 3600000).toLocaleString())
        .replace(/{closed_at}/gi, new Date().toLocaleString())
        .replace(/{duration}/gi, "ساعة واحدة")
        .replace(/{claimers}/gi, "@Moderator1");
    }
    return res;
  };

  const getActiveEmbedColor = () => {
    switch (activeTab) {
      case "giveaway": return settings.giveaway.embedColor;
      case "levelUp": return settings.levelUp.embedColor;
      case "verify": return settings.verify.embedColor;
      case "leaderboard": return settings.leaderboard.embedColor;
      case "ticketClose": return settings.ticketClose.embedColor;
      default: return "#5865F2";
    }
  };

  const tabsConfig = [
    { id: "giveaway", icon: Sparkles, labelAr: "لوحة الهدايا", labelEn: "Giveaways" },
    { id: "levelUp", icon: Trophy, labelAr: "ترقية المستوى", labelEn: "Level Up" },
    { id: "verify", icon: ShieldCheck, labelAr: "نظام التفعيل", labelEn: "Verification" },
    { id: "leaderboard", icon: ListOrdered, labelAr: "لوحة المتصدرين", labelEn: "Leaderboard" },
    { id: "moderation", icon: BellRing, labelAr: "رسائل الإدارة (DM)", labelEn: "Moderation DMs" },
    { id: "ticketClose", icon: Ticket, labelAr: "تقييم التذاكر", labelEn: "Ticket Ratings" },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6" dir={isAr ? "rtl" : "ltr"}>
      {readOnly && <ReadOnlyBanner scope="manage_custom_messages" />}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-2">
            <Sparkles className="h-8 w-8 text-primary" style={{ color: ORANGE }} />
            {_("تخصيص رسائل النظام", "Customize System Messages")}
          </h1>
          <p className="text-muted-foreground mt-1">
            {_("تحكم في رسائل ومظهر إمبيدات البوت وتعديلها بالكامل لتناسب هوية سيرفرك الخاص.", "Fully customize embed style, text colors and structures to match your server's look.")}
          </p>
        </div>

        <div className="flex gap-3">
          {activeTab === "verify" && (
            <button
              onClick={handleSendVerifyPanel}
              disabled={isSendingVerify || readOnly}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold transition-all shadow-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50"
            >
              {isSendingVerify ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
              {_("إرسال لوحة التفعيل", "Dispatch Verify Panel")}
            </button>
          )}
          <button
            onClick={handleSave}
            disabled={isSaving || !hasChanges || readOnly}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-semibold transition-all shadow-lg disabled:opacity-50"
            style={{
              backgroundColor: hasChanges ? ORANGE : "rgba(255,255,255,0.05)",
              cursor: hasChanges ? "pointer" : "default",
            }}
          >
            {isSaving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Save className="h-5 w-5" />}
            {_("حفظ التغييرات", "Save Changes")}
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Navigation Tabs (3 Cols) */}
        <div className="lg:col-span-3 flex flex-col gap-2">
          {tabsConfig.map((t) => {
            const ActiveIcon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className="flex items-center gap-3 px-4 py-3.5 rounded-xl font-medium transition-all text-right w-full"
                style={{
                  background: active ? `${ORANGE}15` : "transparent",
                  border: active ? `1.5px solid ${ORANGE}` : "1.5px solid transparent",
                  color: active ? ORANGE : colors.text,
                }}
              >
                <ActiveIcon className="h-5 w-5 flex-shrink-0" />
                <span className="text-sm">{_(t.labelAr, t.labelEn)}</span>
              </button>
            );
          })}
        </div>

        {/* Input Panel (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          <div className="p-6 rounded-2xl border border-white/5 bg-white/[0.02] space-y-6">
            
            {/* ───── TAB 1: GIVEAWAYS ───── */}
            {activeTab === "giveaway" && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">{_("إعدادات الهدايا", "Giveaway Settings")}</h3>
                
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("طريقة المشاركة", "Entry Mode")}</label>
                  <Select
                    value={settings.giveaway.entryMode}
                    onValueChange={(val) => updateSection("giveaway", "entryMode", val)}
                  >
                    <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-white/10 text-white">
                      <SelectItem value="reaction">{_("تفاعل الإيموجي فقط", "Reaction only")}</SelectItem>
                      <SelectItem value="button">{_("زر تفاعل مخصص", "Button only")}</SelectItem>
                      <SelectItem value="both">{_("كلاهما (زر وإيموجي)", "Both (Button & Reaction)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("لون الإمبيد", "Embed Color")}</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settings.giveaway.embedColor}
                      onChange={(e) => updateSection("giveaway", "embedColor", e.target.value)}
                      className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={settings.giveaway.embedColor}
                      onChange={(e) => updateSection("giveaway", "embedColor", e.target.value)}
                      className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("عنوان الإمبيد", "Embed Title")}</label>
                  <input
                    type="text"
                    value={settings.giveaway.embedTitle}
                    onChange={(e) => updateSection("giveaway", "embedTitle", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <SmartTextarea
                    label={_("وصف الإمبيد", "Embed Description")}
                    value={settings.giveaway.embedDescription}
                    onChange={(val) => updateSection("giveaway", "embedDescription", val)}
                    placeholder={_("مثال: الجائزة هي {prize}...", "e.g. Prize is {prize}...")}
                    rows={4}
                    placeholders={GIVEAWAY_PLACEHOLDERS}
                    isAr={isAr}
                  />
                </div>

                {(settings.giveaway.entryMode === "button" || settings.giveaway.entryMode === "both") && (
                  <div className="space-y-4 border-t border-white/5 pt-4">
                    <h4 className="text-sm font-semibold text-white/80">{_("تخصيص الزر", "Button Customization")}</h4>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-white/60">{_("نص الزر", "Button Label")}</label>
                        <input
                          type="text"
                          value={settings.giveaway.buttonLabel}
                          onChange={(e) => updateSection("giveaway", "buttonLabel", e.target.value)}
                          className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-white/60">{_("إيموجي الزر", "Button Emoji")}</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={settings.giveaway.buttonEmoji}
                            onChange={(e) => updateSection("giveaway", "buttonEmoji", e.target.value)}
                            className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs text-center font-mono"
                          />
                          <EmojiPicker
                            guildId={guildId || ""}
                            isAr={isAr}
                            onSelect={(emoji) => updateSection("giveaway", "buttonEmoji", emoji)}
                            triggerClassName="h-8 font-semibold text-xs border-orange-500/20 bg-orange-500/10 hover:bg-orange-500/20"
                            placeholderText={isAr ? "اختر" : "Pick"}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-medium text-white/60">{_("لون الزر", "Button Style")}</label>
                      <Select
                        value={settings.giveaway.buttonColor}
                        onValueChange={(val) => updateSection("giveaway", "buttonColor", val)}
                      >
                        <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-neutral-900 border-white/10 text-white text-xs">
                          <SelectItem value="Primary">{_("أزرق (أساسي)", "Blue (Primary)")}</SelectItem>
                          <SelectItem value="Secondary">{_("رمادي (ثانوي)", "Grey (Secondary)")}</SelectItem>
                          <SelectItem value="Success">{_("أخضر (نجاح)", "Green (Success)")}</SelectItem>
                          <SelectItem value="Danger">{_("أحمر (خطر)", "Red (Danger)")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ───── TAB 2: LEVEL UP ───── */}
            {activeTab === "levelUp" && (
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold text-white">{_("رسائل ترقية المستوى", "Level Up Messages")}</h3>
                  <Switch
                    checked={settings.levelUp.enabled}
                    onCheckedChange={(val) => updateSection("levelUp", "enabled", val)}
                  />
                </div>

                {settings.levelUp.enabled && (
                  <>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/70">{_("نوع الرسالة", "Message Type")}</label>
                      <Select
                        value={settings.levelUp.type}
                        onValueChange={(val) => updateSection("levelUp", "type", val)}
                      >
                        <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-neutral-900 border-white/10 text-white">
                          <SelectItem value="text">{_("رسالة نصية عادية", "Plain Text Message")}</SelectItem>
                          <SelectItem value="embed">{_("إمبيد منسق", "Rich Embed Panel")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/70">{_("لون الإمبيد", "Embed Color")}</label>
                      <div className="flex gap-2">
                        <input
                          type="color"
                          value={settings.levelUp.embedColor}
                          onChange={(e) => updateSection("levelUp", "embedColor", e.target.value)}
                          className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                        />
                        <input
                          type="text"
                          value={settings.levelUp.embedColor}
                          onChange={(e) => updateSection("levelUp", "embedColor", e.target.value)}
                          className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 text-white text-sm"
                        />
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium text-white/70">{_("عنوان الرسالة / الإمبيد", "Title")}</label>
                      <input
                        type="text"
                        value={settings.levelUp.embedTitle}
                        onChange={(e) => updateSection("levelUp", "embedTitle", e.target.value)}
                        className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                      />
                    </div>

                    <div className="space-y-2">
                      <SmartTextarea
                        label={_("محتوى الرسالة / الوصف", "Content / Description")}
                        value={settings.levelUp.embedDescription}
                        onChange={(val) => updateSection("levelUp", "embedDescription", val)}
                        placeholder={_("مثال: مبروك {user}! لقد وصلت للمستوى {level} 🎉", "e.g. GG {user}! You reached level {level} 🎉")}
                        rows={4}
                        placeholders={LEVEL_PLACEHOLDERS}
                        isAr={isAr}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            {/* ───── TAB 3: VERIFICATION ───── */}
            {activeTab === "verify" && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">{_("نظام التفعيل والتحقق", "Verification System")}</h3>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("قناة إرسال اللوحة", "Target Channel")}</label>
                  <Select
                    value={settings.verify.channelId}
                    onValueChange={(val) => updateSection("verify", "channelId", val)}
                  >
                    <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl">
                      <SelectValue placeholder={_("اختر القناة...", "Select channel...")} />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-white/10 text-white max-h-60">
                      {channels.map((ch) => (
                        <SelectItem key={ch.id} value={ch.id}>
                          # {ch.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("رتبة العضو المعطاة", "Granted Role")}</label>
                  <Select
                    value={settings.verify.roleId}
                    onValueChange={(val) => updateSection("verify", "roleId", val)}
                  >
                    <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl">
                      <SelectValue placeholder={_("اختر الرتبة...", "Select role...")} />
                    </SelectTrigger>
                    <SelectContent className="bg-neutral-900 border-white/10 text-white max-h-60">
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={r.id}>
                          {r.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("لون الإمبيد", "Embed Color")}</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settings.verify.embedColor}
                      onChange={(e) => updateSection("verify", "embedColor", e.target.value)}
                      className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={settings.verify.embedColor}
                      onChange={(e) => updateSection("verify", "embedColor", e.target.value)}
                      className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("عنوان لوحة التفعيل", "Embed Title")}</label>
                  <input
                    type="text"
                    value={settings.verify.embedTitle}
                    onChange={(e) => updateSection("verify", "embedTitle", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <SmartTextarea
                    label={_("وصف لوحة التفعيل", "Embed Description")}
                    value={settings.verify.embedDescription}
                    onChange={(val) => updateSection("verify", "embedDescription", val)}
                    placeholder={_("مثال: اضغط على الزر أدناه لتفعيل حسابك في السيرفر...", "e.g. Click the button below to verify your account...")}
                    rows={4}
                    placeholders={VERIFY_PLACEHOLDERS}
                    isAr={isAr}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("رابط الصورة المرفقة", "Image URL (Optional)")}</label>
                  <input
                    type="text"
                    value={settings.verify.imageUrl}
                    onChange={(e) => updateSection("verify", "imageUrl", e.target.value)}
                    placeholder="https://..."
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-sm"
                  />
                </div>

                <div className="space-y-4 border-t border-white/5 pt-4">
                  <h4 className="text-sm font-semibold text-white/80">{_("تخصيص زر التفعيل", "Verification Button")}</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-white/60">{_("نص الزر", "Button Label")}</label>
                      <input
                        type="text"
                        value={settings.verify.buttonLabel}
                        onChange={(e) => updateSection("verify", "buttonLabel", e.target.value)}
                        className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs"
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-medium text-white/60">{_("إيموجي الزر", "Button Emoji")}</label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={settings.verify.buttonEmoji}
                          onChange={(e) => updateSection("verify", "buttonEmoji", e.target.value)}
                          className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 py-2 text-white text-xs text-center font-mono"
                        />
                        <EmojiPicker
                          guildId={guildId || ""}
                          isAr={isAr}
                          onSelect={(emoji) => updateSection("verify", "buttonEmoji", emoji)}
                          triggerClassName="h-8 font-semibold text-xs border-orange-500/20 bg-orange-500/10 hover:bg-orange-500/20"
                          placeholderText={isAr ? "اختر" : "Pick"}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 animate-none">
                    <label className="text-xs font-medium text-white/60">{_("لون الزر", "Button Color")}</label>
                    <Select
                      value={settings.verify.buttonColor}
                      onValueChange={(val) => updateSection("verify", "buttonColor", val)}
                    >
                      <SelectTrigger className="w-full bg-black/20 border-white/10 text-white rounded-xl text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-neutral-900 border-white/10 text-white text-xs">
                        <SelectItem value="Primary">{_("أزرق (أساسي)", "Blue (Primary)")}</SelectItem>
                        <SelectItem value="Secondary">{_("رمادي (ثانوي)", "Grey (Secondary)")}</SelectItem>
                        <SelectItem value="Success">{_("أخضر (نجاح)", "Green (Success)")}</SelectItem>
                        <SelectItem value="Danger">{_("أحمر (خطر)", "Red (Danger)")}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2 border-t border-white/5 pt-4">
                  <label className="text-sm font-medium text-white/70">{_("رسالة النجاح المؤقتة", "Ephemeral Success Message")}</label>
                  <input
                    type="text"
                    value={settings.verify.successMessage}
                    onChange={(e) => updateSection("verify", "successMessage", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>
              </div>
            )}

            {/* ───── TAB 4: LEADERBOARD ───── */}
            {activeTab === "leaderboard" && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">{_("لوحة المتصدرين للمستويات", "Leaderboard Command Settings")}</h3>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("لون إمبيد المتصدرين", "Leaderboard Embed Color")}</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settings.leaderboard.embedColor}
                      onChange={(e) => updateSection("leaderboard", "embedColor", e.target.value)}
                      className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={settings.leaderboard.embedColor}
                      onChange={(e) => updateSection("leaderboard", "embedColor", e.target.value)}
                      className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("عنوان إمبيد المتصدرين", "Embed Title")}</label>
                  <input
                    type="text"
                    value={settings.leaderboard.embedTitle}
                    onChange={(e) => updateSection("leaderboard", "embedTitle", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>
              </div>
            )}

            {/* ───── TAB 5: MODERATION DMs ───── */}
            {activeTab === "moderation" && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">{_("رسائل الأعضاء عند العقوبات (DM)", "Moderation DM Notifications")}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {_("إرسال رسائل خاصة تلقائية للأعضاء في الخاص عند اتخاذ إجراءات إدارية ضدهم.", "DM banned, kicked, warned, or muted users automatically with custom notifications.")}
                </p>

                {/* Warning */}
                <div className="space-y-3 border-t border-white/5 pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-semibold text-white">{_("رسالة التحذير (Warn DM)", "Warning Notification")}</label>
                    <Switch
                      checked={settings.moderation.warnEnabled}
                      onCheckedChange={(val) => updateSection("moderation", "warnEnabled", val)}
                    />
                  </div>
                  {settings.moderation.warnEnabled && (
                    <SmartTextarea
                      value={settings.moderation.warnMessage}
                      onChange={(val) => updateSection("moderation", "warnMessage", val)}
                      rows={2}
                      placeholders={MODERATION_PLACEHOLDERS}
                      isAr={isAr}
                    />
                  )}
                </div>

                {/* Mute (Timeout) */}
                <div className="space-y-3 border-t border-white/5 pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-semibold text-white">{_("رسالة الكتم (Mute DM)", "Mute/Timeout Notification")}</label>
                    <Switch
                      checked={settings.moderation.muteEnabled}
                      onCheckedChange={(val) => updateSection("moderation", "muteEnabled", val)}
                    />
                  </div>
                  {settings.moderation.muteEnabled && (
                    <SmartTextarea
                      value={settings.moderation.muteMessage}
                      onChange={(val) => updateSection("moderation", "muteMessage", val)}
                      rows={2}
                      placeholders={MODERATION_PLACEHOLDERS}
                      isAr={isAr}
                    />
                  )}
                </div>

                {/* Kick */}
                <div className="space-y-3 border-t border-white/5 pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-semibold text-white">{_("رسالة الطرد (Kick DM)", "Kick Notification")}</label>
                    <Switch
                      checked={settings.moderation.kickEnabled}
                      onCheckedChange={(val) => updateSection("moderation", "kickEnabled", val)}
                    />
                  </div>
                  {settings.moderation.kickEnabled && (
                    <SmartTextarea
                      value={settings.moderation.kickMessage}
                      onChange={(val) => updateSection("moderation", "kickMessage", val)}
                      rows={2}
                      placeholders={MODERATION_PLACEHOLDERS}
                      isAr={isAr}
                    />
                  )}
                </div>

                {/* Ban */}
                <div className="space-y-3 border-t border-white/5 pt-4">
                  <div className="flex justify-between items-center">
                    <label className="text-sm font-semibold text-white">{_("رسالة البان (Ban DM)", "Ban Notification")}</label>
                    <Switch
                      checked={settings.moderation.banEnabled}
                      onCheckedChange={(val) => updateSection("moderation", "banEnabled", val)}
                    />
                  </div>
                  {settings.moderation.banEnabled && (
                    <SmartTextarea
                      value={settings.moderation.banMessage}
                      onChange={(val) => updateSection("moderation", "banMessage", val)}
                      rows={2}
                      placeholders={MODERATION_PLACEHOLDERS}
                      isAr={isAr}
                    />
                  )}
                </div>

                <div className="text-xs text-muted-foreground bg-black/25 p-3 rounded-lg leading-relaxed">
                  <strong>{_("المتغيرات المتاحة للخاص:", "Available DM placeholders:")}</strong>
                  <br />
                  <code>{"{server}"}</code> • <code>{"{reason}"}</code> • <code>{"{duration}"} (للـ Mute فقط)</code>
                </div>
              </div>
            )}

            {/* ───── TAB 6: TICKET RATINGS ───── */}
            {activeTab === "ticketClose" && (
              <div className="space-y-6">
                <h3 className="text-lg font-semibold text-white">{_("تخصيص رسالة إغلاق التذاكر والتقييم", "Ticket Closing & Feedback DM")}</h3>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("لون إمبيد الإغلاق", "Close Embed Color")}</label>
                  <div className="flex gap-2">
                    <input
                      type="color"
                      value={settings.ticketClose.embedColor}
                      onChange={(e) => updateSection("ticketClose", "embedColor", e.target.value)}
                      className="w-10 h-10 p-0 border-0 rounded-lg cursor-pointer bg-transparent"
                    />
                    <input
                      type="text"
                      value={settings.ticketClose.embedColor}
                      onChange={(e) => updateSection("ticketClose", "embedColor", e.target.value)}
                      className="flex-1 bg-black/20 border border-white/10 rounded-xl px-3 text-white text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("عنوان إمبيد الإغلاق", "Embed Title")}</label>
                  <input
                    type="text"
                    value={settings.ticketClose.embedTitle}
                    onChange={(e) => updateSection("ticketClose", "embedTitle", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <SmartTextarea
                    label={_("وصف الإمبيد ومحتوى الإحصائيات", "Embed Stats / Description")}
                    value={settings.ticketClose.embedDescription}
                    onChange={(val) => updateSection("ticketClose", "embedDescription", val)}
                    placeholder={_("مثال: تم إغلاق تذكرتك {ticket}...", "e.g. Your ticket {ticket} has been closed...")}
                    rows={4}
                    placeholders={TICKET_CLOSE_PLACEHOLDERS}
                    isAr={isAr}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">{_("سؤال التقييم / النجوم", "Rating Prompt Text")}</label>
                  <input
                    type="text"
                    value={settings.ticketClose.ratingPrompt}
                    onChange={(e) => updateSection("ticketClose", "ratingPrompt", e.target.value)}
                    className="w-full bg-black/20 border border-white/10 rounded-xl px-3 py-2.5 text-white text-sm"
                  />
                </div>

                <div className="text-xs text-muted-foreground bg-black/25 p-3 rounded-lg leading-relaxed">
                  <strong>{_("المتغيرات المتاحة:", "Available placeholders:")}</strong>
                  <br />
                  <code>{"{ticket}"}</code> • <code>{"{category}"}</code> • <code>{"{server}"}</code> • <code>{"{opened_at}"}</code> • <code>{"{closed_at}"}</code> • <code>{"{duration}"}</code> • <code>{"{claimers}"}</code>
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Live Interactive Discord Mock Preview Panel (4 Cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-white/60 px-1">
            <Eye className="w-4 h-4" />
            <span>{_("معاينة حية وتفاعلية (Discord Embed)", "Live Interactive Discord Preview")}</span>
          </div>

          {/* Discord client mockup box */}
          <div className="rounded-2xl bg-[#313338] p-5 border border-black/35 shadow-2xl font-sans text-left leading-relaxed text-sm select-none" dir="ltr">
            
            {/* Discord message line */}
            <div className="flex items-start gap-4">
              {/* Bot Avatar */}
              <div className="w-10 h-10 rounded-full flex-shrink-0 bg-primary/20 flex items-center justify-center text-white font-bold relative overflow-hidden" style={{ background: ORANGE }}>
                <span className="text-xs">DORX</span>
              </div>

              {/* Message content area */}
              <div className="flex-1 space-y-2">
                
                {/* Username header */}
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white hover:underline cursor-pointer">Dorx Bot</span>
                  <span className="bg-[#5865F2] text-[10px] text-white px-1.5 py-0.5 rounded font-bold uppercase tracking-wide">BOT</span>
                  <span className="text-xs text-[#949BA4]">Today at {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>

                {/* If text type (like plain text levelUp) */}
                {activeTab === "levelUp" && settings.levelUp.type === "text" ? (
                  <div className="text-[#DBDEE1] whitespace-pre-wrap">
                    {previewText(settings.levelUp.embedDescription, "levelUp")}
                  </div>
                ) : activeTab === "moderation" ? (
                  <div className="border-l-[4px] border-[#E8380D] bg-[#2B2D31] rounded px-4 py-3 space-y-1">
                    <span className="text-[11px] font-bold text-[#949BA4] uppercase tracking-wider">DM Notification Preview</span>
                    <div className="text-[#DBDEE1] whitespace-pre-wrap mt-2">
                      {settings.moderation[`${activeTab === "moderation" ? "warn" : "ban"}Message` as any] ? 
                        previewText((settings.moderation as any)[`${
                          activeTab === "moderation" ? "warn" : "ban"
                        }Message`] || "", "moderation") : 
                        previewText(settings.moderation.warnMessage, "moderation")
                      }
                    </div>
                  </div>
                ) : (
                  /* Embed type */
                  <div
                    className="border-l-[4px] bg-[#2B2D31] rounded-r px-4 py-3 space-y-2 transition-all"
                    style={{ borderLeftColor: getActiveEmbedColor() }}
                  >
                    {/* Title */}
                    <div className="font-bold text-white text-base">
                      {activeTab === "giveaway" && settings.giveaway.embedTitle}
                      {activeTab === "levelUp" && settings.levelUp.embedTitle}
                      {activeTab === "verify" && settings.verify.embedTitle}
                      {activeTab === "leaderboard" && settings.leaderboard.embedTitle}
                      {activeTab === "ticketClose" && settings.ticketClose.embedTitle}
                    </div>

                    {/* Image for Verify */}
                    {activeTab === "verify" && settings.verify.imageUrl && (
                      <div className="my-2 rounded overflow-hidden max-h-40 border border-white/5">
                        <img src={settings.verify.imageUrl} alt="Verify Panel banner" className="w-full h-full object-cover" onError={(e) => { (e.target as any).style.display = 'none'; }} />
                      </div>
                    )}

                    {/* Description */}
                    <div className="text-[#DBDEE1] whitespace-pre-wrap text-sm leading-relaxed">
                      {activeTab === "giveaway" && previewText(settings.giveaway.embedDescription, "giveaway")}
                      {activeTab === "levelUp" && previewText(settings.levelUp.embedDescription, "levelUp")}
                      {activeTab === "verify" && previewText(settings.verify.embedDescription, "verify")}
                      {activeTab === "leaderboard" && _("1. @Malek - 250,000 XP\n2. @User2 - 190,000 XP\n3. @User3 - 150,000 XP", "1. @Malek - 250,000 XP\n2. @User2 - 190,000 XP\n3. @User3 - 150,000 XP")}
                      {activeTab === "ticketClose" && previewText(settings.ticketClose.embedDescription, "ticketClose")}
                    </div>

                    {/* Rating subtext for ticketClose */}
                    {activeTab === "ticketClose" && settings.ticketClose.ratingPrompt && (
                      <div className="text-xs text-[#949BA4] border-t border-white/5 pt-2 mt-2 font-mono">
                        {settings.ticketClose.ratingPrompt}
                      </div>
                    )}
                  </div>
                )}

                {/* Custom Action Buttons / Components at bottom of message */}
                <div className="flex flex-wrap gap-2 pt-2 animate-none">
                  {activeTab === "giveaway" && (settings.giveaway.entryMode === "button" || settings.giveaway.entryMode === "both") && (
                    <button
                      className="px-4 py-1.5 rounded text-white font-medium text-xs flex items-center gap-1 transition-all"
                      style={{
                        backgroundColor: settings.giveaway.buttonColor === "Primary" ? "#5865F2" :
                                         settings.giveaway.buttonColor === "Secondary" ? "#4E5058" :
                                         settings.giveaway.buttonColor === "Success" ? "#248046" : "#DA373C"
                      }}
                    >
                      <span>{settings.giveaway.buttonEmoji.includes(':') ? "🎉" : settings.giveaway.buttonEmoji}</span>
                      <span>{settings.giveaway.buttonLabel}</span>
                    </button>
                  )}

                  {activeTab === "verify" && (
                    <button
                      className="px-4 py-1.5 rounded text-white font-medium text-xs flex items-center gap-1 transition-all"
                      style={{
                        backgroundColor: settings.verify.buttonColor === "Primary" ? "#5865F2" :
                                         settings.verify.buttonColor === "Secondary" ? "#4E5058" :
                                         settings.verify.buttonColor === "Success" ? "#248046" : "#DA373C"
                      }}
                    >
                      <span>{settings.verify.buttonEmoji.includes(':') ? "👤" : settings.verify.buttonEmoji}</span>
                      <span>{settings.verify.buttonLabel}</span>
                    </button>
                  )}

                  {activeTab === "ticketClose" && (
                    <div className="flex gap-1.5 bg-[#2B2D31] p-1.5 rounded-lg border border-white/5">
                      <button className="px-2 py-1 rounded bg-[#4E5058] text-white hover:bg-[#6D6F78] text-xs">⭐</button>
                      <button className="px-2 py-1 rounded bg-[#4E5058] text-white hover:bg-[#6D6F78] text-xs">⭐⭐</button>
                      <button className="px-2 py-1 rounded bg-[#4E5058] text-white hover:bg-[#6D6F78] text-xs">⭐⭐⭐</button>
                      <button className="px-2 py-1 rounded bg-[#4E5058] text-white hover:bg-[#6D6F78] text-xs">⭐⭐⭐⭐</button>
                      <button className="px-2 py-1 rounded bg-[#248046] text-white hover:bg-[#2B8C4F] text-xs">⭐⭐⭐⭐⭐</button>
                    </div>
                  )}
                </div>

                {/* Giveaway Reaction Mode Indicator */}
                {activeTab === "giveaway" && (settings.giveaway.entryMode === "reaction" || settings.giveaway.entryMode === "both") && (
                  <div className="flex gap-2 pt-2">
                    <div className="bg-[#2B2D31] border border-[#5865F2] hover:bg-[#35373C] px-3 py-1 rounded-lg flex items-center gap-1.5 cursor-pointer text-white text-xs">
                      <span>{settings.giveaway.buttonEmoji.includes(':') ? "🎉" : settings.giveaway.buttonEmoji || "🎉"}</span>
                      <span className="font-semibold text-[#5865F2]">42</span>
                    </div>
                  </div>
                )}

              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
