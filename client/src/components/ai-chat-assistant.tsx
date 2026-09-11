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
import { Sparkles } from "@/components/ui/glass-icons";
import droxLogo from "../pages/drox.png";
import { ChatProvider, useChat } from "./chat-assistant/chat-context";
import { ChatMessagesList } from "./chat-assistant/ChatMessagesList";
import { ChatInputArea } from "./chat-assistant/ChatInputArea";
import { AssistantSettings } from "./chat-assistant/AssistantSettings";
import { QuestionFlowDock } from "./chat-assistant/QuestionFlowDock";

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
  const [flipIdx, setFlipIdx] = useState(0);
  const lang = isArLang() ? "ar" : "en";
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
  const flipTexts =
    lang === "ar"
      ? [
          "اسأل الذكاء أي شيء...",
          "🎫 إنشاء لوحة تذاكر",
          "🛡️ إعداد الحماية",
          "👋 ضبط الترحيب",
          "🔧 تشخيص مشاكل البوت",
          "📊 فحص الاشتراك",
          "🤖 إدارة السيرفر",
        ]
      : [
          "Ask AI anything...",
          "🎫 Create a ticket panel",
          "🛡️ Setup protection",
          "👋 Configure welcome",
          "🔧 Diagnose bot issues",
          "📊 Check subscription",
          "🤖 Manage your server",
        ];
  useEffect(() => {
    if (isOpen) setTimeout(() => textareaRef.current?.focus(), 320);
  }, [isOpen]);
  useEffect(() => {
    if (isOpen) return;
    const t = setInterval(
      () => setFlipIdx((i) => (i + 1) % flipTexts.length),
      3200,
    );
    return () => clearInterval(t);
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
      {/* Launcher — rotating suggestion pill that shrinks to the round icon */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`fixed bottom-5 z-[100] ${lang === "ar" ? "left-5" : "right-5"}`}
        >
          <PillLauncher
            flipTexts={flipTexts}
            flipIdx={flipIdx}
            onToggle={toggleOpen}
            dark={dark}
          />
        </motion.div>
      )}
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

/* Launcher visuals split out so the theme flip stays readable. */
function PillLauncher({
  flipTexts,
  flipIdx,
  onToggle,
  dark,
}: {
  flipTexts: string[];
  flipIdx: number;
  onToggle: () => void;
  dark: boolean;
}) {
  const [isExpanded, setIsExpanded] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIsExpanded(false), 3000);
    return () => clearTimeout(timer);
  }, []);
  const shell = dark
    ? "border border-card-border/60 bg-card"
    : "border border-black/10 bg-card shadow-[0_4px_18px_rgba(0,0,0,0.1)]";
  if (isExpanded) {
    return (
      <motion.div
        initial={{ width: "auto" }}
        animate={{ width: "auto" }}
        onClick={onToggle}
        className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2.5 transition-all hover:border-card-border ${shell}`}
      >
        <Sparkles className="h-4 w-4 shrink-0 text-muted-foreground" />
        <AnimatePresence mode="wait">
          <motion.span
            key={flipIdx}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="whitespace-nowrap text-xs text-muted-foreground"
          >
            {flipTexts[flipIdx]}
          </motion.span>
        </AnimatePresence>
      </motion.div>
    );
  }
  return (
    <motion.button
      initial={{ scale: 0.8 }}
      animate={{ scale: 1 }}
      whileHover={{ scale: 1.1 }}
      whileTap={{ scale: 0.95 }}
      onClick={onToggle}
      className={`flex h-11 w-11 items-center justify-center rounded-full transition-all hover:border-card-border ${shell}`}
    >
      <Sparkles className="h-5 w-5 text-muted-foreground" />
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
