import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2, MessageSquare, Image as ImageIcon, UserPlus,
  LogOut, Bell, Hash, Clock, Zap, Smile, Plus, X, Sparkles, Type
} from "lucide-react";
import axios from "axios";
import { SkeletonConfig, doneLoading } from "@/components/ui/skeleton";
import Picker from "@emoji-mart/react";
import emojiData from "@emoji-mart/data";
import { O, RED, BP, type WS, DEF } from "./constants";
import ImagePreview from "./components/ImagePreview";
import { Card, Inp, TA, TT, Vars, EP, CP } from "./components/UI";
import { usePermissions } from "@/hooks/use-permissions";
import { ReadOnlyBanner } from "@/components/permission-gate";

export default function Welcomesettings() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { canManage } = usePermissions(guildId);
  const readOnly = !canManage("manage_welcome");
  const { toast } = useToast();

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const isAr = lang === "ar";
  const _ = (ar: string, en: string, fr?: string) => {
    if (lang === "ar") return ar;
    if (lang === "fr") return fr || en;
    return en;
  };

  const [s, setS] = useState<WS>({ ...DEF });
  const [init, setInit] = useState<WS | null>(null);
  const [ch, setCh] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showPicker, setShowPicker] = useState(false);
  const bgUrl = s.image.backgroundPath
    ? (s.image.backgroundPath.startsWith("http") || s.image.backgroundPath.startsWith("data:") || s.image.backgroundPath.startsWith("/uploads/")
      ? s.image.backgroundPath
      : `/api/welcome/bg-image/${guildId}`)
    : "";
  const [section, setSection] = useState<"welcome" | "image" | "goodbye" | "greet" | "boost">("welcome");

  const SECTIONS = [
    { id: "welcome", icon: UserPlus, label: _("الترحيب", "Welcome", "Bienvenue"), on: s.welcomeMsg.enabled },
    { id: "image", icon: ImageIcon, label: _("الصورة", "Image", "Image"), on: s.image.enabled },
    { id: "goodbye", icon: LogOut, label: _("المغادرة", "Goodbye", "Au revoir"), on: s.goodbyeMsg.enabled },
    { id: "greet", icon: Bell, label: _("Greet", "Greet", "Greet"), on: s.greet.enabled },
    { id: "boost", icon: Zap, label: _("Boost", "Boost", "Boost"), on: s.boostMsg.enabled },
  ] as const;

  const ibg = isDark ? "rgba(0,0,0,0.2)" : "#F3F4F6";
  const changed = init ? JSON.stringify(s) !== JSON.stringify(init) : false;

  useEffect(() => {
    if (!guildId) return;
    (async () => {
      const loadStart = Date.now();
      setLoading(true);
      try {
        const ss = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const hd = { Authorization: `Bearer ${ss.token}` };
        const [chRes, wRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/channels`, { headers: hd }).catch(() => ({ data: [] })),
          axios.get(`/api/welcome/${guildId}`, { headers: hd }).catch(() => ({ data: null })),
        ]);
        setCh(Array.isArray(chRes.data) ? chRes.data : []);
        if (wRes.data) {
          const m: WS = {
            ...DEF,
            ...wRes.data,
            welcomeMsg: {
              ...DEF.welcomeMsg,
              channelId: wRes.data.welcomeMsg?.channelId || wRes.data.channelId || "",
              ...(wRes.data.welcomeMsg || {}),
            },
            goodbyeMsg: {
              ...DEF.goodbyeMsg,
              channelId: wRes.data.goodbyeMsg?.channelId || wRes.data.channelId || "",
              ...(wRes.data.goodbyeMsg || {}),
            },
            boostMsg: { ...DEF.boostMsg, ...(wRes.data.boostMsg || {}) },
            greet: { ...DEF.greet, ...(wRes.data.greet || {}) },
            image: { ...DEF.image, ...(wRes.data.image || {}) },
          };
          setS(m);
          setInit(JSON.parse(JSON.stringify(m)));
        } else {
          const d = JSON.parse(JSON.stringify(DEF));
          setS(d);
          setInit(d);
        }
      } catch (e) {
        console.error(e);
      } finally {
        doneLoading(setLoading, loadStart);
      }
    })();
  }, [guildId]);

  const save = async (ov?: WS, silent = false) => {
    if (!guildId) return;
    const ss = ov || s;
    setSaving(true);
    try {
      const ses = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(
        "/api/welcome/update",
        { guildId, settings: ss },
        { headers: { Authorization: `Bearer ${ses.token}` } }
      );
      setInit(JSON.parse(JSON.stringify(ss)));
      if (!silent) toast({ title: "✅ " + _("تم الحفظ بنجاح", "Saved successfully") });
    } catch {
      if (!silent) toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed") });
    } finally {
      setSaving(false);
    }
  };

  const copyVar = (v: string) => {
    navigator.clipboard.writeText(v);
    toast({ title: _(`تم نسخ المتغير ${v}`, `Copied variable ${v}`) });
  };

  const tCh = ch.filter((c: any) => c.type === 0 || c.type === 5);

  if (loading) {
    return (
      <div className="p-6 max-w-4xl mx-auto animate-smooth" style={{ background: colors.bg }}>
        <SkeletonConfig />
      </div>
    );
  }

  if (!guildId) {
    return (
      <div className="min-h-screen flex items-center justify-center animate-smooth" style={{ background: colors.bg }}>
        <div className="text-center space-y-3">
          <div className="p-4 rounded-2xl inline-block" style={{ background: `${O}08` }}>
            <MessageSquare className="w-8 h-8" style={{ color: O, opacity: 0.5 }} />
          </div>
          <p className="text-sm font-medium" style={{ color: colors.sub }}>
            {_("اختر سيرفراً من القائمة للبدء", "Select a server from the list to start")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-smooth" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <div className="flex-1 overflow-auto">
        <div className="p-4 md:p-6 pb-36 max-w-3xl mx-auto space-y-6">
          {readOnly && <ReadOnlyBanner lang={lang} />}

          {/* Master toggle */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="relative flex items-center justify-between p-5 rounded-2xl overflow-hidden"
            style={{
              background: colors.card,
              border: `1px solid ${s.enabled ? O + "30" : colors.border}`,
              boxShadow: s.enabled
                ? `0 4px 20px ${O}08, inset 0 2px 0 0 ${O}`
                : "0 1px 3px rgba(0,0,0,0.04)",
            }}
          >
            <div className="space-y-0.5 text-right">
              <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                <Sparkles className="w-4 h-4 animate-smooth" style={{ color: O }} />
                <h3 className="font-semibold text-sm">{_("تفعيل نظام الترحيب والمغادرة", "Enable Welcome System")}</h3>
              </div>
              <p className="text-xs" style={{ color: colors.sub }}>
                {_("تشغيل أو إيقاف نظام الترحيب بالكامل في السيرفر", "Turn the entire welcome system on or off")}
              </p>
            </div>
            <div className="relative">
              <Switch
                checked={s.enabled}
                onCheckedChange={v => setS(p => ({ ...p, enabled: v }))}
                className="data-[state=checked]:bg-orange-500"
              />
              {s.enabled && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className={`absolute -top-1 w-2 h-2 rounded-full ${isAr ? "-left-1" : "-right-1"}`}
                  style={{ background: O }}
                />
              )}
            </div>
          </motion.div>

          {s.enabled && (
            <div className="space-y-6">
              {/* Section tabs */}
              <div className={`flex gap-1 overflow-x-auto no-scrollbar pb-1 ${isAr ? "flex-row-reverse" : ""}`}>
                {SECTIONS.map(sec => {
                  const Icon = sec.icon;
                  const active = section === sec.id;
                  return (
                    <button
                      key={sec.id}
                      onClick={() => setSection(sec.id as typeof section)}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all active:scale-95"
                      style={{
                        background: active ? O : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                        color: active ? "white" : colors.sub,
                      }}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {sec.label}
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: sec.on ? (active ? "white" : "#22c55e") : "transparent", opacity: sec.on ? 1 : 0 }}
                      />
                    </button>
                  );
                })}
              </div>

              {section === "welcome" && (
              <>
              {/* Welcome Message Card */}
              <ConfigCard
                icon={UserPlus}
                title={_("رسالة دخول الأعضاء", "Welcome Message")}
                description={_("إرسال رسالة نصية أو بطاقة مضمنة عند دخول عضو جديد", "Send a text or embed message when a new member joins")}
                enabled={s.welcomeMsg.enabled}
                onEnabledChange={v => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, enabled: v } }))}
                isAr={isAr}
                colors={colors}
              >
                <div className="space-y-4">
                  {/* Welcome Channel Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5" style={{ color: O }} />
                      {_("قناة الترحيب", "Welcome Channel")}
                    </label>
                    <Select
                      value={s.welcomeMsg.channelId || ""}
                      onValueChange={v => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, channelId: v } }))}
                    >
                      <SelectTrigger
                        className="h-10 rounded-xl text-sm transition-all focus:ring-2 focus:ring-orange-500/20"
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        <SelectValue placeholder={_("اختر قناة الترحيب...", "Select Welcome Channel...")} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                        {tCh.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>
                            #{c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <TT
                    value={s.welcomeMsg.type}
                    onChange={t2 => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, type: t2 } }))}
                    color={O}
                  />
                  {s.welcomeMsg.type === "text" ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{_("نص الرسالة", "Message Text")}</label>
                      <TA
                        value={s.welcomeMsg.content}
                        onChange={(e: any) => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, content: e.target.value } }))}
                        rows={3}
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                        placeholder="{user} {server} {tag} {count}"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-[1fr_auto] gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("العنوان", "Title")}</label>
                          <Inp
                            value={s.welcomeMsg.embedTitle}
                            onChange={(e: any) => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, embedTitle: e.target.value } }))}
                            style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                            placeholder={_("مرحباً بك! 👋", "Welcome! 👋")}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("اللون", "Color")}</label>
                          <CP value={s.welcomeMsg.embedColor} onChange={v => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, embedColor: v } }))} />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">{_("الوصف", "Description")}</label>
                        <TA
                          value={s.welcomeMsg.embedDescription}
                          onChange={(e: any) => setS(p => ({ ...p, welcomeMsg: { ...p.welcomeMsg, embedDescription: e.target.value } }))}
                          rows={3}
                          style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                          placeholder="{user} {server} {tag} {count}"
                        />
                      </div>
                      <EP
                        color={s.welcomeMsg.embedColor}
                        title={s.welcomeMsg.embedTitle}
                        description={s.welcomeMsg.embedDescription}
                        isDark={isDark}
                        isAr={isAr}
                      />
                    </div>
                  )}
                  <Vars isAr={isAr} onSelect={copyVar} />
                </div>
              </ConfigCard>
              </>
              )}

              {section === "image" && (
              <>
              {/* Welcome Image Card */}
              <ConfigCard
                icon={ImageIcon}
                title={_("صورة الترحيب المخصصة", "Welcome Image Card")}
                description={_("تصميم بطاقة ترحيب مرئية للزوار الجدد", "Design a custom visual welcome card for new members")}
                enabled={s.image.enabled}
                onEnabledChange={v => setS(p => ({ ...p, image: { ...p.image, enabled: v } }))}
                isAr={isAr}
                colors={colors}
              >
                <div className="space-y-4">
                  <ImagePreview
                    img={s.image}
                    onChange={v => setS(p => ({ ...p, image: v }))}
                    bgPreviewUrl={bgUrl}
                    isDark={isDark}
                    colors={colors}
                    lang={lang}
                  />
                </div>
              </ConfigCard>
              </>
              )}

              {section === "goodbye" && (
              <>
              {/* Goodbye Message Card */}
              <ConfigCard
                icon={LogOut}
                title={_("رسالة مغادرة الأعضاء", "Goodbye Message")}
                description={_("إرسال رسالة عند خروج عضو من السيرفر", "Send a message when a member leaves the server")}
                enabled={s.goodbyeMsg.enabled}
                onEnabledChange={v => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, enabled: v } }))}
                isAr={isAr}
                colors={colors}
              >
                <div className="space-y-4">
                  {/* Goodbye Channel Selector */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5" style={{ color: RED }} />
                      {_("قناة الوداع", "Goodbye Channel")}
                    </label>
                    <Select
                      value={s.goodbyeMsg.channelId || ""}
                      onValueChange={v => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, channelId: v } }))}
                    >
                      <SelectTrigger
                        className="h-10 rounded-xl text-sm transition-all focus:ring-2 focus:ring-orange-500/20"
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        <SelectValue placeholder={_("اختر قناة الوداع...", "Select Goodbye Channel...")} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                        {tCh.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>
                            #{c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <TT
                    value={s.goodbyeMsg.type}
                    onChange={t2 => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, type: t2 } }))}
                    color={RED}
                  />
                  {s.goodbyeMsg.type === "text" ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{_("نص الرسالة", "Message Text")}</label>
                      <TA
                        value={s.goodbyeMsg.content}
                        onChange={(e: any) => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, content: e.target.value } }))}
                        rows={3}
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                        placeholder="{user} {server} {tag} {count}"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-[1fr_auto] gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("العنوان", "Title")}</label>
                          <Inp
                            value={s.goodbyeMsg.embedTitle}
                            onChange={(e: any) => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, embedTitle: e.target.value } }))}
                            style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                            placeholder={_("وداعاً! 👋", "Goodbye! 👋")}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("اللون", "Color")}</label>
                          <CP value={s.goodbyeMsg.embedColor} onChange={v => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, embedColor: v } }))} />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">{_("الوصف", "Description")}</label>
                        <TA
                          value={s.goodbyeMsg.embedDescription}
                          onChange={(e: any) => setS(p => ({ ...p, goodbyeMsg: { ...p.goodbyeMsg, embedDescription: e.target.value } }))}
                          rows={3}
                          style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                          placeholder="{user} {server} {tag} {count}"
                        />
                      </div>
                      <EP
                        color={s.goodbyeMsg.embedColor}
                        title={s.goodbyeMsg.embedTitle}
                        description={s.goodbyeMsg.embedDescription}
                        isDark={isDark}
                        isAr={isAr}
                      />
                    </div>
                  )}
                  <Vars isAr={isAr} onSelect={copyVar} />
                </div>
              </ConfigCard>
              </>
              )}

              {section === "greet" && (
              <>
              {/* Greet System Card */}
              <ConfigCard
                icon={Bell}
                title={_("نظام Greet للترحيب المؤقت", "Temporary Greet System")}
                description={_("إرسال رسالة ترحيبية مؤقتة تُحذف تلقائياً بعد ثوانٍ لمنع الفوضى", "Send a temporary welcome message that auto-deletes")}
                enabled={s.greet.enabled}
                onEnabledChange={v => setS(p => ({ ...p, greet: { ...p.greet, enabled: v } }))}
                isAr={isAr}
                colors={colors}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5" style={{ color: O }} />{_("قناة الترحيب المؤقت", "Greet Channel")}
                    </label>
                    <Select value={s.greet.channelId || ""} onValueChange={v => setS(p => ({ ...p, greet: { ...p.greet, channelId: v } }))}>
                      <SelectTrigger
                        className="h-10 rounded-xl text-sm"
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        <SelectValue placeholder={_("اختر القناة...", "Select channel...")} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                        {tCh.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>
                            #{c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground">{_("رسالة الترحيب المؤقتة", "Greet Message")}</label>
                    <TA
                      value={s.greet.message}
                      onChange={(e: any) => setS(p => ({ ...p, greet: { ...p.greet, message: e.target.value } }))}
                      rows={2}
                      style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                      placeholder={_("أهلاً {user} في {server}!", "Welcome {user} to {server}!")}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" style={{ color: O }} />
                      {_(`مدة البقاء قبل الحذف التلقائي — ${s.greet.duration} ثانية`, `Auto-delete after — ${s.greet.duration}s`)}
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={300}
                      step={5}
                      value={s.greet.duration}
                      onChange={e => setS(p => ({ ...p, greet: { ...p.greet, duration: +e.target.value } }))}
                      className="w-full h-1.5 rounded-full cursor-pointer accent-orange-500"
                    />
                  </div>
                </div>
              </ConfigCard>
              </>
              )}

              {section === "boost" && (
              <>
              {/* Boost Thank-You Card */}
              <ConfigCard
                icon={Zap}
                title={_("شكر داعمي السيرفر Boost", "Server Boost Thank-You")}
                description={_("إرسال رسالة شكر وإضافة رياكشنات تلقائية عند ترقية السيرفر", "Send a thank-you message and add reactions when someone boosts")}
                enabled={s.boostMsg.enabled}
                onEnabledChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, enabled: v } }))}
                isAr={isAr}
                colors={colors}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Hash className="w-3.5 h-3.5" style={{ color: BP }} />
                      {_("قناة شكر الداعم", "Boost Thank-You Channel")}
                    </label>
                    <Select
                      value={s.boostMsg.channelId || ""}
                      onValueChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, channelId: v } }))}
                    >
                      <SelectTrigger
                        className="h-11 rounded-xl text-sm"
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                      >
                        <SelectValue placeholder={_("اختر القناة...", "Select channel...")} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                        {tCh.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>
                            #{c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <TT
                    value={s.boostMsg.type}
                    onChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, type: v } }))}
                    color={BP}
                  />
                  {s.boostMsg.type === "text" ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{_("نص الرسالة", "Message Text")}</label>
                      <TA
                        value={s.boostMsg.content}
                        onChange={(e: any) => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, content: e.target.value } }))}
                        rows={3}
                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                        placeholder="{user} {server} {tag} {count}"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-[1fr_auto] gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("العنوان", "Title")}</label>
                          <Inp
                            value={s.boostMsg.embedTitle}
                            onChange={(e: any) => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedTitle: e.target.value } }))}
                            style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                            placeholder={_("شكراً على الـ Boost! 🚀", "Thanks for the Boost! 🚀")}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("اللون", "Color")}</label>
                          <CP value={s.boostMsg.embedColor} onChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedColor: v } }))} />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-muted-foreground">{_("الوصف", "Description")}</label>
                        <TA
                          value={s.boostMsg.embedDescription}
                          onChange={(e: any) => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedDescription: e.target.value } }))}
                          rows={3}
                          style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                          placeholder="{user} {server} {tag} {count}"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("صورة Thumbnail", "Thumbnail URL")}</label>
                          <Inp
                            value={s.boostMsg.embedThumbnail}
                            onChange={(e: any) => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedThumbnail: e.target.value } }))}
                            style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                            placeholder="https://..."
                            dir="ltr"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-muted-foreground">{_("نص Footer", "Footer Text")}</label>
                          <Inp
                            value={s.boostMsg.embedFooter}
                            onChange={(e: any) => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedFooter: e.target.value } }))}
                            style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                            placeholder={_("شكراً لدعمك!", "Thanks for your support!")}
                          />
                        </div>
                      </div>
                      <EP
                        color={s.boostMsg.embedColor}
                        title={s.boostMsg.embedTitle}
                        description={s.boostMsg.embedDescription}
                        thumbnail={s.boostMsg.embedThumbnail}
                        footer={s.boostMsg.embedFooter}
                        isDark={isDark}
                        isAr={isAr}
                      />
                    </div>
                  )}

                  <Vars isAr={isAr} onSelect={copyVar} />

                  <div className="space-y-3 pt-2">
                    <label className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                      <Smile className="w-3.5 h-3.5" style={{ color: BP }} />
                      {_("ريـاكشنات الرسالة التلقائية", "Message Reactions")}
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {s.boostMsg.reactions.map((emoji, idx) => (
                        <motion.div
                          key={idx}
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          className={`flex items-center gap-1 py-1.5 rounded-full text-lg ${isAr ? "pr-3 pl-1.5" : "pl-3 pr-1.5"}`}
                          style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}` }}
                        >
                          <span>{emoji}</span>
                          <button
                            type="button"
                            onClick={() => {
                              const r = s.boostMsg.reactions.filter((_, i) => i !== idx);
                              setS(p => ({ ...p, boostMsg: { ...p.boostMsg, reactions: r } }));
                            }}
                            className="text-red-400 hover:text-red-500 transition-colors p-0.5 rounded-full hover:bg-red-500/10"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </motion.div>
                      ))}
                      {s.boostMsg.reactions.length < 10 && (
                        <button
                          type="button"
                          onClick={() => setShowPicker(true)}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:opacity-80 active:scale-95 border"
                          style={{ background: `${BP}12`, color: BP, border: `1px dashed ${BP}50` }}
                        >
                          <Plus className="w-3 h-3" />
                          {_("أضف إيموجي", "Add Emoji")}
                        </button>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      {_("سيقوم البوت بإضافة هذه الإيموجيات كـ Reaction تلقائي على الرسالة (حتى 10)", "The bot will add these emojis as automatic reactions (up to 10)")}
                    </p>
                  </div>
                </div>
               </ConfigCard>
              </>
            )}
          </div>
        )}
      </div>
    </div>

      {/* Save bar */}
      <AnimatePresence>
        {changed && !readOnly && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4"
          >
            <motion.div
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
              style={{
                background: isDark ? "rgba(28,28,32,0.95)" : "rgba(255,255,255,0.95)",
                backdropFilter: "blur(16px)",
                border: `1px solid ${O}30`,
                boxShadow: `0 4px 24px ${O}20`,
              }}
            >
              <span className="text-xs" style={{ color: colors.sub }}>
                {_("لديك تغييرات غير محفوظة", "Unsaved changes")}
              </span>
              <button
                type="button"
                onClick={() => save()}
                disabled={saving}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-5 py-2 flex items-center gap-2 transition-all text-sm font-semibold text-white shadow-lg shadow-orange-500/25 active:scale-95 animate-smooth"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {saving ? _("جاري الحفظ...", "Saving...") : _("حفظ التغييرات", "Save Changes")}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Emoji Picker Modal */}
      {showPicker && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          onClick={() => setShowPicker(false)}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-[352px] rounded-2xl overflow-hidden shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <Picker
              data={emojiData}
              onEmojiSelect={(emoji: any) => {
                const em = emoji.native || emoji.src || "";
                if (em && !s.boostMsg.reactions.includes(em)) {
                  setS(p => ({ ...p, boostMsg: { ...p.boostMsg, reactions: [...p.boostMsg.reactions, em] } }));
                }
                setShowPicker(false);
              }}
              theme={isDark ? "dark" : "light"}
              perLine={8}
            />
          </motion.div>
        </motion.div>
      )}
    </div>
  );
}

/* ─── Collapsible Config Card Helper ───────────────────────────── */
function ConfigCard({
  icon: Icon,
  title,
  description,
  enabled,
  onEnabledChange,
  isAr,
  colors,
  children,
}: {
  icon: any;
  title: string;
  description: string;
  enabled: boolean;
  onEnabledChange: (v: boolean) => void;
  isAr: boolean;
  colors: any;
  children: React.ReactNode;
}) {
  return (
    <Card accent={enabled}>
      <div className="flex items-center justify-between p-5">
        <div className={`flex items-center gap-3.5 min-w-0 ${isAr ? "flex-row-reverse" : ""}`}>
          <div
            className="p-2.5 rounded-xl shrink-0 border"
            style={{
              background: enabled ? `${O}12` : "var(--background)",
              borderColor: enabled ? `${O}25` : "var(--border)",
            }}
          >
            <Icon className="w-4 h-4 animate-smooth" style={{ color: enabled ? O : "var(--muted-foreground)" }} />
          </div>
          <div className="min-w-0 text-right">
            <h3 className="text-sm font-semibold leading-tight">{title}</h3>
            <p className="text-[11px] leading-snug mt-1" style={{ color: "var(--muted-foreground)" }}>
              {description}
            </p>
          </div>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={onEnabledChange}
          className="data-[state=checked]:bg-orange-500 shrink-0 ml-3 rtl:mr-3 rtl:ml-0"
        />
      </div>
      <AnimatePresence initial={false}>
        {enabled && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeInOut" }}
            className="overflow-hidden border-t"
            style={{ borderColor: "var(--border)" }}
          >
            <div className="p-5 space-y-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
