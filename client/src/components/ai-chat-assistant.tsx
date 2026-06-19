import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Bot, User, ChevronDown, Server, ArrowUpRight,
  Plus, Trash2, PanelLeft, Check, X, Hash, AtSign,
  MessageSquare, Shield, Zap, Settings, Gift, Music, BookOpen,
  Bell, Activity, RefreshCw, Globe, Users, Smile, Palette,
  Crown, HelpCircle,
} from "lucide-react";
import { useLocation } from "wouter";
import droxLogo from "../pages/drox.png";
import { StreamdownRenderer } from "./streamdown-renderer";

interface StepEvent {
  fn: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  error?: string;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps: StepEvent[];
  error?: string;
}

interface ChatSession {
  id: string;
  title: string;
  guildId: string | null;
  guildName: string;
  createdAt: number;
  updatedAt: number;
  totalMessages?: number;
  messages: Message[];
}

interface StreamEvent {
  type: "thinking" | "step" | "tool_result" | "token" | "summary" | "round_done" | "error" | "done";
  content?: string;
  fn?: string;
  round?: number;
  toolCount?: number;
  success?: boolean;
  error?: string;
}

const STEP_ICONS: Record<string, any> = {
  get_guilds: Server, get_channels: Hash, get_roles: Users, get_emojis: Smile,
  get_members: Users, get_settings: Settings, get_welcome: MessageSquare,
  get_tickets: MessageSquare, get_levels: BookOpen, get_autorole: Shield,
  get_protection: Shield, get_botprofile: User, get_characterai: Bot,
  get_notifications: Bell, get_giveaway: Gift, get_warns: Shield,
  get_invites: ArrowUpRight, get_playlists: Music, get_subs: Crown,
  get_codes: Crown, get_custom_actions: Zap, get_role_backup: RefreshCw,
  get_usage: Activity, get_me: User, get_theme: Palette,
  save_settings: Settings, save_welcome: MessageSquare, save_tickets: MessageSquare,
  save_levels: BookOpen, save_autorole: Shield, save_protection: Shield,
  save_botprofile: User, save_characterai: Bot, save_theme: Palette,
  save_notifications_youtube: Bell, save_notifications_twitch: Bell,
  save_notifications_tiktok: Bell, save_notifications_kick: Bell,
  save_giveaway: Gift, save_warns: Shield, save_invites: ArrowUpRight,
  save_playlists: Music, save_custom_actions: Zap, save_role_backup: RefreshCw,
};

function StepIcon({ fn, className }: { fn: string; className?: string }) {
  const Icon = STEP_ICONS[fn] || HelpCircle;
  return <Icon className={`w-3 h-3 ${className || ""}`} />;
}

function renderMarkdown(text: string): string {
  // 1. Extract fenced code blocks first so we don't apply formatting inside them
  const codeBlocks: string[] = [];
  let placeholderText = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    const displayLang = lang || "code";
    const escapedCode = code
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const blockHtml = `<div class="my-3 rounded-xl overflow-hidden border border-[var(--app-border)]/30 bg-[#0e1117] font-mono text-xs shadow-md">
  <div class="flex items-center justify-between px-4 py-2 bg-[#161b22] border-b border-[var(--app-border)]/20 text-[var(--app-muted)] text-[11px] font-sans">
    <span class="uppercase font-semibold tracking-wider text-orange-500/90">${displayLang}</span>
    <button 
      class="copy-code-btn flex items-center gap-1 hover:text-[var(--app-text)] transition-colors active:scale-95 cursor-pointer text-[11px] text-[var(--app-muted)]"
      data-code="${encodeURIComponent(code.trim())}"
      onclick="
        navigator.clipboard.writeText(decodeURIComponent(this.getAttribute('data-code')));
        const textSpan = this.querySelector('.copy-btn-text');
        if (textSpan) {
          textSpan.textContent = 'Copied!';
          setTimeout(() => textSpan.textContent = 'Copy', 2000);
        }
      "
    >
      <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
      </svg>
      <span class="copy-btn-text">Copy</span>
    </button>
  </div>
  <pre class="p-3.5 overflow-x-auto text-[12px] leading-relaxed text-[#c9d1d9] bg-[#0d1117] text-left" style="direction: ltr;"><code class="language-${displayLang}">${escapedCode}</code></pre>
</div>`;
    codeBlocks.push(blockHtml);
    return `__CODE_BLOCK_PLACEHOLDER_${idx}__`;
  });

  // 2. Parse inline elements & blocks

  // Bold text: **text**
  placeholderText = placeholderText.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:hsl(24, 96%, 54%)" class="font-semibold">$1</strong>');

  // Italic text: *text*
  placeholderText = placeholderText.replace(/\*([^*]+)\*/g, '<em class="italic text-[var(--app-text)]/85">$1</em>');

  // Inline backticks: `code`
  placeholderText = placeholderText.replace(/`([^`\n]+)`/g, '<code class="px-1.5 py-0.5 mx-0.5 rounded font-mono text-xs bg-orange-500/10 text-orange-400 border border-orange-500/15">$1</code>');

  // Headers: ###, ##, #
  placeholderText = placeholderText
    .replace(/^### (.*$)/gim, '<h4 class="text-xs font-bold text-[var(--app-text)] mt-3 mb-1 flex items-center gap-1.5">$1</h4>')
    .replace(/^## (.*$)/gim, '<h3 class="text-sm font-bold text-[var(--app-text)] mt-4 mb-1.5 flex items-center gap-2">$1</h3>')
    .replace(/^# (.*$)/gim, '<h2 class="text-base font-extrabold text-[var(--app-text)] mt-5 mb-2 flex items-center gap-2">$1</h2>');

  // Horizontal rules: --- or ───
  placeholderText = placeholderText.replace(/^(?:---|───)\s*$/gim, '<hr class="my-3 border-t border-[var(--app-border)]/20" />');

  // Lists: - item
  placeholderText = placeholderText.replace(/^\s*-\s+(.*$)/gim, '<li class="list-inside list-disc ps-2 text-xs text-[var(--app-text)]/90 leading-relaxed mb-1">$1</li>');

  // Discord entities and highlights
  placeholderText = placeholderText
    .replace(/#([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-orange-500/12 text-orange-500 border border-orange-500/20">#$1</span>')
    .replace(/@([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-500/12 text-blue-400 border border-blue-500/20">@$1</span>')
    .replace(/:([\w-]+):/g, '<code class="text-[11px] px-1 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">:$1:</code>')
    .replace(/#([0-9A-Fa-f]{6})\b/g, (_, hex) => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-[var(--app-bg)] border" style="border-color:#${hex}44"><span class="w-2 h-2 rounded-full" style="background:#${hex}"></span>#${hex}</span>`);

  // 3. Restore code blocks and convert newlines to <br> only outside code blocks
  const finalParts = placeholderText.split(/(__CODE_BLOCK_PLACEHOLDER_\d+__)/g);
  const formatted = finalParts.map((part) => {
    if (part.startsWith("__CODE_BLOCK_PLACEHOLDER_")) {
      const idx = parseInt(part.match(/\d+/)![0], 10);
      return codeBlocks[idx];
    }
    return part.replace(/\n/g, "<br>");
  }).join("");

  return formatted;
}

function getToken(): string | null {
  try { return JSON.parse(localStorage.getItem("auth_session") || "{}").token || null; }
  catch { return null; }
}

function getSessionUser(): { id: string; username: string; discordId: string; avatar?: string } | null {
  try { return JSON.parse(localStorage.getItem("auth_session") || "{}").user || null; }
  catch { return null; }
}

function getCurrentGuildId(): string | null {
  const m = window.location.pathname.match(/\/dashboard\/([^/]+)/);
  return m ? m[1] : null;
}

function guildIconUrl(guild: any): string | null {
  if (guild.icon)
    return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${guild.icon.startsWith("a_") ? "gif" : "png"}`;
  return null;
}

function userAvatarUrl(): string | null {
  const user = getSessionUser();
  if (user?.avatar && user?.discordId)
    return `https://cdn.discordapp.com/avatars/${user.discordId}/${user.avatar}.png`;
  return null;
}

function GuildCard({ guild, onSelect }: { guild: any; onSelect: () => void }) {
  const icon = guildIconUrl(guild);
  return (
    <button onClick={onSelect} className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 hover:border-orange-500/30 hover:bg-[var(--app-bg)]/80 transition-all text-left group">
      {icon ? <img src={icon} alt="" className="w-8 h-8 rounded-full shrink-0" /> : <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center shrink-0"><Server className="w-4 h-4 text-orange-500" /></div>}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-[var(--app-text)] truncate">{guild.name}</div>
        <div className="text-[11px] text-[var(--app-muted)]">ID: {guild.id}</div>
      </div>
      <ArrowUpRight className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
    </button>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="w-[5px] h-[5px] rounded-full bg-[var(--app-muted)]"
          animate={{ opacity: [0.2, 0.8, 0.2] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

const CURRENT_KEY = "ai_current_session";

function newSessionId(): string { return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }
function newMsgId(r: string): string { return `${r}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`; }

function MentionAutocomplete({ guildId, inputRef: _ir, onInputChange }: {
  guildId: string | null; inputRef: any; onInputChange?: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"channel" | "role" | "emoji" | null>(null);
  const [items, setItems] = useState<any[]>([]);
  const [query, setQuery] = useState("");
  const [idx, setIdx] = useState(0);

  const fetchItems = useCallback(async (t: "channel" | "role" | "emoji", q: string) => {
    if (!guildId) { setItems([]); return; }
    const token = getToken();
    if (!token) return;
    try {
      const map: Record<string, string> = { channel: "channels", role: "roles", emoji: "emojis" };
      const res = await fetch(`/api/guilds/${guildId}/${map[t]}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      let data = await res.json();
      if (t === "channel") data = data.filter((c: any) => c.type === 0 || c.type === 5 || c.type === 2);
      if (t === "role") data = data.filter((r: any) => r.name !== "@everyone");
      const filtered = data.filter((i: any) => i.name?.toLowerCase().includes(q.toLowerCase())).slice(0, 8);
      setItems(filtered);
      setIdx(0);
    } catch { setItems([]); }
  }, [guildId]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const input = _ir?.current;
      if (!input) return;
      const sel = input.selectionStart;
      const text = input.value.slice(0, sel);
      const lastHash = text.lastIndexOf("#");
      const lastAt = text.lastIndexOf("@");
      const lastColon = text.lastIndexOf(":");
      const lastSpace = Math.max(text.lastIndexOf(" "), text.lastIndexOf("\n"));
      let trigger: "channel" | "role" | "emoji" | null = null;
      let q = "";
      if (lastHash > lastSpace && lastHash > lastAt && lastHash > lastColon) {
        trigger = "channel"; q = text.slice(lastHash + 1);
      } else if (lastAt > lastSpace && lastAt > lastHash && lastAt > lastColon) {
        trigger = "role"; q = text.slice(lastAt + 1);
      } else if (lastColon > lastSpace && lastColon > lastHash && lastColon > lastAt && !text.slice(lastColon).includes(":")) {
        trigger = "emoji"; q = text.slice(lastColon + 1);
      }
      if (trigger && q.length >= 0) {
        setType(trigger); setQuery(q); setOpen(true);
        fetchItems(trigger, q);
      } else {
        setOpen(false);
      }
    };
    const input = _ir?.current;
    if (input) { input.addEventListener("keyup", handler); return () => input.removeEventListener("keyup", handler); }
  }, [_ir, fetchItems]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, items.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
      if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); if (items[idx]) select(items[idx]); }
      if (e.key === "Escape") { setOpen(false); if (_ir?.current) _ir.current.blur(); }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, idx, items, type, _ir]);

  const select = (item: any) => {
    if (!_ir?.current) return;
    const input = _ir.current;
    const sel = input.selectionStart;
    const text = input.value;
    const before = text.slice(0, sel);
    const after = text.slice(sel);
    const lastChar = type === "emoji" ? ":" : type === "channel" ? "#" : "@";
    const lastIdx = before.lastIndexOf(lastChar);
    const mention = type === "emoji" ? (item.id ? `<:${item.name}:${item.id}>` : `:${item.name}:`) : item.name;
    const newText = before.slice(0, lastIdx) + mention + " " + after;
    input.value = newText;
    onInputChange?.(newText);
    const newPos = before.slice(0, lastIdx).length + mention.length + 1;
    input.setSelectionRange(newPos, newPos);
    input.focus();
    setOpen(false);
  };

  if (!open || items.length === 0) return null;

  return (
    <div className="absolute bottom-full left-0 right-0 mb-1 z-[400] bg-[var(--app-surface)] border border-[var(--app-border)]/30 rounded-xl shadow-xl overflow-hidden max-h-56 overflow-y-auto">
      <div className="px-3 py-1.5 border-b border-[var(--app-border)]/20 text-[10px] font-semibold text-[var(--app-muted)] uppercase tracking-wider flex items-center gap-1.5 sticky top-0 bg-[var(--app-surface)]">
        {type === "channel" ? <Hash className="w-3 h-3" /> : type === "role" ? <AtSign className="w-3 h-3" /> : <Smile className="w-3 h-3" />}
        {type === "channel" ? "Channels" : type === "role" ? "Roles" : "Emojis"}
        <span className="text-[var(--app-muted)]/50 font-normal normal-case ms-auto text-[10px]">↑↓ navigate ↵ select</span>
      </div>
      {items.map((item, i) => (
        <button key={item.id || item.name} onClick={() => select(item)}
          className={`w-full flex items-center gap-2 px-3 py-2 text-xs text-left transition-colors ${
            i === idx ? "bg-orange-500/10 text-orange-500" : "text-[var(--app-text)] hover:bg-[var(--app-border)]/10"
          }`}
          onMouseEnter={() => setIdx(i)}
        >
          {type === "emoji" ? (
            item.id ? <img src={`https://cdn.discordapp.com/emojis/${item.id}.${item.animated ? "gif" : "png"}`} className="w-4 h-4" alt="" /> : <span>{item.name.slice(0, 2)}</span>
          ) : type === "channel" ? (
            <Hash className="w-3 h-3 text-[var(--app-muted)] shrink-0" />
          ) : (
            <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: item.color ? `#${item.color.toString(16).padStart(6, "0")}` : "#888" }} />
          )}
          <span className="truncate">{item.name}</span>
        </button>
      ))}
    </div>
  );
}

interface AiChatAssistantProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  width: number;
  onWidthChange: (width: number) => void;
  isDragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
}

export default function AiChatAssistant({
  isOpen,
  onOpenChange,
  width,
  onWidthChange,
  isDragging,
  onDraggingChange,
}: AiChatAssistantProps) {
  const [input, setInput] = useState("");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [thinkingRound, setThinkingRound] = useState<number | null>(null);
  const [showGuildPicker, setShowGuildPicker] = useState(false);
  const [guildPickerGuilds, setGuildPickerGuilds] = useState<any[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [flipIdx, setFlipIdx] = useState(0);
  const lang = typeof window !== "undefined" ? (localStorage.getItem("ui-lang") === "ar" ? "ar" : "en") : "en";
  const flipTexts = lang === "ar" ? [
    "اسأل الذكاء أي شيء...",
    "🎫 إنشاء لوحة تذاكر",
    "🛡️ إعداد الحماية",
    "👋 ضبط الترحيب",
    "🔧 تشخيص مشاكل البوت",
    "📊 فحص الاشتراك",
    "🤖 إدارة السيرفر",
  ] : [
    "Ask AI anything...",
    "🎫 Create a ticket panel",
    "🛡️ Setup protection",
    "👋 Configure welcome",
    "🔧 Diagnose bot issues",
    "📊 Check subscription",
    "🤖 Manage your server",
  ];
  const [, setLocation] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = sessions.find((s) => s.id === currentId) || null;
  const messages = current?.messages || [];
  const guildId = getCurrentGuildId();
  const userAvatar = userAvatarUrl();
  const sessionUser = getSessionUser();

  // Load sessions from API per-guild
  useEffect(() => {
    if (!guildId) {
      setSessions([]);
      setCurrentId(null);
      return;
    }
    const fetchSessions = async () => {
      const token = getToken();
      if (!token) return;
      try {
        const res = await fetch(`/api/ai/conversations?guildId=${guildId}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setSessions(data);
          const saved = localStorage.getItem(`${CURRENT_KEY}_${guildId}`);
          if (saved && data.find((s: any) => s.id === saved)) {
            setCurrentId(saved);
          } else if (data.length > 0) {
            setCurrentId(data[0].id);
          } else {
            setCurrentId(null);
          }
        }
      } catch {}
    };
    fetchSessions();
  }, [guildId]);

  // Keep track of active session in local storage per-guild
  useEffect(() => {
    if (currentId && guildId) {
      localStorage.setItem(`${CURRENT_KEY}_${guildId}`, currentId);
    }
  }, [currentId, guildId]);

  // Fetch messages for selected session on demand
  useEffect(() => {
    if (!currentId || !guildId) return;
    const currentSess = sessions.find((s) => s.id === currentId);
    if (currentSess && currentSess.messages.length === 0) {
      const fetchMessages = async () => {
        const token = getToken();
        if (!token) return;
        try {
          const res = await fetch(`/api/ai/conversations/${currentId}`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (res.ok) {
            const data = await res.json();
            setSessions((prev) =>
              prev.map((s) => (s.id === currentId ? { ...s, messages: data.messages } : s))
            );
          }
        } catch {}
      };
      fetchMessages();
    }
  }, [currentId, guildId]);

  useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 300); }, [isOpen]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, thinkingRound, isGenerating]);

  useEffect(() => {
    if (isOpen) return;
    const t = setInterval(() => setFlipIdx((i) => (i + 1) % flipTexts.length), 3200);
    return () => clearInterval(t);
  }, [isOpen]);

  async function ensureSession(): Promise<string | null> {
    if (currentId && sessions.find((s) => s.id === currentId)) return currentId;
    const token = getToken();
    if (!token || !guildId) return null;
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const guild = cachedGuilds.find((g: any) => g.id === guildId);
    const id = newSessionId();
    try {
      const res = await fetch("/api/ai/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, guildId, guildName: guild?.name || "" })
      });
      if (res.ok) {
        const newSess = await res.json();
        setSessions((prev) => [newSess, ...prev]);
        setCurrentId(id);
        return id;
      }
      const errText = await res.text().catch(() => "");
      console.error("[AiChat] Failed to create conversation:", res.status, errText);
    } catch (e) {
      console.error("[AiChat] Error creating conversation:", e);
    }
    return null;
  }

  async function newSession() {
    const token = getToken();
    if (!token || !guildId) return;
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const guild = cachedGuilds.find((g: any) => g.id === guildId);
    const id = newSessionId();
    try {
      const res = await fetch("/api/ai/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, guildId, guildName: guild?.name || "" })
      });
      if (res.ok) {
        const newSess = await res.json();
        setSessions((prev) => [newSess, ...prev]);
        setCurrentId(id);
      } else {
        const errText = await res.text().catch(() => "");
        console.error("[AiChat] Failed to create new session:", res.status, errText);
      }
    } catch (e) {
      console.error("[AiChat] Error creating new session:", e);
    }
  }

  const handleSend = useCallback(async () => {
    if (!input.trim() || isGenerating) return;
    const activeId = await ensureSession();
    if (!activeId) return;

    const sentInput = input;
    setInput("");
    setIsGenerating(true);
    setThinkingRound(null);

    const token = getToken();
    if (!token) { setIsGenerating(false); return; }
    const gId = getCurrentGuildId();
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const currentGuild = cachedGuilds.find((g: any) => g.id === gId);

    const userMsg: Message = { id: newMsgId("user"), role: "user", content: sentInput, steps: [] };
    const tempMsg: Message = { id: newMsgId("assistant"), role: "assistant", content: "", steps: [] };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === activeId
          ? {
              ...s,
              messages: [...s.messages, userMsg, tempMsg],
              updatedAt: Date.now(),
            }
          : s
      )
    );

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: sentInput, guildId: gId, guildName: currentGuild?.name || "", stream: true, conversationId: activeId }),
      });

      if (!res.ok) throw new Error(res.status === 401 ? "Session expired" : `Error ${res.status}`);
      if (!res.body) throw new Error("No response");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n");
        buffer = parts.pop() || "";
        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          const raw = part.slice(6).trim();
          if (!raw) continue;
          try {
            const ev = JSON.parse(raw);
            if (ev.type === "done") continue;
            if (ev.type === "error") throw new Error(ev.content || "AI error");
            if (ev.type === "thinking") setThinkingRound(ev.round ?? null);
            if (ev.type === "title_update" && ev.title) {
              setSessions((prev) =>
                prev.map((s) => (s.id === activeId ? { ...s, title: ev.title } : s))
              );
            }
            if (ev.type === "step" && ev.fn) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== activeId) return s;
                  const msgs = [...s.messages];
                  const idx = msgs.findLastIndex((m) => m.role === "assistant");
                  if (idx !== -1) {
                    msgs[idx] = {
                      ...msgs[idx],
                      steps: [...msgs[idx].steps, { fn: ev.fn!, label: ev.content || ev.fn, status: "running" as const }],
                    };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
            if (ev.type === "tool_result" && ev.fn) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== activeId) return s;
                  const msgs = [...s.messages];
                  const idx = msgs.findLastIndex((m) => m.role === "assistant");
                  if (idx !== -1) {
                    const steps = msgs[idx].steps.map((step) =>
                      step.fn === ev.fn ? { ...step, status: (ev.success ? "done" : "error") as "done" | "error", error: ev.error, label: ev.content || step.label } : step
                    );
                    msgs[idx] = { ...msgs[idx], steps };
                  }
                  return { ...s, messages: msgs };
                })
              );
              setThinkingRound(null);
            }
            if (ev.type === "token" && ev.content) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== activeId) return s;
                  const msgs = [...s.messages];
                  const idx = msgs.findLastIndex((m) => m.role === "assistant");
                  if (idx !== -1) {
                    msgs[idx] = { ...msgs[idx], content: msgs[idx].content + ev.content };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
            if (ev.type === "summary" && ev.content) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== activeId) return s;
                  const msgs = [...s.messages];
                  const idx = msgs.findLastIndex((m) => m.role === "assistant");
                  if (idx !== -1) {
                    msgs[idx] = { ...msgs[idx], content: ev.content };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
          } catch {}
        }
      }

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeId) return s;
          const msgs = [...s.messages];
          const idx = msgs.findLastIndex((m) => m.role === "assistant");
          if (idx !== -1) {
            msgs[idx] = {
              ...msgs[idx],
              steps: msgs[idx].steps.map((st) => ({ ...st, status: "done" as const })),
            };
          }
          return { ...s, messages: msgs, updatedAt: Date.now() };
        })
      );
    } catch (err: any) {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== activeId) return s;
          const msgs = s.messages.filter((m) => m.id !== tempMsg.id);
          msgs.push({ id: newMsgId("error"), role: "assistant", content: "", steps: [], error: err.message });
          return { ...s, messages: msgs, updatedAt: Date.now() };
        })
      );
    } finally {
      setIsGenerating(false);
      setThinkingRound(null);
    }
  }, [input, isGenerating, sessions, guildId]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const toggleOpen = () => onOpenChange(!isOpen);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onDraggingChange(true);
    
    const startX = e.clientX;
    const startWidth = width;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(320, Math.min(Math.min(800, window.innerWidth - 200), startWidth - deltaX));
      onWidthChange(newWidth);
    };

    const handleMouseUp = () => {
      onDraggingChange(false);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
  };

  const currentMsgs = current?.messages || [];

  return (
    <>
      {!isOpen && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed bottom-6 right-6 z-[100]"
        >
          <button
            onClick={toggleOpen}
            className="w-14 h-14 rounded-full bg-gradient-to-br from-[#E8380D] to-[#c0300a] flex items-center justify-center shadow-[0_8px_24px_rgba(232,56,13,0.35)] transition-all duration-300 hover:scale-110 hover:shadow-[0_10px_28px_rgba(232,56,13,0.45)] group active:scale-95 cursor-pointer relative"
            title={lang === "ar" ? "شات المساعد الذكي" : "AI Assistant Chat"}
          >
            <img 
              src={droxLogo} 
              alt="" 
              className="w-7 h-7 rounded-lg group-hover:rotate-12 transition-transform duration-300 filter brightness-0 invert" 
            />
            {/* Subtle pulsing glow ring around the button */}
            <span className="absolute inset-0 rounded-full border border-orange-500/30 animate-ping pointer-events-none opacity-40 scale-105" />
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[200] pointer-events-none">
            {/* Mobile backdrop — dims the screen and allows click-away closing */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-black/40 sm:hidden pointer-events-auto"
              onClick={toggleOpen}
            />

            {/* Sidebar drawer on the right */}
            <motion.div
              style={{ width: width }}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={isDragging ? { duration: 0 } : { type: "spring", damping: 28, stiffness: 260 }}
              className="fixed top-0 right-0 h-full max-w-full bg-[var(--app-surface)] border-l border-[var(--app-border)]/40 shadow-[-8px_0_32px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden z-[250] pointer-events-auto"
            >
              {/* Resizing Handle on the left border */}
              <div
                className="absolute left-0 top-0 w-1.5 h-full cursor-ew-resize z-[300] hover:bg-orange-500/20 active:bg-orange-500/30 transition-colors"
                onMouseDown={handleMouseDown}
              />
              {/* No sidebar — sessions are in a modal */}

              {/* Main */}
              <div className="flex-1 flex flex-col min-w-0 min-h-0">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--app-border)]/30 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <button onClick={() => setSessionsOpen(true)} className="p-1 rounded-md hover:bg-[var(--app-border)]/15 transition-colors shrink-0 relative">
                      <PanelLeft className="w-4 h-4 text-[var(--app-muted)]" />
                      {sessions.length > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-orange-500" />
                      )}
                    </button>
                    <img src={droxLogo} alt="" className="w-7 h-7 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[var(--app-text)] truncate">Dashboard Agent</h2>
                      <button onClick={() => setSessionsOpen(true)} className="text-[10px] text-orange-500/70 hover:text-orange-500 transition-colors text-left">
                        {sessions.length} session{sessions.length !== 1 ? "s" : ""}
                      </button>
                    </div>
                  </div>
                  <button onClick={toggleOpen} className="w-8 h-8 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors shrink-0">
                    <X className="w-4 h-4 text-[var(--app-muted)]" />
                  </button>
                </div>

                {/* Messages */}
                <div 
                  onClick={(e) => {
                    const target = e.target as HTMLElement;
                    const mentionEl = target.closest(".mention-channel, .mention-role, .emoji-code, .color-mention");
                    if (mentionEl) {
                      const text = mentionEl.textContent || "";
                      setInput((prev) => {
                        const space = prev && !prev.endsWith(" ") ? " " : "";
                        return prev + space + text + " ";
                      });
                      inputRef.current?.focus();
                      navigator.clipboard.writeText(text);
                    }
                  }}
                  className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[var(--app-border)]/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50"
                >
                  {messages.map((msg) => (
                    <div key={msg.id}>
                      <div className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                        {/* Avatar */}
                        <div className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center mt-0.5 overflow-hidden ${
                          msg.role === "assistant"
                            ? "bg-gradient-to-br from-orange-500/15 to-purple-500/15"
                            : "bg-[var(--app-border)]/10"
                        }`}>
                          {msg.role === "assistant" ? (
                            <img src={droxLogo} alt="" className="w-5 h-5" />
                          ) : userAvatar ? (
                            <img src={userAvatar} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-[var(--app-border)]/30 flex items-center justify-center">
                              <User className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                            </div>
                          )}
                        </div>

                        {/* Bubble */}
                        <div className={`flex-1 min-w-0 ${msg.role === "user" ? "text-right" : ""}`}>
                          {msg.role === "user" ? (
                            <div className="inline-block text-sm leading-relaxed text-[var(--app-text)] bg-orange-500/8 dark:bg-orange-500/12 border border-orange-500/15 rounded-2xl rounded-tr-md px-4 py-2.5 max-w-full sm:max-w-md text-left">
                              {msg.content}
                            </div>
                          ) : (
                            <>
                              {/* Collapsible steps */}
                              {msg.steps.length > 0 && (
                                <details className="mb-3 group" open={msg.steps.some((s) => s.status === "running")}>
                                  <summary className="text-[11px] text-[var(--app-muted)] cursor-pointer select-none hover:text-[var(--app-text)] transition-colors list-none flex items-center gap-1.5 mb-1.5">
                                    <motion.span
                                      animate={{ rotate: 180 }}
                                      className="inline-block text-[10px] group-open:rotate-0 group-open:duration-200"
                                    >▸</motion.span>
                                    Steps ({msg.steps.filter((s) => s.status === "done").length}/{msg.steps.length})
                                  </summary>
                                  <div className="space-y-1.5">
                                    {msg.steps.map((step, i) => (
                                      <motion.div key={step.fn + i}
                                        initial={{ opacity: 0, x: -8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                                        className="flex items-center gap-2.5 text-xs"
                                      >
                                        {step.status === "running" ? (
                                          <motion.div
                                            animate={{ rotate: 360 }}
                                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                            className="w-4 h-4 rounded-full border-2 border-orange-500/30 border-t-orange-500 shrink-0 flex items-center justify-center"
                                          />
                                        ) : step.status === "done" ? (
                                          <div className="w-4 h-4 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                                            <Check className="w-2.5 h-2.5 text-emerald-400" />
                                          </div>
                                        ) : step.status === "error" ? (
                                          <div className="w-4 h-4 rounded-full bg-red-500/15 flex items-center justify-center shrink-0">
                                            <X className="w-2.5 h-2.5 text-red-400" />
                                          </div>
                                        ) : (
                                          <div className="w-4 h-4 rounded-full border border-[var(--app-border)]/30 shrink-0" />
                                        )}
                                        <StepIcon fn={step.fn} className={`shrink-0 ${
                                          step.status === "error" ? "text-red-400" :
                                          step.status === "done" ? "text-emerald-400" :
                                          "text-[var(--app-muted)]"
                                        }`} />
                                        <span className={`truncate ${
                                          step.status === "error" ? "text-red-400" :
                                          step.status === "done" ? "text-emerald-400" :
                                          "text-[var(--app-muted)]"
                                        }`}>{step.label}</span>
                                      </motion.div>
                                    ))}
                                  </div>
                                </details>
                              )}

                              {/* Thinking */}
                              {isGenerating && thinkingRound !== null && msg === current?.messages[current.messages.length - 1] && (
                                <div className="flex items-center gap-2 text-xs text-[var(--app-muted)] mb-3">
                                  <ThinkingDots />
                                  <span>Thinking</span>
                                </div>
                              )}

                              {/* Content / Error */}
                              {msg.error ? (
                                <div className="text-sm leading-relaxed text-red-400 bg-red-500/8 border border-red-500/20 rounded-2xl px-4 py-2.5">{msg.error}</div>
                              ) : msg.content ? (
                                <StreamdownRenderer 
                                  content={msg.content} 
                                  isStreaming={isGenerating && msg === current?.messages[current.messages.length - 1]} 
                                />
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  <div ref={messagesEndRef} />
                </div>

                {/* Guild picker - shown when no guild selected and no messages */}
                {showGuildPicker && guildPickerGuilds.length > 0 && messages.length === 0 && (
                  <div className="px-4 pb-3">
                    <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 text-sm text-[var(--app-text)] cursor-pointer"
                      onClick={() => setShowGuildPicker(false)}
                    >
                      <Server className="w-4 h-4 text-[var(--app-muted)]" />
                      <span className="flex-1">Select a server to manage:</span>
                      <span className="text-[11px] text-orange-500 font-medium">Choose</span>
                    </div>
                  </div>
                )}

                {/* Input */}
                <div className="px-4 py-3 border-t border-[var(--app-border)]/20 shrink-0">
                  <div className="relative">
                    <div className="flex items-center gap-2.5 bg-[var(--app-bg)]/50 border border-[var(--app-border)]/30 rounded-2xl px-3.5 py-2.5 transition-all duration-200 focus-within:border-orange-500/30">
                      <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
                        placeholder={guildId ? "Ask AI to manage your server..." : "Select a server first..."}
                        className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--app-text)] placeholder-[var(--app-muted)]"
                        disabled={!guildId}
                      />
                      <button onClick={handleSend} disabled={!input.trim() || isGenerating || !guildId}
                        className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.3)] disabled:opacity-40 disabled:shadow-none transition-all hover:shadow-[0_0_16px_hsl(var(--primary)/0.45)]"
                      >
                        <Send className="w-3.5 h-3.5 text-white" />
                      </button>
                    </div>
                    <MentionAutocomplete guildId={guildId} inputRef={inputRef} onInputChange={setInput} />
                  </div>
                  <div className="flex items-center justify-between mt-2 px-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                      {userAvatar ? (
                        <img src={userAvatar} alt="" className="w-4 h-4 rounded-full" />
                      ) : (
                        <Bot className="w-3 h-3" />
                      )}
                      {sessionUser?.username || "GPT-5.4 Nano"}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--app-muted)]/50">Type # @ : for mentions</span>
                      <button onClick={() => { setShowGuildPicker(true); const token = getToken(); if (token) {
                        const cached = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
                        setGuildPickerGuilds(cached);
                      }}} className="text-[11px] text-orange-500/70 hover:text-orange-500 transition-colors">
                        Switch server
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sessions modal */}
      <AnimatePresence>
        {sessionsOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          >
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50" onClick={() => setSessionsOpen(false)}
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full max-w-sm bg-[var(--app-surface)] border border-[var(--app-border)]/50 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--app-border)]/20">
                <h3 className="text-sm font-semibold text-[var(--app-text)]">Chat Sessions</h3>
                <button onClick={() => setSessionsOpen(false)} className="w-7 h-7 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors">
                  <X className="w-4 h-4 text-[var(--app-muted)]" />
                </button>
              </div>
              <button onClick={() => { newSession(); setSessionsOpen(false); }} className="flex items-center gap-2 mx-3 mt-3 px-3 py-2 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-500 text-sm hover:bg-orange-500/20 transition-all w-[calc(100%-1.5rem)]">
                <Plus className="w-3.5 h-3.5" />
                New Chat
              </button>
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[var(--app-border)]/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50">
                {sessions.length === 0 ? (
                  <p className="text-xs text-[var(--app-muted)] text-center py-6">No sessions yet</p>
                ) : sessions.map((s) => (
                  <div key={s.id} className={`group flex items-center gap-2 px-3 py-2.5 rounded-xl cursor-pointer transition-all text-sm ${
                    s.id === currentId
                      ? "bg-orange-500/10 text-orange-500 border border-orange-500/20"
                      : "text-[var(--app-text)] hover:bg-[var(--app-border)]/10 border border-transparent"
                  }`} onClick={() => { setCurrentId(s.id); setSessionsOpen(false); }}>
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-sm font-medium">{s.title}</div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px] text-[var(--app-muted)] opacity-60">
                          {new Date(s.updatedAt).toLocaleDateString("ar-SA", { month: "short", day: "numeric" })}
                        </span>
                        <span className="text-[10px] text-[var(--app-muted)] opacity-40">{s.totalMessages !== undefined ? s.totalMessages : s.messages.length} msg</span>
                      </div>
                    </div>
                    <button onClick={async (e) => {
                      e.stopPropagation();
                      const token = getToken();
                      if (!token) return;
                      try {
                        const res = await fetch(`/api/ai/conversations/${s.id}`, {
                          method: "DELETE",
                          headers: { Authorization: `Bearer ${token}` }
                        });
                        if (res.ok) {
                          const u = sessions.filter((x) => x.id !== s.id);
                          setSessions(u);
                          if (currentId === s.id) setCurrentId(u[0]?.id || null);
                        }
                      } catch {}
                    }}
                      className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/15 transition-all">
                      <Trash2 className="w-3.5 h-3.5 text-red-400" />
                    </button>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Guild picker modal */}
      <AnimatePresence>
        {showGuildPicker && guildPickerGuilds.length > 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[500] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/50" onClick={() => setShowGuildPicker(false)}
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full max-w-md bg-[var(--app-surface)] border border-[var(--app-border)]/50 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--app-border)]/20">
                <h3 className="text-sm font-semibold text-[var(--app-text)]">Select a Server</h3>
                <button onClick={() => setShowGuildPicker(false)} className="w-7 h-7 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors">
                  <X className="w-4 h-4 text-[var(--app-muted)]" />
                </button>
              </div>
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-[var(--app-border)]/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50">
                {guildPickerGuilds.map((g: any) => (
                  <GuildCard key={g.id} guild={g} onSelect={() => { setLocation(`/dashboard/${g.id}`); setShowGuildPicker(false); }} />
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
