import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trophy, Star, Mic, MessageSquare, Heart, Plus, Trash2, Bell, Users, Hash, Volume2 } from "lucide-react";
import { api } from "@/lib/api";
import { TABS, DEFAULT_SETTINGS, uid, normalizeServerLevel, type ServerLevelConfig } from "./constants";
import { XpSlider } from "./components/XpSlider";
import { NotifBlock } from "./components/NotifBlock";
import { usePermissions } from "@/hooks/use-permissions";
import { useTranslation } from "@/hooks/use-translation";
import { useGuildConfig } from "@/hooks/useGuildConfig";
import { useGuildData } from "@/hooks/useGuildData";
import { useDirtyState } from "@/hooks/useDirtyState";
import { PageShell, PageHeader, SaveBar } from "@/components/dashboard";
import { ReadOnlyBanner } from "@/components/permission-gate";
import { BRAND_ORANGE } from "@/lib/brand";

export default function Serverlevel() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_levels");
  const { toast } = useToast();
  const { lang, _ } = useTranslation();

  const [tab, setTab] = useState("main");
  const [isSaving, setIsSaving] = useState(false);

  const {
    data: settings, setData: setSettings, initial, loading: configLoading, commit: commitConfig,
  } = useGuildConfig<ServerLevelConfig>({
    endpoint: `/levels/${guildId}`,
    defaultData: DEFAULT_SETTINGS,
    enabled: Boolean(guildId),
    normalize: normalizeServerLevel,
  });
  const { dirty: hasChanges, commit: commitDirty } = useDirtyState(settings, initial);
  const { roles, channels, loading: guildDataLoading } = useGuildData(guildId);

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };
  const selectStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", borderColor: colors.border, color: colors.text };

  const handleSave = async () => {
    if (!guildId || readOnly) return;
    setIsSaving(true);
    try {
      await api.post(`/levels/${guildId}`, settings);
      commitConfig(settings);
      commitDirty(settings);
      toast({ title: _("✅ تم الحفظ", "✅ Saved", "✅ Enregistré") });
    } catch {
      toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save Error", "Erreur d'enregistrement") });
    } finally {
      setIsSaving(false);
    }
  };
  const reset = () => { if (initial) setSettings(() => initial); };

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

  if (configLoading || guildDataLoading) return <PageShell maxWidth="2xl" loading />;

  const textChannels = channels.filter(c => Number(c.type) === 0 || Number(c.type) === 5);
  const voiceChannels = channels.filter(c => Number(c.type) === 2);
  const filteredRoles = roles.filter(r => r.name !== "@everyone");

  return (
    <PageShell maxWidth="2xl">
      <PageHeader
        icon={<Trophy className="w-5 h-5" />}
        title={_("نظام المستويات", "Level System", "Système de niveau")}
        description={_("XP، أدوار المكافأة، الرسائل والمضاعفات لسيرفرك.", "XP, reward roles, messages and multipliers for your server.", "XP, rôles de récompense, messages et multiplicateurs.")}
      />

      <div dir={lang === "ar" ? "rtl" : "ltr"} className="space-y-4">

        {readOnly && <ReadOnlyBanner />}

        {/* Enable Toggle */}
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-5 rounded-2xl" style={cardStyle}>
          <div className="space-y-0.5">
            <h3 className="font-medium text-sm">{_("تفعيل نظام المستويات", "Enable Level System", "Activer le système de niveau")}</h3>
            <p className="text-xs" style={{ color: colors.sub }}>{_("تفعيل أو تعطيل نظام XP والمستويات للسيرفر", "Enable or disable XP and level system for the server", "Activer ou désactiver le système d'XP et de niveau pour le serveur")}</p>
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
                background: tab === t.id ? BRAND_ORANGE : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                color: tab === t.id ? "white" : colors.sub,
              }}>
              {lang === "ar" ? t.label : (lang === "fr" && t.id === "main" ? "Principal" : lang === "fr" && t.id === "xp" ? "Configuration XP" : lang === "fr" && t.id === "rewards" ? "Rôles" : lang === "fr" && t.id === "messages" ? "Messages" : lang === "fr" && t.id === "exclusions" ? "Exclusions" : lang === "fr" && t.id === "multipliers" ? "Multiplicateurs" : t.labelEn)}
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="space-y-4">

            {/* ── MAIN ── */}
            {tab === "main" && (
              <>
                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className={`flex items-center gap-2 mb-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Star className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("إحصائيات سريعة", "Quick Stats", "Statistiques rapides")}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { label: _("أدوار مكافأة", "Reward Roles", "Rôles de récompense"), value: settings.rewardRoles.length },
                      { label: _("مستثنيات", "Exclusions", "Exclusions"), value: settings.exclusions.roles.length + settings.exclusions.channels.length },
                      { label: _("مضاعفات", "Multipliers", "Multiplicateurs"), value: settings.roleMultipliers.length + settings.channelMultipliers.length },
                    ].map(stat => (
                      <div key={stat.label} className="p-3 rounded-xl text-center" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#F5F5F5" }}>
                        <div className="text-xl font-bold" style={{ color: BRAND_ORANGE }}>{stat.value}</div>
                        <div className="text-[10px]" style={{ color: colors.sub }}>{stat.label}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <p className="text-xs font-medium" style={{ color: colors.sub }}>{_("معادلة المستوى", "Level Formula", "Formule de niveau")}</p>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {_("XP المطلوب للمستوى N = ", "XP Required for Level N = ", "XP requis pour le niveau N = ")} <span style={{ color: colors.text, fontWeight: 600 }}>5 × N² + 50 × N + 100</span>
                  </p>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    {_("يمنح البوت XP عند إرسال رسائل، البقاء في قنوات صوتية، وإضافة تفاعلات — مع cooldown لمنع الغش.", "The bot awards XP for sending messages, staying in voice channels, and adding reactions — with a cooldown to prevent abuse.", "Le bot attribue de l'XP pour l'envoi de messages, la présence dans les salons vocaux et l'ajout de réactions — avec un cooldown pour éviter les abus.")}
                  </p>
                </div>
              </>
            )}

            {/* ── XP CONFIG ── */}
            {tab === "xp" && (
              <>
                <XpSlider label={_("رسائل النص", "Text Messages", "Messages textuels")} icon={MessageSquare} value={settings.xpText} min={0} max={200}
                  onChange={v => setSettings(s => ({ ...s, xpText: v }))} colors={colors} isDark={isDark} />
                <XpSlider label={_("القنوات الصوتية", "Voice Channels", "Salons vocaux")} icon={Mic} value={settings.xpVoice} min={0} max={100}
                  onChange={v => setSettings(s => ({ ...s, xpVoice: v }))} colors={colors} isDark={isDark} />
                <XpSlider label={_("التفاعلات (Reactions)", "Reactions", "Réactions")} icon={Heart} value={settings.xpReaction} min={0} max={50}
                  onChange={v => setSettings(s => ({ ...s, xpReaction: v }))} colors={colors} isDark={isDark} />
                <div className="p-4 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.06)" : "rgba(232,56,13,0.04)", border: "1px solid rgba(232,56,13,0.15)" }}>
                  <p className="text-xs" style={{ color: colors.sub }}>
                    <span style={{ color: BRAND_ORANGE, fontWeight: 600 }}>Cooldown</span> — {_("الوقت بالثواني بين كل منح XP. يمنع الغش والرسائل المتكررة.", "The time in seconds between each XP award. Prevents abuse and spamming.", "Le temps en secondes entre chaque attribution d'XP. Évite les abus et le spam.")}
                  </p>
                </div>
              </>
            )}

            {/* ── REWARD ROLES ── */}
            {tab === "rewards" && (
              <>
                <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <p className="text-sm font-medium">{settings.rewardRoles.length} {_("رتبة مكافأة مضافة", "reward roles added", "rôles de récompense ajoutés")}</p>
                  <button onClick={addRewardRole}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-white transition-all hover:opacity-90"
                    style={{ background: BRAND_ORANGE }}>
                    <Plus className="w-3.5 h-3.5" /> {_("إضافة رتبة", "Add Role", "Ajouter un rôle")}
                  </button>
                </div>

                {settings.rewardRoles.length === 0 && (
                  <div className="p-8 rounded-2xl text-center space-y-2" style={cardStyle}>
                    <Trophy className="w-8 h-8 mx-auto" style={{ color: colors.sub }} />
                    <p className="text-sm" style={{ color: colors.sub }}>{_("لا توجد رتب مكافأة بعد", "No reward roles yet", "Aucun rôle de récompense pour le moment")}</p>
                  </div>
                )}

                {settings.rewardRoles.map(rr => (
                  <div key={rr.id} className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                      <span className="text-sm font-medium">{_("رتبة مكافأة", "Reward Role", "Rôle de récompense")}</span>
                      <button onClick={() => removeRewardRole(rr.id)} className="p-1.5 rounded-lg transition-all hover:opacity-70" style={{ color: colors.sub }}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{_("اختر الرتبة", "Select Role", "Sélectionner le rôle")}</label>
                      <Select value={rr.roleId} onValueChange={v => updateRewardRole(rr.id, "roleId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder={_("اختر رتبة...", "Select role...", "Sélectionner un rôle...")} />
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
                        <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{_("مستوى النص", "Text Level", "Niveau de texte")}</label>
                        <input type="number" min={0} value={rr.textLevel}
                          onChange={e => updateRewardRole(rr.id, "textLevel", +e.target.value)}
                          className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] uppercase tracking-widest" style={{ color: colors.sub }}>{_("مستوى الصوت", "Voice Level", "Niveau de voix")}</label>
                        <input type="number" min={0} value={rr.voiceLevel}
                          onChange={e => updateRewardRole(rr.id, "voiceLevel", +e.target.value)}
                          className="w-full h-10 rounded-xl px-3 text-sm outline-none text-center" style={inputStyle} />
                      </div>
                    </div>

                    <div className="space-y-2">
                      {[
                        { key: "removeHigher", label: _("إزالة الرتب الأعلى عند الحصول عليها", "Remove higher roles when claimed", "Supprimer les rôles supérieurs une fois obtenus") },
                        { key: "dmMessage",    label: _("إرسال DM عند الحصول على هذه الرتبة", "Send DM when claiming this role", "Envoyer un message privé lors de l'obtention de ce rôle") },
                        { key: "showInTop",    label: _("إظهار في القائمة العليا", "Show in leaderboard", "Afficher dans le classement") },
                      ].map(opt => (
                        <div key={opt.key} className={`flex items-center justify-between py-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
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
                <NotifBlock title={_("رسالة ترقية النص", "Text Level-Up Message", "Message de niveau supérieur de texte")} icon={MessageSquare}
                  channelKey="textChannel" typeKey="textType" msgKey="textMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                <NotifBlock title={_("رسالة ترقية الصوت", "Voice Level-Up Message", "Message de niveau supérieur vocal")} icon={Mic}
                  channelKey="voiceChannel" typeKey="voiceType" msgKey="voiceMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                <NotifBlock title={_("رسالة ترقية التفاعلات", "Reaction Level-Up Message", "Message de niveau supérieur de réaction")} icon={Heart}
                  channelKey="reactionChannel" typeKey="reactionType" msgKey="reactionMessage"
                  settings={settings.notifications} onChange={setNotif} channels={channels} colors={colors} isDark={isDark} />
                {/* DM Toggle + Block */}
                <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                  <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <div className={`flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse text-right" : ""}`}>
                      <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
                        <Bell className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{_("رسالة DM مباشرة", "Direct DM Message", "Message privé direct")}</p>
                        <p className="text-xs" style={{ color: colors.sub }}>{_("إرسال رسالة ترقية في الخاص عند الصعود", "Send level-up message in DM when leveling up", "Envoyer un message de niveau supérieur en MP lors d'une montée de niveau")}</p>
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
                            style={{ background: settings.notifications.dmType === t ? BRAND_ORANGE : "transparent", color: settings.notifications.dmType === t ? "white" : colors.sub }}>
                            {t === "text" ? _("نص", "Text", "Texte") : "Container V2"}
                          </button>
                        ))}
                      </div>
                      <textarea
                        value={settings.notifications.dmMessage || ""}
                        onChange={e => setNotif("dmMessage", e.target.value)}
                        placeholder={_("أدخل نص الرسالة...", "Enter message text...", "Entrez le texte du message...")}
                        rows={3}
                        className={`w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none ${lang === "ar" ? "text-right" : "text-left"}`}
                        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text }}
                        data-testid="textarea-dm-message"
                      />
                      <p className="text-[10px]" style={{ color: colors.sub }}>
                        {_("المتغيرات: [User] [Level] [Role] [Server]", "Variables: [User] [Level] [Role] [Server]", "Variables: [User] [Level] [Role] [Server]")}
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
                  <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Users className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("الرتب المستثناة", "Excluded Roles", "Rôles exclus")}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.roles.length} {_("محدد", "selected", "sélectionné")}
                    </span>
                  </div>
                  <div className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    {filteredRoles.map((r: any) => {
                      const selected = settings.exclusions.roles.includes(r.id);
                      return (
                        <button key={r.id} onClick={() => toggleExclusion("roles", r.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? BRAND_ORANGE : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
                          {r.name}
                        </button>
                      );
                    })}
                    {filteredRoles.length === 0 && <p className="text-xs" style={{ color: colors.sub }}>{_("لا توجد رتب", "No roles", "Aucun rôle")}</p>}
                  </div>
                </div>

                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Hash className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("القنوات النصية المستثناة", "Excluded Text Channels", "Salons textuels exclus")}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.channels.length} {_("محدد", "selected", "sélectionné")}
                    </span>
                  </div>
                  <div className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    {textChannels.map((c: any) => {
                      const selected = settings.exclusions.channels.includes(c.id);
                      return (
                        <button key={c.id} onClick={() => toggleExclusion("channels", c.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? BRAND_ORANGE : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
                          #{c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                  <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Volume2 className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("القنوات الصوتية المستثناة", "Excluded Voice Channels", "Salons vocaux exclus")}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", color: colors.sub }}>
                      {settings.exclusions.voiceChannels.length} {_("محدد", "selected", "sélectionné")}
                    </span>
                  </div>
                  <div className={`flex flex-wrap gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    {voiceChannels.map((c: any) => {
                      const selected = settings.exclusions.voiceChannels.includes(c.id);
                      return (
                        <button key={c.id} onClick={() => toggleExclusion("voiceChannels", c.id)}
                          className="px-3 py-1.5 rounded-xl text-xs font-medium transition-all"
                          style={{ background: selected ? BRAND_ORANGE : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"), color: selected ? "white" : colors.sub }}>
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
                <div className={`flex items-center justify-between ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Users className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("مضاعفات الرتب", "Role Multipliers", "Multiplicateurs de rôle")}</span>
                  </div>
                  <button onClick={addRoleMultiplier}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white"
                    style={{ background: BRAND_ORANGE }}>
                    <Plus className="w-3 h-3" /> {_("إضافة", "Add", "Ajouter")}
                  </button>
                </div>

                {settings.roleMultipliers.map(rm => (
                  <div key={rm.id} className={`p-4 rounded-2xl flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`} style={cardStyle}>
                    <div className="flex-1">
                      <Select value={rm.roleId} onValueChange={v => updateRoleMultiplier(rm.id, "roleId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder={_("اختر رتبة...", "Select role...", "Sélectionner un rôle...")} />
                        </SelectTrigger>
                        <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                          {filteredRoles.map((r: any) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className={`flex items-center gap-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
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
                    <p className="text-xs" style={{ color: colors.sub }}>{_("لا توجد مضاعفات للرتب بعد", "No role multipliers yet", "Aucun multiplicateur de rôle pour le moment")}</p>
                  </div>
                )}

                {/* Channel Multipliers */}
                <div className={`flex items-center justify-between mt-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                  <div className={`flex items-center gap-2 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
                    <Hash className="w-4 h-4" style={{ color: BRAND_ORANGE }} />
                    <span className="font-medium text-sm">{_("مضاعفات القنوات", "Channel Multipliers", "Multiplicateurs de salon")}</span>
                  </div>
                  <button onClick={addChannelMultiplier}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-white"
                    style={{ background: BRAND_ORANGE }}>
                    <Plus className="w-3 h-3" /> {_("إضافة", "Add", "Ajouter")}
                  </button>
                </div>

                {settings.channelMultipliers.map(cm => (
                  <div key={cm.id} className={`p-4 rounded-2xl flex items-center gap-3 ${lang === "ar" ? "flex-row-reverse" : ""}`} style={cardStyle}>
                    <div className="flex-1">
                      <Select value={cm.channelId} onValueChange={v => updateChannelMultiplier(cm.id, "channelId", v)}>
                        <SelectTrigger className="h-10 rounded-xl text-sm" style={selectStyle}>
                          <SelectValue placeholder={_("اختر قناة...", "Select channel...", "Sélectionner un salon...")} />
                        </SelectTrigger>
                        <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                          {textChannels.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className={`flex items-center gap-1 ${lang === "ar" ? "flex-row-reverse" : ""}`}>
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
                    <p className="text-xs" style={{ color: colors.sub }}>{_("لا توجد مضاعفات للقنوات بعد", "No channel multipliers yet", "Aucun multiplicateur de salon pour le moment")}</p>
                  </div>
                )}
              </>
            )}

          </motion.div>
        </AnimatePresence>
      </div>

      {!readOnly && <SaveBar dirty={hasChanges} saving={isSaving} onSave={handleSave} onReset={reset} />}
    </PageShell>
  );
}
