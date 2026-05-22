import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Sparkles,
  Bot,
  User,
  ChevronDown,
  Server,
  ArrowUpRight,
  Loader2,
} from "lucide-react";
import { useLocation } from "wouter";
import droxLogo from "../pages/drox.png";

interface RichBlock {
  type: "guild_list" | "channel_list" | "role_list" | "emoji_list";
  data: any[];
}

interface StreamEvent {
  type: "step" | "token" | "rich" | "thinking" | "summary" | "error" | "done";
  content?: string;
  block?: RichBlock;
  done?: boolean;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks: RichBlock[];
}

function renderMarkdown(text: string): string {
  return text
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return `<strong class="text-orange-500/90">${part.slice(2, -2)}</strong>`;
      }
      return part;
    })
    .join("")
    .replace(/\n/g, "<br>");
}

const SUGGESTED_PROMPTS = [
  { label: "اعرض السيرفرات", icon: Server },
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
  if (guild.icon) return `https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.${guild.icon.startsWith("a_") ? "gif" : "png"}`;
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

export default function AiChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showGuildPicker, setShowGuildPicker] = useState(false);
  const [guildPickerGuilds, setGuildPickerGuilds] = useState<any[]>([]);
  const [, setLocation] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating]);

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

  const handleSend = useCallback(async () => {
    if (!input.trim() || isGenerating) return;
    const sentInput = input;
    setInput("");
    setIsGenerating(true);

    const token = getToken();
    if (!token) { setIsGenerating(false); return; }
    const guildId = getCurrentGuildId();
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const currentGuild = cachedGuilds.find((g: any) => g.id === guildId);

    const userMsg: Message = { id: `user-${Date.now()}`, role: "user", content: sentInput, blocks: [] };
    const tempMsgId = `ai-${Date.now()}`;
    const tempMsg: Message = { id: tempMsgId, role: "assistant", content: "", blocks: [] };
    setMessages((prev) => [...prev, userMsg, tempMsg]);

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: sentInput,
          guildId,
          guildName: currentGuild?.name || "",
          stream: true,
          history: [],
        }),
      });

      if (!res.ok) throw new Error(res.status === 401 ? "Session expired" : `Error ${res.status}`);
      if (!res.body) throw new Error("No response");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n");
        buffer = parts.pop() || "";

        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          const data = part.slice(6).trim();
          if (!data) continue;

          try {
            const event: StreamEvent = JSON.parse(data);
            if (event.type === "done") continue;
            if (event.type === "error") throw new Error(event.content || "AI error");
            if (event.type === "token" && event.content) {
              accumulatedContent += event.content;
            }
            if (event.type === "summary" && event.content) {
              accumulatedContent = event.content;
            }
          } catch {}
        }
      }

      if (accumulatedContent) {
        setMessages((prev) => {
          const next = [...prev];
          const last = next.find((m) => m.id === tempMsgId);
          if (last && last.role === "assistant") {
            next[next.length - 1] = { ...last, content: accumulatedContent, blocks: [] };
          }
          return next;
        });
      }
    } catch (err: any) {
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== tempMsgId);
        next.push({ id: `error-${Date.now()}`, role: "assistant", content: `خطأ: ${err.message}`, blocks: [] });
        return next;
      });
    } finally {
      setIsGenerating(false);
    }
  }, [input, isGenerating, setLocation]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const toggleOpen = () => setIsOpen((o) => !o);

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
              className="relative w-full sm:w-[calc(100%-2rem)] max-w-3xl h-[90dvh] sm:h-[85vh] sm:max-h-[780px] rounded-t-2xl sm:rounded-2xl bg-[var(--app-surface)] border border-[var(--app-border)]/50 sm:border shadow-[0_-4px_32px_rgba(0,0,0,0.12)] sm:shadow-[0_24px_80px_rgba(0,0,0,0.12)] dark:sm:shadow-[0_24px_80px_rgba(0,0,0,0.5)] flex flex-col overflow-hidden"
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--app-border)]/50 shrink-0">
                <div className="flex items-center gap-3">
                  <img src={droxLogo} alt="" className="w-8 h-8 rounded-xl" />
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--app-text)]">Dashboard Agent</h2>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">Full Access</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">Tools</span>
                    </div>
                  </div>
                </div>
                <button onClick={toggleOpen} className="w-8 h-8 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors">
                  <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 scroll-smooth">
                {showGuildPicker && guildPickerGuilds.length > 0 && (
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

                {messages.map((msg) => (
                  <div key={msg.id}>
                    <div className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                      <div className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center mt-0.5 overflow-hidden ${msg.role === "assistant" ? "bg-gradient-to-br from-orange-500/15 to-purple-500/15" : "bg-[var(--app-border)]/20"}`}>
                        {msg.role === "assistant" ? <img src={droxLogo} alt="" className="w-5 h-5" /> : <User className="w-3.5 h-3.5 text-[var(--app-muted)]" />}
                      </div>
                      <div className={`flex-1 max-w-[80%] ${msg.role === "user" ? "text-right" : ""}`}>
                        {msg.role === "user" ? (
                          <div className="inline-block text-sm leading-relaxed text-[var(--app-text)] bg-orange-500/8 dark:bg-orange-500/12 border border-orange-500/15 rounded-2xl rounded-tr-md px-4 py-2.5">{msg.content}</div>
                        ) : (
                          <>
                            {msg.content && (
                              <p className="text-sm leading-relaxed text-[var(--app-text)]" dangerouslySetInnerHTML={{ __html: renderMarkdown(msg.content) }} />
                            )}
                            {msg.blocks?.length > 0 && msg.blocks.map((block, i) => (
                              <div key={i}>{block.type === "guild_list" && block.data.map((g: any) => <GuildCard key={g.id} guild={g} />)}</div>
                            ))}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {isGenerating && (
                  <div className="flex gap-3">
                    <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-orange-500/15 to-purple-500/15 flex items-center justify-center shrink-0 overflow-hidden">
                      <img src={droxLogo} alt="" className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="inline-flex items-center gap-2.5 bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 rounded-2xl px-4 py-3">
                        <Loader2 className="w-4 h-4 text-orange-400 animate-spin" />
                        <span className="text-sm text-[var(--app-muted)]">Working...</span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              <div className="px-5 py-2.5 border-t border-[var(--app-border)]/30">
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

              <div className="px-5 py-3 border-t border-[var(--app-border)]/30 shrink-0">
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
                  <span className="text-[11px] text-[var(--app-muted)]/50">Direct data access</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
