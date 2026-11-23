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

/* ── Rotating quick suggestions — the empty-chat centerpiece ──────────
   A grid of text chips in the middle of the empty chat (per user: text
   buttons, no icons). The visible set rotates every few seconds with a
   staggered fade/slide animation, localized to the dashboard language
   (ui-lang=ar → Arabic, else English). Clicking a chip sends it straight
   to the agent. */
const SUGGESTIONS_AR = [
  "طلب مساعدة الآن",
  "تخصيص نظام التذاكر",
  "تخصيص الحماية",
  "إعداد الرتب التلقائية",
  "إنشاء نظام ترحيب",
  "إدارة رتب الألوان",
  "إعداد سحب (Giveaway)",
  "حماية السيرفر من السبام",
  "إنشاء نظام مستويات",
  "تلخيص نشاط السيرفر",
  "إعداد رسائل الترحيب",
  "تفعيل الأوامر المخصصة",
  "ربط نظام الأوتورول",
  "جدولة إعلانات تلقائية",
  "تخصيص لوحة السيرفر",
  "ماذا تستطيع أن تفعل؟",
];
const SUGGESTIONS_EN = [
  "Get help now",
  "Set up the ticket system",
  "Customize protection",
  "Auto-assign roles",
  "Create a welcome system",
  "Manage color roles",
  "Set up a giveaway",
  "Stop spam & raids",
  "Build a leveling system",
  "Summarize server activity",
  "Welcome messages setup",
  "Enable custom commands",
  "Autorole setup",
  "Schedule auto announcements",
  "Customize the dashboard",
  "What can you do?",
];
const SUGGEST_BATCH = 6;
const SUGGEST_INTERVAL = 4200;

function ChatSuggestions() {
  const { handleSend } = useChat();
  const ar = isArLang();
  const all = ar ? SUGGESTIONS_AR : SUGGESTIONS_EN;
  const batches = Math.max(1, Math.ceil(all.length / SUGGEST_BATCH));
  const [batch, setBatch] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    const t = setInterval(() => {
      if (!paused.current) setBatch((b) => (b + 1) % batches);
    }, SUGGEST_INTERVAL);
    return () => clearInterval(t);
  }, [batches]);

  const items = Array.from(
    { length: SUGGEST_BATCH },
    (_, i) => all[(batch * SUGGEST_BATCH + i) % all.length],
  );

  return (
    <div
      className="pb-1 pt-3"
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
    >
      <div className="mx-auto grid max-w-md grid-cols-2 gap-2 sm:grid-cols-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((text, i) => (
            <motion.button
              key={`${batch}-${text}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.35, delay: i * 0.05 }}
              onClick={() => void handleSend(text)}
              className="cursor-pointer rounded-full border border-card-border/60 bg-card/60 px-3 py-2 text-center text-[12.5px] font-medium text-foreground/85 transition-colors hover:border-card-border hover:bg-muted/70 hover:text-foreground"
            >
              {text}
            </motion.button>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ── Recent chats list — the panel's empty state ──────────────────────── */
function RecentChatsEmptyState() {
  const { sessions, setSessions, currentId, setCurrentId, setSessionsOpen, newSession } =
    useChat();
  const ar = isArLang();

  return (
    <div className="flex-1 overflow-y-auto px-4 pb-4 sm:px-5">
      {/* Rotating localized suggestion chips — the centerpiece of the
          empty chat (per user) */}
      <ChatSuggestions />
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
                  className={`flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-start transition-colors ${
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
            className="flex-1 rounded-[10px] px-3 py-2 text-[12px] font-medium text-primary transition-colors hover:bg-muted/60"
          >
            {ar ? "عرض كل المحادثات" : "View all chats"}
          </button>
          <button
            onClick={() => void newSession()}
            title={ar ? "محادثة جديدة" : "New chat"}
            className="flex h-8 w-8 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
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
            {/* iOS bottom sheet — rises from the bottom edge. Mobile:
                full-width sheet; desktop: a TALL, WIDE card docked at the
                LEFT edge of the screen (per user), slightly zoomed so the
                text reads clearly. */}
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
                className="pointer-events-auto flex h-[min(74dvh,640px)] w-full flex-col overflow-hidden rounded-t-[26px] border border-card-border/40 bg-background text-foreground shadow-[0_24px_80px_-12px_rgba(0,0,0,0.5)] sm:bottom-4 sm:ml-4 sm:mr-auto sm:h-[min(86dvh,840px)] sm:w-[min(780px,calc(100vw-2rem))] sm:rounded-[26px] sm:[zoom:1.08]"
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
                        <h2 className="truncate text-sm font-medium text-foreground sm:text-base">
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

/* Launcher — desktop CTA (per user): SIMPLE TEXT ONLY, rectangular with
   rounded corners, glassmorphism (translucent fill + backdrop blur +
   hairline border), no icons/orbs — AND its label keeps rotating through
   the same localized suggestion texts with a fade/slide animation
   (pauses on hover so clicking is never mid-swap). Theme-aware glass. */
const LAUNCHER_TEXTS_AR = ["ابدأ المحادثة", ...SUGGESTIONS_AR];
const LAUNCHER_TEXTS_EN = ["Chat", ...SUGGESTIONS_EN];
const LAUNCHER_INTERVAL = 2600;

function ChatLauncher({
  onToggle,
  ar,
  dark,
}: {
  onToggle: () => void;
  ar: boolean;
  dark: boolean;
}) {
  const texts = ar ? LAUNCHER_TEXTS_AR : LAUNCHER_TEXTS_EN;
  const [idx, setIdx] = useState(0);
  const paused = useRef(false);

  useEffect(() => {
    const t = setInterval(() => {
      if (!paused.current) setIdx((i) => (i + 1) % texts.length);
    }, LAUNCHER_INTERVAL);
    return () => clearInterval(t);
  }, [texts.length]);

  // Flat brand CTA — solid orange, dark label. The old glassy white/[0.07]
  // pill was nearly invisible on the dark dashboard.
  const shell = dark
    ? "border border-black/10 bg-[hsl(var(--foreground))] text-[hsl(var(--background))] shadow-[0_8px_28px_rgba(0,0,0,0.45)] hover:opacity-90"
    : "border border-black/10 bg-[hsl(var(--foreground))] text-[hsl(var(--background))] shadow-[0_8px_28px_rgba(0,0,0,0.18)] hover:opacity-90";
  return (
    <motion.button
      layout
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      onClick={onToggle}
      dir="ltr"
      aria-label={ar ? "ابدأ المحادثة" : "Chat"}
      onMouseEnter={() => (paused.current = true)}
      onMouseLeave={() => (paused.current = false)}
      className={`flex cursor-pointer items-center rounded-2xl px-5 py-2.5 text-[14px] font-semibold transition-[background-color,color,box-shadow,transform,filter] duration-150 ${shell}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={idx}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.22 }}
          className="block whitespace-nowrap"
        >
          {texts[idx]}
        </motion.span>
      </AnimatePresence>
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
