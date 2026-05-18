import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Trophy, Star, Mic, MessageSquare, Heart, Plus, Trash2, Bell, Users, Hash, Volume2, Zap } from "lucide-react";
import axios from "axios";

const TABS = [
  { id: "main",       label: "الرئيسية",        labelEn: "Main Settings" },
  { id: "xp",         label: "إعدادات XP",       labelEn: "XP Configuration" },
  { id: "rewards",    label: "أدوار المكافأة",   labelEn: "Reward Roles" },
  { id: "messages",   label: "رسائل الترقية",    labelEn: "Level-Up Messages" },
  { id: "exclusions", label: "الاستثناءات",       labelEn: "XP Exclusions" },
  { id: "multipliers",label: "المضاعفات",          labelEn: "Multipliers" },
];

const DEFAULT_SETTINGS = {
  enabled: false,
  xpText:     { min: 5,  max: 45, cooldown: 240 },
  xpVoice:    { min: 2,  max: 15, cooldown: 60  },
  xpReaction: { min: 1,  max: 5,  cooldown: 60  },
  notifications: {
    textChannel: "", textType: "text",
    textMessage: "مبروك [User]! وصلت للمستوى [Level]! 🎉",
    voiceChannel: "", voiceType: "text",
    voiceMessage: "[User] وصل للمستوى الصوتي [Level]! 🎙️",
    reactionChannel: "", reactionType: "text",
    reactionMessage: "[User] وصل للمستوى [Level] عن طريق التفاعلات! ❤️",
    dmEnabled: false,
    dmType: "text",
    dmMessage: "أهلاً [User]! وصلت للمستوى [Level] وحصلت على رتبة [Role]! 🏆",
  },
  rewardRoles: [] as any[],
  exclusions: { roles: [] as string[], channels: [] as string[], voiceChannels: [] as string[] },
  roleMultipliers: [] as any[],
  channelMultipliers: [] as any[],
};

function uid() { return Math.random().toString(36).slice(2, 9); }

function XpSlider({ label, icon: Icon, value, min: minVal, max: maxVal, onChange, colors, isDark }:
  { label: string; icon: any; value: { min: number; max: number; cooldown: number }; min: number; max: number; onChange: (v: any) => void; colors: any; isDark: boolean }) {
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };

  return (
    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
          <Icon className="w-4 h-4" style={{ color: "#E8380D" }} />
        </div>
        <span className="font-medium text-sm">{label}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>XP Min</label>
          <input type="number" min={0} max={value.max} value={value.min}
            onChange={e => onChange({ ...value, min: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>XP Max</label>
          <input type="number" min={value.min} max={maxVal} value={value.max}
            onChange={e => onChange({ ...value, max: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>Cooldown (s)</label>
          <input type="number" min={0} value={value.cooldown}
            onChange={e => onChange({ ...value, cooldown: +e.target.value })}
            className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
        </div>
      </div>
    </div>
  );
}

function NotifBlock({ title, icon: Icon, channelKey, typeKey, msgKey, settings, onChange, channels, colors, isDark, noChannel }:
  { title: string; icon: any; channelKey?: string; typeKey: string; msgKey: string; settings: any; onChange: (k: string, v: any) => void; channels: any[]; colors: any; isDark: boolean; noChannel?: boolean }) {
  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };

  return (
    <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
          <Icon className="w-4 h-4" style={{ color: "#E8380D" }} />
        </div>
        <span className="font-medium text-sm">{title}</span>
      </div>

      {!noChannel && channelKey && (
        <div className="space-y-1">
          <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>قناة الإشعار</label>
          <Select value={settings[channelKey] || ""} onValueChange={v => onChange(channelKey, v)}>
            <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
              <SelectValue placeholder="اختر قناة..." />
            </SelectTrigger>
            <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
              <SelectItem value="none">بدون قناة</SelectItem>
              {channels.filter(c => c.type === 0).map((c: any) => (
                <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
        {["text", "embed"].map(t => (
          <button key={t} onClick={() => onChange(typeKey, t)}
            className={`flex-1 py-2 text-xs font-medium transition-all`}
            style={{ background: settings[typeKey] === t ? "#E8380D" : "transparent", color: settings[typeKey] === t ? "white" : colors.sub }}>
            {t === "text" ? "نص" : "Container V2"}
          </button>
        ))}
      </div>

      <textarea value={settings[msgKey] || ""} onChange={e => onChange(msgKey, e.target.value)}
        placeholder="أدخل نص الرسالة..." rows={3}
        className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
        style={inputStyle} />
      <p className="text-[10px]" style={{ color: colors.sub }}>
        المتغيرات: [User] [Level] [Role] [Server]
      </p>
    </div>
  );
}

export default function Serverlevel() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const [tab, setTab] = useState("main");
  const [settings, setSettings] = useState<typeof DEFAULT_SETTINGS>({ ...DEFAULT_SETTINGS });
  const [initial, setInitial] = useState<typeof DEFAULT_SETTINGS | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [channels, setChannels] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };

  const hasChanges = initial ? JSON.stringify(settings) !== JSON.stringify(initial) : false;

  useEffect(() => {
    if (!guildId) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const headers = { Authorization: `Bearer ${session.token}` };

        const [lvlRes, chRes, roRes] = await Promise.all([
          axios.get(`/api/levels/${guildId}`, { headers }).catch(() => ({ data: null })),
          axios.get(`/api/guilds/${guildId}/channels`, { headers }).catch(() => ({ data: [] })),
          axios.get(`/api/guilds/${guildId}/roles`, { headers }).catch(() => ({ data: [] })),
        ]);

        setChannels(Array.isArray(chRes.data) ? chRes.data : []);
        setRoles(Array.isArray(roRes.data) ? roRes.data : []);

        const merged = { ...DEFAULT_SETTINGS, ...(lvlRes.data || {}) };
        merged.notifications = { ...DEFAULT_SETTINGS.notifications, ...(merged.notifications || {}) };
        merged.exclusions = { roles: [], channels: [], voiceChannels: [], ...(merged.exclusions || {}) };
        setSettings(merged);
        setInitial(JSON.parse(JSON.stringify(merged)));
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    };
    load();
  }, [guildId]);

  const handleSave = async () => {
    if (!guildId) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/levels/${guildId}`, settings, { headers: { Authorization: `Bearer ${session.token}` } });
      setInitial(JSON.parse(JSON.stringify(settings)));
      toast({ title: "✅ تم الحفظ" });
    } catch {
      toast({ variant: "destructive", title: "خطأ في الحفظ" });
    } finally {
      setIsSaving(false);
    }
  };

  const setNotif = (key: string, value: any) =>
    setSettings(s => ({ ...s, notifications: { ...s.notifications, [key]: value } }));

  const addRewardRole = () =>
    setSettings(s => ({ ...s, rewardRoles: [...s.rewardRoles, { id: uid(), roleId: "", textLevel: 0, voiceLevel: 0, removeHigher: false, dmMessage: false, showInTop: true }] }));

  const updateRewardRole = (id: string, key: string, value: any) =>
    setSettings(s => ({ ...s, rewardRoles: s.rewardRoles.map(r => r.id === id ? { ...r, [key]: value } : r) }));

  const removeRewardRole = (id: string) =>
    setSettings(s => ({ ...s, rewardRoles: s.rewardRoles.filter(r => r.id !== id) }));

  const addRoleMultiplier = () =>
    setSettings(s => ({ ...s, roleMultipliers: [...s.roleMultipliers, { id: uid(), roleId: "", multiplier: 1.5 }] }));

  const updateRoleMultiplier = (id: string, key: string, value: any) =>
    setSettings(s => ({ ...s, roleMultipliers: s.roleMultipliers.map(r => r.id === id ? { ...r, [key]: value } : r) }));

  const removeRoleMultiplier = (id: string) =>
    setSettings(s => ({ ...s, roleMultipliers: s.roleMultipliers.filter(r => r.id !== id) }));

  const addChannelMultiplier = () =>
    setSettings(s => ({ ...s, channelMultipliers: [...s.channelMultipliers, { id: uid(), channelId: "", multiplier: 1.5 }] }));

  const updateChannelMultiplier = (id: string, key: string, value: any) =>
    setSettings(s => ({ ...s, channelMultipliers: s.channelMultipliers.map(c => c.id === id ? { ...c, [key]: value } : c) }));

  const removeChannelMultiplier = (id: string) =>
    setSettings(s => ({ ...s, channelMultipliers: s.channelMultipliers.filter(c => c.id !== id) }));

  const toggleExclusion = (type: "roles" | "channels" | "voiceChannels", id: string) =>
    setSettings(s => {
      const arr = s.exclusions[type];
      return { ...s, exclusions: { ...s.exclusions, [type]: arr.includes(id) ? arr.filter(x => x !== id) : [...arr, id] } };
    });

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "#E8380D" }} />
      </div>
    );
  }

  const textChannels = channels.filter(c => c.type === 0);
  const voiceChannels = channels.filter(c => c.type === 2);
  const filteredRoles = roles.filter(r => r.name !== "@everyone");

  return (
    <div dir={isAr ? "rtl" : "ltr"} className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-6 pb-32 max-w-2xl mx-auto space-y-4">

        {/* Enable Toggle */}
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-5 rounded-2xl" style={cardStyle}>
          <div className="space-y-0.5">
            <h3 className="font-medium text-sm">تفعيل نظام المستويات</h3>
            <p className="text-xs" style={{ color: colors.sub }}>تفعيل أو تعطيل نظام XP والمستويات للسيرفر</p>
          </div>
          <Switch checked={settings.enabled} onCheckedChange={v => setSettings(s => ({ ...s, enabled: v }))}
            className="data-[state=checked]:bg-orange-500" />
        </motion.div>

        {/* Tabs */}
        <div className="flex overflow-x-auto gap-1 pb-1 scrollbar-none">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className="flex-shrink-0 px-4 py-2 rounded-xl text-xs font-medium transition-all whitespace-nowrap"
              style={{
                background: tab === t.id ? "#E8380D" : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                color: tab === t.id ? "white" : colors.sub,
              }}>
              {isAr ? t.label : t.labelEn}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="space-y-4">

            {/* ── MAIN ── */}
            {tab === "main" && (
              <>
                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className="flex items-center gap-2 mb-2">
                    <Star className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">إحصائيات سريعة</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: "أدوار مكافأة", value: settings.rewardRoles.length },
                      { label: "مستثنيات", value: settings.exclusions.roles.length + settings.exclusions.channels.length },
                      { label: "مضاعفات", value: settings.roleMultipliers.length + settings.channelMultipliers.length },
                    ].map(stat => (
                      <div key={stat.label} className="p-3 rounded-xl text-center" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#F5F5F5" }}>
                        <div className="text-xl font-bold" style={{ color: "#E8380D" }}>{stat.value}</div>
                        <div className="text-[10px]" style={{ color: colors.sub }}>{stat.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <p className="text-xs font-medium" style={{ color: colors.sub }}>معادلة المستوى</p>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    XP المطلوب للمستوى N = <span style={{ color: colors.text, fontWeight: 600 }}>5 × N² + 50 × N + 100</span>
                  </p>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    يمنح البوت XP عند إرسال رسائل، البقاء في قنوات صوتية، وإضافة تفاعلات — مع cooldown لمنع الغش.
                  </p>
                </div>
              </>
            )}

            {/* ── XP CONFIG ── */}
            {tab === "xp" && (
              <>
                <XpSlider label="رسائل النص" icon={MessageSquare} value={settings.xpText} min={0} max={200}
                  onChange={v => setSettings(s => ({ ...s, xpText: v }))} colors={colors} isDark={isDark} />
                <XpSlider label="القنوات الصوتية" icon={Mic} value={settings.xpVoice} min={0} max={100}
                  onChange={v => setSettings(s => ({ ...s, xpVoice: v }))} colors={colors} isDark={isDark} />
                <XpSlider label="التفاعلات (Reactions)" icon={Heart} value={settings.xpReaction} min={0} max={50}
                  onChange={v => setSettings(s => ({ ...s, xpReaction: v }))} colors={colors} isDark={isDark} />
                <div className="p-4 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.06)" : "rgba(232,56,13,0.04)", border: "1px solid rgba(232,56,13,0.15)" }}>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    <span style={{ color: "#E8380D", fontWeight: 600 }}>Cooldown</span> — الوقت بالثواني بين كل منح XP. يمنع الغش والرسائل المتكررة.
                  </p>
                </div>
              </>
            )}

            {/* ── REWARD ROLES ── */}
            {tab === "rewards" && (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{settings.rewardRoles.length} رتبة مكافأة مضافة</p>
                  <button onClick={addRewardRole}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-white transition-all hover:opacity-90"
                    style={{ background: "#E8380D" }}>
                    <Plus className="w-3.5 h-3.5" /> إضافة رتبة
                  </button>
                </div>

                {settings.rewardRoles.length === 0 && (
                  <div className="p-8 rounded-2xl text-center space-y-2" style={cardStyle}>
                    <Trophy className="w-8 h-8 mx-auto" style={{ color: colors.sub }} />
                    <p className="text-sm" style={{ color: colors.sub }}>لا توجد رتب مكافأة بعد</p>
                  </div>
                )}

                {settings.rewardRoles.map(rr => (
                  <div key={rr.id} className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">رتبة مكافأة</span>
                      <button onClick={() => removeRewardRole(rr.id)} className="p-1.5 rounded-lg transition-all hover:opacity-70" style={{ color: colors.sub }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>اختر الرتبة</label>
                      <Select value={rr.roleId} onValueChange={v => updateRewardRole(rr.id, "roleId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder="اختر رتبة..." />
                        </SelectTrigger>
                        <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                          {filteredRoles.map((r: any) => (
                            <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>مستوى النص</label>
                        <input type="number" min={0} value={rr.textLevel}
                          onChange={e => updateRewardRole(rr.id, "textLevel", +e.target.value)}
                          className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>مستوى الصوت</label>
                        <input type="number" min={0} value={rr.voiceLevel}
                          onChange={e => updateRewardRole(rr.id, "voiceLevel", +e.target.value)}
                          className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
                      </div>
                    </div>

                    <div className="space-y-2">
                      {[
                        { key: "removeHigher", label: "إزالة الرتب الأعلى عند الحصول عليها" },
                        { key: "dmMessage",    label: "إرسال DM عند الحصول على هذه الرتبة" },
                        { key: "showInTop",    label: "إظهار في القائمة العليا" },
                      ].map(opt => (
                        <div key={opt.key} className="flex items-center justify-between py-1">
                          <span className="text-xs" style={{ color: colors.sub }}>{opt.label}</span>
                          <Switch checked={!!rr[opt.key]} onCheckedChange={v => updateRewardRole(rr.id, opt.key, v)}
                            className="data-[state=checked]:bg-orange-500 scale-90" />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}

            {/* ── MESSAGES ── */}
            {tab === "messages" && (
              <>
                <NotifBlock title="رسالة ترقية النص" icon={MessageSquare}
                  channelKey="textChannel" typeKey="textType" msgKey="textMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                <NotifBlock title="رسالة ترقية الصوت" icon={Mic}
                  channelKey="voiceChannel" typeKey="voiceType" msgKey="voiceMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                <NotifBlock title="رسالة ترقية التفاعلات" icon={Heart}
                  channelKey="reactionChannel" typeKey="reactionType" msgKey="reactionMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                {/* DM Toggle + Block */}
                <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
                        <Bell className="w-4 h-4" style={{ color: "#E8380D" }} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">رسالة DM مباشرة</p>
                        <p className="text-xs" style={{ color: colors.sub }}>إرسال رسالة ترقية في الخاص عند الصعود</p>
                      </div>
                    </div>
                    <Switch
                      checked={!!settings.notifications.dmEnabled}
                      onCheckedChange={v => setNotif("dmEnabled", v)}
                      className="data-[state=checked]:bg-orange-500"
                      data-testid="switch-dm-enabled"
                    />
                  </div>

                  {settings.notifications.dmEnabled && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-3 pt-1"
                    >
                      <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                        {["text", "embed"].map(t => (
                          <button key={t} onClick={() => setNotif("dmType", t)}
                            className="flex-1 py-2 text-xs font-medium transition-all"
                            style={{ background: settings.notifications.dmType === t ? "#E8380D" : "transparent", color: settings.notifications.dmType === t ? "white" : colors.sub }}>
                            {t === "text" ? "نص" : "Container V2"}
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={settings.notifications.dmMessage || ""}
                        onChange={e => setNotif("dmMessage", e.target.value)}
                        placeholder="أدخل نص الرسالة..."
                        rows={3}
                        className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text }}
                        data-testid="textarea-dm-message"
                      />
                      <p className="text-[10px]" style={{ color: colors.sub }}>
                        المتغيرات: [User] [Level] [Role] [Server]
                      </p>
                    </motion.div>
                  )}
                </div>
              </>
            )}

            {/* ── EXCLUSIONS ── */}
            {tab === "exclusions" && (
              <>
                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">الرتب المستثناة</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.roles.length} محدد
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {filteredRoles.map((r: any) => {
                      const selected = settings.exclusions.roles.includes(r.id);
                      return (
                        <button key={r.id} onClick={() => toggleExclusion("roles", r.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? "#E8380D" : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
                          {r.name}
                        </button>
                      );
                    })}
                    {filteredRoles.length === 0 && <p className="text-xs" style={{ color: colors.sub }}>لا توجد رتب</p>}
                  </div>
                </div>

                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">القنوات النصية المستثناة</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.channels.length} محدد
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {textChannels.map((c: any) => {
                      const selected = settings.exclusions.channels.includes(c.id);
                      return (
                        <button key={c.id} onClick={() => toggleExclusion("channels", c.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? "#E8380D" : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
                          #{c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">القنوات الصوتية المستثناة</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.voiceChannels.length} محدد
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {voiceChannels.map((c: any) => {
                      const selected = settings.exclusions.voiceChannels.includes(c.id);
                      return (
                        <button key={c.id} onClick={() => toggleExclusion("voiceChannels", c.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? "#E8380D" : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
                          🔊 {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ── MULTIPLIERS ── */}
            {tab === "multipliers" && (
              <>
                {/* Role Multipliers */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">مضاعفات الرتب</span>
                  </div>
                  <button onClick={addRoleMultiplier}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white"
                    style={{ background: "#E8380D" }}>
                    <Plus className="w-3 h-3" /> إضافة
                  </button>
                </div>

                {settings.roleMultipliers.map(rm => (
                  <div key={rm.id} className="p-4 rounded-2xl flex items-center gap-3" style={cardStyle}>
                    <div className="flex-1">
                      <Select value={rm.roleId} onValueChange={v => updateRoleMultiplier(rm.id, "roleId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder="اختر رتبة..." />
                        </SelectTrigger>
                        <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                          {filteredRoles.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-1">
                      <input type="number" min={0.1} max={10} step={0.1} value={rm.multiplier}
                        onChange={e => updateRoleMultiplier(rm.id, "multiplier", +e.target.value)}
                        className="w-16 h-10 rounded-xl px-2 text-sm outline-none text-center" style={inputStyle} />
                      <span className="text-xs" style={{ color: colors.sub }}>×</span>
                    </div>
                    <button onClick={() => removeRoleMultiplier(rm.id)} className="p-1.5 rounded-lg" style={{ color: colors.sub }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {settings.roleMultipliers.length === 0 && (
                  <div className="p-6 rounded-2xl text-center" style={cardStyle}>
                    <p className="text-xs" style={{ color: colors.sub }}>لا توجد مضاعفات للرتب بعد</p>
                  </div>
                )}

                {/* Channel Multipliers */}
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center gap-2">
                    <Hash className="w-4 h-4" style={{ color: "#E8380D" }} />
                    <span className="font-medium text-sm">مضاعفات القنوات</span>
                  </div>
                  <button onClick={addChannelMultiplier}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white"
                    style={{ background: "#E8380D" }}>
                    <Plus className="w-3 h-3" /> إضافة
                  </button>
                </div>

                {settings.channelMultipliers.map(cm => (
                  <div key={cm.id} className="p-4 rounded-2xl flex items-center gap-3" style={cardStyle}>
                    <div className="flex-1">
                      <Select value={cm.channelId} onValueChange={v => updateChannelMultiplier(cm.id, "channelId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder="اختر قناة..." />
                        </SelectTrigger>
                        <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                          {textChannels.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center gap-1">
                      <input type="number" min={0.1} max={10} step={0.1} value={cm.multiplier}
                        onChange={e => updateChannelMultiplier(cm.id, "multiplier", +e.target.value)}
                        className="w-16 h-10 rounded-xl px-2 text-sm outline-none text-center" style={inputStyle} />
                      <span className="text-xs" style={{ color: colors.sub }}>×</span>
                    </div>
                    <button onClick={() => removeChannelMultiplier(cm.id)} className="p-1.5 rounded-lg" style={{ color: colors.sub }}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {settings.channelMultipliers.length === 0 && (
                  <div className="p-6 rounded-2xl text-center" style={cardStyle}>
                    <p className="text-xs" style={{ color: colors.sub }}>لا توجد مضاعفات للقنوات بعد</p>
                  </div>
                )}
              </>
            )}

          </motion.div>
        </AnimatePresence>
      </div>

      {/* Save Button */}
      <AnimatePresence>
        {hasChanges && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-8 left-0 right-0 flex justify-center z-50 px-4">
            <button onClick={handleSave} disabled={isSaving}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
              data-testid="button-save-level">
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
              <span className="text-sm font-semibold text-white">{isSaving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
