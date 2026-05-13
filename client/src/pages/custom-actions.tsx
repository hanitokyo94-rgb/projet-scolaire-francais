import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useAppTheme } from "@/lib/use-app-theme";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Plus, Trash2, Image as ImageIcon, Hash, ImagePlus,
  Loader2, Sparkles, ChevronLeft, ChevronRight, Type,
  MessageSquare, Shield, Layout, ChevronDown,
  MousePointer2, List, Smile, Zap, PlusCircle,
  ToggleLeft, UserPlus, UserMinus, AtSign, Eye, EyeOff
} from "lucide-react";
import axios from "axios";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

const STEPS = [
  { id: 1, label: "المظهر",    labelEn: "Appearance" },
  { id: 2, label: "الأزرار",   labelEn: "Buttons" },
  { id: 3, label: "القوائم",   labelEn: "Selects" },
  { id: 4, label: "الرياكشن",  labelEn: "Reactions" },
  { id: 5, label: "الوجهة",    labelEn: "Destination" },
];

const ACTION_TYPES = [
  { id: "reply",       labelAr: "رد تلقائي",     labelEn: "Auto Reply",    icon: <MessageSquare className="w-3.5 h-3.5" /> },
  { id: "give_role",   labelAr: "إعطاء رتبة",    labelEn: "Give Role",     icon: <UserPlus className="w-3.5 h-3.5" /> },
  { id: "remove_role", labelAr: "سحب رتبة",      labelEn: "Remove Role",   icon: <UserMinus className="w-3.5 h-3.5" /> },
  { id: "toggle_role", labelAr: "تبديل رتبة",    labelEn: "Toggle Role",   icon: <ToggleLeft className="w-3.5 h-3.5" /> },
];

const ROLE_ACTION_TYPES = [
  { id: "give_role",   labelAr: "إعطاء رتبة",    labelEn: "Give Role",     icon: <UserPlus className="w-3.5 h-3.5" /> },
  { id: "remove_role", labelAr: "سحب رتبة",      labelEn: "Remove Role",   icon: <UserMinus className="w-3.5 h-3.5" /> },
  { id: "toggle_role", labelAr: "تبديل رتبة",    labelEn: "Toggle Role",   icon: <ToggleLeft className="w-3.5 h-3.5" /> },
];

const BUTTON_STYLES = [
  { id: "Primary",   hex: "#5865f2", bg: "bg-[#5865f2]" },
  { id: "Secondary", hex: "#4e5058", bg: "bg-[#4e5058]" },
  { id: "Success",   hex: "#248046", bg: "bg-[#248046]" },
  { id: "Danger",    hex: "#da373c", bg: "bg-[#da373c]" },
];

const mkButton = () => ({
  id: Date.now().toString() + Math.random(),
  label: "Click Me",
  emoji: "✨",
  style: "Primary",
  actionType: "reply",
  reply: { content: "", ephemeral: true },
  roleId: "",
});

const mkOption = () => ({
  id: Date.now().toString() + Math.random(),
  label: "Option",
  description: "",
  emoji: "⭐",
  actionType: "reply",
  reply: { content: "", ephemeral: true },
  roleId: "",
});

const mkSelect = () => ({
  id: Date.now().toString() + Math.random(),
  placeholder: "Choose an option...",
  options: [mkOption()],
});

const mkReaction = () => ({
  id: Date.now().toString() + Math.random(),
  emoji: "⭐",
  actionType: "toggle_role",
  roleId: "",
});

const defaultConfig = (count: number) => ({
  name: `Action Panel #${count + 1}`,
  type: "embed",
  embeds: [{
    title: "Welcome!",
    description: "Use the buttons below to interact.",
    color: "#5865f2",
    author: { name: "", icon_url: "" },
    footer: { text: "", icon_url: "" },
    thumbnail: "",
    image: "",
  }],
  content: "",
  buttons: [],
  selects: [],
  reactions: [],
  targetChannel: "",
});

export default function CustomActions() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const { toast } = useToast();

  const [view, setView]       = useState<"list" | "edit">("list");
  const [panels, setPanels]   = useState<any[]>([]);
  const [step, setStep]       = useState(1);
  const [config, setConfig]   = useState<any>(defaultConfig(0));
  const [roles, setRoles]     = useState<any[]>([]);
  const [channels, setChannels] = useState<any[]>([]);
  const [serverEmojis, setServerEmojis] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [expandedBtn,     setExpandedBtn]     = useState<string | null>(null);
  const [expandedSelect,  setExpandedSelect]  = useState<string | null>(null);
  const [expandedOpt,     setExpandedOpt]     = useState<string | null>(null);
  const [expandedRxn,     setExpandedRxn]     = useState<string | null>(null);

  const [emojiTarget, setEmojiTarget] = useState<{ type: string; id: string; optId?: string } | null>(null);
  const [autoSaveLabel, setAutoSaveLabel] = useState<string | null>(null);
  const [draftRestored,  setDraftRestored]  = useState(false);

  const isAr      = lang === "ar";
  const DRAFT_KEY = `custom_actions_draft_${guildId}`;

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const subColor  = { color: colors.sub };
  const inputClass = `h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`;

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h as EventListener);
    return () => window.removeEventListener("lang-change", h as EventListener);
  }, []);

  useEffect(() => {
    if (!guildId) return;
    const fetch = async () => {
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const h = { Authorization: `Bearer ${session.token}` };
        const [rolesRes, channelsRes, panelsRes, emojisRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/roles`,   { headers: h }),
          axios.get(`/api/guilds/${guildId}/channels`, { headers: h }),
          axios.get(`/api/custom-actions/${guildId}`,  { headers: h }).catch(() => ({ data: [] })),
          axios.get(`/api/guilds/${guildId}/emojis`,   { headers: h }).catch(() => ({ data: [] })),
        ]);
        setRoles(rolesRes.data || []);
        const all = channelsRes.data || [];
        setChannels(all.filter((c: any) => c.type === 0));
        setPanels(panelsRes.data || []);
        setServerEmojis(emojisRes.data || []);

        const draftStr = localStorage.getItem(DRAFT_KEY);
        if (draftStr) {
          try {
            const d = JSON.parse(draftStr);
            if (d.config && d.step) {
              setConfig(d.config); setStep(d.step); setView("edit"); setDraftRestored(true);
            }
          } catch {}
        }
      } catch (e) { console.error(e); }
    };
    fetch();
  }, [guildId]);

  useEffect(() => {
    if (view !== "edit" || !guildId) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ config, step, savedAt: Date.now() }));
      setAutoSaveLabel(isAr ? "💾 تم الحفظ التلقائي" : "💾 Auto-saved");
      const t = setTimeout(() => setAutoSaveLabel(null), 1800);
      return () => clearTimeout(t);
    } catch {}
  }, [config, step]);

  useEffect(() => {
    if (!draftRestored) return;
    const t = setTimeout(() => setDraftRestored(false), 4000);
    return () => clearTimeout(t);
  }, [draftRestored]);

  const uploadFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await axios.post("/api/upload", formData);
    const url = res.data.url;
    return url.startsWith("http") ? url : window.location.origin + url;
  };

  const handleFinish = async () => {
    if (!guildId || !config.targetChannel) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/custom-actions/${guildId}`, { config }, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      const res = await axios.get(`/api/custom-actions/${guildId}`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      setPanels(res.data || []);
      localStorage.removeItem(DRAFT_KEY);
      toast({ title: isAr ? "تم الحفظ!" : "Saved!" });
      setView("list"); setStep(1);
    } catch (err: any) {
      const msg = err?.response?.data?.error || (isAr ? "حدث خطأ" : "Something went wrong");
      toast({ variant: "destructive", title: isAr ? "خطأ" : "Error", description: msg });
    } finally { setIsSaving(false); }
  };

  const deletePanel = async (id: string) => {
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.delete(`/api/custom-actions/${guildId}/${id}`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      setPanels(panels.filter(p => p.id !== id));
      toast({ title: isAr ? "تم الحذف" : "Deleted" });
    } catch { toast({ variant: "destructive", title: "Error" }); }
  };

  const updateEmbed = (idx: number, field: string, value: any) => {
    const e = [...config.embeds];
    if (field.includes(".")) {
      const [p, c] = field.split(".");
      e[idx][p] = { ...e[idx][p], [c]: value };
    } else { e[idx][field] = value; }
    setConfig({ ...config, embeds: e });
  };

  const customEmojis = serverEmojis.length > 0 ? [{
    id: "server",
    name: isAr ? "إيموجي السيرفر" : "Server Emojis",
    emojis: serverEmojis.map((e: any) => ({
      id: e.id, name: e.name, keywords: [e.name, "server"],
      skins: [{ src: `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}?size=64` }],
    })),
  }] : [];

  const resolveEmoji = (emoji: any): string => {
    if (emoji.src) {
      const se = serverEmojis.find((e: any) => e.id === emoji.id);
      return `<${se?.animated ? "a" : ""}:${emoji.name}:${emoji.id}>`;
    }
    return emoji.native;
  };

  const onEmojiSelect = (emoji: any) => {
    if (!emojiTarget) return;
    const str = resolveEmoji(emoji);
    const { type, id, optId } = emojiTarget;
    if (type === "button") {
      setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === id ? { ...b, emoji: str } : b) });
    } else if (type === "select_opt") {
      setConfig({
        ...config,
        selects: config.selects.map((s: any) => s.id === id
          ? { ...s, options: s.options.map((o: any) => o.id === optId ? { ...o, emoji: str } : o) }
          : s),
      });
    } else if (type === "reaction") {
      setConfig({ ...config, reactions: config.reactions.map((r: any) => r.id === id ? { ...r, emoji: str } : r) });
    }
    setEmojiTarget(null);
  };

  const emojiDisplay = (e: string) => {
    if (!e) return "➕";
    if (e.includes(":")) {
      const parts = e.split(":");
      const id = parts[2]?.replace(">", "");
      const animated = e.startsWith("<a:");
      return <img src={`https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "png"}?size=32`} className="w-5 h-5" alt="emoji" />;
    }
    return <span className="text-lg">{e}</span>;
  };

  /* ─── LIST VIEW ─── */
  if (view === "list") {
    return (
      <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto p-4 md:p-8 pb-32">
          <div className="flex justify-between items-center mb-4">
            <Button
              onClick={() => {
                setConfig(defaultConfig(panels.length));
                setView("edit"); setStep(1);
              }}
              disabled={panels.length >= 20}
              className="rounded-full px-6 h-11 gap-2"
              style={{ background: panels.length >= 20 ? (isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.07)") : colors.text, color: panels.length >= 20 ? colors.sub : colors.bg }}
            >
              <PlusCircle className="w-4 h-4" />
              {isAr ? "إنشاء Action" : "New Action"}
            </Button>
            <div className={isAr ? "text-right" : "text-left"}>
              <h2 className="font-bold text-base">{isAr ? "الإجراءات المخصصة" : "Custom Actions"}</h2>
              <p className="text-[11px]" style={subColor}>
                {panels.length}/20 {isAr ? "لوحة" : "panels"}
                {" · "}{isAr ? "أزرار وقوائم ورياكشن" : "buttons, selects & reactions"}
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {panels.length === 0 ? (
              <div className="text-center py-24 rounded-3xl" style={{ border: `1px solid ${colors.border}` }}>
                <Zap className="w-10 h-10 mx-auto mb-3" style={subColor} />
                <p className="text-sm" style={subColor}>{isAr ? "لا توجد actions بعد." : "No actions yet."}</p>
                <p className="text-xs mt-1" style={subColor}>{isAr ? "أنشئ أول action خاص بك!" : "Create your first custom action!"}</p>
              </div>
            ) : panels.map((panel) => {
              const btnCount = panel.buttons?.length || 0;
              const selCount = panel.selects?.length || 0;
              const rxnCount = panel.reactions?.length || 0;
              const ch = channels.find(c => c.id === panel.targetChannel);
              return (
                <div key={panel.id} className="p-5 rounded-2xl flex items-center justify-between" style={cardStyle}>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: colors.border }}>
                      <Zap className="w-4 h-4" style={subColor} />
                    </div>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{panel.name || "Untitled"}</h3>
                      <p className="text-[10px]" style={subColor}>
                        {btnCount > 0 && `${btnCount} ${isAr ? "أزرار" : "btn"}  `}
                        {selCount > 0 && `${selCount} ${isAr ? "قوائم" : "sel"}  `}
                        {rxnCount > 0 && `${rxnCount} ${isAr ? "رياكشن" : "rxn"}`}
                        {ch && ` • #${ch.name}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8" onClick={() => deletePanel(panel.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="outline" className="rounded-xl h-8 text-xs gap-1.5" style={{ borderColor: colors.border, color: colors.text }}
                      onClick={() => {
                        setConfig({ ...defaultConfig(panels.length), ...panel });
                        setView("edit"); setStep(1);
                      }}>
                      {isAr ? "تعديل" : "Edit"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    );
  }

  /* ─── EDIT VIEW ─── */
  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }} dir={isAr ? "rtl" : "ltr"}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-xl mx-auto flex items-center gap-2 mb-4">
          <Button variant="ghost" size="icon" onClick={() => { localStorage.removeItem(DRAFT_KEY); setView("list"); }} className="rounded-full shrink-0" style={{ color: colors.text }}>
            <ChevronLeft className={isAr ? "rotate-180" : ""} />
          </Button>
          {autoSaveLabel && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(74,222,128,0.12)" : "rgba(22,163,74,0.10)", color: "#4ade80" }}>{autoSaveLabel}</span>
          )}
          {draftRestored && (
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(250,204,21,0.12)" : "rgba(234,179,8,0.10)", color: "#facc15" }}>
              {isAr ? "📂 تم استرجاع المسودة" : "📂 Draft restored"}
            </span>
          )}
        </div>

        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="max-w-xl mx-auto space-y-6">

          {/* Step Tabs */}
          <div className="flex gap-1 p-1 rounded-2xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.04)", border: `1px solid ${colors.border}` }}>
            {STEPS.map(s => (
              <button key={s.id} onClick={() => setStep(s.id)}
                className="flex-1 py-2 text-[10px] font-semibold rounded-xl transition-all"
                style={step === s.id ? { background: colors.text, color: colors.bg } : step > s.id ? { color: "#4ade80" } : { color: colors.sub }}>
                {isAr ? s.label : s.labelEn}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }} className="space-y-4">

              {/* ── STEP 1: Appearance ── */}
              {step === 1 && (
                <>
                  {/* Panel Name */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "اسم اللوحة" : "Panel Name"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "مرجع داخلي" : "Internal reference"}</p>
                    </div>
                    <Input value={config.name} onChange={(e) => setConfig({ ...config, name: e.target.value })} className={`h-12 rounded-xl ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`} />
                  </div>

                  {/* Message Type */}
                  <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                    <div className={isAr ? "text-right" : "text-left"}>
                      <h3 className="font-medium text-sm">{isAr ? "نوع الرسالة" : "Message Type"}</h3>
                      <p className="text-xs" style={subColor}>{isAr ? "كيف تظهر اللوحة" : "How the panel appears"}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { id: "embed", icon: <Layout className="w-5 h-5" />, label: "Component V2" },
                        { id: "text",  icon: <Type   className="w-5 h-5" />, label: "Text" },
                      ].map(t => (
                        <button key={t.id} onClick={() => setConfig({ ...config, type: t.id })}
                          className="h-20 rounded-2xl flex flex-col items-center justify-center gap-2 text-xs font-semibold transition-all"
                          style={config.type === t.id
                            ? { border: `1px solid ${isDark ? "rgba(255,255,255,0.3)" : colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                            : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)", color: colors.sub }}>
                          {t.icon}{t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Text Content */}
                  {config.type === "text" && (
                    <div className="p-6 rounded-2xl space-y-4" style={cardStyle}>
                      <h3 className={`font-medium text-sm ${isAr ? "text-right" : "text-left"}`}>{isAr ? "محتوى الرسالة" : "Message Content"}</h3>
                      <textarea value={config.content || ""}
                        onChange={(e) => setConfig({ ...config, content: e.target.value })}
                        className="w-full min-h-[100px] rounded-xl p-4 text-sm focus:outline-none resize-none"
                        style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                    </div>
                  )}

                  {/* Embeds */}
                  {config.type === "embed" && (config.embeds || []).map((emb: any, i: number) => (
                    <div key={i} className="p-6 rounded-2xl space-y-5" style={cardStyle}>
                      <div className="flex items-center justify-between">
                        <div>
                          {i > 0 && (
                            <Button variant="ghost" size="icon" className="text-red-500/60 hover:text-red-500 h-8 w-8" onClick={() => {
                              const e = [...config.embeds]; e.splice(i, 1); setConfig({ ...config, embeds: e });
                            }}><Trash2 className="w-3.5 h-3.5" /></Button>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-widest ${isAr ? "text-right" : "text-left"}`} style={subColor}>
                          {isAr ? `كونتينر #${i + 1}` : `Container #${i + 1}`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "العنوان" : "Title"}</Label>
                          <Input value={emb.title || ""} onChange={(e) => updateEmbed(i, "title", e.target.value)} className={inputClass} />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{isAr ? "اللون" : "Color"}</Label>
                          <div className="flex gap-2">
                            <Input type="color" value={emb.color || "#5865f2"} onChange={(e) => updateEmbed(i, "color", e.target.value)} className="h-10 w-10 p-1 rounded-lg cursor-pointer" style={{ border: `1px solid ${colors.border}` }} />
                            <Input value={emb.color || ""} onChange={(e) => updateEmbed(i, "color", e.target.value)} placeholder="#5865f2" className={inputClass + " flex-1"} />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-[10px]" style={subColor}>{isAr ? "الوصف" : "Description"}</Label>
                        <textarea value={emb.description || ""} onChange={(e) => updateEmbed(i, "description", e.target.value)}
                          className="w-full min-h-[80px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                          style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                      </div>

                      {[
                        { label: isAr ? "المؤلف" : "Author", nameField: "author.name", fileField: "author.icon_url", val: emb.author?.name },
                        { label: isAr ? "الفوتر" : "Footer", nameField: "footer.text", fileField: "footer.icon_url", val: emb.footer?.text },
                      ].map(row => (
                        <div key={row.label} className="space-y-2">
                          <Label className="text-[10px]" style={subColor}>{row.label}</Label>
                          <div className="flex gap-2">
                            <Input value={row.val || ""} onChange={(e) => updateEmbed(i, row.nameField, e.target.value)} className={inputClass + " flex-1 h-9"} />
                            <div className="relative shrink-0">
                              <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) { try { updateEmbed(i, row.fileField, await uploadFile(file)); } catch { toast({ variant: "destructive", title: "Error" }); } }
                              }} />
                              <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImagePlus className="w-3 h-3" /></Button>
                            </div>
                          </div>
                        </div>
                      ))}

                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: isAr ? "صورة كبيرة" : "Image", field: "image" },
                          { label: isAr ? "مصغرة" : "Thumbnail", field: "thumbnail" },
                        ].map(img => (
                          <div key={img.field} className="space-y-2">
                            <Label className="text-[10px]" style={subColor}>{img.label}</Label>
                            <div className="flex gap-1.5">
                              <Input value={emb[img.field] || ""} onChange={(e) => updateEmbed(i, img.field, e.target.value)} className={inputClass + " flex-1 h-9"} />
                              <div className="relative shrink-0">
                                <input type="file" accept="image/*" className="absolute inset-0 opacity-0 cursor-pointer" onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  if (file) { try { updateEmbed(i, img.field, await uploadFile(file)); } catch { toast({ variant: "destructive", title: "Error" }); } }
                                }} />
                                <Button variant="outline" size="icon" className="h-9 w-9" style={{ borderColor: colors.border }}><ImageIcon className="w-3 h-3" /></Button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {config.type === "embed" && (config.embeds || []).length < 3 && (
                    <button onClick={() => setConfig({ ...config, embeds: [...(config.embeds || []), { title: "", description: "", color: "#5865f2", author: { name: "", icon_url: "" }, footer: { text: "", icon_url: "" }, thumbnail: "", image: "" }] })}
                      className="w-full h-12 rounded-2xl flex items-center justify-center gap-2 text-sm transition-all"
                      style={{ border: `1px dashed ${colors.border}`, color: colors.sub }}>
                      <Plus className="w-4 h-4" />
                      {isAr ? "إضافة Container" : "Add Container"}
                    </button>
                  )}
                </>
              )}

              {/* ── STEP 2: Buttons ── */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <Button size="sm" onClick={() => setConfig({ ...config, buttons: [...(config.buttons || []), mkButton()] })}
                        disabled={(config.buttons || []).length >= 25}
                        className="text-xs rounded-xl gap-1.5"
                        style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                        <Plus className="w-3 h-3" />
                        {isAr ? "إضافة زر" : "Add Button"}
                      </Button>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "الأزرار" : "Buttons"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "أزرار تفاعلية (أقصى 25)" : "Interactive buttons (max 25)"}</p>
                      </div>
                    </div>

                    {(config.buttons || []).length === 0 && (
                      <p className="text-center text-xs py-6" style={subColor}>{isAr ? "لا توجد أزرار. اضغط إضافة." : "No buttons yet. Click Add."}</p>
                    )}

                    <div className="space-y-3">
                      {(config.buttons || []).map((btn: any) => (
                        <div key={btn.id} className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                          {/* Header */}
                          <div className="p-4 flex items-center justify-between cursor-pointer"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}
                            onClick={() => setExpandedBtn(expandedBtn === btn.id ? null : btn.id)}>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-7 w-7" onClick={(e) => {
                                e.stopPropagation();
                                setConfig({ ...config, buttons: config.buttons.filter((b: any) => b.id !== btn.id) });
                              }}><Trash2 className="w-3 h-3" /></Button>
                              <span className="text-lg">{emojiDisplay(btn.emoji)}</span>
                              <span className="font-medium text-sm">{btn.label || "Button"}</span>
                              <div className="w-3 h-3 rounded-full" style={{ background: BUTTON_STYLES.find(s => s.id === btn.style)?.hex || "#5865f2" }} />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", color: colors.sub }}>
                                {ACTION_TYPES.find(a => a.id === btn.actionType)?.[isAr ? "labelAr" : "labelEn"]}
                              </span>
                              <ChevronRight className={`w-4 h-4 transition-transform ${expandedBtn === btn.id ? "rotate-90" : ""}`} style={subColor} />
                            </div>
                          </div>

                          {expandedBtn === btn.id && (
                            <div className="p-4 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                              <div className="grid grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "اسم الزر" : "Label"}</Label>
                                  <Input value={btn.label || ""} onChange={(e) => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, label: e.target.value } : b) })} className={inputClass} />
                                </div>
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الإيموجي" : "Emoji"}</Label>
                                  <button type="button" onClick={() => setEmojiTarget({ type: "button", id: btn.id })}
                                    className="w-full h-10 rounded-xl flex items-center justify-between px-3"
                                    style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}` }}>
                                    <ChevronRight className="w-3 h-3" style={subColor} />
                                    {emojiDisplay(btn.emoji)}
                                  </button>
                                </div>
                              </div>

                              {/* Style */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "لون الزر" : "Button Color"}</Label>
                                <div className="grid grid-cols-4 gap-2">
                                  {BUTTON_STYLES.map(s => (
                                    <button key={s.id} onClick={() => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, style: s.id } : b) })}
                                      className="h-9 rounded-xl text-[10px] font-bold transition-all"
                                      style={btn.style === s.id
                                        ? { border: `2px solid ${s.hex}`, background: s.hex + "22", color: colors.text }
                                        : { border: `1px solid ${colors.border}`, background: isDark ? "rgba(0,0,0,0.2)" : "transparent", color: colors.sub }}>
                                      <div className="flex items-center justify-center gap-1">
                                        <div className={`w-2 h-2 rounded-full ${s.bg}`} />
                                        {s.id}
                                      </div>
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Action Type */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "نوع الإجراء" : "Action Type"}</Label>
                                <div className="grid grid-cols-2 gap-2">
                                  {ACTION_TYPES.map(a => (
                                    <button key={a.id} onClick={() => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, actionType: a.id } : b) })}
                                      className="h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all"
                                      style={btn.actionType === a.id
                                        ? { border: `1.5px solid ${colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                                        : { border: `1px solid ${colors.border}`, background: "transparent", color: colors.sub }}>
                                      {a.icon}{isAr ? a.labelAr : a.labelEn}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Reply config */}
                              {btn.actionType === "reply" && (
                                <div className="space-y-3 p-3 rounded-xl" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "محتوى الرد" : "Reply Content"}</Label>
                                  <textarea value={btn.reply?.content || ""} onChange={(e) => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, reply: { ...b.reply, content: e.target.value } } : b) })}
                                    placeholder={isAr ? "الرد الذي يُرسل للمستخدم..." : "Reply sent to the user..."}
                                    className="w-full min-h-[70px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                                    style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                                  <div className="flex items-center gap-3">
                                    <Switch checked={btn.reply?.ephemeral !== false}
                                      onCheckedChange={(v) => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, reply: { ...b.reply, ephemeral: v } } : b) })} />
                                    <div className="flex items-center gap-1.5">
                                      {btn.reply?.ephemeral !== false ? <Eye className="w-3.5 h-3.5" style={subColor} /> : <EyeOff className="w-3.5 h-3.5" style={subColor} />}
                                      <span className="text-xs" style={subColor}>{isAr ? (btn.reply?.ephemeral !== false ? "سري (يراه الفاعل فقط)" : "عام (يراه الكل)") : (btn.reply?.ephemeral !== false ? "Ephemeral (only sender)" : "Public (everyone)")}</span>
                                    </div>
                                  </div>
                                </div>
                              )}

                              {/* Role config */}
                              {["give_role", "remove_role", "toggle_role"].includes(btn.actionType) && (
                                <div className="space-y-1.5">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الرتبة" : "Role"}</Label>
                                  <Select value={btn.roleId || "__none__"} onValueChange={(v) => setConfig({ ...config, buttons: config.buttons.map((b: any) => b.id === btn.id ? { ...b, roleId: v === "__none__" ? "" : v } : b) })}>
                                    <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                      <SelectValue placeholder={isAr ? "اختر رتبة" : "Select role"} />
                                    </SelectTrigger>
                                    <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                      <SelectItem value="__none__"><span style={subColor}>{isAr ? "بدون" : "None"}</span></SelectItem>
                                      {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 3: Select Menus ── */}
              {step === 3 && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <Button size="sm" onClick={() => setConfig({ ...config, selects: [...(config.selects || []), mkSelect()] })}
                        disabled={(config.selects || []).length >= 5}
                        className="text-xs rounded-xl gap-1.5"
                        style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                        <Plus className="w-3 h-3" />
                        {isAr ? "إضافة قائمة" : "Add Select"}
                      </Button>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "القوائم المنسدلة" : "Select Menus"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "أقصى 5 قوائم، 25 خيار لكل قائمة" : "Max 5 menus, 25 options each"}</p>
                      </div>
                    </div>

                    {(config.selects || []).length === 0 && (
                      <p className="text-center text-xs py-6" style={subColor}>{isAr ? "لا توجد قوائم بعد." : "No select menus yet."}</p>
                    )}

                    <div className="space-y-3">
                      {(config.selects || []).map((sel: any, si: number) => (
                        <div key={sel.id} className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                          {/* Select Header */}
                          <div className="p-4 flex items-center justify-between cursor-pointer"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}
                            onClick={() => setExpandedSelect(expandedSelect === sel.id ? null : sel.id)}>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-7 w-7" onClick={(e) => {
                                e.stopPropagation();
                                setConfig({ ...config, selects: config.selects.filter((s: any) => s.id !== sel.id) });
                              }}><Trash2 className="w-3 h-3" /></Button>
                              <List className="w-4 h-4" style={subColor} />
                              <span className="font-medium text-sm">{sel.placeholder || (isAr ? `قائمة ${si + 1}` : `Select ${si + 1}`)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px]" style={subColor}>{sel.options?.length || 0} {isAr ? "خيارات" : "options"}</span>
                              <ChevronRight className={`w-4 h-4 transition-transform ${expandedSelect === sel.id ? "rotate-90" : ""}`} style={subColor} />
                            </div>
                          </div>

                          {expandedSelect === sel.id && (
                            <div className="p-4 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                              {/* Placeholder */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "نص القائمة (Placeholder)" : "Placeholder"}</Label>
                                <Input value={sel.placeholder || ""} onChange={(e) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, placeholder: e.target.value } : s) })} className={inputClass} placeholder="Choose an option..." />
                              </div>

                              {/* Options */}
                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <Label className="text-[10px]" style={subColor}>{isAr ? "الخيارات" : "Options"}</Label>
                                  <Button size="sm" onClick={() => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: [...(s.options || []), mkOption()] } : s) })}
                                    disabled={(sel.options || []).length >= 25}
                                    className="text-[10px] h-7 rounded-lg gap-1"
                                    style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                                    <Plus className="w-2.5 h-2.5" />
                                    {isAr ? "خيار" : "Option"}
                                  </Button>
                                </div>

                                {(sel.options || []).map((opt: any, oi: number) => (
                                  <div key={opt.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                                    {/* Option header */}
                                    <div className="px-3 py-2.5 flex items-center justify-between cursor-pointer"
                                      style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.02)" }}
                                      onClick={() => setExpandedOpt(expandedOpt === opt.id ? null : opt.id)}>
                                      <div className="flex items-center gap-2">
                                        <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-6 w-6" onClick={(e) => {
                                          e.stopPropagation();
                                          setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.filter((o: any) => o.id !== opt.id) } : s) });
                                        }}><Trash2 className="w-2.5 h-2.5" /></Button>
                                        {emojiDisplay(opt.emoji)}
                                        <span className="text-xs font-medium">{opt.label || `Option ${oi + 1}`}</span>
                                      </div>
                                      <ChevronRight className={`w-3.5 h-3.5 transition-transform ${expandedOpt === opt.id ? "rotate-90" : ""}`} style={subColor} />
                                    </div>

                                    {expandedOpt === opt.id && (
                                      <div className="p-3 space-y-3" style={{ borderTop: `1px solid ${colors.border}` }}>
                                        <div className="grid grid-cols-2 gap-2">
                                          <div className="space-y-1">
                                            <Label className="text-[9px]" style={subColor}>{isAr ? "الاسم" : "Label"}</Label>
                                            <Input value={opt.label || ""} onChange={(e) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, label: e.target.value } : o) } : s) })} className={inputClass} />
                                          </div>
                                          <div className="space-y-1">
                                            <Label className="text-[9px]" style={subColor}>{isAr ? "الإيموجي" : "Emoji"}</Label>
                                            <button type="button" onClick={() => setEmojiTarget({ type: "select_opt", id: sel.id, optId: opt.id })}
                                              className="w-full h-10 rounded-xl flex items-center justify-between px-3"
                                              style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}` }}>
                                              <ChevronRight className="w-3 h-3" style={subColor} />
                                              {emojiDisplay(opt.emoji)}
                                            </button>
                                          </div>
                                        </div>
                                        <div className="space-y-1">
                                          <Label className="text-[9px]" style={subColor}>{isAr ? "الوصف (اختياري)" : "Description (optional)"}</Label>
                                          <Input value={opt.description || ""} onChange={(e) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, description: e.target.value } : o) } : s) })} className={inputClass} maxLength={100} />
                                        </div>

                                        {/* Action type */}
                                        <div className="space-y-1">
                                          <Label className="text-[9px]" style={subColor}>{isAr ? "نوع الإجراء" : "Action"}</Label>
                                          <div className="grid grid-cols-2 gap-1.5">
                                            {ACTION_TYPES.map(a => (
                                              <button key={a.id} onClick={() => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, actionType: a.id } : o) } : s) })}
                                                className="h-8 rounded-lg text-[10px] font-semibold flex items-center justify-center gap-1.5 transition-all"
                                                style={opt.actionType === a.id
                                                  ? { border: `1.5px solid ${colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                                                  : { border: `1px solid ${colors.border}`, background: "transparent", color: colors.sub }}>
                                                {a.icon}{isAr ? a.labelAr : a.labelEn}
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        {opt.actionType === "reply" && (
                                          <div className="space-y-2 p-3 rounded-xl" style={{ background: isDark ? "rgba(0,0,0,0.15)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                                            <textarea value={opt.reply?.content || ""} onChange={(e) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, reply: { ...o.reply, content: e.target.value } } : o) } : s) })}
                                              placeholder={isAr ? "الرد..." : "Reply..."}
                                              className="w-full min-h-[60px] rounded-xl p-3 text-xs focus:outline-none resize-none"
                                              style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}`, color: colors.text }} />
                                            <div className="flex items-center gap-2">
                                              <Switch checked={opt.reply?.ephemeral !== false}
                                                onCheckedChange={(v) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, reply: { ...o.reply, ephemeral: v } } : o) } : s) })} />
                                              <span className="text-[10px]" style={subColor}>{isAr ? "سري" : "Ephemeral"}</span>
                                            </div>
                                          </div>
                                        )}

                                        {["give_role", "remove_role", "toggle_role"].includes(opt.actionType) && (
                                          <Select value={opt.roleId || "__none__"} onValueChange={(v) => setConfig({ ...config, selects: config.selects.map((s: any) => s.id === sel.id ? { ...s, options: s.options.map((o: any) => o.id === opt.id ? { ...o, roleId: v === "__none__" ? "" : v } : o) } : s) })}>
                                            <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                              <SelectValue placeholder={isAr ? "اختر رتبة" : "Select role"} />
                                            </SelectTrigger>
                                            <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                              <SelectItem value="__none__"><span style={subColor}>{isAr ? "بدون" : "None"}</span></SelectItem>
                                              {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                                            </SelectContent>
                                          </Select>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 4: Reactions ── */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="p-5 rounded-2xl space-y-4" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <Button size="sm" onClick={() => setConfig({ ...config, reactions: [...(config.reactions || []), mkReaction()] })}
                        disabled={(config.reactions || []).length >= 20}
                        className="text-xs rounded-xl gap-1.5"
                        style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)", color: colors.text }}>
                        <Plus className="w-3 h-3" />
                        {isAr ? "إضافة رياكشن" : "Add Reaction"}
                      </Button>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "الرياكشن" : "Reactions"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "رياكشن تعطي أو تسحب رتبة" : "Reactions that give or remove roles"}</p>
                      </div>
                    </div>

                    {(config.reactions || []).length === 0 && (
                      <p className="text-center text-xs py-6" style={subColor}>{isAr ? "لا توجد رياكشن بعد." : "No reactions yet."}</p>
                    )}

                    <div className="space-y-3">
                      {(config.reactions || []).map((rxn: any) => (
                        <div key={rxn.id} className="rounded-2xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                          <div className="p-4 flex items-center justify-between cursor-pointer"
                            style={{ background: isDark ? "rgba(0,0,0,0.2)" : "rgba(0,0,0,0.02)" }}
                            onClick={() => setExpandedRxn(expandedRxn === rxn.id ? null : rxn.id)}>
                            <div className="flex items-center gap-2">
                              <Button variant="ghost" size="icon" className="text-red-500/50 hover:text-red-500 h-7 w-7" onClick={(e) => {
                                e.stopPropagation();
                                setConfig({ ...config, reactions: config.reactions.filter((r: any) => r.id !== rxn.id) });
                              }}><Trash2 className="w-3 h-3" /></Button>
                              <span className="text-2xl">{emojiDisplay(rxn.emoji)}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.06)", color: colors.sub }}>
                                {ROLE_ACTION_TYPES.find(a => a.id === rxn.actionType)?.[isAr ? "labelAr" : "labelEn"]}
                              </span>
                              <ChevronRight className={`w-4 h-4 transition-transform ${expandedRxn === rxn.id ? "rotate-90" : ""}`} style={subColor} />
                            </div>
                          </div>

                          {expandedRxn === rxn.id && (
                            <div className="p-4 space-y-4" style={{ borderTop: `1px solid ${colors.border}` }}>
                              {/* Emoji */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "الإيموجي" : "Emoji"}</Label>
                                <button type="button" onClick={() => setEmojiTarget({ type: "reaction", id: rxn.id })}
                                  className="w-full h-12 rounded-xl flex items-center justify-between px-4"
                                  style={{ background: isDark ? "rgba(0,0,0,0.2)" : "#f9f9f9", border: `1px solid ${colors.border}` }}>
                                  <span className="text-xs" style={subColor}>{isAr ? "اضغط لاختيار إيموجي" : "Click to pick emoji"}</span>
                                  <span className="text-2xl">{emojiDisplay(rxn.emoji)}</span>
                                </button>
                              </div>

                              {/* Action type */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "نوع الإجراء" : "Action"}</Label>
                                <div className="grid grid-cols-3 gap-2">
                                  {ROLE_ACTION_TYPES.map(a => (
                                    <button key={a.id} onClick={() => setConfig({ ...config, reactions: config.reactions.map((r: any) => r.id === rxn.id ? { ...r, actionType: a.id } : r) })}
                                      className="h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all"
                                      style={rxn.actionType === a.id
                                        ? { border: `1.5px solid ${colors.text}`, background: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)", color: colors.text }
                                        : { border: `1px solid ${colors.border}`, background: "transparent", color: colors.sub }}>
                                      {a.icon}{isAr ? a.labelAr : a.labelEn}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Role */}
                              <div className="space-y-1.5">
                                <Label className="text-[10px]" style={subColor}>{isAr ? "الرتبة" : "Role"}</Label>
                                <Select value={rxn.roleId || "__none__"} onValueChange={(v) => setConfig({ ...config, reactions: config.reactions.map((r: any) => r.id === rxn.id ? { ...r, roleId: v === "__none__" ? "" : v } : r) })}>
                                  <SelectTrigger className={`h-10 rounded-xl text-xs ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                                    <SelectValue placeholder={isAr ? "اختر رتبة" : "Select role"} />
                                  </SelectTrigger>
                                  <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                                    <SelectItem value="__none__"><span style={subColor}>{isAr ? "بدون" : "None"}</span></SelectItem>
                                    {roles.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ── STEP 5: Destination ── */}
              {step === 5 && (
                <div className="space-y-4">
                  <div className="p-6 rounded-2xl space-y-5" style={cardStyle}>
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.05)" }}>
                        <Zap className="w-5 h-5" style={subColor} />
                      </div>
                      <div className={isAr ? "text-right" : "text-left"}>
                        <h3 className="font-medium text-sm">{isAr ? "قناة الإرسال" : "Target Channel"}</h3>
                        <p className="text-xs" style={subColor}>{isAr ? "القناة التي سترسل إليها اللوحة" : "Where the panel will be sent"}</p>
                      </div>
                    </div>
                    <Select value={config.targetChannel || "__none__"} onValueChange={(v) => setConfig({ ...config, targetChannel: v === "__none__" ? "" : v })}>
                      <SelectTrigger className={`h-12 rounded-xl text-sm ${isDark ? "bg-black/20 border-white/10" : "bg-gray-50 border-gray-200"}`}>
                        <SelectValue placeholder={isAr ? "اختر قناة" : "Select channel"} />
                      </SelectTrigger>
                      <SelectContent style={{ background: colors.card, border: `1px solid ${colors.border}`, color: colors.text }}>
                        <SelectItem value="__none__"><span style={subColor}>{isAr ? "بدون" : "None"}</span></SelectItem>
                        {channels.map(c => (
                          <SelectItem key={c.id} value={c.id}>
                            <div className="flex items-center gap-2">
                              <Hash className="w-3.5 h-3.5" style={subColor} />
                              {c.name}
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Summary */}
                  {config.targetChannel && (
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <p className="text-xs font-semibold" style={subColor}>{isAr ? "ملخص الإعدادات" : "Settings Summary"}</p>
                      <div className="space-y-2">
                        {[
                          { label: isAr ? "النوع" : "Type", value: config.type === "embed" ? `Component V2 (${(config.embeds || []).length} containers)` : "Text" },
                          { label: isAr ? "الأزرار" : "Buttons", value: `${(config.buttons || []).length}` },
                          { label: isAr ? "القوائم" : "Selects", value: `${(config.selects || []).length}` + ((config.selects || []).length > 0 ? ` (${(config.selects || []).reduce((a: number, s: any) => a + (s.options?.length || 0), 0)} options)` : "") },
                          { label: isAr ? "الرياكشن" : "Reactions", value: `${(config.reactions || []).length}` },
                          { label: isAr ? "القناة" : "Channel", value: `#${channels.find(c => c.id === config.targetChannel)?.name || config.targetChannel}` },
                        ].map(item => (
                          <div key={item.label} className="flex items-center justify-between text-xs">
                            <span style={subColor}>{item.label}</span>
                            <span className="font-medium">{item.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          <div className="flex items-center justify-between pt-2">
            <Button variant="ghost" onClick={() => setStep(s => s - 1)} disabled={step === 1}
              className="rounded-xl h-11 px-5" style={{ color: colors.sub }}>
              {isAr ? "رجوع" : "Back"}
            </Button>
            {step < 5 ? (
              <Button onClick={() => setStep(s => s + 1)} className="rounded-xl h-11 px-8 font-semibold"
                style={{ background: colors.text, color: colors.bg }}>
                {isAr ? "متابعة" : "Next"}
              </Button>
            ) : (
              <Button onClick={handleFinish} disabled={isSaving || !config.targetChannel}
                className="rounded-xl h-11 px-8 font-semibold gap-2"
                style={{ background: colors.text, color: colors.bg }}>
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isAr ? "حفظ وإرسال" : "Save & Send"}
              </Button>
            )}
          </div>
        </motion.div>
      </div>

      {/* Emoji Picker Overlay */}
      {emojiTarget && (
        <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
          onClick={() => setEmojiTarget(null)}>
          <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={(e) => e.stopPropagation()}>
            <Picker data={data} custom={customEmojis} onEmojiSelect={onEmojiSelect} theme={isDark ? "dark" : "light"} perLine={8} />
          </div>
        </div>
      )}
    </div>
  );
}
