import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLocation } from "wouter";
import {
  Send,
  Sparkles,
  Bot,
  User,
  ChevronDown,
  Zap,
  Shield,
  Settings,
  Users,
  Ticket,
  ArrowUpRight,
  Server,
  Hash,
  CheckCircle2,
  Loader2,
  Search,
} from "lucide-react";
import droxLogo from "../pages/drox.png";

interface AIAction {
  type: "navigate";
  path: string;
}

interface RichBlock {
  type: "guild_list" | "channel_list" | "role_list" | "emoji_list";
  data: any[];
}

interface StreamEvent {
  type: "step" | "token" | "rich" | "summary" | "actions" | "error" | "done";
  content?: string;
  block?: RichBlock;
  actions?: AIAction[];
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  blocks: RichBlock[];
  actions?: AIAction[];
}

const SUGGESTED_PROMPTS = [
  { label: "Show my servers", icon: Server },
  { label: "Setup tickets", icon: Ticket },
  { label: "Configure protection", icon: Shield },
  { label: "Member stats", icon: Users },
];

function getToken(): string | null {
  try {
    const session = JSON.parse(localStorage.getItem("auth_session") || "{}");
    return session.token || null;
  } catch {
    return null;
  }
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
        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 shrink-0">
          Owner
        </span>
      )}
    </div>
  );
}

function ChannelPill({ channel }: { channel: any }) {
  const typeLabel = channel.type === 2 ? "🔊" : channel.type === 4 ? "📁" : "#";
  return (
    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--app-bg)]/40 border border-[var(--app-border)]/20 text-xs text-[var(--app-text)]/80">
      <span className="opacity-60">{typeLabel}</span>
      {channel.name}
    </span>
  );
}

function RolePill({ role }: { role: any }) {
  const roleColor = role.color ? `#${role.color.toString(16).padStart(6, "0")}` : undefined;
  return (
    <span
      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border text-xs font-medium"
      style={{
        backgroundColor: roleColor ? `${roleColor}15` : "var(--app-bg)/40",
        borderColor: roleColor ? `${roleColor}30` : "var(--app-border)/20",
        color: roleColor || "var(--app-text)/80",
      }}
    >
      {role.name}
    </span>
  );
}

function EmojiCard({ emoji }: { emoji: any }) {
  const emojiUrl = `https://cdn.discordapp.com/emojis/${emoji.id}.${emoji.animated ? "gif" : "png"}`;
  return (
    <div className="flex flex-col items-center gap-1 p-2 rounded-lg bg-[var(--app-bg)]/30 border border-[var(--app-border)]/10 hover:bg-[var(--app-bg)]/50 transition-colors">
      <img src={emojiUrl} alt={emoji.name} className="w-8 h-8 object-contain" />
      <span className="text-[10px] text-[var(--app-muted)]">:{emoji.name}:</span>
    </div>
  );
}

function SelectDropdown({ items, renderItem, searchPlaceholder }: {
  items: any[];
  renderItem: (item: any, selected: boolean) => React.ReactNode;
  searchPlaceholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const filtered = search
    ? items.filter((i) => JSON.stringify(i).toLowerCase().includes(search.toLowerCase()))
    : items;

  const selected = items.find((i) => i.id === selectedId) || items[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative mt-2">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[var(--app-bg)]/50 border border-[var(--app-border)]/30 hover:border-orange-500/30 text-left transition-all"
      >
        <div className="flex-1 min-w-0">{renderItem(selected, false)}</div>
        <ChevronDown className={`w-4 h-4 text-[var(--app-muted)] shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute bottom-full mb-1.5 left-0 right-0 z-50 rounded-xl bg-[var(--app-surface)] border border-[var(--app-border)]/40 shadow-[0_8px_32px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)] max-h-64 overflow-hidden">
          {items.length > 8 && (
            <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--app-border)]/20">
              <Search className="w-3.5 h-3.5 text-[var(--app-muted)] shrink-0" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder || "Search..."}
                className="flex-1 bg-transparent border-none outline-none text-xs text-[var(--app-text)] placeholder-[var(--app-muted)]"
                autoFocus
              />
            </div>
          )}
          <div className="overflow-y-auto max-h-48">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-xs text-[var(--app-muted)] text-center">No results</div>
            ) : (
              filtered.map((item) => (
                <button
                  key={item.id}
                  onClick={() => { setSelectedId(item.id); setOpen(false); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-[var(--app-border)]/10 ${item.id === selectedId ? "bg-orange-500/8" : ""}`}
                >
                  {renderItem(item, item.id === selectedId)}
                </button>
              ))
            )}
          </div>
          <div className="px-3 py-1.5 border-t border-[var(--app-border)]/20 text-[10px] text-[var(--app-muted)]/60 text-center">
            {items.length} items
          </div>
        </div>
      )}
    </div>
  );
}

function RichBlockRenderer({ block }: { block: RichBlock }) {
  switch (block.type) {
    case "guild_list":
      if (block.data.length > 4) {
        return (
          <SelectDropdown
            items={block.data}
            searchPlaceholder="Search servers..."
            renderItem={(g: any, _selected) => {
              const icon = guildIconUrl(g);
              return (
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {icon ? (
                    <img src={icon} alt="" className="w-7 h-7 rounded-full shrink-0" />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-500/20 to-purple-500/20 flex items-center justify-center shrink-0">
                      <Server className="w-3.5 h-3.5 text-orange-500" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[var(--app-text)] truncate">{g.name}</div>
                    <div className="text-[10px] text-[var(--app-muted)]">ID: {g.id}</div>
                  </div>
                  {g.owner && (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/20 shrink-0">Owner</span>
                  )}
                </div>
              );
            }}
          />
        );
      }
      return (
        <div className="space-y-1.5 mt-2">
          {block.data.map((g: any) => (
            <GuildCard key={g.id} guild={g} />
          ))}
        </div>
      );

    case "channel_list":
      if (block.data.length > 8) {
        return (
          <SelectDropdown
            items={block.data}
            searchPlaceholder="Search channels..."
            renderItem={(c: any) => {
              const prefix = c.type === 2 ? "🔊" : c.type === 4 ? "📁" : "#";
              return (
                <div className="flex items-center gap-2 text-sm text-[var(--app-text)]">
                  <span className="opacity-60 shrink-0">{prefix}</span>
                  <span className="truncate">{c.name}</span>
                </div>
              );
            }}
          />
        );
      }
      return (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {block.data.map((c: any) => (
            <ChannelPill key={c.id} channel={c} />
          ))}
        </div>
      );

    case "role_list":
      if (block.data.length > 8) {
        return (
          <SelectDropdown
            items={block.data}
            searchPlaceholder="Search roles..."
            renderItem={(r: any) => {
              const roleColor = r.color ? `#${r.color.toString(16).padStart(6, "0")}` : undefined;
              return (
                <div className="flex items-center gap-2 text-sm">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: roleColor || "var(--app-muted)" }}
                  />
                  <span style={{ color: roleColor || "var(--app-text)" }} className="truncate">{r.name}</span>
                </div>
              );
            }}
          />
        );
      }
      return (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {block.data.map((r: any) => (
            <RolePill key={r.id} role={r} />
          ))}
        </div>
      );

    case "emoji_list":
      if (block.data.length > 15) {
        return (
          <SelectDropdown
            items={block.data}
            searchPlaceholder="Search emojis..."
            renderItem={(e: any) => {
              const emojiUrl = `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? "gif" : "png"}`;
              return (
                <div className="flex items-center gap-2 text-sm text-[var(--app-text)]">
                  <img src={emojiUrl} alt={e.name} className="w-5 h-5 object-contain shrink-0" />
                  <span className="truncate">:{e.name}:</span>
                </div>
              );
            }}
          />
        );
      }
      return (
        <div className="grid grid-cols-6 gap-1.5 mt-2">
          {block.data.map((e: any) => (
            <EmojiCard key={e.id} emoji={e} />
          ))}
        </div>
      );

    default:
      return null;
  }
}

function StepIndicator({ steps, currentStep }: { steps: string[]; currentStep: number }) {
  if (steps.length === 0) return null;
  return (
    <div className="space-y-1.5 mt-2">
      {steps.map((step, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          {i < currentStep ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
          ) : i === currentStep ? (
            <Loader2 className="w-3.5 h-3.5 text-orange-500 animate-spin shrink-0" />
          ) : (
            <div className="w-3.5 h-3.5 rounded-full border border-[var(--app-border)]/30 shrink-0" />
          )}
          <span
            className={
              i === currentStep
                ? "text-orange-500 font-medium"
                : i < currentStep
                  ? "text-emerald-500"
                  : "text-[var(--app-muted)]/50"
            }
          >
            {step}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function AiChatAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome",
      role: "assistant",
      content: "I'm your dashboard AI agent with full access to all servers and settings. What would you like to do?",
      blocks: [],
    },
  ]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [steps, setSteps] = useState<string[]>([]);
  const [currentStep, setCurrentStep] = useState(-1);
  const [, setLocation] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isGenerating, currentStep]);

  const handleAction = useCallback(
    (action: AIAction) => {
      if (action.type === "navigate") setLocation(action.path);
    },
    [setLocation]
  );

  const handleSend = useCallback(async () => {
    if (!input.trim() || isGenerating) return;
    const sentInput = input;
    setInput("");
    setIsGenerating(true);
    setSteps([]);
    setCurrentStep(-1);

    const userMsg: Message = { id: `user-${Date.now()}`, role: "user", content: sentInput, blocks: [] };
    const tempMsg: Message = { id: `ai-${Date.now()}`, role: "assistant", content: "", blocks: [] };
    setMessages((prev) => [...prev, userMsg, tempMsg]);

    try {
      const token = getToken();
      if (!token) throw new Error("You need to log in first to use the AI assistant.");
      const guildId = getCurrentGuildId();

      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: sentInput,
          guildId,
          stream: true,
          history: messages
            .filter((m) => m.id !== "welcome")
            .slice(-8)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      if (!res.ok) {
        if (res.status === 401) throw new Error("Session expired. Please log in again.");
        const err = await res.json().catch(() => ({ error: "Request failed" }));
        throw new Error(err.error || `Error ${res.status}`);
      }

      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulatedContent = "";
      let blockList: RichBlock[] = [];
      let finalActions: AIAction[] | undefined;
      const seenSteps = new Set<string>();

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
            if (event.type === "done") break;
            if (event.type === "error") throw new Error(event.content || "AI error");

            if (event.type === "step" && event.content) {
              if (!seenSteps.has(event.content)) {
                seenSteps.add(event.content);
                setSteps((prev) => [...prev, event.content!]);
                setCurrentStep((prev) => prev + 1);
              }
            }

            if (event.type === "token" && event.content) {
              accumulatedContent += event.content;
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant" && last.id === tempMsg.id) {
                  next[next.length - 1] = { ...last, content: accumulatedContent, blocks: blockList };
                }
                return next;
              });
            }

            if (event.type === "rich" && event.block) {
              blockList = [...blockList, event.block];
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant" && last.id === tempMsg.id) {
                  next[next.length - 1] = { ...last, blocks: [...blockList] };
                }
                return next;
              });
            }

            if (event.type === "summary" && event.content) {
              accumulatedContent = event.content;
              setMessages((prev) => {
                const next = [...prev];
                const last = next[next.length - 1];
                if (last && last.role === "assistant" && last.id === tempMsg.id) {
                  next[next.length - 1] = { ...last, content: accumulatedContent, blocks: blockList, actions: finalActions };
                }
                return next;
              });
            }

            if (event.type === "actions" && event.actions) {
              finalActions = event.actions;
            }
          } catch {}
        }
      }

      // Final update with actions
      setMessages((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last && last.role === "assistant" && last.id === tempMsg.id) {
          next[next.length - 1] = { ...last, content: accumulatedContent, blocks: blockList, actions: finalActions };
        }
        return next;
      });

      // Execute navigation
      if (finalActions) {
        for (const action of finalActions) {
          if (action.type === "navigate") handleAction(action);
        }
      }
    } catch (err: any) {
      setMessages((prev) => {
        const next = prev.filter((m) => m.id !== tempMsg.id);
        next.push({
          id: `error-${Date.now()}`,
          role: "assistant",
          content: `I encountered an error: ${err.message}. Please try again.`,
          blocks: [],
        });
        return next;
      });
    } finally {
      setIsGenerating(false);
    }
  }, [input, isGenerating, messages, handleAction]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleOpen = () => setIsOpen((o) => !o);

  return (
    <>
      {/* Collapsed floating bar */}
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
            <span className="flex-1 text-left text-sm text-[var(--app-muted)]">
              Ask AI anything...
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-500 border border-orange-500/20">
                Agent
              </span>
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shadow-[0_0_12px_hsl(var(--primary)/0.4)]">
                <Sparkles className="w-3.5 h-3.5 text-white" />
              </div>
            </div>
          </button>
        </motion.div>
      )}

      {/* Modal */}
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
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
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
              {/* Header */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--app-border)]/50 shrink-0">
                <div className="flex items-center gap-3">
                  <img src={droxLogo} alt="" className="w-8 h-8 rounded-xl" />
                  <div>
                    <h2 className="text-sm font-semibold text-[var(--app-text)]">
                      Dashboard Agent
                    </h2>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                        Full Access
                      </span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                        Streaming
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={toggleOpen}
                  className="w-8 h-8 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center transition-colors"
                >
                  <ChevronDown className="w-4 h-4 text-[var(--app-muted)]" />
                </button>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 scroll-smooth">
                {messages.map((msg) => (
                  <div key={msg.id}>
                    <div className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                      <div
                        className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center mt-0.5 overflow-hidden ${
                          msg.role === "assistant" ? "bg-gradient-to-br from-orange-500/15 to-purple-500/15" : "bg-[var(--app-border)]/20"
                        }`}
                      >
                        {msg.role === "assistant" ? (
                          <img src={droxLogo} alt="" className="w-5 h-5" />
                        ) : (
                          <User className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                        )}
                      </div>

                      <div className={`flex-1 max-w-[80%] ${msg.role === "user" ? "text-right" : ""}`}>
                        {msg.role === "user" ? (
                          <div className="inline-block text-sm leading-relaxed text-[var(--app-text)] bg-orange-500/8 dark:bg-orange-500/12 border border-orange-500/15 rounded-2xl rounded-tr-md px-4 py-2.5">
                            {msg.content}
                          </div>
                        ) : (
                          <>
                            {msg.content && (
                              <p className="text-sm leading-relaxed text-[var(--app-text)] whitespace-pre-wrap">
                                {msg.content}
                              </p>
                            )}

                            {/* Rich blocks */}
                            {msg.blocks?.length > 0 && msg.blocks.map((block, i) => (
                              <RichBlockRenderer key={i} block={block} />
                            ))}

                            {/* Steps indicator (only during generation) */}
                            {isGenerating && msg.id.startsWith("ai-") && steps.length > 0 && currentStep >= 0 && (
                              <StepIndicator steps={steps} currentStep={currentStep} />
                            )}

                            {/* Action buttons */}
                            {msg.actions && msg.actions.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {msg.actions.map((action, i) => {
                                  const Icon = ArrowUpRight;
                                  return (
                                    <button
                                      key={i}
                                      onClick={() => handleAction(action)}
                                      className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 hover:bg-orange-500/20 transition-colors"
                                    >
                                      <Icon className="w-3 h-3" />
                                      Open Section
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {/* Generating indicator (no steps) */}
                {isGenerating && (
                  <div className="flex gap-3">
                    <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-orange-500/15 to-purple-500/15 flex items-center justify-center shrink-0 overflow-hidden">
                      <img src={droxLogo} alt="" className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <div className="inline-flex items-center gap-2.5 bg-[var(--app-bg)]/50 border border-[var(--app-border)]/20 rounded-2xl px-4 py-3">
                        <div className="flex gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400/60 animate-bounce" style={{ animationDelay: "0ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400/60 animate-bounce" style={{ animationDelay: "150ms" }} />
                          <span className="w-1.5 h-1.5 rounded-full bg-orange-400/60 animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                        <span className="text-sm text-[var(--app-muted)]">
                          {steps.length > 0 ? steps[currentStep] || "Processing..." : "Thinking..."}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Suggested prompts */}
              <div className="px-5 py-2.5 border-t border-[var(--app-border)]/30">
                <div className="flex gap-2 overflow-x-auto no-scrollbar pb-0.5">
                  {SUGGESTED_PROMPTS.map((prompt) => {
                    const Icon = prompt.icon;
                    return (
                      <button
                        key={prompt.label}
                        onClick={() => {
                          setInput(prompt.label);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap px-3 py-1.5 rounded-full border border-[var(--app-border)]/30 bg-[var(--app-bg)]/30 text-[var(--app-muted)] hover:bg-[var(--app-border)]/30 hover:text-[var(--app-text)] hover:border-[var(--app-border)]/50 transition-all shrink-0"
                      >
                        <Icon className="w-3 h-3" />
                        {prompt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Input footer */}
              <div className="px-5 py-3 border-t border-[var(--app-border)]/30 shrink-0">
                <div className="flex items-center gap-2.5 bg-[var(--app-bg)]/50 border border-[var(--app-border)]/30 rounded-2xl px-3.5 py-2.5 transition-all duration-200 focus-within:border-orange-500/30">
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask AI to manage your server..."
                    className="flex-1 bg-transparent border-none outline-none text-sm text-[var(--app-text)] placeholder-[var(--app-muted)]"
                  />
                  <button className="w-8 h-8 rounded-lg hover:bg-[var(--app-border)]/15 flex items-center justify-center shrink-0 transition-colors">
                    <Zap className="w-4 h-4 text-[var(--app-muted)]" />
                  </button>
                  <button
                    onClick={handleSend}
                    disabled={!input.trim() || isGenerating}
                    className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center shrink-0 shadow-[0_0_12px_hsl(var(--primary)/0.3)] disabled:opacity-40 disabled:shadow-none transition-all hover:shadow-[0_0_16px_hsl(var(--primary)/0.45)]"
                  >
                    <Send className="w-3.5 h-3.5 text-white" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-2 px-1">
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                    <Bot className="w-3 h-3" />
                    GPT-5.4 Nano
                  </div>
                  <span className="text-[11px] text-[var(--app-muted)]/50">
                    Full dashboard access
                  </span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
