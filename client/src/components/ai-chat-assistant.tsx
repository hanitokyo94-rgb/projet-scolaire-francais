import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Sparkles, Bot, User, ChevronDown, Server, ArrowUpRight,
  Plus, Trash2, PanelLeft, Check, X, Hash, AtSign,
  MessageSquare, Shield, Zap, Settings, Gift, Music, BookOpen,
  Bell, Activity, RefreshCw, Globe, Users, Smile, Palette,
  Crown, HelpCircle,
} from "lucide-react";
import { useLocation } from "wouter";
import droxLogo from "../pages/drox.png";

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
  let html = text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part) => {
      if (part.startsWith("**") && part.endsWith("**"))
        return `<strong style="color:hsl(24, 96%, 54%)">${part.slice(2, -2)}</strong>`;
      return part;
    })
    .join("");
  html = html
    .replace(/#([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-orange-500/12 text-orange-500 border border-orange-500/20">#$1</span>')
    .replace(/@([\w\u0600-\u06FF-]+)/g, '<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium bg-blue-500/12 text-blue-400 border border-blue-500/20">@$1</span>')
    .replace(/:([\w-]+):/g, '<code class="text-[11px] px-1 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/20">:$1:</code>')
    .replace(/#([0-9A-Fa-f]{6})\b/g, (_, hex) => `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono font-medium bg-[var(--app-bg)] border" style="border-color:#${hex}44"><span class="w-2 h-2 rounded-full" style="background:#${hex}"></span>#${hex}</span>`);
  return html.replace(/\n/g, "<br>");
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

const STORAGE_KEY = "ai_sessions_v2";
const CURRENT_KEY = "ai_current_session";

function loadSessions(): ChatSession[] {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); }
  catch { return []; }
}
function saveSessions(s: ChatSession[]) { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); }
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

export default function AiChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [thinkingRound, setThinkingRound] = useState<number | null>(null);
  const [showGuildPicker, setShowGuildPicker] = useState(false);
  const [guildPickerGuilds, setGuildPickerGuilds] = useState<any[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const [flipIdx, setFlipIdx] = useState(0);
  const flipTexts = [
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

  useEffect(() => {
    const loaded = loadSessions();
    setSessions(loaded);
    const saved = localStorage.getItem(CURRENT_KEY);
    if (saved && loaded.find((s) => s.id === saved)) setCurrentId(saved);
    else if (loaded.length > 0) setCurrentId(loaded[0].id);
  }, []);

  useEffect(() => { if (currentId) localStorage.setItem(CURRENT_KEY, currentId); }, [currentId]);
  useEffect(() => { if (isOpen) setTimeout(() => inputRef.current?.focus(), 300); }, [isOpen]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, thinkingRound, isGenerating]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) return;
    const t = setInterval(() => setFlipIdx((i) => (i + 1) % flipTexts.length), 3200);
    return () => clearInterval(t);
  }, [isOpen]);

  function ensureSession() {
    if (currentId && sessions.find((s) => s.id === currentId)) return;
    const token = getToken();
    const cachedGuilds = token ? JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]") : [];
    const guild = cachedGuilds.find((g: any) => g.id === getCurrentGuildId());
    const id = newSessionId();
    const session: ChatSession = { id, title: "New Chat", guildId: getCurrentGuildId(), guildName: guild?.name || "", createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    const updated = [session, ...sessions];
    setSessions(updated); setCurrentId(id); saveSessions(updated);
  }

  function newSession() {
    const token = getToken();
    const cachedGuilds = token ? JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]") : [];
    const guild = cachedGuilds.find((g: any) => g.id === getCurrentGuildId());
    const id = newSessionId();
    const s: ChatSession = { id, title: "New Chat", guildId: getCurrentGuildId(), guildName: guild?.name || "", createdAt: Date.now(), updatedAt: Date.now(), messages: [] };
    const u = [s, ...sessions];
    setSessions(u); setCurrentId(id); saveSessions(u);
  }

  function updateSession(updater: (s: ChatSession) => ChatSession) {
    setSessions((prev) => { const u = prev.map((s) => s.id === currentId ? updater(s) : s); saveSessions(u); return u; });
  }

  function updateLastAssistant(setter: (msg: Message) => Message) {
    updateSession((s) => {
      const msgs = [...s.messages];
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === "assistant") { msgs[i] = setter(msgs[i]); break; }
      }
      return { ...s, messages: msgs, updatedAt: Date.now() };
    });
  }

  const handleSend = useCallback(async () => {
    if (!input.trim() || isGenerating) return;
    ensureSession();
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

    updateSession((s) => ({
      ...s, messages: [...s.messages, userMsg, tempMsg], updatedAt: Date.now(),
      title: s.title === "New Chat" ? sentInput.slice(0, 50) + (sentInput.length > 50 ? "..." : "") : s.title,
    }));

    try {
      const history = messages
        .filter((m) => m.role !== "assistant" || m.content || (m as any).error)
        .map((m) => ({ role: m.role, content: m.content || "" }));

      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ message: sentInput, guildId: gId, guildName: currentGuild?.name || "", stream: true, history }),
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
            const ev: StreamEvent = JSON.parse(raw);
            if (ev.type === "done") continue;
            if (ev.type === "error") throw new Error(ev.content || "AI error");
            if (ev.type === "thinking") setThinkingRound(ev.round ?? null);
            if (ev.type === "step" && ev.fn) {
              updateLastAssistant((msg) => ({
                ...msg,
                steps: [...msg.steps, { fn: ev.fn!, label: ev.content || ev.fn, status: "running" as const }],
              }));
            }
            if (ev.type === "tool_result" && ev.fn) {
              updateLastAssistant((msg) => {
                const steps = msg.steps.map((s) =>
                  s.fn === ev.fn ? { ...s, status: (ev.success ? "done" : "error") as "done" | "error", error: ev.error } : s
                );
                return { ...msg, steps };
              });
              setThinkingRound(null);
            }
            if (ev.type === "token" && ev.content) updateLastAssistant((msg) => ({ ...msg, content: msg.content + ev.content! }));
            if (ev.type === "summary" && ev.content) updateLastAssistant((msg) => ({ ...msg, content: ev.content! }));
          } catch {}
        }
      }

      updateLastAssistant((msg) => ({
        ...msg,
        steps: msg.steps.map((s) => ({ ...s, status: "done" as const })),
      }));
    } catch (err: any) {
      updateSession((s) => {
        const msgs = s.messages.filter((m) => m.id !== tempMsg.id);
        msgs.push({ id: newMsgId("error"), role: "assistant", content: "", steps: [], error: err.message });
        return { ...s, messages: msgs, updatedAt: Date.now() };
      });
    } finally {
      setIsGenerating(false);
      setThinkingRound(null);
    }
  }, [input, isGenerating, currentId, sessions, messages]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const toggleOpen = () => setIsOpen((o) => !o);

  const currentMsgs = current?.messages || [];

  return (
    <>
      {!isOpen && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ duration: 0.3, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="fixed bottom-0 z-[100] w-full px-4 pb-4 pointer-events-none"
        >
            <button onClick={toggleOpen}
            className="pointer-events-auto w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)] shadow-[0_4px_24px_rgba(0,0,0,0.1)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] cursor-pointer transition-all duration-200 hover:shadow-[0_4px_32px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_4px_32px_rgba(0,0,0,0.4)] max-w-2xl mx-auto group"
          >
            <img src={droxLogo} alt="" className="w-6 h-6 rounded-lg shrink-0" />
            <div className="flex-1 text-left text-sm text-[var(--app-muted)] overflow-hidden h-5">
              <AnimatePresence mode="popLayout">
                <motion.span
                  key={flipIdx}
                  initial={{ y: 20, opacity: 0, rotateX: -90 }}
                  animate={{ y: 0, opacity: 1, rotateX: 0 }}
                  exit={{ y: -20, opacity: 0, rotateX: 90 }}
                  transition={{ duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] }}
                  className="inline-block"
                  style={{ transformStyle: "preserve-3d", perspective: 200 }}
                >
                  {flipTexts[flipIdx]}
                </motion.span>
              </AnimatePresence>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">Agent</span>
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 0] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-[0_0_12px_hsl(var(--primary)/0.4)] group-hover:shadow-[0_0_20px_hsl(var(--primary)/0.6)] transition-shadow"
              >
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </motion.div>
            </div>
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[var(--app-overlay)]" onClick={toggleOpen}
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full sm:w-[calc(100%-2rem)] max-w-4xl h-[90dvh] sm:h-[85vh] sm:max-h-[780px] rounded-t-2xl sm:rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)]/50 sm:border shadow-[0_-4px_32px_rgba(0,0,0,0.12)] sm:shadow-[0_24px_80px_rgba(0,0,0,0.12)] dark:sm:shadow-[0_24px_80px_rgba(0,0,0,0.5)] flex overflow-hidden"
            >
              {/* No sidebar — sessions are in a modal */}

              {/* Main */}
              <div className="flex-1 flex flex-col min-w-0">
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
                    <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                  </button>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth">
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
                                <p className="text-sm leading-relaxed text-[var(--app-text)] [&_br]:content-['']" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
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
          </motion.div>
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
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto">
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
                        <span className="text-[10px] text-[var(--app-muted)] opacity-40">{s.messages.length} msg</span>
                      </div>
                    </div>
                    <button onClick={(e) => { e.stopPropagation(); const u = sessions.filter((x) => x.id !== s.id); setSessions(u); if (currentId === s.id) setCurrentId(u[0]?.id || null); saveSessions(u); }}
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
              <div className="p-3 space-y-1 max-h-[50vh] overflow-y-auto">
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
