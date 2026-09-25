/* ai-chat-assistant.tsx — the "Dorx AI Assistant" floating widget.
   Open state is an iOS-style BOTTOM SHEET: it rises from the bottom edge
   and settles as a floating card whose top lands around mid-screen (never
   full-screen). Drag the grabber/header downward to dismiss, tap the
   blurred backdrop, or hit Escape. The transcript inside uses the exact
   admin-agent design (chat-assistant/agent-visual) and the composer is the
   same AiPromptInput with the Drox tier selector. When the current chat is
   empty the panel surfaces the "المحادثات الأخيرة" recent-chats list so
   past conversations are always one tap away. */
import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { MessageSquarePlus, PanelLeft, X } from "lucide-react";
import droxLogo from "../pages/drox.png";
import { ChatProvider, useChat } from "./chat-assistant/chat-context";
import { ChatMessagesList } from "./chat-assistant/ChatMessagesList";
import { ChatInputArea } from "./chat-assistant/ChatInputArea";
import { AssistantSettings } from "./chat-assistant/AssistantSettings";
import { QuestionFlowDock } from "./chat-assistant/QuestionFlowDock";
import EdgeDragHandle from "./edge-drag-handle";

interface AiChatAssistantProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
}

const isArLang = () =>
  typeof window !== "undefined" && localStorage.getItem("ui-lang") === "ar";

/** "قبل 3 د" style relative timestamps for the recent-chats rows. */
function relTime(ts: number, ar: boolean): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return ar ? "الآن" : "now";
  if (mins < 60) return ar ? `قبل ${mins} د` : `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return ar ? `قبل ${hours} س` : `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return ar ? `قبل ${days} ي` : `${days}d`;
  return new Date(ts).toLocaleDateString(ar ? "ar" : "en", {
    month: "short",
    day: "numeric",
  });
}

/* ── Recent chats list — the panel's empty state ──────────────────────── */
function RecentChatsEmptyState() {
  const { sessions, setSessions, currentId, setCurrentId, setSessionsOpen, newSession } =
    useChat();
  const ar = isArLang();

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
      <div className="mx-auto max-w-md">
        <p className="px-1 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          {ar ? "المحادثات الأخيرة" : "Recent chats"}
        </p>
        {sessions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-card-border/70 px-4 py-10 text-center">
            <img
              src={droxLogo}
              alt=""
              className="mx-auto mb-3 h-10 w-10 object-contain opacity-70"
            />
            <p className="text-[13px] font-medium text-foreground/80">
              {ar ? "لا محادثات بعد" : "No chats yet"}
            </p>
            <p className="mt-1 text-[12px] text-muted-foreground">
              {ar
                ? "ابدأ بسؤال وسيتذكر كل شيء عن سيرفرك"
                : "Start with a question — it remembers your server"}
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {sessions.slice(0, 8).map((s) => {
              const active = s.id === currentId;
              return (
                <button
                  key={s.id}
                  onClick={() => setCurrentId(s.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start transition-colors ${
                    active
                      ? "bg-muted text-foreground"
                      : "text-foreground/90 hover:bg-muted/60"
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">
                      {s.title || (ar ? "محادثة" : "Chat")}
                    </span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {relTime(s.updatedAt, ar)}
                      {" · "}
                      {(s.totalMessages ?? s.messages.length) ||
                        0}{" "}
                      {ar ? "رسالة" : "msgs"}
                    </span>
                  </span>
                  {active && (
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-2 flex items-center gap-1">
          <button
            onClick={() => setSessionsOpen(true)}
            className="flex-1 rounded-xl px-3 py-2 text-[12px] font-medium text-primary transition-colors hover:bg-muted/60"
          >
            {ar ? "عرض كل المحادثات" : "View all chats"}
          </button>
          <button
            onClick={() => void newSession()}
            title={ar ? "محادثة جديدة" : "New chat"}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <MessageSquarePlus className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function AiChatAssistantContent({ isOpen, onOpenChange }: AiChatAssistantProps) {
  const {
    sessions,
    setSessionsOpen,
    showGuildPicker,
    setShowGuildPicker,
    guildPickerGuilds,
    messages,
    setInput,
    activeQuestionFlow,
    setActiveQuestionFlow,
    handleSend,
  } = useChat();
  const dragControls = useDragControls();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lang = isArLang() ? "ar" : "en";
  /* Mobile: the floating AI pill is replaced by the edge drag handle
     (per user) — a thin gradient bar on the right screen edge that opens
     this same sheet when dragged left or tapped. Desktop keeps the pill. */
  const [isMobile, setIsMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 639px)").matches,
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const h = () => setIsMobile(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);
  const [dark, setDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-app-theme") === "dark",
  );
  useEffect(() => {
    const h = (e: Event) =>
      setDark((e as CustomEvent).detail?.theme !== "light");
    window.addEventListener("app-theme-change", h);
    return () => window.removeEventListener("app-theme-change", h);
  }, []);
  useEffect(() => {
    if (isOpen) setTimeout(() => textareaRef.current?.focus(), 320);
  }, [isOpen]);
  const toggleOpen = () => onOpenChange(!isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onOpenChange]);

  /* Vertical swipe on the grabber/header dismisses toward the bottom. */
  const onHeaderDragEnd = (
    _: unknown,
    info: { offset: { y: number }; velocity: { y: number } },
  ) => {
    if (info.offset.y > 120 || info.velocity.y > 500) onOpenChange(false);
  };

  return (
    <>
      {/* Launcher — mobile: edge drag handle on the right screen edge;
          desktop: the approved white floating CTA pill */}
      {!isOpen &&
        (isMobile ? (
          <EdgeDragHandle
            onOpen={() => onOpenChange(true)}
            label={
              lang === "ar"
                ? "اسحب لليسار لفتح محادثة الوكيل"
                : "Drag left to open the AI chat"
            }
          />
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className={`fixed bottom-5 z-[100] ${lang === "ar" ? "left-5" : "right-5"}`}
          >
            <ChatLauncher onToggle={toggleOpen} ar={lang === "ar"} dark={dark} />
          </motion.div>
        ))}
      <AnimatePresence>
        {isOpen && (
          <div className="pointer-events-none fixed inset-0 z-[200]">
            {/* Backdrop — theme-aware dim + soft blur, tap to dismiss */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={`pointer-events-auto absolute inset-0 backdrop-blur-[3px] ${
                dark ? "bg-black/45" : "bg-black/25"
              }`}
              onClick={toggleOpen}
            />
            {/* iOS bottom sheet — rises from the bottom edge and floats as a
                centered card just above the bottom (top edge ≈ mid-screen).
                Mobile: full-width sheet; desktop: 660px floating card. */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center">
              <motion.div
                dir={lang === "ar" ? "rtl" : "ltr"}
                drag="y"
                dragListener={false}
                dragControls={dragControls}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.55 }}
                onDragEnd={onHeaderDragEnd}
                initial={{ y: "104%" }}
                animate={{ y: 0 }}
                exit={{ y: "104%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                className="pointer-events-auto flex h-[min(74dvh,640px)] w-full flex-col overflow-hidden rounded-t-[26px] border border-card-border/40 bg-background text-foreground shadow-[0_24px_80px_-12px_rgba(0,0,0,0.5)] sm:bottom-4 sm:h-[min(74dvh,620px)] sm:w-[min(660px,calc(100vw-2rem))] sm:rounded-[26px]"
              >
                {/* grabber + header — the drag-down-to-dismiss zone */}
                <div
                  onPointerDown={(e) => dragControls.start(e)}
                  className="shrink-0 cursor-grab touch-none active:cursor-grabbing"
                >
                  <div className="flex justify-center pt-2.5 pb-1">
                    <span className="h-1.5 w-10 rounded-full bg-muted-foreground/30" />
                  </div>
                  <div className="flex items-center justify-between px-4 pb-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <button
                        onClick={() => setSessionsOpen(true)}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="relative shrink-0 rounded-full p-1.5 transition-colors hover:bg-muted/60"
                      >
                        <PanelLeft className="h-5 w-5 text-muted-foreground" />
                        {sessions.length > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-primary" />
                        )}
                      </button>
                      <img
                        src={droxLogo}
                        alt=""
                        className="h-9 w-9 shrink-0 object-contain"
                      />
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-medium text-foreground">
                          Dorx AI Assistant
                        </h2>
                        <button
                          onClick={() => setSessionsOpen(true)}
                          onPointerDown={(e) => e.stopPropagation()}
                          className="text-start text-[11px] text-primary transition-colors hover:opacity-80"
                        >
                          {sessions.length}{" "}
                          {lang === "ar"
                            ? "محادثة"
                            : `conversation${sessions.length !== 1 ? "s" : ""}`}
                        </button>
                      </div>
                    </div>
                    <button
                      onClick={toggleOpen}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-muted/60"
                    >
                      <X className="h-5 w-5 text-muted-foreground" />
                    </button>
                  </div>
                </div>

                {/* Transcript — admin-agent design; empty state shows the
                    recent-chats list so past conversations stay visible */}
                {messages.length === 0 ? (
                  <RecentChatsEmptyState />
                ) : (
                  <ChatMessagesList setInput={setInput} inputRef={textareaRef} />
                )}

                {/* Guild picker placeholder inside chat area */}
                {showGuildPicker &&
                  guildPickerGuilds.length > 0 &&
                  messages.length === 0 && (
                    <div className="px-4 pb-3">
                      <div
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-card-border/40 bg-card px-4 py-3 text-sm text-foreground transition-colors hover:border-card-border"
                        onClick={() => setShowGuildPicker(false)}
                      >
                        <span className="flex-1">
                          {lang === "ar"
                            ? "اختر سيرفراً لإدارته:"
                            : "Select a server to manage:"}
                        </span>
                        <span className="text-[11px] font-medium text-primary">
                          {lang === "ar" ? "اختيار" : "Choose"}
                        </span>
                      </div>
                    </div>
                  )}

                {/* Question Flow Dock - Interactive Question Card */}
                <AnimatePresence>
                  {activeQuestionFlow && (
                    <div className="shrink-0">
                      <QuestionFlowDock
                        {...activeQuestionFlow}
                        onSelect={(answer) => {
                          handleSend(answer);
                          setActiveQuestionFlow(null);
                        }}
                        onDismiss={() => setActiveQuestionFlow(null)}
                      />
                    </div>
                  )}
                </AnimatePresence>

                {/* Input Area — the admin-agent composer */}
                <ChatInputArea inputRef={textareaRef} />
              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>
      <AssistantSettings />
    </>
  );
}

/* Launcher — the approved floating CTA: a slim pill with a soft float
   shadow and a small orange→purple gradient orb on the LEFT (no glyph
   inside). Label: "Chat" / "ابدأ المحادثة". Theme-aware: white pill in
   light mode, dark charcoal pill in dark mode (per user). */
function ChatLauncher({
  onToggle,
  ar,
  dark,
}: {
  onToggle: () => void;
  ar: boolean;
  dark: boolean;
}) {
  const shell = dark
    ? "border border-white/10 bg-[#1C1C1E] shadow-[0_6px_22px_rgba(0,0,0,0.45)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.6)]"
    : "border border-black/[0.06] bg-white shadow-[0_6px_22px_rgba(0,0,0,0.13)] hover:shadow-[0_10px_30px_rgba(0,0,0,0.18)]";
  return (
    <motion.button
      whileHover={{ y: -2, scale: 1.03 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      onClick={onToggle}
      dir="ltr"
      aria-label={ar ? "ابدأ المحادثة" : "Chat"}
      className={`flex cursor-pointer items-center gap-2 rounded-full py-1.5 pe-4 ps-1.5 transition-shadow duration-200 ${shell}`}
    >
      <span
        className="h-7 w-7 shrink-0 rounded-full"
        style={{
          background:
            "linear-gradient(135deg, #F97316 0%, #C263E8 55%, #A855F7 100%)",
          boxShadow:
            "inset 0 1px 1px rgba(255,255,255,0.35), 0 2px 8px rgba(249,115,22,0.28), 0 2px 8px rgba(168,85,247,0.28)",
        }}
      />
      <span
        className={`whitespace-nowrap text-[13px] font-semibold ${dark ? "text-white" : "text-neutral-900"}`}
      >
        {ar ? "ابدأ المحادثة" : "Chat"}
      </span>
    </motion.button>
  );
}

export default function AiChatAssistant(props: AiChatAssistantProps) {
  return (
    <ChatProvider>
      <AiChatAssistantContent {...props} />
    </ChatProvider>
  );
}
