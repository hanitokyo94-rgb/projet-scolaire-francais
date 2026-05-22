import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send, Sparkles, Bot, User, ChevronDown, Server, ArrowUpRight,
  Plus, Trash2, PanelLeftClose, PanelLeft, Check, X,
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

const SUGGESTED_PROMPTS = [
  { label: "اعرض القنوات", icon: Server },
  { label: "إعداد التذاكر", icon: Server },
  { label: "إعداد الحماية", icon: Server },
  { label: "إعداد الترحيب", icon: Server },
];

function getToken(): string | null {
  try {
    const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
    return session.token || null;
  } catch { return null; }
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

function GuildCard({ guild }: { guild: any }) {
  const icon = guildIconUrl(guild);
  return (
    <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 hover:border-orange-500/20 transition-all group">
      {icon ? (
        <img src={icon} alt="" className="w-8 h-8 rounded-full" />
      ) : (
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center">
          <Server className="w-4 h-4 text-orange-500" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-[var(--app-text)] truncate">{guild.name}</div>
        <div className="text-[11px] text-[var(--app-muted)]">ID: {guild.id}</div>
      </div>
      {guild.owner && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 shrink-0">Owner</span>
      )}
    </div>
  );
}

function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[5px] h-[5px] rounded-full bg-[var(--app-muted)]"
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

function saveSessions(sessions: ChatSession[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sessions));
}

function newSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function newMsgId(role: string): string {
  return `${role}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function SidebarContent({ sessions, currentId, onSwitch, onDelete, onNew, onClose }: {
  sessions: ChatSession[];
  currentId: string | null;
  onSwitch: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  return (
    <>
      <div className="flex items-center justify-between px-3 py-3 border-b border-[var(--app-border)]/20">
        <span className="text-xs font-semibold text-[var(--app-muted)] tracking-wider uppercase">Sessions</span>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-[var(--app-border)]/15 transition-colors">
          <PanelLeftClose className="w-3.5 h-3.5 text-[var(--app-muted)]" />
        </button>
      </div>
      <button onClick={onNew} className="flex items-center gap-2 mx-3 mt-2 px-3 py-2 rounded-lg bg-orange-500/10 border border-orange-500/20 text-orange-500 text-sm hover:bg-orange-500/20 transition-all">
        <Plus className="w-3.5 h-3.5" />
        New Chat
      </button>
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
        {sessions.map((s) => (
          <div key={s.id} className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all text-sm ${
            s.id === currentId
              ? "bg-orange-500/10 text-orange-500 border border-orange-500/20"
              : "text-[var(--app-text)] hover:bg-[var(--app-border)]/10 border border-transparent"
          }`} onClick={() => onSwitch(s.id)}>
            <div className="flex-1 min-w-0">
              <div className="truncate text-sm">{s.title}</div>
              <div className="text-[10px] text-[var(--app-muted)] opacity-60">
                {new Date(s.updatedAt).toLocaleDateString("ar-SA", { month: "short", day: "numeric" })}
              </div>
            </div>
            <button onClick={(e) => { e.stopPropagation(); onDelete(s.id); }}
              className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-500/15 transition-all">
              <Trash2 className="w-3 h-3 text-red-400" />
            </button>
          </div>
        ))}
      </div>
    </>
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [, setLocation] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const current = sessions.find((s) => s.id === currentId) || null;
  const messages = current?.messages || [];

  useEffect(() => {
    const loaded = loadSessions();
    setSessions(loaded);
    const saved = localStorage.getItem(CURRENT_KEY);
    if (saved && loaded.find((s) => s.id === saved)) {
      setCurrentId(saved);
    } else if (loaded.length > 0) {
      setCurrentId(loaded[0].id);
    }
  }, []);

  useEffect(() => {
    if (currentId) localStorage.setItem(CURRENT_KEY, currentId);
  }, [currentId]);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinkingRound, isGenerating]);

  useEffect(() => {
    if (!isOpen) return;
    if (getCurrentGuildId()) return;
    const token = getToken();
    if (!token) return;
    const cached = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    if (cached.length === 0) return;
    setGuildPickerGuilds(cached);
    setShowGuildPicker(true);
  }, [isOpen]);

  function ensureSession() {
    const guildId = getCurrentGuildId();
    const token = getToken();
    const cachedGuilds = token ? JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]") : [];
    const guild = cachedGuilds.find((g: any) => g.id === guildId);

    if (currentId) {
      const exists = sessions.find((s) => s.id === currentId);
      if (exists) return;
    }

    const id = newSessionId();
    const session: ChatSession = {
      id,
      title: "New Chat",
      guildId,
      guildName: guild?.name || "",
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
    };
    const updated = [session, ...sessions];
    setSessions(updated);
    setCurrentId(id);
    saveSessions(updated);
  }

  function switchSession(id: string) {
    setCurrentId(id);
    if (!sidebarOpen) setSidebarOpen(true);
  }

  function deleteSession(id: string) {
    const updated = sessions.filter((s) => s.id !== id);
    setSessions(updated);
    if (currentId === id) setCurrentId(updated[0]?.id || null);
    saveSessions(updated);
  }

  function newSession() {
    const guildId = getCurrentGuildId();
    const token = getToken();
    const cachedGuilds = token ? JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]") : [];
    const guild = cachedGuilds.find((g: any) => g.id === guildId);
    const id = newSessionId();
    const session: ChatSession = {
      id, title: "New Chat", guildId, guildName: guild?.name || "",
      createdAt: Date.now(), updatedAt: Date.now(), messages: [],
    };
    const updated = [session, ...sessions];
    setSessions(updated);
    setCurrentId(id);
    saveSessions(updated);
  }

  function updateSession(updater: (s: ChatSession) => ChatSession) {
    setSessions((prev) => {
      const updated = prev.map((s) => (s.id === currentId ? updater(s) : s));
      saveSessions(updated);
      return updated;
    });
  }

  function updateLastAssistant(setter: (msg: Message) => Message) {
    updateSession((s) => {
      const msgs = [...s.messages];
      for (let i = msgs.length - 1; i >= 0; i--) {
        if (msgs[i].role === "assistant") {
          msgs[i] = setter(msgs[i]);
          break;
        }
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
    const guildId = getCurrentGuildId();
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const currentGuild = cachedGuilds.find((g: any) => g.id === guildId);

    const userMsg: Message = {
      id: newMsgId("user"), role: "user", content: sentInput, steps: [],
    };
    const tempMsg: Message = {
      id: newMsgId("assistant"), role: "assistant", content: "", steps: [],
    };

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
        body: JSON.stringify({
          message: sentInput,
          guildId,
          guildName: currentGuild?.name || "",
          stream: true,
          history,
        }),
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
            if (ev.type === "thinking") {
              setThinkingRound(ev.round ?? null);
            }
            if (ev.type === "step" && ev.fn) {
              updateLastAssistant((msg) => ({
                ...msg,
                steps: [...msg.steps, { fn: ev.fn!, label: ev.content || ev.fn, status: "running" as const }],
              }));
            }
            if (ev.type === "tool_result" && ev.fn) {
              updateLastAssistant((msg) => {
                const steps = msg.steps.map((s) =>
                  s.fn === ev.fn
                    ? { ...s, status: (ev.success ? "done" : "error") as "done" | "error", error: ev.error }
                    : s
                );
                return { ...msg, steps };
              });
              setThinkingRound(null);
            }
            if (ev.type === "token" && ev.content) {
              updateLastAssistant((msg) => ({ ...msg, content: msg.content + ev.content! }));
            }
            if (ev.type === "summary" && ev.content) {
              updateLastAssistant((msg) => ({ ...msg, content: ev.content! }));
            }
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
        msgs.push({
          id: newMsgId("error"), role: "assistant", content: "", steps: [],
          error: err.message,
        });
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
  const hasSteps = currentMsgs.some((m) => m.steps?.length > 0);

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
          <button
            onClick={toggleOpen}
            className="pointer-events-auto w-full flex items-center gap-3 px-4 py-3 rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)] shadow-[0_4px_24px_rgba(0,0,0,0.1)] dark:shadow-[0_4px_24px_rgba(0,0,0,0.3)] cursor-pointer transition-all duration-200 hover:shadow-[0_4px_32px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_4px_32px_rgba(0,0,0,0.4)] max-w-2xl mx-auto"
          >
            <img src={droxLogo} alt="" className="w-6 h-6 rounded-lg shrink-0" />
            <span className="flex-1 text-left text-sm text-[var(--app-muted)]">Ask AI anything...</span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">Agent</span>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-[0_0_12px_hsl(var(--primary)/0.4)]">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
            </div>
          </button>
        </motion.div>
      )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[var(--app-overlay)]"
              onClick={toggleOpen}
            />
            <motion.div
              initial={{ scale: 0.92, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 16 }}
              transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
              className="relative w-full sm:w-[calc(100%-2rem)] max-w-4xl h-[90dvh] sm:h-[85vh] sm:max-h-[780px] rounded-t-2xl sm:rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)]/50 sm:border shadow-[0_-4px_32px_rgba(0,0,0,0.12)] sm:shadow-[0_24px_80px_rgba(0,0,0,0.12)] dark:sm:shadow-[0_24px_80px_rgba(0,0,0,0.5)] flex overflow-hidden"
            >
              {/* Sidebar — desktop */}
              <AnimatePresence>
                {sidebarOpen && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: 220, opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                    className="hidden sm:flex flex-col border-r border-[var(--app-border)]/30 shrink-0 overflow-hidden"
                  >
                    <SidebarContent
                      sessions={sessions}
                      currentId={currentId}
                      onSwitch={switchSession}
                      onDelete={deleteSession}
                      onNew={newSession}
                      onClose={() => setSidebarOpen(false)}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Sidebar — mobile drawer */}
              <AnimatePresence>
                {sidebarOpen && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.15 }}
                    className="sm:hidden fixed inset-0 z-[300]"
                  >
                    <motion.div
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="absolute inset-0 bg-black/40"
                      onClick={() => setSidebarOpen(false)}
                    />
                    <motion.div
                      initial={{ x: -280 }}
                      animate={{ x: 0 }}
                      exit={{ x: -280 }}
                      transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                      className="absolute left-0 top-0 bottom-0 w-[260px] bg-[var(--app-surface)] border-r border-[var(--app-border)]/30 flex flex-col"
                    >
                      <SidebarContent
                        sessions={sessions}
                        currentId={currentId}
                        onSwitch={switchSession}
                        onDelete={deleteSession}
                        onNew={newSession}
                        onClose={() => setSidebarOpen(false)}
                      />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Main */}
              <div className="flex-1 flex flex-col min-w-0">
                {/* Header */}
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--app-border)]/30 shrink-0">
                  <div className="flex items-center gap-3 min-w-0">
                    {!sidebarOpen && (
                      <button onClick={() => setSidebarOpen(true)} className="p-1 rounded-md hover:bg-[var(--app-border)]/15 transition-colors shrink-0">
                        <PanelLeft className="w-4 h-4 text-[var(--app-muted)]" />
                      </button>
                    )}
                    <img src={droxLogo} alt="" className="w-7 h-7 rounded-xl shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-sm font-semibold text-[var(--app-text)] truncate">Dashboard Agent</h2>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Full Access</span>
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">Tools</span>
                      </div>
                    </div>
                  </div>
                  <button onClick={toggleOpen} className="w-8 h-8 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors shrink-0">
                    <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                  </button>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth">
                  {/* Guild picker */}
                  {showGuildPicker && guildPickerGuilds.length > 0 && messages.length === 0 && (
                    <div className="flex gap-3">
                      <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-orange-500/15 to-purple-500/15 flex items-center justify-center shrink-0 overflow-hidden">
                        <img src={droxLogo} alt="" className="w-5 h-5" />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm leading-relaxed text-[var(--app-text)] mb-2">Select a server to manage:</p>
                        <div className="space-y-1">
                          {guildPickerGuilds.map((g: any) => {
                            const icon = guildIconUrl(g);
                            return (
                              <button key={g.id} onClick={() => { setLocation(`/dashboard/${g.id}`); setShowGuildPicker(false); }}
                                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 hover:border-orange-500/30 hover:bg-[var(--app-bg)]/80 transition-all text-left"
                              >
                                {icon ? <img src={icon} alt="" className="w-8 h-8 rounded-full shrink-0" /> : <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center shrink-0"><Server className="w-4 h-4 text-orange-500" /></div>}
                                <div className="min-w-0 flex-1"><div className="text-sm font-medium text-[var(--app-text)] truncate">{g.name}</div></div>
                                <ArrowUpRight className="w-4 h-4 text-[var(--app-muted)] shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Messages */}
                  {currentMsgs.map((msg) => (
                    <div key={msg.id}>
                      <div className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                        <div className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center mt-0.5 overflow-hidden ${
                          msg.role === "assistant"
                            ? "bg-gradient-to-br from-orange-500/15 to-purple-500/15"
                            : "bg-[var(--app-border)]/20"
                        }`}>
                          {msg.role === "assistant"
                            ? <img src={droxLogo} alt="" className="w-5 h-5" />
                            : <User className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                          }
                        </div>
                        <div className={`flex-1 max-w-[80%] ${msg.role === "user" ? "text-right" : ""}`}>
                          {msg.role === "user" ? (
                            <div className="inline-block text-sm leading-relaxed text-[var(--app-text)] bg-orange-500/8 dark:bg-orange-500/12 border border-orange-500/15 rounded-2xl rounded-tr-md px-4 py-2.5">{msg.content}</div>
                          ) : (
                            <>
                              {/* Steps timeline — collapsible */}
                              {msg.steps.length > 0 && (
                                <details className="mb-3 group" open={msg.steps.some((s) => s.status === "running")}>
                                  <summary className="text-[11px] text-[var(--app-muted)] cursor-pointer select-none hover:text-[var(--app-text)] transition-colors list-none flex items-center gap-1.5 mb-1.5">
                                    <motion.span
                                      animate={{ rotate: 180 }}
                                      className="inline-block text-[10px] group-open:rotate-0 group-open:duration-200"
                                    >
                                      ▸
                                    </motion.span>
                                    Steps ({msg.steps.filter((s) => s.status === "done").length}/{msg.steps.length})
                                  </summary>
                                  <div className="space-y-1">
                                    {msg.steps.map((step, i) => (
                                      <motion.div
                                        key={step.fn + i}
                                        initial={{ opacity: 0, x: -8 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        transition={{ duration: 0.2, ease: [0.25, 0.46, 0.45, 0.94] }}
                                        className="flex items-center gap-2 text-xs"
                                      >
                                        {step.status === "running" ? (
                                          <motion.div
                                            animate={{ rotate: 360 }}
                                            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                                            className="w-3 h-3 rounded-full border-2 border-orange-500/30 border-t-orange-500 shrink-0"
                                          />
                                        ) : step.status === "done" ? (
                                          <div className="w-3 h-3 rounded-full bg-emerald-500/20 flex items-center justify-center shrink-0">
                                            <Check className="w-2 h-2 text-emerald-400" />
                                          </div>
                                        ) : step.status === "error" ? (
                                          <div className="w-3 h-3 rounded-full bg-red-500/20 flex items-center justify-center shrink-0">
                                            <X className="w-2 h-2 text-red-400" />
                                          </div>
                                        ) : (
                                          <div className="w-3 h-3 rounded-full border border-[var(--app-border)]/30 shrink-0" />
                                        )}
                                        <span className={`${
                                          step.status === "error" ? "text-red-400" :
                                          step.status === "done" ? "text-emerald-400" :
                                          "text-[var(--app-muted)]"
                                        }`}>
                                          {step.label}
                                        </span>
                                      </motion.div>
                                    ))}
                                  </div>
                                </details>
                              )}

                              {/* Thinking indicator */}
                              {isGenerating && thinkingRound !== null && (
                                <div className="flex items-center gap-2 text-xs text-[var(--app-muted)] mb-3">
                                  <ThinkingDots />
                                  <span>Thinking</span>
                                </div>
                              )}

                              {/* Content or error */}
                              {msg.error ? (
                                <div className="text-sm leading-relaxed text-red-400 bg-red-500/8 border border-red-500/20 rounded-2xl px-4 py-2.5">{msg.error}</div>
                              ) : msg.content ? (
                                <p className="text-sm leading-relaxed text-[var(--app-text)]" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* End of messages spacer */}
                  <div ref={messagesEndRef} />
                </div>

                {/* Suggested prompts */}
                {messages.length === 0 && !showGuildPicker && (
                  <div className="px-4 py-2 border-t border-[var(--app-border)]/20">
                    <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                      {SUGGESTED_PROMPTS.map((prompt) => {
                        const Icon = prompt.icon;
                        return (
                          <button key={prompt.label} onClick={() => { setInput(prompt.label); inputRef.current?.focus(); }}
                            className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap px-3 py-1.5 rounded-full border border-[var(--app-border)]/30 bg-[var(--app-bg)]/30 text-[var(--app-muted)] hover:bg-[var(--app-border)]/30 hover:text-[var(--app-text)] hover:border-[var(--app-border)]/50 transition-all shrink-0"
                          >
                            <Icon className="w-3 h-3" />
                            {prompt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Input */}
                <div className="px-4 py-3 border-t border-[var(--app-border)]/20 shrink-0">
                  <div className="flex items-center gap-2.5 bg-[var(--app-bg)]/50 border border-[var(--app-border)]/30 rounded-2xl px-3.5 py-2.5 transition-all duration-200 focus-within:border-orange-500/30">
                    <input ref={inputRef} value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={handleKeyDown}
                      placeholder="Ask AI to manage your server..."
                      className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--app-text)] placeholder-[var(--app-muted)]"
                    />
                    <button onClick={handleSend} disabled={!input.trim() || isGenerating}
                      className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.3)] disabled:opacity-40 disabled:shadow-none transition-all hover:shadow-[0_0_16px_hsl(var(--primary)/0.45)]"
                    >
                      <Send className="w-3.5 h-3.5 text-white" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between mt-2 px-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                      <Bot className="w-3 h-3" /> GPT-5.4 Nano
                    </div>
                    <span className="text-[11px] text-[var(--app-muted)]/50">
                      {sessions.length > 0 ? `${sessions.length} session${sessions.length !== 1 ? "s" : ""}` : ""}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
