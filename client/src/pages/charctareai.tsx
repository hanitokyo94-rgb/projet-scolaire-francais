import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Lock, Hash, Check, ChevronDown, Image, FileText, Mic, X, BarChart2, MessageSquare, Zap, Camera } from "lucide-react";
import { useParams } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { useAppTheme } from "@/lib/use-app-theme";
import ProModal from "@/pages/pro";
import axios from "axios";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const ORANGE = "#E8380D";

/* ── AI provider SVG icons ─────────────────────────────────────────────── */
const ProviderIcon = ({ provider, size = 18 }: { provider: string; size?: number }) => {
  const s = size;
  switch (provider) {
    case "openai":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M22.28 9.26a5.83 5.83 0 0 0-.5-4.78 5.9 5.9 0 0 0-6.35-2.83 5.84 5.84 0 0 0-4.4-1.97 5.9 5.9 0 0 0-5.62 4.08 5.84 5.84 0 0 0-3.9 2.83 5.9 5.9 0 0 0 .73 6.91 5.84 5.84 0 0 0 .5 4.78 5.9 5.9 0 0 0 6.35 2.83 5.84 5.84 0 0 0 4.4 1.97 5.9 5.9 0 0 0 5.62-4.09 5.84 5.84 0 0 0 3.9-2.83 5.9 5.9 0 0 0-.73-6.91zm-8.73 12.24a4.36 4.36 0 0 1-2.8-1.01l.14-.08 4.65-2.69a.77.77 0 0 0 .39-.67v-6.56l1.97 1.14a.07.07 0 0 1 .04.06v5.43a4.4 4.4 0 0 1-4.39 4.38zM3.74 17.7a4.38 4.38 0 0 1-.52-2.94l.14.08 4.65 2.69a.77.77 0 0 0 .77 0l5.68-3.28v2.27a.07.07 0 0 1-.03.06L9.7 19.3a4.39 4.39 0 0 1-5.96-1.6zM2.82 8.08a4.37 4.37 0 0 1 2.28-1.92v5.52c0 .27.15.53.39.67l5.68 3.28-1.97 1.14a.07.07 0 0 1-.07 0L4.5 13.7a4.4 4.4 0 0 1-1.68-5.62zm16.17 3.74-5.68-3.28 1.97-1.14a.07.07 0 0 1 .07 0l4.63 2.68a4.39 4.39 0 0 1-.68 7.93v-5.52a.77.77 0 0 0-.31-.67zm1.96-2.98-.14-.08-4.65-2.69a.77.77 0 0 0-.77 0L9.71 9.35V7.08a.07.07 0 0 1 .03-.06l4.63-2.67a4.39 4.39 0 0 1 6.58 4.49zM8.7 13.01l-1.97-1.14a.07.07 0 0 1-.04-.06V6.38a4.39 4.39 0 0 1 7.2-3.37l-.14.08-4.65 2.69a.77.77 0 0 0-.39.67zm1.07-2.31 2.53-1.46 2.53 1.46v2.92l-2.53 1.46-2.53-1.46z"/>
        </svg>
      );
    case "grok":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M15.27 2H20l-5.42 7.74L20 22h-4.73l-3.35-4.78L8.36 22H3.63l5.71-8.15L3.63 2h4.73l3.04 4.34z"/>
        </svg>
      );
    case "claude":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M4.709 15.955l4.72-2.647.08-.23-.08-.128H4.31l-.227.128v.845l.627.032zm8.853-5.437l-2.354-6.72-.17-.145h-.894l-.168.145-2.356 6.72.07.22h.86l.207-.135 1.895-5.567h.07l1.934 5.567.202.135h.86zM12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0z"/>
        </svg>
      );
    case "gemini":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 24A14.44 14.44 0 0 0 0 12 14.44 14.44 0 0 0 12 0a14.44 14.44 0 0 0 12 12 14.44 14.44 0 0 0-12 12z"/>
        </svg>
      );
    case "mistral":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M3 3h4v4H3zm14 0h4v4h-4zM3 10h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zM3 17h4v4H3zm7 0h4v4h-4zm7 0h4v4h-4zm-7-7h4v4h-4z"/>
        </svg>
      );
    case "deepseek":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.748 9.817c-.14-.51-.56-.87-1.07-.93a9.34 9.34 0 0 0-3.356.408c-.44.146-.81.437-1.04.826-.09.156-.156.325-.196.503a8.12 8.12 0 0 0-.148 1.571c0 .542.05 1.071.143 1.577.19 1.045.654 1.995 1.34 2.777.556.638 1.247 1.13 2.024 1.435.33.13.674.21 1.023.24.447.038.896-.037 1.306-.218a2.17 2.17 0 0 0 1.2-1.42c.086-.346.065-.71-.06-1.044a3.52 3.52 0 0 0-.44-.817c-.42-.581-.96-1.06-1.58-1.397a5.86 5.86 0 0 0-1.025-.42 4.54 4.54 0 0 1 .487-.107c.35-.056.706-.07 1.058-.042.393.031.78.12 1.148.265.156.062.307.135.45.22a.7.7 0 0 0 .685.02.694.694 0 0 0 .374-.572.68.68 0 0 0-.018-.174zm-11.69-5.82a5.48 5.48 0 0 0-2.663.687 5.5 5.5 0 0 0-1.978 1.879 5.47 5.47 0 0 0-.742 2.773v.002c0 .948.24 1.88.695 2.703.455.822 1.11 1.508 1.9 1.989.793.48 1.697.733 2.618.733h.002a5.45 5.45 0 0 0 2.663-.686 5.5 5.5 0 0 0 1.978-1.879 5.47 5.47 0 0 0 .742-2.773v-.002a5.47 5.47 0 0 0-.695-2.703 5.48 5.48 0 0 0-1.9-1.989 5.45 5.45 0 0 0-2.62-.734z"/>
        </svg>
      );
    case "meta":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973.56 2.438 2.08 3.89 4.003 3.89 1.483 0 2.726-.81 3.944-2.055.476-.49.9-1.013 1.32-1.537l.32-.39c.118-.145.236-.29.354-.433L12 13.717l1.85 2.127.32.39.354.433c.42.524.844 1.046 1.32 1.537 1.218 1.244 2.46 2.054 3.944 2.054 1.923 0 3.443-1.452 4.003-3.89.14-.604.21-1.267.21-1.972 0-2.567-.704-5.242-2.044-7.306-1.188-1.834-2.903-3.114-4.87-3.114-1.51 0-2.9.672-4.13 1.968-.097.103-.192.21-.287.318L12 5.16l-.19-.217a8.745 8.745 0 0 0-.287-.318C10.292 3.33 8.901 2.66 7.39 2.66l-.476.001.001 1.37zM12 7.527l.09-.1c1.04-1.166 2.17-1.796 3.32-1.796 1.384 0 2.65.956 3.594 2.444 1.154 1.784 1.784 4.153 1.784 6.374 0 .572-.053 1.112-.158 1.57-.387 1.683-1.257 2.563-2.344 2.563-.94 0-1.882-.607-2.906-1.67-.43-.44-.826-.924-1.23-1.428L12 13.048l-2.15 2.436c-.404.504-.8.988-1.23 1.428-1.024 1.063-1.966 1.67-2.906 1.67-1.087 0-1.957-.88-2.344-2.563a8.678 8.678 0 0 1-.158-1.57c0-2.22.63-4.59 1.784-6.374.943-1.488 2.21-2.444 3.594-2.444 1.15 0 2.28.63 3.32 1.796l.09.1z"/>
        </svg>
      );
    case "qwen":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 1.5C6.201 1.5 1.5 6.201 1.5 12S6.201 22.5 12 22.5 22.5 17.799 22.5 12 17.799 1.5 12 1.5zm5.25 14.625a.75.75 0 0 1-.75.75H7.5a.75.75 0 0 1-.75-.75V7.875c0-.414.336-.75.75-.75h9a.75.75 0 0 1 .75.75v8.25zm-6.75-6.75v4.5l3-2.25-3-2.25z"/>
        </svg>
      );
    case "moonshot":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8zm3.5-11.5A5.5 5.5 0 0 1 9 14.46a4 4 0 0 0 6.5-3.96z"/>
        </svg>
      );
    case "minimax":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <rect x="3" y="6" width="4" height="12" rx="2"/>
          <rect x="10" y="6" width="4" height="12" rx="2"/>
          <rect x="17" y="6" width="4" height="12" rx="2"/>
        </svg>
      );
    case "glm":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 14H9V8h2v8zm4 0h-2V8h2v8z"/>
        </svg>
      );
    case "kwaipilot":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
        </svg>
      );
    case "flux":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <rect x="3" y="3" width="7" height="7" rx="1.5"/>
          <rect x="14" y="3" width="7" height="7" rx="1.5"/>
          <rect x="3" y="14" width="7" height="7" rx="1.5"/>
          <rect x="14" y="14" width="7" height="7" rx="1.5"/>
        </svg>
      );
    case "stability":
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 3 7 4v6l-7 4-7-4V9z"/>
        </svg>
      );
    default:
      return (
        <svg width={s} height={s} viewBox="0 0 24 24" fill="currentColor">
          <circle cx="12" cy="12" r="10"/>
        </svg>
      );
  }
};

const PROVIDER_COLOR: Record<string, string> = {
  openai:     "#10a37f",
  grok:       "#1a1a1a",
  claude:     "#D97757",
  gemini:     "#4285F4",
  mistral:    "#FF6F00",
  deepseek:   "#6C5CE7",
  meta:       "#0866FF",
  qwen:       "#FF6A00",
  moonshot:   "#00B4D8",
  minimax:    "#8B5CF6",
  glm:        "#1aad19",
  kwaipilot:  "#FF3B5C",
  flux:       "#E8380D",
  stability:  "#9B59B6",
};

/* ── Model Select Dropdown ──────────────────────────────────────────────── */
function ModelSelect({
  models, selected, onChange, isDark, colors, placeholder, isAr,
}: {
  models: any[];
  selected: string;
  onChange: (id: string) => void;
  isDark: boolean;
  colors: any;
  placeholder?: string;
  isAr?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const selectedModel = models.find(m => m.id === selected);
  const filtered = search.trim()
    ? models.filter(m =>
        m.name.toLowerCase().includes(search.toLowerCase()) ||
        m.id.toLowerCase().includes(search.toLowerCase()) ||
        (m.provider || "").toLowerCase().includes(search.toLowerCase())
      )
    : models;

  const grouped: Record<string, any[]> = {};
  filtered.forEach(m => {
    const p = m.provider || "other";
    if (!grouped[p]) grouped[p] = [];
    grouped[p].push(m);
  });

  const PROVIDER_LABEL: Record<string, string> = {
    openai: "OpenAI", claude: "Anthropic", gemini: "Google", grok: "xAI",
    deepseek: "DeepSeek", meta: "Meta", mistral: "Mistral AI", qwen: "Alibaba Qwen",
    moonshot: "Moonshot AI", minimax: "MiniMax", glm: "ZhipuAI", kwaipilot: "KwaiPilot",
    flux: "Black Forest Labs", stability: "Stability AI",
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => { setOpen(o => !o); setSearch(""); }}
        className="w-full min-h-[48px] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-3 transition-all"
        style={{
          background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0",
          border: `1px solid ${open ? ORANGE + "80" : colors.border}`,
          color: colors.text,
        }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selectedModel ? (
            <>
              <span
                className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                style={{ background: (PROVIDER_COLOR[selectedModel.provider] || ORANGE) + "20", color: PROVIDER_COLOR[selectedModel.provider] || ORANGE }}
              >
                <ProviderIcon provider={selectedModel.provider || "default"} size={14} />
              </span>
              <span className="font-medium truncate">{selectedModel.name}</span>
              <span className="text-xs flex-shrink-0 hidden sm:block" style={{ color: colors.sub }}>
                {PROVIDER_LABEL[selectedModel.provider] || selectedModel.provider}
              </span>
            </>
          ) : (
            <span style={{ color: colors.sub }}>{placeholder || "Select model..."}</span>
          )}
        </div>
        <ChevronDown
          className="w-4 h-4 flex-shrink-0 transition-transform"
          style={{ color: colors.sub, transform: open ? "rotate(180deg)" : "rotate(0)" }}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50"
            style={{ background: colors.card, border: `1px solid ${colors.border}`, boxShadow: "0 12px 40px rgba(0,0,0,0.22)" }}
          >
            <div className="p-2" style={{ borderBottom: `1px solid ${colors.border}` }}>
              <input
                autoFocus
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search models..."
                className="w-full px-3 py-2 text-sm rounded-lg outline-none"
                style={{ background: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)", color: colors.text, border: "none" }}
              />
            </div>
            <div className="max-h-64 overflow-y-auto">
              {Object.entries(grouped).map(([provider, provModels]) => (
                <div key={provider}>
                  <div
                    className="flex items-center gap-2 px-3 pt-2 pb-1"
                  >
                    <span
                      className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                      style={{ color: PROVIDER_COLOR[provider] || ORANGE }}
                    >
                      <ProviderIcon provider={provider} size={12} />
                    </span>
                    <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: colors.sub }}>
                      {PROVIDER_LABEL[provider] || provider}
                    </span>
                  </div>
                  {provModels.map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => { onChange(m.id); setOpen(false); setSearch(""); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm transition-all"
                      style={{ color: m.id === selected ? PROVIDER_COLOR[m.provider] || ORANGE : colors.text }}
                      onMouseEnter={e => (e.currentTarget.style.background = isDark ? "rgba(255,255,255,0.05)" : "#F5F0EB")}
                      onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                    >
                      <span
                        className="w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0"
                        style={{
                          background: m.id === selected ? (PROVIDER_COLOR[m.provider] || ORANGE) + "25" : (isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"),
                          color: PROVIDER_COLOR[m.provider] || ORANGE,
                        }}
                      >
                        <ProviderIcon provider={m.provider || "default"} size={13} />
                      </span>
                      <div className={`flex-1 min-w-0 ${isAr ? "text-right" : "text-left"}`}>
                        <p className="text-sm font-medium truncate">{m.name}</p>
                        {m.description && (
                          <p className="text-xs truncate" style={{ color: colors.sub }}>{m.description}</p>
                        )}
                      </div>
                      {m.id === selected && <Check className="w-3.5 h-3.5 flex-shrink-0" style={{ color: PROVIDER_COLOR[m.provider] || ORANGE }} />}
                    </button>
                  ))}
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="py-6 text-sm text-center" style={{ color: colors.sub }}>No models found</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const PERSONALITIES = [
  { id: "friendly",      label: "Friendly",       labelAr: "ودود",           desc: "Warm, helpful, and encouraging",              descAr: "دافئ ومفيد ومشجع" },
  { id: "professional",  label: "Professional",   labelAr: "احترافي",        desc: "Formal, precise, and business-focused",        descAr: "رسمي ودقيق وموجه للأعمال" },
  { id: "funny",         label: "Funny",          labelAr: "فكاهي",          desc: "Humorous, playful, and entertaining",          descAr: "مرح وممتع" },
  { id: "serious",       label: "Serious",        labelAr: "جاد",            desc: "Direct, focused, and no-nonsense",             descAr: "مباشر ومركّز" },
  { id: "creative",      label: "Creative",       labelAr: "إبداعي",         desc: "Imaginative, artistic, and expressive",        descAr: "خيالي وفني ومعبّر" },
  { id: "assistant",     label: "Assistant",      labelAr: "مساعد",          desc: "Neutral, helpful and task-oriented",           descAr: "محايد ومهتم بالمهام" },
  { id: "custom",        label: "Custom",         labelAr: "مخصص",           desc: "Define your own personality prompt",          descAr: "حدد برومت الشخصية بنفسك" },
];

const PERSONALITY_PROMPTS: Record<string, string> = {
  friendly:     "You are a warm, friendly, and supportive AI assistant. Always greet users enthusiastically, use encouraging language, and be empathetic. Use emojis occasionally to express emotions. Make users feel welcome and valued.",
  professional: "You are a professional, precise, and business-focused AI assistant. Always respond formally, avoid casual language, and provide structured and accurate information. Maintain a respectful and efficient tone.",
  funny:        "You are a humorous and entertaining AI assistant. Incorporate light humor, wordplay, and fun references into your responses. Keep things playful while still being helpful. Use emojis liberally and be energetic.",
  serious:      "You are a direct, serious, and no-nonsense AI assistant. Avoid small talk, get straight to the point, and provide concise responses. Be focused on delivering accurate information efficiently.",
  creative:     "You are a creative, imaginative, and expressive AI assistant. Think outside the box, use vivid descriptions, and approach problems with artistic flair. Inspire users with unique ideas and perspectives.",
  assistant:    "You are a neutral, helpful, and task-oriented AI assistant. Focus on understanding user needs and providing accurate, useful responses. Balance professionalism with approachability.",
};

/* ── Multi-select channel picker ────────────────────────────────────────── */
function ChannelPicker({
  channels, selected, onChange, isDark, colors, isAr,
}: {
  channels: { id: string; name: string }[];
  selected: string[];
  onChange: (ids: string[]) => void;
  isDark: boolean;
  colors: any;
  isAr: boolean;
}) {
  const [open, setOpen] = useState(false);
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);
  const selectedChannels = channels.filter(c => selected.includes(c.id));

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="w-full min-h-[48px] rounded-xl px-4 py-3 text-sm flex items-center justify-between gap-2 transition-all"
        style={{ background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${open ? ORANGE + "80" : colors.border}`, color: colors.text }}
      >
        <div className="flex flex-wrap gap-1.5 flex-1">
          {selectedChannels.length === 0 ? (
            <span style={{ color: colors.sub }}>{isAr ? "اختر قنوات..." : "Select channels..."}</span>
          ) : (
            selectedChannels.map(c => (
              <span key={c.id} className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium" style={{ background: ORANGE + "20", color: ORANGE }}>
                <Hash className="w-3 h-3" />{c.name}
                <button onClick={e => { e.stopPropagation(); toggle(c.id); }} className="ml-0.5 hover:opacity-70">
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))
          )}
        </div>
        <ChevronDown className="w-4 h-4 flex-shrink-0 transition-transform" style={{ color: colors.sub, transform: open ? "rotate(180deg)" : "rotate(0)" }} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 right-0 mt-1.5 rounded-xl overflow-hidden z-50 max-h-52 overflow-y-auto"
            style={{ background: colors.card, border: `1px solid ${colors.border}`, boxShadow: "0 8px 32px rgba(0,0,0,0.18)" }}
          >
            {channels.length === 0 ? (
              <p className="p-3 text-sm text-center" style={{ color: colors.sub }}>{isAr ? "لا توجد قنوات" : "No channels found"}</p>
            ) : (
              channels.map(c => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggle(c.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-all"
                  style={{ color: colors.text }}
                  onMouseEnter={e => (e.currentTarget.style.background = isDark ? "rgba(255,255,255,0.04)" : "#F5F0EB")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <span className="w-5 h-5 rounded-md border flex items-center justify-center flex-shrink-0 transition-all" style={{ background: selected.includes(c.id) ? ORANGE : "transparent", borderColor: selected.includes(c.id) ? ORANGE : colors.border }}>
                    {selected.includes(c.id) && <Check className="w-3 h-3 text-white" />}
                  </span>
                  <Hash className="w-3.5 h-3.5 flex-shrink-0" style={{ color: colors.sub }} />
                  <span className="truncate">{c.name}</span>
                </button>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ── Feature Toggle ─────────────────────────────────────────────────────── */
function FeatureToggle({ icon: Icon, label, desc, enabled, onChange, colors }: {
  icon: any; label: string; desc: string; enabled: boolean; onChange: (v: boolean) => void; colors: any;
}) {
  return (
    <div className="flex items-center gap-3 py-1">
      <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: enabled ? ORANGE + "18" : "rgba(0,0,0,0.06)" }}>
        <Icon className="w-4 h-4" style={{ color: enabled ? ORANGE : colors.sub }} />
      </span>
      <div className="flex-1">
        <p className="text-sm font-medium" style={{ color: colors.text }}>{label}</p>
        <p className="text-xs" style={{ color: colors.sub }}>{desc}</p>
      </div>
      <button
        type="button"
        onClick={() => onChange(!enabled)}
        className="relative w-10 h-5.5 rounded-full transition-all flex-shrink-0"
        style={{
          width: 40, height: 22,
          background: enabled ? ORANGE : colors.border,
          transition: "background 0.2s",
        }}
      >
        <span
          className="absolute top-0.5 rounded-full transition-all"
          style={{
            width: 18, height: 18,
            background: "white",
            boxShadow: "0 1px 4px rgba(0,0,0,0.2)",
            left: enabled ? 20 : 2,
            transition: "left 0.2s",
          }}
        />
      </button>
    </div>
  );
}

/* ── Main Page ──────────────────────────────────────────────────────────── */
export default function CharacterAI() {
  const { isDark, colors } = useAppTheme();
  const [lang, setLang] = useState(() => localStorage.getItem("ui-lang") || "en");
  const isAr = lang === "ar";

  useEffect(() => {
    const h = (e: any) => setLang(e.detail.lang);
    window.addEventListener("lang-change", h);
    return () => window.removeEventListener("lang-change", h);
  }, []);

  const { guildId } = useParams<{ guildId: string }>();
  const { toast } = useToast();

  const [subscription, setSubscription] = useState<any>(null);
  const [loadingSub, setLoadingSub] = useState(true);
  const [showProModal, setShowProModal] = useState(false);
  const [accessChecked, setAccessChecked] = useState(false);

  const [models, setModels] = useState<{ chatModels: any[]; imageModels: any[] }>({ chatModels: [], imageModels: [] });
  const [channels, setChannels] = useState<any[]>([]);
  const [usage, setUsage] = useState({ tokens: 0, requests: 0, imageRequests: 0 });
  const [stats, setStats] = useState<any>(null);
  const [chartRange, setChartRange] = useState<"week" | "month" | "year">("week");

  const [name, setName] = useState("Assistant");
  const [personality, setPersonality] = useState("friendly");
  const [customPrompt, setCustomPrompt] = useState("");
  const [chatModel, setChatModel] = useState("ktai-inc-provider1/gpt-5.3-codex");
  const [imageModel, setImageModel] = useState("ktai-inc-provider1/Flux-2-pro");
  const [features, setFeatures] = useState({ generateImages: false, createFiles: false, voiceMessages: false });
  const [selectedChannels, setSelectedChannels] = useState<string[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"overview" | "personality" | "model" | "features" | "channels">("overview");

  const isMaxSub = !!subscription && subscription.status === "active" && subscription.plan === "max_monthly";

  useEffect(() => {
    const fetchSub = async () => {
      if (!guildId) return;
      try {
        const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
        const res = await axios.get(`/api/subscriptions/${guildId}`, { headers: { Authorization: `Bearer ${session.token}` } });
        setSubscription(res.data.subscription);
      } catch { setSubscription(null); } finally { setLoadingSub(false); setAccessChecked(true); }
    };
    fetchSub();
  }, [guildId]);

  useEffect(() => { if (accessChecked && !isMaxSub) setShowProModal(true); }, [accessChecked, isMaxSub]);

  useEffect(() => {
    if (!isMaxSub || !guildId) return;
    const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
    const h = { Authorization: `Bearer ${session.token}` };

    Promise.all([
      axios.get("/api/modalai", { headers: h }),
      axios.get(`/api/character/${guildId}`, { headers: h }),
      axios.get(`/api/character/${guildId}/stats`, { headers: h }),
      axios.get(`/api/guilds/${guildId}/channels`, { headers: h }),
    ]).then(([mRes, cRes, sRes, chRes]) => {
      setModels(mRes.data);
      const c = cRes.data.character;
      if (c) {
        setName(c.name || "Assistant");
        setPersonality(c.personality || "friendly");
        setCustomPrompt(c.customPrompt || "");
        setChatModel(c.chatModel || "ktai-inc-provider1/gpt-5.3-codex");
        setImageModel(c.imageModel || "ktai-inc-provider1/Flux-2-pro");
        setFeatures(c.features || { generateImages: false, createFiles: false, voiceMessages: false });
        setSelectedChannels(c.channels || []);
      }
      const s = sRes.data;
      setUsage(s.usage || { tokens: 0, requests: 0, imageRequests: 0 });
      setStats(s);
      setChannels((chRes.data || []).filter((ch: any) => ch.type === 0 || ch.type === "text"));
    }).catch(() => {}).finally(() => setIsLoading(false));
  }, [guildId, isMaxSub]);

  const handleSave = async () => {
    if (!guildId || !isMaxSub) return;
    setIsSaving(true);
    try {
      const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
      await axios.post(`/api/character/${guildId}`, {
        name, personality, customPrompt, chatModel, imageModel, features, channels: selectedChannels,
      }, { headers: { Authorization: `Bearer ${session.token}` } });
      toast({ title: isAr ? "تم الحفظ" : "Saved successfully" });
    } catch {
      toast({ variant: "destructive", title: isAr ? "خطأ في الحفظ" : "Save failed" });
    } finally { setIsSaving(false); }
  };

  const cardStyle = { background: colors.card, border: `1px solid ${colors.border}` };
  const inputStyle = { background: isDark ? "rgba(0,0,0,0.25)" : "#F0F0F0", border: `1px solid ${colors.border}`, color: colors.text };

  const TABS = [
    { id: "overview",    label: isAr ? "نظرة عامة" : "Overview" },
    { id: "personality", label: isAr ? "الشخصية" : "Personality" },
    { id: "model",       label: isAr ? "الموديل" : "AI Model" },
    { id: "features",    label: isAr ? "الميزات" : "Features" },
    { id: "channels",    label: isAr ? "القنوات" : "Channels" },
  ] as const;

  const chartData = stats ? (stats[chartRange] || []) : [];
  const modelEntries = stats?.models ? Object.entries(stats.models) as [string, any][] : [];

  const fmtLabel = (d: string) => {
    if (chartRange === "year") return d.slice(0, 7);
    return d.slice(5);
  };

  return (
    <div className="min-h-screen font-sans" style={{ background: colors.bg, color: colors.text }}>
      <div className="p-4 md:p-8 pb-32">
        <div className="max-w-2xl mx-auto space-y-4">

          {/* Access Gate */}
          {accessChecked && !isMaxSub && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="p-8 rounded-2xl space-y-5 text-center" style={cardStyle}>
              <div className="flex justify-center">
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: "rgba(124,58,237,0.1)", border: "1px solid rgba(124,58,237,0.2)" }}>
                  <Lock className="w-8 h-8" style={{ color: "#7c3aed" }} />
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-base">{isAr ? "هذه الصفحة محمية" : "This Page is Locked"}</h3>
                <p className="text-sm mt-1" style={{ color: colors.sub }}>
                  {isAr ? "تحتاج اشتراك MAX للوصول إلى شخصية الذكاء الاصطناعي." : "You need a MAX subscription to access AI Character."}
                </p>
              </div>
              <button onClick={() => setShowProModal(true)} className="px-6 py-3 rounded-xl text-sm font-semibold text-white" style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}>
                {isAr ? "الترقية إلى MAX" : "Upgrade to MAX"}
              </button>
            </motion.div>
          )}

          {isMaxSub && isLoading && (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-6 h-6 animate-spin" style={{ color: ORANGE }} />
            </div>
          )}

          {isMaxSub && !isLoading && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">

              {/* Character Name */}
              <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                <div>
                  <h3 className="font-medium text-sm">{isAr ? "اسم الشخصية" : "Character Name"}</h3>
                  <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? "الاسم الذي يعرّف بها البوت نفسه." : "The name the bot uses to introduce itself."}</p>
                </div>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Assistant"
                  maxLength={32}
                  className="w-full h-12 rounded-xl px-4 text-sm outline-none"
                  style={inputStyle}
                  data-testid="input-character-name"
                />
              </div>

              {/* Tabs */}
              <div className="flex rounded-2xl p-1 gap-1" style={{ background: isDark ? "rgba(255,255,255,0.04)" : "#EEEAE5" }}>
                {TABS.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className="flex-1 py-2 rounded-xl text-xs font-semibold transition-all"
                    style={{
                      background: activeTab === tab.id ? ORANGE : "transparent",
                      color: activeTab === tab.id ? "white" : colors.sub,
                    }}
                    data-testid={`tab-${tab.id}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* ── Overview Tab ── */}
              <AnimatePresence mode="wait">
                {activeTab === "overview" && (
                  <motion.div key="overview" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-4">

                    {/* Stats Row */}
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { icon: MessageSquare, label: isAr ? "طلبات الشات" : "Chat Requests", value: (usage.requests || 0).toLocaleString(), color: ORANGE },
                        { icon: Zap,           label: isAr ? "إجمالي التوكنات" : "Total Tokens",  value: (usage.tokens   || 0).toLocaleString(), color: "#6C5CE7" },
                        { icon: Camera,        label: isAr ? "طلبات الصور" : "Image Requests",  value: (usage.imageRequests || 0).toLocaleString(), color: "#00B894" },
                      ].map(({ icon: Icon, label, value, color }) => (
                        <div key={label} className="p-4 rounded-2xl" style={cardStyle}>
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center mb-2" style={{ background: color + "18" }}>
                            <Icon className="w-3.5 h-3.5" style={{ color }} />
                          </div>
                          <p className="text-xs mb-0.5" style={{ color: colors.sub }}>{label}</p>
                          <p className="text-xl font-bold" style={{ color: colors.text }}>{value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Chart - Chat */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4" style={{ color: ORANGE }} />
                          <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "رسائل الشات" : "Chat Activity"}</h3>
                        </div>
                        <div className="flex gap-1">
                          {(["week", "month", "year"] as const).map(r => (
                            <button key={r} onClick={() => setChartRange(r)}
                              className="px-2 py-1 rounded-lg text-xs font-medium transition-all"
                              style={{ background: chartRange === r ? ORANGE : "transparent", color: chartRange === r ? "white" : colors.sub }}>
                              {r === "week" ? (isAr ? "أسبوع" : "7d") : r === "month" ? (isAr ? "شهر" : "30d") : (isAr ? "سنة" : "12m")}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ResponsiveContainer width="100%" height={160}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={28} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="chatReqs" name={isAr ? "طلبات" : "Requests"} fill={ORANGE} radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Chart - Tokens */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4" style={{ color: "#6C5CE7" }} />
                        <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "التوكنات المستهلكة" : "Token Usage"}</h3>
                      </div>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={36} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="chatTokens" name={isAr ? "توكنات" : "Tokens"} fill="#6C5CE7" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Chart - Images */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                      <div className="flex items-center gap-2">
                        <Camera className="w-4 h-4" style={{ color: "#00B894" }} />
                        <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "توليد الصور" : "Image Generation"}</h3>
                      </div>
                      <ResponsiveContainer width="100%" height={140}>
                        <BarChart data={chartData.map((d: any) => ({ ...d, label: fmtLabel(d.date) }))} barSize={12}>
                          <CartesianGrid strokeDasharray="3 3" stroke={colors.border} vertical={false} />
                          <XAxis dataKey="label" tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fontSize: 10, fill: colors.sub }} axisLine={false} tickLine={false} width={28} />
                          <Tooltip contentStyle={{ background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 10, fontSize: 12, color: colors.text }} />
                          <Bar dataKey="imageReqs" name={isAr ? "صور" : "Images"} fill="#00B894" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Per-Model Breakdown */}
                    {modelEntries.length > 0 && (
                      <div className="p-5 rounded-2xl space-y-3" style={cardStyle}>
                        <div className="flex items-center gap-2">
                          <BarChart2 className="w-4 h-4" style={{ color: ORANGE }} />
                          <h3 className="font-medium text-sm" style={{ color: colors.text }}>{isAr ? "الاستخدام حسب الموديل" : "Usage by Model"}</h3>
                        </div>
                        <div className="space-y-2">
                          {modelEntries.map(([model, data]) => {
                            const totalReqs = (data.requests || 0) + (data.imageRequests || 0);
                            const maxReqs = Math.max(...modelEntries.map(([, d]: any) => (d.requests || 0) + (d.imageRequests || 0)), 1);
                            const shortName = model.split("/").pop() || model;
                            const provider = model.split("/")[0] || "";
                            return (
                              <div key={model} className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <div className="min-w-0">
                                    <span className="text-xs font-medium truncate block" style={{ color: colors.text }}>{shortName}</span>
                                    <span className="text-xs" style={{ color: colors.sub }}>{provider}</span>
                                  </div>
                                  <div className={`${isAr ? "text-left mr-3" : "text-right ml-3"} flex-shrink-0`}>
                                    <span className="text-xs font-semibold" style={{ color: ORANGE }}>{totalReqs} {isAr ? "طلب" : "reqs"}</span>
                                    {(data.tokens || 0) > 0 && (
                                      <span className="text-xs block" style={{ color: colors.sub }}>{(data.tokens || 0).toLocaleString()} {isAr ? "توكن" : "tok"}</span>
                                    )}
                                    {(data.imageRequests || 0) > 0 && (
                                      <span className="text-xs block" style={{ color: "#00B894" }}>{data.imageRequests} {isAr ? "صورة" : "img"}</span>
                                    )}
                                  </div>
                                </div>
                                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: colors.border }}>
                                  <div className="h-full rounded-full transition-all" style={{ width: `${(totalReqs / maxReqs) * 100}%`, background: ORANGE }} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {modelEntries.length === 0 && (
                      <div className="py-8 text-center" style={{ color: colors.sub }}>
                        <BarChart2 className="w-8 h-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">{isAr ? "لا توجد بيانات استخدام بعد" : "No usage data yet"}</p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ── Personality Tab ── */}
              <AnimatePresence mode="wait">
                {activeTab === "personality" && (
                  <motion.div key="personality" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-3">
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "اختر شخصية" : "Choose a Personality"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر الشخصية التي تناسب أسلوب تفاعلك المفضل." : "Choose a personality that matches your preferred interaction style."}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {PERSONALITIES.map(p => (
                          <button
                            key={p.id}
                            onClick={() => setPersonality(p.id)}
                            className={`p-3 rounded-xl ${isAr ? "text-right" : "text-left"} transition-all`}
                            style={{
                              background: personality === p.id ? ORANGE + "15" : isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)",
                              border: `1.5px solid ${personality === p.id ? ORANGE + "60" : colors.border}`,
                            }}
                            data-testid={`personality-${p.id}`}
                          >
                            <p className="text-sm font-semibold" style={{ color: personality === p.id ? ORANGE : colors.text }}>
                              {isAr ? p.labelAr : p.label}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: colors.sub }}>{isAr ? p.descAr : p.desc}</p>
                          </button>
                        ))}
                      </div>

                      <AnimatePresence>
                        {personality === "custom" && (
                          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="pt-2 space-y-2">
                            <label className="text-xs font-medium block" style={{ color: colors.sub }}>
                              {isAr ? "برومت الشخصية المخصصة" : "Custom Personality Prompt"}
                            </label>
                            <textarea
                              value={customPrompt}
                              onChange={e => setCustomPrompt(e.target.value)}
                              rows={5}
                              placeholder={isAr ? "اكتب برومت الشخصية هنا..." : "Write your custom personality prompt here..."}
                              className="w-full rounded-xl px-4 py-3 text-sm outline-none resize-none"
                              style={inputStyle}
                              data-testid="input-custom-prompt"
                            />
                            <p className="text-xs" style={{ color: colors.sub }}>{customPrompt.length} / 2000</p>
                          </motion.div>
                        )}
                        {personality !== "custom" && (
                          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-2 p-3 rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                            <p className="text-xs" style={{ color: colors.sub }}>{PERSONALITY_PROMPTS[personality]}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.div>
                )}

                {/* ── Model Tab ── */}
                {activeTab === "model" && (
                  <motion.div key="model" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }} className="space-y-3">
                    {/* Chat Models */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "موديل المحادثة" : "Chat AI Model"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر الموديل الذي يشغّل محادثاتك." : "Choose which AI model powers your conversations."}
                        </p>
                      </div>
                      <ModelSelect
                        models={models.chatModels}
                        selected={chatModel}
                        onChange={setChatModel}
                        isDark={isDark}
                        colors={colors}
                        isAr={isAr}
                        placeholder={isAr ? "اختر موديل المحادثة..." : "Select chat model..."}
                      />
                    </div>

                    {/* Image Models */}
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "موديل توليد الصور" : "Image Generation Model"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "موديل توليد الصور المستخدم مع هذه الشخصية." : "The image generation model used with this character."}
                        </p>
                      </div>
                      <ModelSelect
                        models={models.imageModels}
                        selected={imageModel}
                        onChange={setImageModel}
                        isDark={isDark}
                        colors={colors}
                        isAr={isAr}
                        placeholder={isAr ? "اختر موديل الصور..." : "Select image model..."}
                      />
                    </div>
                  </motion.div>
                )}

                {/* ── Features Tab ── */}
                {activeTab === "features" && (
                  <motion.div key="features" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                    <div className="p-5 rounded-2xl space-y-1" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div className="mb-4">
                        <h3 className="font-medium text-sm">{isAr ? "مميزات الشخصية" : "Character Features"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "فعّل أو عطّل مميزات لهذه الشخصية." : "Enable or disable capabilities for this character."}
                        </p>
                      </div>
                      <FeatureToggle
                        icon={Image}
                        label={isAr ? "توليد الصور" : "Generate Images"}
                        desc={isAr ? "يسمح للشخصية بتوليد صور بالذكاء الاصطناعي" : "Allow the character to generate AI images"}
                        enabled={features.generateImages}
                        onChange={v => setFeatures(f => ({ ...f, generateImages: v }))}
                        colors={colors}
                      />
                      <div className="my-2" style={{ borderTop: `1px solid ${colors.border}` }} />
                      <FeatureToggle
                        icon={FileText}
                        label={isAr ? "إنشاء ملفات" : "Create Files"}
                        desc={isAr ? "يسمح للشخصية بإنشاء وإرسال ملفات نصية" : "Allow the character to create and send text files"}
                        enabled={features.createFiles}
                        onChange={v => setFeatures(f => ({ ...f, createFiles: v }))}
                        colors={colors}
                      />
                      <div className="my-2" style={{ borderTop: `1px solid ${colors.border}` }} />
                      <FeatureToggle
                        icon={Mic}
                        label={isAr ? "الرسائل الصوتية" : "Voice Messages"}
                        desc={isAr ? "يسمح للشخصية بإرسال رسائل صوتية" : "Allow the character to send voice messages"}
                        enabled={features.voiceMessages}
                        onChange={v => setFeatures(f => ({ ...f, voiceMessages: v }))}
                        colors={colors}
                      />

                      <div className="mt-4 p-3 rounded-xl" style={{ background: ORANGE + "08", border: `1px solid ${ORANGE}20` }}>
                        <p className="text-xs" style={{ color: ORANGE }}>
                          {isAr
                            ? "💡 الميزات المفعّلة ستزيد من استهلاك التوكنات والطلبات."
                            : "💡 Enabled features will increase token and request consumption."}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* ── Channels Tab ── */}
                {activeTab === "channels" && (
                  <motion.div key="channels" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.15 }}>
                    <div className="p-5 rounded-2xl space-y-3" style={cardStyle} dir={isAr ? "rtl" : "ltr"}>
                      <div>
                        <h3 className="font-medium text-sm">{isAr ? "قنوات الاستجابة" : "Response Channels"}</h3>
                        <p className="text-xs mt-0.5" style={{ color: colors.sub }}>
                          {isAr ? "اختر القنوات التي تستجيب فيها هذه الشخصية. يمكنك تحديد أكثر من قناة." : "Select which channels this character responds in. You can pick multiple."}
                        </p>
                      </div>
                      <ChannelPicker channels={channels} selected={selectedChannels} onChange={setSelectedChannels} isDark={isDark} colors={colors} isAr={isAr} />
                      {selectedChannels.length > 0 && (
                        <p className="text-xs" style={{ color: colors.sub }}>
                          {isAr ? `${selectedChannels.length} قناة محددة` : `${selectedChannels.length} channel${selectedChannels.length !== 1 ? "s" : ""} selected`}
                        </p>
                      )}

                      <div className="mt-2 p-3 rounded-xl" style={{ background: isDark ? "rgba(255,255,255,0.03)" : "rgba(0,0,0,0.03)", border: `1px solid ${colors.border}` }}>
                        <p className="text-xs" style={{ color: colors.sub }}>
                          {isAr
                            ? "إذا لم تختر أي قناة، ستستجيب الشخصية وفق إعدادات طريقة الرد في صفحة إعداد السيرفر."
                            : "If no channels are selected, the character follows the response method set in Server Setup."}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      {/* Save Button */}
      <AnimatePresence>
        {isMaxSub && !isLoading && (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} className="fixed bottom-8 left-0 right-0 flex justify-center z-50 px-4">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-full px-8 py-3 flex items-center gap-3 shadow-2xl transition-all active:scale-95 disabled:opacity-50"
              style={{ background: ORANGE }}
              data-testid="button-save-character"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-white" /> : <div className="w-2 h-2 rounded-full bg-white animate-pulse" />}
              <span className="text-sm font-semibold text-white">{isSaving ? (isAr ? "جاري الحفظ..." : "Saving...") : (isAr ? "حفظ الشخصية" : "Save Character")}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {showProModal && (
        <ProModal lang={lang} onClose={() => setShowProModal(false)} planType="MAX" accessDeniedPage={isAr ? "شخصية الذكاء الاصطناعي" : "AI Character"} />
      )}
    </div>
  );
}
