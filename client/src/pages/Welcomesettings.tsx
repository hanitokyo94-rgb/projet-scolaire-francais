import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2, MessageSquare, Image as ImageIcon, Settings2, UserPlus,
  LogOut, Bell, Trash2, Hash, Clock, LayoutTemplate, Move, Zap, Smile, Plus, X
} from "lucide-react";
import axios from "axios";
import Picker from "@emoji-mart/react";
import emojiData from "@emoji-mart/data";

const ORANGE = "#E8380D";
const RED    = "#ED4245";
const GREEN  = "#57F287";

const BOOST_PURPLE = "#FF73FA";

const TABS = [
  { id: "settings", label: "الإعدادات", icon: Settings2 },
  { id: "message",  label: "الرسالة",   icon: MessageSquare },
  { id: "image",    label: "الصورة",    icon: ImageIcon },
  { id: "boost",    label: "الشكر 🚀",  icon: Zap },
];

interface MsgSettings {
  enabled: boolean;
  type: "text" | "embed";
  content: string;
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
}

interface BoostMsgSettings {
  enabled: boolean;
  channelId: string;
  type: "text" | "embed";
  content: string;
  embedColor: string;
  embedTitle: string;
  embedDescription: string;
  embedThumbnail: string;
  embedFooter: string;
  reactions: string[];
}

interface WelcomeSettings {
  enabled: boolean;
  channelId: string;
  welcomeMsg: MsgSettings;
  goodbyeMsg: MsgSettings;
  boostMsg: BoostMsgSettings;
  greet: {
    enabled: boolean;
    channelId: string;
    message: string;
    duration: number;
  };
  image: {
    enabled: boolean;
    useDefault: boolean;
    backgroundPath: string;
    avatarPos:  { x: number; y: number };
    namePos:    { x: number; y: number };
    textPos:    { x: number; y: number };
    avatarSize: number;
    nameFontSize: number;
    textFontSize: number;
    welcomeText: string;
    avatarShape: "circle" | "square";
  };
}

const DEFAULT: WelcomeSettings = {
  enabled: false,
  channelId: "",
  welcomeMsg: {
    enabled: false, type: "text",
    content: "مرحباً {user} في {server}! 🎉",
    embedColor: "#E8380D",
    embedTitle: "مرحباً بك! 👋",
    embedDescription: "أهلاً بك في {server}، نتمنى لك وقتاً ممتعاً!",
  },
  goodbyeMsg: {
    enabled: false, type: "text",
    content: "وداعاً {user}! نتمنى أن تعود قريباً 👋",
    embedColor: RED,
    embedTitle: "وداعاً! 👋",
    embedDescription: "غادر {user} السيرفر",
  },
  boostMsg: {
    enabled: false,
    channelId: "",
    type: "embed",
    content: "شكراً {user} على دعم {server}! 🚀💜",
    embedColor: "#FF73FA",
    embedTitle: "شكراً على الـ Boost! 🚀",
    embedDescription: "شكراً جزيلاً {user} على دعم {server}!\nأنت رائع 💜",
    embedThumbnail: "",
    embedFooter: "",
    reactions: ["🚀", "💜", "⭐"],
  },
  greet: { enabled: false, channelId: "", message: "أهلاً {user}! مرحباً في {server} 🎉", duration: 30 },
  image: {
    enabled: false, useDefault: true, backgroundPath: "",
    avatarPos:  { x: 50, y: 32 },
    namePos:    { x: 50, y: 60 },
    textPos:    { x: 50, y: 76 },
    avatarSize:   80,
    nameFontSize: 22,
    textFontSize: 15,
    welcomeText: "Welcome to the server!",
    avatarShape: "circle",
  },
};

type DragKey = "avatar" | "name" | "text";

/* ─── Image Preview — drag to move, 2-finger pinch to resize ────── */
function ImagePreview({ img, onChange, bgPreviewUrl, isDark, colors }: {
  img: WelcomeSettings["image"];
  onChange: (v: WelcomeSettings["image"]) => void;
  bgPreviewUrl: string;
  isDark: boolean;
  colors: any;
}) {
  const isCircle = img.avatarShape !== "square";
  const previewRef  = useRef<HTMLDivElement>(null);
  const [bgSize, setBgSize] = useState<{ w: number; h: number }>({ w: 700, h: 300 });

  useEffect(() => {
    if (!bgPreviewUrl) { setBgSize({ w: 700, h: 300 }); return; }
    const img2 = new Image();
    img2.onload = () => setBgSize({ w: img2.naturalWidth, h: img2.naturalHeight });
    img2.onerror = () => setBgSize({ w: 700, h: 300 });
    img2.src = bgPreviewUrl;
  }, [bgPreviewUrl]);

  /* Scale: ratio of preview element width → actual image width */
  const [previewScale, setPreviewScale] = useState(1);
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const update = () => setPreviewScale(el.getBoundingClientRect().width / bgSize.w);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [bgSize.w]);

  const [dragging, setDragging] = useState<DragKey | null>(null);
  const [selected, setSelected] = useState<DragKey | null>(null);
  const dragOffset  = useRef({ ox: 0, oy: 0 });
  const pinchRef    = useRef<{ dist: number; size: number; key: DragKey } | null>(null);

  const posMap: Record<DragKey, "avatarPos" | "namePos" | "textPos"> = {
    avatar: "avatarPos", name: "namePos", text: "textPos",
  };
  const sizeKey: Record<DragKey, "avatarSize" | "nameFontSize" | "textFontSize"> = {
    avatar: "avatarSize", name: "nameFontSize", text: "textFontSize",
  };
  const sizeLimits: Record<DragKey, [number, number]> = {
    avatar: [1, 9999], name: [1, 9999], text: [1, 9999],
  };

  const getDist = (t: TouchList) =>
    Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

  /* Element drag start — 1 finger only */
  const onElTouchStart = (key: DragKey, e: React.TouchEvent) => {
    e.stopPropagation();
    if (e.touches.length === 1) {
      e.preventDefault();
      if (!previewRef.current) return;
      const rect = previewRef.current.getBoundingClientRect();
      const pos  = img[posMap[key]];
      dragOffset.current = {
        ox: e.touches[0].clientX - rect.left - (pos.x / 100) * rect.width,
        oy: e.touches[0].clientY - rect.top  - (pos.y / 100) * rect.height,
      };
      setDragging(key);
      setSelected(key);
    }
  };

  const onElMouseDown = (key: DragKey, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (!previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    const pos  = img[posMap[key]];
    dragOffset.current = {
      ox: e.clientX - rect.left - (pos.x / 100) * rect.width,
      oy: e.clientY - rect.top  - (pos.y / 100) * rect.height,
    };
    setDragging(key);
    setSelected(key);
  };

  /* Container 2-finger pinch start */
  const onContainerTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && selected) {
      e.preventDefault();
      pinchRef.current = {
        dist: getDist(e.touches),
        size: (img as any)[sizeKey[selected]],
        key:  selected,
      };
    } else if (e.touches.length === 1) {
      setSelected(null);
    }
  };

  const onMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!previewRef.current) return;
    const te = e as TouchEvent;
    const me = e as MouseEvent;

    /* Pinch resize */
    if (te.touches?.length === 2 && pinchRef.current) {
      e.preventDefault();
      const { dist, size, key } = pinchRef.current;
      const ratio   = getDist(te.touches) / dist;
      const [lo, hi] = sizeLimits[key];
      const newSize  = Math.round(Math.min(hi, Math.max(lo, size * ratio)));
      onChange({ ...img, [sizeKey[key]]: newSize });
      return;
    }

    /* Single-finger drag */
    if (!dragging) return;
    const rect    = previewRef.current.getBoundingClientRect();
    const clientX = te.touches ? te.touches[0].clientX : me.clientX;
    const clientY = te.touches ? te.touches[0].clientY : me.clientY;
    const x = Math.min(95, Math.max(5, ((clientX - rect.left - dragOffset.current.ox) / rect.width)  * 100));
    const y = Math.min(95, Math.max(5, ((clientY - rect.top  - dragOffset.current.oy) / rect.height) * 100));
    onChange({ ...img, [posMap[dragging]]: { x: Math.round(x), y: Math.round(y) } });
  }, [dragging, img, onChange]);

  const stopAll = useCallback(() => {
    setDragging(null);
    pinchRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup",   stopAll);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend",  stopAll);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup",   stopAll);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend",  stopAll);
    };
  }, [onMove, stopAll]);

  const els: { key: DragKey; label: string; color: string }[] = [
    { key: "avatar", label: "Avatar", color: ORANGE },
    { key: "name",   label: "الاسم", color: GREEN  },
    { key: "text",   label: "النص",  color: "#FEE75C" },
  ];

  const [zoom, setZoom] = useState(1);

  /* Selected element's current size for the slider */
  const selSize = selected
    ? (img as any)[sizeKey[selected]] as number
    : 0;
  const selColor = selected ? els.find(e => e.key === selected)!.color : ORANGE;

  return (
    <div className="space-y-2">

      {/* ── Zoom controls ── */}
      <div className="flex items-center gap-2">
        <span className="text-[10px] shrink-0" style={{ color: colors.sub }}>تكبير المعاينة</span>
        <input
          type="range" min={0.5} max={3} step={0.1}
          value={zoom}
          onChange={e => setZoom(+e.target.value)}
          className="flex-1 h-1.5 rounded-full cursor-pointer"
          style={{ accentColor: ORANGE }}
        />
        <button
          onClick={() => setZoom(1)}
          className="text-[10px] px-2 py-0.5 rounded-lg shrink-0"
          style={{ background: isDark ? "rgba(255,255,255,0.08)" : "#EBEBEB", color: colors.sub }}>
          {Math.round(zoom * 100)}%
        </button>
      </div>

      {/* ── Scrollable zoom wrapper ── */}
      <div style={{ overflowX: "auto", overflowY: "hidden", borderRadius: "1rem" }}>
        <div
          ref={previewRef}
          className="relative overflow-hidden select-none"
          style={{
            width: zoom <= 1 ? "100%" : `${Math.round(zoom * 100)}%`,
            aspectRatio: `${bgSize.w}/${bgSize.h}`,
            minWidth: zoom <= 1 ? undefined : `${Math.round(zoom * 100)}%`,
            background: bgPreviewUrl
              ? `url(${bgPreviewUrl}) center/cover no-repeat`
              : "linear-gradient(135deg, #1a1c2e 0%, #2d1b69 50%, #11101d 100%)",
            border: `2px solid ${selected ? ORANGE : colors.border}`,
            cursor: dragging ? "grabbing" : "default",
            touchAction: "none",
          }}
          onTouchStart={onContainerTouchStart}
          onClick={() => setSelected(null)}
        >
          <div className="absolute inset-0" style={{ background: "rgba(0,0,0,0.35)" }} />

          {/* Draggable elements */}
          {els.map(el => {
            const pos   = img[posMap[el.key]];
            const isAv  = el.key === "avatar";
            const sz    = isAv ? Math.round(img.avatarSize * previewScale) : undefined;
            const isSel = selected === el.key;
            const cornerR = Math.round(img.avatarSize * previewScale * 0.12);
            return (
              <div
                key={el.key}
                onMouseDown={e => onElMouseDown(el.key, e)}
                onTouchStart={e => onElTouchStart(el.key, e)}
                className="absolute flex items-center justify-center cursor-grab active:cursor-grabbing"
                style={{
                  left: `${pos.x}%`,
                  top:  `${pos.y}%`,
                  transform: "translate(-50%, -50%)",
                  zIndex: 10,
                  width:        isAv ? sz : undefined,
                  height:       isAv ? sz : undefined,
                  borderRadius: isAv ? (isCircle ? "50%" : `${cornerR}px`) : undefined,
                  background:   isAv ? `${el.color}80` : "transparent",
                  border: isSel
                    ? `2px solid ${el.color}`
                    : isAv ? `2px solid ${el.color}88` : "none",
                  boxShadow: isSel ? `0 0 0 4px ${el.color}35` : "none",
                  whiteSpace: "nowrap",
                }}
              >
                {isAv ? (
                  <span className="text-white/80 text-xs font-bold">AV</span>
                ) : (
                  <span
                    className="font-bold"
                    style={{
                      color: "white",
                      fontSize: Math.round((el.key === "name" ? img.nameFontSize : img.textFontSize) * previewScale),
                      textShadow: "0 1px 8px rgba(0,0,0,0.9)",
                    }}
                  >
                    {el.key === "name" ? "Username" : img.welcomeText}
                  </span>
                )}
                <span
                  className="absolute -top-5 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded text-[9px] font-bold pointer-events-none"
                  style={{ background: el.color, color: "#fff", opacity: isSel ? 1 : 0.6 }}
                >
                  {el.label}
                </span>
              </div>
            );
          })}

          {/* Bottom bar — element selectors */}
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-2 py-1.5"
            style={{ background: "rgba(0,0,0,0.55)", backdropFilter: "blur(8px)" }}>
            <div className="flex gap-1.5">
              {els.map(el => (
                <button
                  key={el.key}
                  onClick={e => { e.stopPropagation(); setSelected(el.key === selected ? null : el.key); }}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition-all"
                  style={{
                    background: selected === el.key ? el.color : "rgba(255,255,255,0.1)",
                    color: selected === el.key ? "#fff" : el.color,
                    border: `1px solid ${selected === el.key ? el.color : "rgba(255,255,255,0.15)"}`,
                  }}>
                  <Move className="w-3 h-3" />{el.label}
                </button>
              ))}
            </div>
            <span className="text-[9px] font-mono text-white/40 pr-1">{bgSize.w}×{bgSize.h}</span>
          </div>
        </div>
      </div>

      {/* ── Size slider (mobile-friendly) — appears when element selected ── */}
      {selected && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl"
          style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#F5F5F5", border: `1px solid ${selColor}` }}>
          <span className="text-[10px] font-bold shrink-0" style={{ color: selColor }}>
            {els.find(e => e.key === selected)!.label}
          </span>
          <input
            type="range"
            min={1} max={selected === "avatar" ? 500 : 200} step={1}
            value={selSize}
            onChange={e => onChange({ ...img, [sizeKey[selected]]: +e.target.value })}
            className="flex-1 h-2 rounded-full cursor-pointer"
            style={{ accentColor: selColor }}
          />
          <span className="text-[10px] font-mono shrink-0 w-10 text-center"
            style={{ color: selColor }}>{selSize}px</span>
        </div>
      )}

      {/* PC-friendly number inputs for precise control */}
      <div className="grid grid-cols-3 gap-2">
        {els.map(el => {
          const pos  = img[posMap[el.key]];
          const sk   = sizeKey[el.key];
          const [lo, hi] = sizeLimits[el.key];
          const numInput = (label: string, val: number, onCh: (n: number) => void, min: number, max: number) => (
            <div className="flex items-center gap-1">
              <span className="text-[9px] w-3 shrink-0" style={{ color: el.color }}>{label}</span>
              <input
                type="number" value={val} min={min} max={max}
                onChange={e => onCh(Math.min(max, Math.max(min, +e.target.value)))}
                className="w-full h-6 rounded-lg px-1.5 text-[10px] outline-none text-center"
                style={{ background: isDark ? "rgba(255,255,255,0.08)" : "#EBEBEB", color: colors.text, border: `1px solid ${colors.border}` }}
              />
            </div>
          );
          return (
            <div key={el.key} className="px-2.5 py-2 rounded-xl space-y-1.5"
              style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#F5F5F5", border: `1px solid ${selected === el.key ? el.color : colors.border}` }}>
              <span className="font-bold text-[10px] block" style={{ color: el.color }}>{el.label}</span>
              {numInput("X", pos.x, n => onChange({ ...img, [posMap[el.key]]: { ...pos, x: n } }), 5, 95)}
              {numInput("Y", pos.y, n => onChange({ ...img, [posMap[el.key]]: { ...pos, y: n } }), 5, 95)}
              {numInput("S", (img as any)[sk], n => onChange({ ...img, [sk]: n }), lo, hi)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────────────── */
export default function Welcomesettings() {
  const { isDark, colors } = useAppTheme();
  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();

  const [tab, setTab]           = useState("settings");
  const [settings, setSettings] = useState<WelcomeSettings>({ ...DEFAULT });
  const [initial,  setInitial]  = useState<WelcomeSettings | null>(null);
  const [channels, setChannels] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [bgPreviewUrl, setBgPreviewUrl] = useState("");
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const cardStyle  = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = {
    background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
    border: `1px solid ${colors.border}`,
    color: colors.text,
  };
  const hasChanges = initial ? JSON.stringify(settings) !== JSON.stringify(initial) : false;

  useEffect(() => {
    if (!guildId) return;
    const load = async () => {
      setIsLoading(true);
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const headers = { Authorization: `Bearer ${session.token}` };
        const [chRes, wRes] = await Promise.all([
          axios.get(`/api/guilds/${guildId}/channels`, { headers }).catch(() => ({ data: [] })),
          axios.get(`/api/welcome/${guildId}`, { headers }).catch(() => ({ data: null })),
        ]);
        setChannels(Array.isArray(chRes.data) ? chRes.data : []);
        if (wRes.data) {
          const merged: WelcomeSettings = {
            ...DEFAULT, ...wRes.data,
            welcomeMsg: { ...DEFAULT.welcomeMsg, ...(wRes.data.welcomeMsg || {}) },
            goodbyeMsg: { ...DEFAULT.goodbyeMsg, ...(wRes.data.goodbyeMsg || {}) },
            boostMsg:   { ...DEFAULT.boostMsg,   ...(wRes.data.boostMsg   || {}) },
            greet:      { ...DEFAULT.greet,      ...(wRes.data.greet      || {}) },
            image:      { ...DEFAULT.image,      ...(wRes.data.image      || {}) },
          };
          setSettings(merged);
          setInitial(JSON.parse(JSON.stringify(merged)));
          if (merged.image.backgroundPath) {
            if (merged.image.backgroundPath.startsWith("http")) {
              setBgPreviewUrl(merged.image.backgroundPath);
            } else {
              setBgPreviewUrl(`/api/welcome/bg-image/${guildId}`);
            }
          }
        } else {
          const def = JSON.parse(JSON.stringify(DEFAULT));
          setSettings(def);
          setInitial(def);
        }
      } catch (e) { console.error(e); }
      finally { setIsLoading(false); }
    };
    load();
  }, [guildId]);

  const handleSave = async (overrideSettings?: WelcomeSettings, silent = false) => {
    if (!guildId) return;
    const s = overrideSettings || settings;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post("/api/welcome/update", { guildId, settings: s }, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      setInitial(JSON.parse(JSON.stringify(s)));
      if (!silent) toast({ title: "✅ تم الحفظ" });
    } catch {
      if (!silent) toast({ variant: "destructive", title: "خطأ في الحفظ" });
    } finally { setIsSaving(false); }
  };

  const setImg = (v: Partial<WelcomeSettings["image"]>) =>
    setSettings(s => ({ ...s, image: { ...s.image, ...v } }));

  const textChannels = channels.filter(c => c.type === 0);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
        <Loader2 className="w-7 h-7 animate-spin" style={{ color: ORANGE }} />
      </div>
    );
  }

  if (!guildId) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: colors.bg }}>
        <p className="text-sm" style={{ color: colors.sub }}>اختر سيرفراً من القائمة</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full font-sans" style={{ background: colors.bg, color: colors.text }}>

      <div className="flex-1 overflow-auto">
      <div className="p-4 md:p-6 pb-36 max-w-3xl mx-auto space-y-4">

        {/* Master toggle */}
        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-between p-5 rounded-2xl" style={cardStyle}>
          <div className="space-y-0.5">
            <h3 className="font-medium text-sm">تفعيل نظام الترحيب</h3>
            <p className="text-xs" style={{ color: colors.sub }}>تشغيل أو إيقاف نظام الترحيب بالكامل</p>
          </div>
          <Switch
            checked={settings.enabled}
            onCheckedChange={v => setSettings(s => ({ ...s, enabled: v }))}
            className="data-[state=checked]:bg-orange-500"
          />
        </motion.div>

        {settings.enabled && (
          <>
            {/* Channel */}
            <div className="p-4 rounded-2xl space-y-2" style={cardStyle}>
              <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                <Hash className="w-3.5 h-3.5" style={{ color: ORANGE }} />
                قناة الترحيب والوداع
              </label>
              <Select value={settings.channelId || ""} onValueChange={v => setSettings(s => ({ ...s, channelId: v }))}>
                <SelectTrigger className="h-11 rounded-xl text-sm" style={inputStyle}>
                  <SelectValue placeholder="اختر القناة المشتركة..." />
                </SelectTrigger>
                <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                  {textChannels.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {/* Tabs — sticky at top of scroll area */}
            <div className="sticky top-0 z-[8] -mx-4 px-4 py-2 md:-mx-6 md:px-6"
              style={{ background: colors.bg, borderBottom: `1px solid ${colors.border}` }}>
              <div className="flex overflow-x-auto gap-1.5 scrollbar-none">
                {TABS.map(t => {
                  const Icon = t.icon;
                  return (
                    <button key={t.id} onClick={() => setTab(t.id)}
                      className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap"
                      style={{
                        background: tab === t.id ? ORANGE : (isDark ? "rgba(255,255,255,0.06)" : "#EBEBEB"),
                        color: tab === t.id ? "white" : colors.sub,
                        boxShadow: tab === t.id ? `0 2px 8px ${ORANGE}50` : "none",
                      }}>
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={tab}
                initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}
                className="space-y-3">

                {/* ── SETTINGS ── */}
                {tab === "settings" && (
                  <>
                    {/* Welcome msg toggle */}
                    {[
                      { key: "welcomeMsg", label: "تفعيل رسالة الترحيب", desc: "إرسال رسالة عند دخول عضو جديد", icon: UserPlus, color: ORANGE },
                      { key: "goodbyeMsg", label: "تفعيل رسالة الوداع",  desc: "إرسال رسالة عند مغادرة عضو",     icon: LogOut,   color: RED   },
                      { key: "image",      label: "تفعيل صورة الترحيب",  desc: "إرسال صورة مع رسالة الترحيب",   icon: ImageIcon, color: GREEN },
                    ].map(row => (
                      <motion.div key={row.key}
                        initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between p-5 rounded-2xl" style={cardStyle}>
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl" style={{ background: isDark ? `${row.color}15` : `${row.color}10` }}>
                            <row.icon className="w-4 h-4" style={{ color: row.color }} />
                          </div>
                          <div>
                            <h3 className="font-medium text-sm">{row.label}</h3>
                            <p className="text-xs" style={{ color: colors.sub }}>{row.desc}</p>
                          </div>
                        </div>
                        <Switch
                          checked={(settings as any)[row.key]?.enabled ?? false}
                          onCheckedChange={v =>
                            setSettings(s => ({ ...s, [row.key]: { ...(s as any)[row.key], enabled: v } }))
                          }
                          className="data-[state=checked]:bg-orange-500"
                        />
                      </motion.div>
                    ))}

                    {/* Boost thank-you toggle */}
                    <motion.div
                      initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
                      className="flex items-center justify-between p-5 rounded-2xl" style={cardStyle}>
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl" style={{ background: isDark ? `${BOOST_PURPLE}15` : `${BOOST_PURPLE}10` }}>
                          <Zap className="w-4 h-4" style={{ color: BOOST_PURPLE }} />
                        </div>
                        <div>
                          <h3 className="font-medium text-sm">رسالة شكر الداعم</h3>
                          <p className="text-xs" style={{ color: colors.sub }}>إرسال رسالة شكر عند Boost السيرفر</p>
                        </div>
                      </div>
                      <Switch
                        checked={settings.boostMsg.enabled}
                        onCheckedChange={v => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, enabled: v } }))}
                        className="data-[state=checked]:bg-orange-500"
                      />
                    </motion.div>

                    {/* Greet */}
                    <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                      <div className="flex items-center justify-between px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-xl" style={{ background: isDark ? "rgba(232,56,13,0.1)" : "rgba(232,56,13,0.08)" }}>
                            <Bell className="w-4 h-4" style={{ color: ORANGE }} />
                          </div>
                          <div>
                            <h3 className="font-medium text-sm">نظام Greet</h3>
                            <p className="text-xs" style={{ color: colors.sub }}>رسالة ترحيب مؤقتة تُحذف تلقائياً</p>
                          </div>
                        </div>
                        <Switch
                          checked={settings.greet.enabled}
                          onCheckedChange={v => setSettings(s => ({ ...s, greet: { ...s.greet, enabled: v } }))}
                          className="data-[state=checked]:bg-orange-500"
                        />
                      </div>
                      {settings.greet.enabled && (
                        <div className="px-5 pb-5 space-y-3" style={{ borderTop: `1px solid ${colors.border}` }}>
                          <div className="pt-4 space-y-1.5">
                            <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                              <Hash className="w-3 h-3" style={{ color: ORANGE }} />قناة Greet
                            </label>
                            <Select value={settings.greet.channelId || ""} onValueChange={v => setSettings(s => ({ ...s, greet: { ...s.greet, channelId: v } }))}>
                              <SelectTrigger className="h-10 rounded-xl text-sm" style={inputStyle}>
                                <SelectValue placeholder="اختر قناة..." />
                              </SelectTrigger>
                              <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                                {textChannels.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-medium" style={{ color: colors.sub }}>رسالة Greet</label>
                            <textarea
                              value={settings.greet.message}
                              onChange={e => setSettings(s => ({ ...s, greet: { ...s.greet, message: e.target.value } }))}
                              rows={2}
                              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                              style={inputStyle}
                              placeholder="أهلاً {user} في {server}!"
                            />
                          </div>
                          <div className="space-y-2">
                            <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                              <Clock className="w-3 h-3" style={{ color: ORANGE }} />
                              مدة البقاء ثم تُحذف — {settings.greet.duration} ثانية
                            </label>
                            <input
                              type="range" min={5} max={300} step={5}
                              value={settings.greet.duration}
                              onChange={e => setSettings(s => ({ ...s, greet: { ...s.greet, duration: +e.target.value } }))}
                              className="w-full h-2 rounded-full cursor-pointer"
                              style={{ accentColor: ORANGE }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* ── MESSAGE ── */}
                {tab === "message" && (
                  <>
                    {[
                      { key: "welcomeMsg", title: "رسالة الترحيب", icon: UserPlus, color: ORANGE, label: "رسالة الترحيب" },
                      { key: "goodbyeMsg", title: "رسالة الوداع",  icon: LogOut,   color: RED,    label: "رسالة الوداع" },
                    ].map(block => {
                      const msg: MsgSettings = (settings as any)[block.key];
                      if (!msg.enabled) {
                        return (
                          <div key={block.key} className="p-5 rounded-2xl text-center text-sm" style={{ ...cardStyle, color: colors.sub }}>
                            فعّل {block.label} من تبويب الإعدادات أولاً
                          </div>
                        );
                      }
                      const update = (v: MsgSettings) => setSettings(s => ({ ...s, [block.key]: v }));
                      return (
                        <div key={block.key} className="rounded-2xl overflow-hidden" style={cardStyle}>
                          <div className="flex items-center gap-3 px-5 py-4"
                            style={{ background: isDark ? `${block.color}10` : `${block.color}08`, borderBottom: `1px solid ${colors.border}` }}>
                            <div className="p-2 rounded-xl" style={{ background: isDark ? `${block.color}18` : `${block.color}12` }}>
                              <block.icon className="w-4 h-4" style={{ color: block.color }} />
                            </div>
                            <span className="font-medium text-sm">{block.title}</span>
                          </div>
                          <div className="p-5 space-y-4">
                            {/* Type toggle */}
                            <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                              {(["text", "embed"] as const).map(t => (
                                <button key={t} onClick={() => update({ ...msg, type: t })}
                                  className="flex-1 py-2.5 text-xs font-medium transition-all"
                                  style={{
                                    background: msg.type === t ? block.color : "transparent",
                                    color: msg.type === t ? "white" : colors.sub,
                                  }}>
                                  {t === "text" ? "رسالة نصية" : "Container V2"}
                                </button>
                              ))}
                            </div>

                            {msg.type === "text" ? (
                              <div className="space-y-1.5">
                                <label className="text-xs font-medium" style={{ color: colors.sub }}>نص الرسالة</label>
                                <textarea value={msg.content}
                                  onChange={e => update({ ...msg, content: e.target.value })}
                                  rows={3} placeholder="{user} {server} {tag} {count}"
                                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                                  style={inputStyle} />
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <div className="flex gap-3">
                                  <div className="flex-1 space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>العنوان</label>
                                    <input value={msg.embedTitle}
                                      onChange={e => update({ ...msg, embedTitle: e.target.value })}
                                      className="w-full h-10 rounded-xl px-3 text-sm outline-none"
                                      style={inputStyle} placeholder="مرحباً بك! 👋" />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>اللون</label>
                                    <div className="flex items-center gap-2 h-10 px-3 rounded-xl" style={inputStyle}>
                                      <input type="color" value={msg.embedColor}
                                        onChange={e => update({ ...msg, embedColor: e.target.value })}
                                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent" />
                                      <span className="text-xs font-mono" style={{ color: colors.sub }}>{msg.embedColor}</span>
                                    </div>
                                  </div>
                                </div>
                                <div className="space-y-1.5">
                                  <label className="text-xs font-medium" style={{ color: colors.sub }}>الوصف</label>
                                  <textarea value={msg.embedDescription}
                                    onChange={e => update({ ...msg, embedDescription: e.target.value })}
                                    rows={3} placeholder="{user} {server} {tag} {count}"
                                    className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                                    style={inputStyle} />
                                </div>
                                {/* Live preview embed */}
                                <div className="rounded-xl p-3" style={{ borderLeft: `4px solid ${msg.embedColor}`, background: isDark ? "rgba(0,0,0,0.3)" : "#f5f5f5" }}>
                                  <p className="text-xs font-bold mb-1" style={{ color: colors.text }}>{msg.embedTitle || "العنوان"}</p>
                                  <p className="text-xs" style={{ color: colors.sub }}>{msg.embedDescription || "الوصف..."}</p>
                                </div>
                              </div>
                            )}
                            <p className="text-[10px]" style={{ color: colors.sub }}>
                              المتغيرات: {"{user}"} {"{server}"} {"{tag}"} {"{count}"}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}

                {/* ── BOOST ── */}
                {tab === "boost" && (
                  <>
                    {!settings.boostMsg.enabled ? (
                      <div className="p-10 rounded-2xl text-center space-y-3" style={cardStyle}>
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto" style={{ background: isDark ? `${BOOST_PURPLE}15` : `${BOOST_PURPLE}10` }}>
                          <Zap className="w-7 h-7" style={{ color: BOOST_PURPLE }} />
                        </div>
                        <p className="text-sm font-medium">رسالة شكر الداعم غير مفعّلة</p>
                        <p className="text-xs" style={{ color: colors.sub }}>فعّل "رسالة شكر الداعم" من تبويب الإعدادات</p>
                      </div>
                    ) : (
                      <>
                        {/* Channel */}
                        <div className="p-4 rounded-2xl space-y-2" style={cardStyle}>
                          <label className="text-xs font-medium flex items-center gap-1.5" style={{ color: colors.sub }}>
                            <Hash className="w-3.5 h-3.5" style={{ color: BOOST_PURPLE }} />
                            قناة شكر الداعم
                          </label>
                          <Select
                            value={settings.boostMsg.channelId || ""}
                            onValueChange={v => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, channelId: v } }))}
                          >
                            <SelectTrigger className="h-11 rounded-xl text-sm" style={inputStyle}>
                              <SelectValue placeholder="اختر القناة..." />
                            </SelectTrigger>
                            <SelectContent style={{ background: colors.card, borderColor: colors.border, color: colors.text }}>
                              {textChannels.map((c: any) => <SelectItem key={c.id} value={c.id}>#{c.name}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>

                        {/* Message Type */}
                        <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                          <div className="flex items-center gap-3 px-5 py-4"
                            style={{ background: isDark ? `${BOOST_PURPLE}10` : `${BOOST_PURPLE}08`, borderBottom: `1px solid ${colors.border}` }}>
                            <div className="p-2 rounded-xl" style={{ background: isDark ? `${BOOST_PURPLE}18` : `${BOOST_PURPLE}12` }}>
                              <Zap className="w-4 h-4" style={{ color: BOOST_PURPLE }} />
                            </div>
                            <span className="font-medium text-sm">رسالة الشكر</span>
                          </div>
                          <div className="p-5 space-y-4">
                            {/* Type toggle */}
                            <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                              {(["text", "embed"] as const).map(t => (
                                <button key={t}
                                  onClick={() => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, type: t } }))}
                                  className="flex-1 py-2.5 text-xs font-medium transition-all"
                                  style={{
                                    background: settings.boostMsg.type === t ? BOOST_PURPLE : "transparent",
                                    color: settings.boostMsg.type === t ? "white" : colors.sub,
                                  }}>
                                  {t === "text" ? "رسالة نصية" : "Container V2"}
                                </button>
                              ))}
                            </div>

                            {settings.boostMsg.type === "text" ? (
                              <div className="space-y-1.5">
                                <label className="text-xs font-medium" style={{ color: colors.sub }}>نص الرسالة</label>
                                <textarea
                                  value={settings.boostMsg.content}
                                  onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, content: e.target.value } }))}
                                  rows={3}
                                  placeholder="{user} {server} {tag} {count}"
                                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                                  style={inputStyle}
                                />
                              </div>
                            ) : (
                              <div className="space-y-3">
                                {/* Title + Color */}
                                <div className="flex gap-3">
                                  <div className="flex-1 space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>العنوان</label>
                                    <input
                                      value={settings.boostMsg.embedTitle}
                                      onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, embedTitle: e.target.value } }))}
                                      className="w-full h-10 rounded-xl px-3 text-sm outline-none"
                                      style={inputStyle}
                                      placeholder="شكراً على الـ Boost! 🚀"
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>اللون</label>
                                    <div className="flex items-center gap-2 h-10 px-3 rounded-xl" style={inputStyle}>
                                      <input
                                        type="color"
                                        value={settings.boostMsg.embedColor}
                                        onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, embedColor: e.target.value } }))}
                                        className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                                      />
                                      <span className="text-xs font-mono" style={{ color: colors.sub }}>{settings.boostMsg.embedColor}</span>
                                    </div>
                                  </div>
                                </div>

                                {/* Description */}
                                <div className="space-y-1.5">
                                  <label className="text-xs font-medium" style={{ color: colors.sub }}>الوصف</label>
                                  <textarea
                                    value={settings.boostMsg.embedDescription}
                                    onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, embedDescription: e.target.value } }))}
                                    rows={3}
                                    placeholder="{user} {server} {tag} {count}"
                                    className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                                    style={inputStyle}
                                  />
                                </div>

                                {/* Thumbnail + Footer */}
                                <div className="grid grid-cols-2 gap-3">
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>Thumbnail (رابط صورة)</label>
                                    <input
                                      value={settings.boostMsg.embedThumbnail}
                                      onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, embedThumbnail: e.target.value } }))}
                                      className="w-full h-10 rounded-xl px-3 text-sm outline-none"
                                      style={inputStyle}
                                      placeholder="https://..."
                                      dir="ltr"
                                    />
                                  </div>
                                  <div className="space-y-1.5">
                                    <label className="text-xs font-medium" style={{ color: colors.sub }}>Footer (نص أسفل)</label>
                                    <input
                                      value={settings.boostMsg.embedFooter}
                                      onChange={e => setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, embedFooter: e.target.value } }))}
                                      className="w-full h-10 rounded-xl px-3 text-sm outline-none"
                                      style={inputStyle}
                                      placeholder="شكراً لدعمك!"
                                    />
                                  </div>
                                </div>

                                {/* Live preview embed */}
                                <div className="rounded-xl p-3" style={{ borderLeft: `4px solid ${settings.boostMsg.embedColor}`, background: isDark ? "rgba(0,0,0,0.3)" : "#f5f5f5" }}>
                                  {settings.boostMsg.embedThumbnail && (
                                    <img src={settings.boostMsg.embedThumbnail} alt="" className="float-right w-12 h-12 rounded-lg object-cover ml-2" onError={e => (e.currentTarget.style.display = "none")} />
                                  )}
                                  <p className="text-xs font-bold mb-1" style={{ color: colors.text }}>{settings.boostMsg.embedTitle || "العنوان"}</p>
                                  <p className="text-xs whitespace-pre-wrap" style={{ color: colors.sub }}>{settings.boostMsg.embedDescription || "الوصف..."}</p>
                                  {settings.boostMsg.embedFooter && (
                                    <p className="text-[10px] mt-2 pt-1" style={{ color: colors.sub, borderTop: `1px solid ${colors.border}` }}>{settings.boostMsg.embedFooter}</p>
                                  )}
                                </div>
                              </div>
                            )}

                            <p className="text-[10px]" style={{ color: colors.sub }}>
                              المتغيرات: {"{user}"} {"{server}"} {"{tag}"} {"{count}"}
                            </p>
                          </div>
                        </div>

                        {/* Reactions */}
                        <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                          <div className="flex items-center gap-3 px-5 py-4" style={{ borderBottom: `1px solid ${colors.border}` }}>
                            <div className="p-2 rounded-xl" style={{ background: isDark ? `${BOOST_PURPLE}15` : `${BOOST_PURPLE}10` }}>
                              <Smile className="w-4 h-4" style={{ color: BOOST_PURPLE }} />
                            </div>
                            <div>
                              <span className="font-medium text-sm">ريـاكشنات الرسالة</span>
                              <p className="text-xs" style={{ color: colors.sub }}>الإيموجي اللي تتضاف على رسالة الشكر</p>
                            </div>
                          </div>
                          <div className="p-5 space-y-3">
                            <div className="flex flex-wrap gap-2">
                              {settings.boostMsg.reactions.map((emoji, idx) => (
                                <div key={idx} className="flex items-center gap-1 pl-2 rounded-full text-lg" style={{ background: isDark ? "rgba(255,255,255,0.07)" : "#EBEBEB", border: `1px solid ${colors.border}` }}>
                                  <span className="py-1 px-1">{emoji}</span>
                                  <button
                                    onClick={() => {
                                      const newReactions = settings.boostMsg.reactions.filter((_, i) => i !== idx);
                                      setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, reactions: newReactions } }));
                                    }}
                                    className="text-red-400 hover:text-red-500 transition-colors p-1 rounded-full">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                              {settings.boostMsg.reactions.length < 10 && (
                                <button
                                  onClick={() => setShowReactionPicker(true)}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all"
                                  style={{ background: isDark ? `${BOOST_PURPLE}15` : `${BOOST_PURPLE}10`, color: BOOST_PURPLE, border: `1px dashed ${BOOST_PURPLE}60` }}>
                                  <Plus className="w-3 h-3" />
                                  أضف إيموجي
                                </button>
                              )}
                            </div>
                            <p className="text-[10px]" style={{ color: colors.sub }}>
                              يمكنك إضافة حتى 10 ريـاكشنات على رسالة الشكر
                            </p>
                          </div>
                        </div>

                        {/* Emoji Picker Modal */}
                        {showReactionPicker && (
                          <div
                            style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}
                            onClick={() => setShowReactionPicker(false)}>
                            <div style={{ width: "100%", maxWidth: "352px", borderRadius: "16px", overflow: "hidden" }} onClick={e => e.stopPropagation()}>
                              <Picker
                                data={emojiData}
                                onEmojiSelect={(emoji: any) => {
                                  const em = emoji.native || emoji.src || "";
                                  if (em && !settings.boostMsg.reactions.includes(em)) {
                                    setSettings(s => ({ ...s, boostMsg: { ...s.boostMsg, reactions: [...s.boostMsg.reactions, em] } }));
                                  }
                                  setShowReactionPicker(false);
                                }}
                                theme={isDark ? "dark" : "light"}
                                perLine={8}
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}

                {/* ── IMAGE ── */}
                {tab === "image" && (
                  <>
                    {settings.image.enabled ? (
                      <>
                        {/* Preview + drag + size */}
                        <div className="p-4 rounded-2xl space-y-3" style={cardStyle}>
                          <div className="flex items-center justify-between">
                            <span className="text-sm font-medium">معاينة الصورة</span>
                            <span className="text-xs" style={{ color: colors.sub }}>اسحب العناصر لتغيير موضعها</span>
                          </div>
                          <ImagePreview
                            img={settings.image}
                            onChange={v => setSettings(s => ({ ...s, image: v }))}
                            bgPreviewUrl={bgPreviewUrl}
                            isDark={isDark}
                            colors={colors}
                          />
                        </div>

                        {/* Welcome text */}
                        <div className="p-4 rounded-2xl space-y-2" style={cardStyle}>
                          <label className="text-xs font-medium" style={{ color: colors.sub }}>نص الترحيب في الصورة</label>
                          <input
                            value={settings.image.welcomeText}
                            onChange={e => setImg({ welcomeText: e.target.value })}
                            className="w-full h-10 rounded-xl px-3 text-sm outline-none"
                            style={inputStyle}
                            placeholder="Welcome to the server!"
                          />
                        </div>

                        {/* Avatar shape + image width */}
                        <div className="p-4 rounded-2xl space-y-4" style={cardStyle}>
                          {/* Avatar Shape */}
                          <div className="space-y-2">
                            <label className="text-xs font-medium" style={{ color: colors.sub }}>شكل الأفاتار</label>
                            <div className="flex rounded-xl overflow-hidden" style={{ border: `1px solid ${colors.border}` }}>
                              {(["circle", "square"] as const).map(shape => (
                                <button key={shape}
                                  onClick={() => setImg({ avatarShape: shape })}
                                  className="flex-1 py-2.5 text-xs font-medium transition-all flex items-center justify-center gap-2"
                                  style={{
                                    background: settings.image.avatarShape === shape ? ORANGE : "transparent",
                                    color: settings.image.avatarShape === shape ? "white" : colors.sub,
                                  }}>
                                  <span className="inline-block border-2 border-current"
                                    style={{
                                      width: 16, height: 16,
                                      borderRadius: shape === "circle" ? "50%" : "3px",
                                    }} />
                                  {shape === "circle" ? "دائري" : "مربع"}
                                </button>
                              ))}
                            </div>
                          </div>

                        </div>

                        {/* Background */}
                        <div className="rounded-2xl overflow-hidden" style={cardStyle}>
                          <div className="px-5 py-3" style={{ borderBottom: `1px solid ${colors.border}` }}>
                            <span className="text-sm font-medium">خلفية الصورة</span>
                          </div>
                          <div className="p-4 space-y-3">
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                onClick={() => { setImg({ useDefault: true, backgroundPath: "" }); setBgPreviewUrl(""); }}
                                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium transition-all"
                                style={{
                                  background: settings.image.useDefault ? ORANGE : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                                  color: settings.image.useDefault ? "white" : colors.sub,
                                }}>
                                <LayoutTemplate className="w-3.5 h-3.5" />قالب افتراضي
                              </button>
                              <button
                                onClick={() => setImg({ useDefault: false })}
                                className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-medium transition-all"
                                style={{
                                  background: !settings.image.useDefault ? ORANGE : (isDark ? "rgba(255,255,255,0.05)" : "#EBEBEB"),
                                  color: !settings.image.useDefault ? "white" : colors.sub,
                                }}>
                                <ImageIcon className="w-3.5 h-3.5" />رابط مخصص
                              </button>
                            </div>
                            {!settings.image.useDefault && (
                              <div className="space-y-1.5">
                                <label className="text-xs font-medium" style={{ color: colors.sub }}>رابط صورة الخلفية</label>
                                <div className="flex gap-2">
                                  <input
                                    value={settings.image.backgroundPath}
                                    onChange={e => {
                                      setImg({ backgroundPath: e.target.value });
                                      setBgPreviewUrl(e.target.value);
                                    }}
                                    className="flex-1 h-10 rounded-xl px-3 text-sm outline-none"
                                    style={inputStyle}
                                    placeholder="https://example.com/background.png"
                                    dir="ltr"
                                  />
                                  {settings.image.backgroundPath && (
                                    <button
                                      onClick={() => { setImg({ backgroundPath: "", useDefault: true }); setBgPreviewUrl(""); }}
                                      className="text-red-400 hover:text-red-500 transition-colors px-2">
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="p-10 rounded-2xl text-center space-y-2" style={cardStyle}>
                        <ImageIcon className="w-12 h-12 mx-auto opacity-20" style={{ color: colors.sub }} />
                        <p className="text-sm font-medium">صورة الترحيب غير مفعّلة</p>
                        <p className="text-xs" style={{ color: colors.sub }}>فعّل "تفعيل صورة الترحيب" من تبويب الإعدادات</p>
                      </div>
                    )}
                  </>
                )}

              </motion.div>
            </AnimatePresence>
          </>
        )}
      </div>
      </div>

      {/* Save bar — matching ServerSetup style */}
      <AnimatePresence>
        {hasChanges && (
          <motion.div
            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="fixed bottom-8 left-0 right-0 flex justify-center z-50 pointer-events-auto px-4">
            <button
              onClick={() => handleSave()} disabled={isSaving}
              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95"
              data-testid="button-save-changes">
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
              <span className="text-sm font-semibold text-white">{isSaving ? "جاري الحفظ..." : "حفظ التغييرات"}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
