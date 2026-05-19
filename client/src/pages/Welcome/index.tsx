import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2, MessageSquare, Image as ImageIcon, Settings2, UserPlus,
  LogOut, Bell, Trash2, Hash, Clock,   LayoutTemplate, Zap, Smile, Plus, X, Sparkles, Type
} from "lucide-react";
import axios from "axios";
import Picker from "@emoji-mart/react";
import emojiData from "@emoji-mart/data";
import { O, RED, GREEN, BP, TABS, type Msg, type WS, DEF } from "./constants";
import ImagePreview from "./components/ImagePreview";
import { Card, Hdr, TRow, Inp, TA, TT, Vars, EP, CP } from "./components/UI";

/* ─── Main ─────────────────────────────────────────────────────── */
export default function Welcomesettings() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();

  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "ar");
  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);
  const isAr = lang === "ar";
  const _ = (ar: string, en: string) => isAr ? ar : en;

  const [tab, setTab] = useState("settings");
  const [s, setS] = useState<WS>({ ...DEF });
  const [init, setInit] = useState<WS | null>(null);
  const [ch, setCh] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bgUrl, setBgUrl] = useState("");
  const [showPicker, setShowPicker] = useState(false);

  const ibg = isDark ? "rgba(0,0,0,0.2)" : "#F3F4F6";
  const changed = init ? JSON.stringify(s) !== JSON.stringify(init) : false;

  useEffect(() => {
    if (!guildId) return;
    (async () => {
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
          const m: WS = { ...DEF, ...wRes.data, welcomeMsg: { ...DEF.welcomeMsg, ...(wRes.data.welcomeMsg || {}) }, goodbyeMsg: { ...DEF.goodbyeMsg, ...(wRes.data.goodbyeMsg || {}) }, boostMsg: { ...DEF.boostMsg, ...(wRes.data.boostMsg || {}) }, greet: { ...DEF.greet, ...(wRes.data.greet || {}) }, image: { ...DEF.image, ...(wRes.data.image || {}) } };
          setS(m); setInit(JSON.parse(JSON.stringify(m)));
          if (m.image.backgroundPath) setBgUrl(m.image.backgroundPath.startsWith("http") ? m.image.backgroundPath : `/api/welcome/bg-image/${guildId}`);
        } else { const d = JSON.parse(JSON.stringify(DEF)); setS(d); setInit(d); }
      } catch (e) { console.error(e); } finally { setLoading(false); }
    })();
  }, [guildId]);

  const save = async (ov?: WS, silent = false) => {
    if (!guildId) return;
    const ss = ov || s;
    setSaving(true);
    try {
      const ses = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post("/api/welcome/update", { guildId, settings: ss }, { headers: { Authorization: `Bearer ${ses.token}` } });
      setInit(JSON.parse(JSON.stringify(ss)));
      if (!silent) toast({ title: "✅ " + _("تم الحفظ", "Saved") });
    } catch { if (!silent) toast({ variant: "destructive", title: _("خطأ في الحفظ", "Save failed") }); } finally { setSaving(false); }
  };

  const setImg = (v: Partial<WS["image"]>) => setS(p => ({ ...p, image: { ...p.image, ...v } }));
  const tCh = ch.filter((c: any) => c.type === 0);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Loader2 className="w-8 h-8 animate-spin" style={{ color: O }} />
          <div className="absolute inset-0 animate-ping opacity-20 rounded-full" style={{ background: O }} />
        </div>
        <span className="text-xs font-medium" style={{ color: colors.sub }}>{_("جاري التحميل...", "Loading...")}</span>
      </div>
    </div>
  );

  if (!guildId) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
      <div className="text-center space-y-3">
        <div className="p-4 rounded-2xl inline-block" style={{ background: `${O}08` }}>
          <MessageSquare className="w-8 h-8" style={{ color: O, opacity: 0.5 }} />
        </div>
        <p className="text-sm font-medium" style={{ color: colors.sub }}>{_("اختر سيرفراً من القائمة", "Select a server from the list")}</p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>

      <div className="flex-1 overflow-auto">
        <div className="p-4 md:p-6 pb-36 max-w-3xl mx-auto space-y-5">

          {/* Master toggle */}
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            className="relative flex items-center justify-between p-5 rounded-2xl overflow-hidden"
            style={{
              background: colors.card,
              border: `1px solid ${s.enabled ? O + "30" : colors.border}`,
              boxShadow: s.enabled ? `0 1px 3px rgba(0,0,0,0.04), inset 0 2px 0 0 ${O}` : "0 1px 3px rgba(0,0,0,0.04)",
            }}>
            <div className="space-y-0.5">
              <div className={`flex items-center gap-2 ${isAr ? "flex-row-reverse" : ""}`}>
                <Sparkles className="w-4 h-4" style={{ color: O }} />
                <h3 className="font-semibold text-sm">{_("تفعيل نظام الترحيب", "Enable Welcome System")}</h3>
              </div>
              <p className="text-xs" style={{ color: colors.sub }}>{_("تشغيل أو إيقاف نظام الترحيب بالكامل", "Turn the entire welcome system on or off")}</p>
            </div>
            <div className="relative">
              <Switch checked={s.enabled} onCheckedChange={v => setS(p => ({ ...p, enabled: v }))}
                className="data-[state=checked]:bg-orange-500" />
              {s.enabled && <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
                className={`absolute -top-1 w-2 h-2 rounded-full ${isAr ? "-left-1" : "-right-1"}`}
                style={{ background: O }} />}
            </div>
          </motion.div>

          {s.enabled && (
            <>
              {/* Channel */}
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-2xl space-y-2"
                style={{ background: colors.card, border: `1px solid ${colors.border}` }}>
                <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                  <Hash className="w-3.5 h-3.5" style={{ color: O }} />
                  {_("قناة الترحيب والوداع", "Welcome & Goodbye Channel")}
                </label>
                <Select value={s.channelId || ""} onValueChange={v => setS(p => ({ ...p, channelId: v }))}>
                  <SelectTrigger className="h-11 rounded-xl text-sm transition-all focus:ring-2 focus:ring-orange-500/20"
                    style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}>
                    <SelectValue placeholder={_("اختر القناة المشتركة...", "Select common channel...")} />
                  </SelectTrigger>
                  <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                    {tCh.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </motion.div>

              {/* Tabs */}
              <div className="sticky top-0 z-[8] -mx-4 px-4 py-3 md:-mx-6 md:px-6"
                style={{ background: colors.bg, borderBottom: `1px solid ${colors.border}` }}>
                <div className="flex overflow-x-auto gap-1 scrollbar-none">
                  {TABS.map(td => {
                    const Ic = td.icon;
                    const active = tab === td.id;
                    return (
                      <button key={td.id} onClick={() => setTab(td.id)}
                        className="relative flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap active:scale-95"
                        style={{
                          background: active ? `${O}12` : "transparent",
                          color: active ? O : colors.sub,
                        }}>
                        <Ic className="w-3.5 h-3.5" />
                        {_(td.la, td.le)}
                        {active && (
                          <motion.div layoutId="ul"
                            className="absolute -bottom-px left-2 right-2 h-0.5 rounded-full"
                            style={{ background: O }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.15 }} className="space-y-4">

                  {/* ── SETTINGS ── */}
                  {tab === "settings" && (
                    <div className="space-y-4">
                      <Card accent>
                        {[
                          { k: "welcomeMsg", l: _("تفعيل رسالة الترحيب", "Welcome Message"), d: _("إرسال رسالة عند دخول عضو جديد", "Send a message when a new member joins"), ic: UserPlus },
                          { k: "goodbyeMsg", l: _("تفعيل رسالة الوداع", "Goodbye Message"), d: _("إرسال رسالة عند مغادرة عضو", "Send a message when a member leaves"), ic: LogOut },
                          { k: "image", l: _("تفعيل صورة الترحيب", "Welcome Image"), d: _("إرسال صورة مع رسالة الترحيب", "Send an image with the welcome message"), ic: ImageIcon },
                        ].map((row, i) => (
                          <div key={row.k}>
                            <TRow key={row.k} icon={row.ic} label={row.l} desc={row.d} isAr={isAr}
                              checked={(s as any)[row.k]?.enabled ?? false}
                              onChange={v => setS(p => ({ ...p, [row.k]: { ...(p as any)[row.k], enabled: v } }))} />
                            {i < 2 && <div className="mx-5 h-px" style={{ background: colors.border }} />}
                          </div>
                        ))}
                        <div className="mx-5 h-px" style={{ background: colors.border }} />
                        <TRow icon={Zap} label={_("رسالة شكر الداعم", "Boost Thank-You")} isAr={isAr}
                          desc={_("إرسال رسالة شكر عند Boost السيرفر", "Send a thank-you message when someone boosts")}
                          checked={s.boostMsg.enabled}
                          onChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, enabled: v } }))} />
                      </Card>

                      {/* Greet */}
                      <Card>
                        <div className="flex items-center justify-between px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="p-1.5 rounded-lg" style={{ background: `${O}10` }}>
                              <Bell className="w-3.5 h-3.5" style={{ color: O }} />
                            </div>
                            <div>
                              <div className="text-sm font-medium">{_("نظام Greet", "Greet System")}</div>
                              <div className="text-[11px] mt-0.5" style={{ color: colors.sub }}>{_("رسالة ترحيب مؤقتة تُحذف تلقائياً", "Temporary welcome message that auto-deletes")}</div>
                            </div>
                          </div>
                          <Switch checked={s.greet.enabled}
                            onCheckedChange={v => setS(p => ({ ...p, greet: { ...p.greet, enabled: v } }))}
                            className="data-[state=checked]:bg-orange-500" />
                        </div>
                        {s.greet.enabled && (
                          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                            className="space-y-3 px-5 pb-5 border-t pt-4" style={{ borderColor: colors.border }}>
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                                <Hash className="w-3 h-3" style={{ color: O }} />{_("قناة Greet", "Greet Channel")}
                              </label>
                              <Select value={s.greet.channelId || ""} onValueChange={v => setS(p => ({ ...p, greet: { ...p.greet, channelId: v } }))}>
                                <SelectTrigger className="h-10 rounded-xl text-sm" style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}>
                                  <SelectValue placeholder={_("اختر قناة...", "Select channel...")} />
                                </SelectTrigger>
                                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                                  {tCh.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("رسالة Greet", "Greet Message")}</label>
                              <TA value={s.greet.message} onChange={e => setS(p => ({ ...p, greet: { ...p.greet, message: e.target.value } }))}
                                rows={2} style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                placeholder={_("أهلاً {user} في {server}!", "Welcome {user} to {server}!")} />
                            </div>
                            <div className="space-y-2">
                              <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                                <Clock className="w-3 h-3" style={{ color: O }} />
                                {_(`مدة البقاء ثم تُحذف — ${s.greet.duration} ثانية`, `Auto-delete after — ${s.greet.duration}s`)}
                              </label>
                              <input type="range" min={5} max={300} step={5} value={s.greet.duration}
                                onChange={e => setS(p => ({ ...p, greet: { ...p.greet, duration: +e.target.value } }))}
                                className="w-full h-1.5 rounded-full cursor-pointer" style={{ accentColor: O }} />
                            </div>
                          </motion.div>
                        )}
                      </Card>
                    </div>
                  )}

                  {/* ── MESSAGE ── */}
                  {tab === "message" && (
                    <div className="space-y-4">
                      {[
                        { k: "welcomeMsg", t: _("رسالة الترحيب", "Welcome Message"), ic: UserPlus },
                        { k: "goodbyeMsg", t: _("رسالة الوداع", "Goodbye Message"), ic: LogOut },
                      ].map(bl => {
                        const msg: Msg = (s as any)[bl.k];
                        if (!msg.enabled) return (
                          <Card key={bl.k}>
                            <div className="p-10 text-center space-y-3">
                              <div className="p-3 rounded-2xl inline-block mx-auto" style={{ background: `${O}08` }}>
                                <bl.ic className="w-6 h-6" style={{ color: colors.sub, opacity: 0.4 }} />
                              </div>
                              <p className="text-sm" style={{ color: colors.sub }}>
                                {_(`فعّل ${bl.t} من تبويب الإعدادات أولاً`, `Enable ${bl.t} from the Settings tab first`)}
                              </p>
                            </div>
                          </Card>
                        );
                        const upd = (v: Msg) => setS(p => ({ ...p, [bl.k]: v }));
                        return (
                          <Card key={bl.k}>
                            <Hdr icon={bl.ic} title={bl.t} />
                            <div className="p-5 space-y-4">
                              <TT value={msg.type} onChange={t2 => upd({ ...msg, type: t2 })} color={O} />
                              {msg.type === "text" ? (
                                <div className="space-y-1.5">
                                  <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("نص الرسالة", "Message Text")}</label>
                                  <TA value={msg.content} onChange={e => upd({ ...msg, content: e.target.value })}
                                    rows={3} style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                    placeholder="{user} {server} {tag} {count}" />
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  <div className="grid grid-cols-[1fr_auto] gap-3">
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("العنوان", "Title")}</label>
                                      <Inp value={msg.embedTitle} onChange={e => upd({ ...msg, embedTitle: e.target.value })}
                                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                        placeholder={_("مرحباً بك! 👋", "Welcome! 👋")} />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("اللون", "Color")}</label>
                                      <CP value={msg.embedColor} onChange={v => upd({ ...msg, embedColor: v })} />
                                    </div>
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("الوصف", "Description")}</label>
                                    <TA value={msg.embedDescription} onChange={e => upd({ ...msg, embedDescription: e.target.value })}
                                      rows={3} style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                      placeholder="{user} {server} {tag} {count}" />
                                  </div>
                                  <EP color={msg.embedColor} title={msg.embedTitle} description={msg.embedDescription} isDark={isDark} isAr={isAr} />
                                </div>
                              )}
                              <Vars isAr={isAr} />
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}

                  {/* ── BOOST ── */}
                  {tab === "boost" && (
                    <div className="space-y-4">
                      {!s.boostMsg.enabled ? (
                        <Card>
                          <div className="p-10 text-center space-y-3">
                            <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto" style={{ background: `${BP}12` }}>
                              <Zap className="w-6 h-6" style={{ color: BP }} />
                            </div>
                            <p className="text-sm font-medium">{_("رسالة شكر الداعم غير مفعّلة", "Boost Thank-You is Disabled")}</p>
                            <p className="text-xs" style={{ color: colors.sub }}>
                              {_('فعّل "رسالة شكر الداعم" من تبويب الإعدادات', 'Enable "Boost Thank-You" from the Settings tab')}
                            </p>
                          </div>
                        </Card>
                      ) : (
                        <>
                          <Card>
                            <div className="p-4 space-y-2">
                              <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                                <Hash className="w-3.5 h-3.5" style={{ color: BP }} />
                                {_("قناة شكر الداعم", "Boost Thank-You Channel")}
                              </label>
                              <Select value={s.boostMsg.channelId || ""}
                                onValueChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, channelId: v } }))}>
                                <SelectTrigger className="h-11 rounded-xl text-sm" style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}>
                                  <SelectValue placeholder={_("اختر القناة...", "Select channel...")} />
                                </SelectTrigger>
                                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                                  {tCh.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                                </SelectContent>
                              </Select>
                            </div>
                          </Card>

                          <Card>
                            <Hdr icon={Zap} title={_("رسالة الشكر", "Thank-You Message")} />
                            <div className="p-5 space-y-4">
                              <TT value={s.boostMsg.type} onChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, type: v } }))} color={BP} />
                              {s.boostMsg.type === "text" ? (
                                <div className="space-y-1.5">
                                  <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("نص الرسالة", "Message Text")}</label>
                                  <TA value={s.boostMsg.content}
                                    onChange={e => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, content: e.target.value } }))}
                                    rows={3} style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                    placeholder="{user} {server} {tag} {count}" />
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  <div className="grid grid-cols-[1fr_auto] gap-3">
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("العنوان", "Title")}</label>
                                      <Inp value={s.boostMsg.embedTitle}
                                        onChange={e => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedTitle: e.target.value } }))}
                                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                        placeholder={_("شكراً على الـ Boost! 🚀", "Thanks for the Boost! 🚀")} />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("اللون", "Color")}</label>
                                      <CP value={s.boostMsg.embedColor} onChange={v => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedColor: v } }))} />
                                    </div>
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("الوصف", "Description")}</label>
                                    <TA value={s.boostMsg.embedDescription}
                                      onChange={e => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedDescription: e.target.value } }))}
                                      rows={3} style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                      placeholder="{user} {server} {tag} {count}" />
                                  </div>
                                  <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("صورة Thumbnail", "Thumbnail URL")}</label>
                                      <Inp value={s.boostMsg.embedThumbnail}
                                        onChange={e => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedThumbnail: e.target.value } }))}
                                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                        placeholder="https://..." dir="ltr" />
                                    </div>
                                    <div className="space-y-1.5">
                                      <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("نص Footer", "Footer Text")}</label>
                                      <Inp value={s.boostMsg.embedFooter}
                                        onChange={e => setS(p => ({ ...p, boostMsg: { ...p.boostMsg, embedFooter: e.target.value } }))}
                                        style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                        placeholder={_("شكراً لدعمك!", "Thanks for your support!")} />
                                    </div>
                                  </div>
                                  <EP color={s.boostMsg.embedColor} title={s.boostMsg.embedTitle}
                                    description={s.boostMsg.embedDescription} thumbnail={s.boostMsg.embedThumbnail}
                                    footer={s.boostMsg.embedFooter} isDark={isDark} isAr={isAr} />
                                </div>
                              )}
                              <Vars isAr={isAr} />
                            </div>
                          </Card>

                          <Card>
                            <Hdr icon={Smile} title={_("ريـاكشنات الرسالة", "Message Reactions")} />
                            <div className="p-5 space-y-3">
                              <div className="flex flex-wrap gap-2">
                                {s.boostMsg.reactions.map((emoji, idx) => (
                                  <motion.div key={idx} initial={{ scale: 0 }} animate={{ scale: 1 }}
                                    className={`flex items-center gap-1 py-1.5 rounded-full text-lg ${isAr ? "pr-3 pl-1.5" : "pl-3 pr-1.5"}`}
                                    style={{ background: isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB", border: `1px solid ${colors.border}` }}>
                                    <span>{emoji}</span>
                                    <button onClick={() => { const r = s.boostMsg.reactions.filter((_, i) => i !== idx); setS(p => ({ ...p, boostMsg: { ...p.boostMsg, reactions: r } })); }}
                                      className="text-red-400 hover:text-red-500 transition-colors p-0.5 rounded-full hover:bg-red-500/10">
                                      <X className="w-3 h-3" />
                                    </button>
                                  </motion.div>
                                ))}
                                {s.boostMsg.reactions.length < 10 && (
                                  <button onClick={() => setShowPicker(true)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:opacity-80 active:scale-95"
                                    style={{ background: `${BP}12`, color: BP, border: `1px dashed ${BP}50` }}>
                                    <Plus className="w-3 h-3" />{_("أضف إيموجي", "Add Emoji")}
                                  </button>
                                )}
                              </div>
                              <p className="text-[10px]" style={{ color: colors.sub }}>{_("يمكنك إضافة حتى 10 ريـاكشنات", "You can add up to 10 reactions")}</p>
                            </div>
                          </Card>

                          {showPicker && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                              style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                              onClick={() => setShowPicker(false)}>
                              <motion.div initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                                style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden", boxShadow: "0 8px 40px rgba(0,0,0,0.3)" }}
                                onClick={e => e.stopPropagation()}>
                                <Picker data={emojiData}
                                  onEmojiSelect={(emoji: any) => {
                                    const em = emoji.native || emoji.src || "";
                                    if (em && !s.boostMsg.reactions.includes(em)) setS(p => ({ ...p, boostMsg: { ...p.boostMsg, reactions: [...p.boostMsg.reactions, em] } }));
                                    setShowPicker(false);
                                  }}
                                  theme={isDark ? "dark" : "light"} perLine={8} />
                              </motion.div>
                            </motion.div>
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {/* ── IMAGE ── */}
                  {tab === "image" && (
                    <div className="space-y-4">
                      {s.image.enabled ? (
                        <>
                          <Card>
                            <div className="p-4 space-y-3">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-semibold">{_("معاينة الصورة", "Image Preview")}</span>
                                <span className="text-[10px]" style={{ color: colors.sub }}>{_("اسحب العناصر لتغيير موضعها", "Drag to reposition")}</span>
                              </div>
                              <ImagePreview img={s.image} onChange={v => setS(p => ({ ...p, image: v }))}
                                bgPreviewUrl={bgUrl} isDark={isDark} colors={colors} />
                            </div>
                          </Card>

                          <Card>
                            <div className="p-4 space-y-2">
                              <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                                <Type className="w-3.5 h-3.5" style={{ color: O }} />
                                {_("نص الترحيب في الصورة", "Welcome Text on Image")}
                              </label>
                              <Inp value={s.image.welcomeText} onChange={e => setImg({ welcomeText: e.target.value })}
                                style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                placeholder={_("مرحباً بك في السيرفر!", "Welcome to the server!")} />
                            </div>
                          </Card>

                          <Card>
                            <Hdr icon={ImageIcon} title={_("شكل الأفاتار", "Avatar Shape")} />
                            <div className="p-4 space-y-2">
                              <div className="flex rounded-xl overflow-hidden p-0.5" style={{ background: ibg, border: `1px solid ${colors.border}` }}>
                                {(["circle", "square"] as const).map(shape => (
                                  <button key={shape} onClick={() => setImg({ avatarShape: shape })}
                                    className="flex-1 py-2 text-xs font-semibold transition-all flex items-center justify-center gap-2 rounded-[10px]"
                                    style={{
                                      background: s.image.avatarShape === shape ? O : "transparent",
                                      color: s.image.avatarShape === shape ? "white" : colors.sub,
                                      boxShadow: s.image.avatarShape === shape ? `0 1px 4px ${O}40` : "none",
                                    }}>
                                    <span className="inline-block border-2 border-current" style={{ width: 14, height: 14, borderRadius: shape === "circle" ? "50%" : "3px" }} />
                                    {shape === "circle" ? _("دائري", "Circle") : _("مربع", "Square")}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </Card>

                          <Card>
                            <Hdr icon={ImageIcon} title={_("خلفية الصورة", "Image Background")} />
                            <div className="p-4 space-y-3">
                              <div className="grid grid-cols-2 gap-2">
                                <button onClick={() => { setImg({ useDefault: true, backgroundPath: "" }); setBgUrl(""); }}
                                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                                  style={{
                                    background: s.image.useDefault ? O : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                                    color: s.image.useDefault ? "white" : colors.sub,
                                    boxShadow: s.image.useDefault ? `0 1px 4px ${O}40` : "none",
                                  }}>
                                  <LayoutTemplate className="w-3.5 h-3.5" />{_("قالب افتراضي", "Default")}
                                </button>
                                <button onClick={() => setImg({ useDefault: false })}
                                  className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold transition-all active:scale-[0.98]"
                                  style={{
                                    background: !s.image.useDefault ? O : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                                    color: !s.image.useDefault ? "white" : colors.sub,
                                    boxShadow: !s.image.useDefault ? `0 1px 4px ${O}40` : "none",
                                  }}>
                                  <ImageIcon className="w-3.5 h-3.5" />{_("رابط مخصص", "Custom URL")}
                                </button>
                              </div>
                              {!s.image.useDefault && (
                                <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="space-y-1.5">
                                  <label className="text-xs font-medium" style={{ color: colors.sub }}>{_("رابط صورة الخلفية", "Background Image URL")}</label>
                                  <div className="flex gap-2">
                                    <Inp value={s.image.backgroundPath}
                                      onChange={e => { setImg({ backgroundPath: e.target.value }); setBgUrl(e.target.value); }}
                                      style={{ background: ibg, border: `1px solid ${colors.border}`, color: colors.text }}
                                      placeholder="https://example.com/background.png" dir="ltr" />
                                    {s.image.backgroundPath && (
                                      <button onClick={() => { setImg({ backgroundPath: "", useDefault: true }); setBgUrl(""); }}
                                        className="text-red-400 hover:text-red-500 transition-colors px-2 hover:bg-red-500/10 rounded-xl">
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </div>
                          </Card>
                        </>
                      ) : (
                        <Card>
                          <div className="p-10 text-center space-y-2">
                            <ImageIcon className="w-12 h-12 mx-auto opacity-20" style={{ color: colors.sub }} />
                            <p className="text-sm font-medium">{_("صورة الترحيب غير مفعّلة", "Welcome Image is Disabled")}</p>
                            <p className="text-xs" style={{ color: colors.sub }}>
                              {_('فعّل "تفعيل صورة الترحيب" من تبويب الإعدادات', 'Enable "Welcome Image" from the Settings tab')}
                            </p>
                          </div>
                        </Card>
                      )}
                    </div>
                  )}

                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>
      </div>

      {/* Save bar */}
      <AnimatePresence>
        {changed && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }} transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed bottom-6 left-0 right-0 flex justify-center z-50 pointer-events-none px-4">
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}
              className="pointer-events-auto flex items-center gap-4 px-5 py-2.5 rounded-2xl shadow-2xl"
              style={{
                background: isDark ? "rgba(28,28,32,0.95)" : "rgba(255,255,255,0.95)",
                backdropFilter: "blur(16px)",
                border: `1px solid ${O}30`,
                boxShadow: `0 4px 24px ${O}20`,
              }}>
              <span className="text-xs" style={{ color: colors.sub }}>{_("لديك تغييرات غير محفوظة", "Unsaved changes")}</span>
              <button onClick={() => save()} disabled={saving}
                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-5 py-2 flex items-center gap-2 transition-all text-sm font-semibold text-white shadow-lg shadow-orange-500/25 active:scale-95">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                {saving ? _("جاري الحفظ...", "Saving...") : _("حفظ", "Save")}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
