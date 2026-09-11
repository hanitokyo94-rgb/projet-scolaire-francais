/* ai-chat-assistant.tsx — the "Dorx AI Assistant" floating widget.
   Open state is now an iOS-style BOTTOM SHEET: it rises from the bottom
   edge and settles as a floating card whose top lands around mid-screen
   (never full-screen). Drag the grabber/header downward to dismiss, tap
   the blurred backdrop, or hit Escape. The transcript inside uses the
   exact admin-agent design (chat-assistant/agent-visual) and the composer
   is the same AiPromptInput with the Drox tier selector. */
import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence, useDragControls } from "framer-motion";
import { PanelLeft, X } from "lucide-react";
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
  width: number;
  onWidthChange: (width: number) => void;
  isDragging: boolean;
  onDraggingChange: (dragging: boolean) => void;
}

function AiChatAssistantContent({
  isOpen,
  onOpenChange,
}: AiChatAssistantProps) {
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
  const lang =
    typeof window !== "undefined"
      ? localStorage.getItem("ui-lang") === "ar"
        ? "ar"
        : "en"
      : "en";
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
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => setIsExpanded(false), 3000);
      return () => clearTimeout(timer);
    } else {
      setIsExpanded(true);
    }
  }, [isOpen]);

  // Escape closes the sheet (iOS sheets also respond to Escape on desktop)
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onOpenChange]);

  return (
    <>
      {/* AI Input - Minimal Style */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`fixed bottom-5 z-[100] ${lang === "ar" ? "left-5" : "right-5"}`}
        >
          {isExpanded ? (
            /* Expanded - Simple text bar */
            <motion.div
              initial={{ width: "auto" }}
              animate={{ width: "auto" }}
              onClick={toggleOpen}
              className="cursor-pointer flex items-center gap-2 bg-card rounded-full px-4 py-2.5 border border-card-border/60 hover:border-card-border transition-all"
            >
              <Sparkles className="w-4 h-4 text-muted-foreground shrink-0" />
              <AnimatePresence mode="wait">
                <motion.span
                  key={flipIdx}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="text-xs text-muted-foreground whitespace-nowrap"
                >
                  {flipTexts[flipIdx]}
                </motion.span>
              </AnimatePresence>
            </motion.div>
          ) : (
            /* Collapsed - Just icon */
            <motion.button
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.95 }}
              onClick={toggleOpen}
              className="w-11 h-11 rounded-full bg-card border border-card-border/60 flex items-center justify-center hover:border-card-border transition-all"
            >
              <Sparkles className="w-5 h-5 text-muted-foreground" />
            </motion.button>
          )}
        </motion.div>
      )}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[200] pointer-events-none">
            {/* Backdrop — dim + soft blur, tap to dismiss */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 bg-black/45 backdrop-blur-[3px] pointer-events-auto"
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
                onDragEnd={(_, info) => {
                  if (info.offset.y > 120 || info.velocity.y > 500) {
                    onOpenChange(false);
                  }
                }}
                initial={{ y: "104%" }}
                animate={{ y: 0 }}
                exit={{ y: "104%" }}
                transition={{ type: "spring", damping: 30, stiffness: 300 }}
                className="pointer-events-auto flex h-[min(74dvh,640px)] w-full flex-col overflow-hidden rounded-t-[26px] border border-card-border/40 bg-background text-foreground shadow-2xl sm:bottom-4 sm:h-[min(74dvh,620px)] sm:w-[min(660px,calc(100vw-2rem))] sm:rounded-[26px]"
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
                          {sessions.length} conversation{sessions.length !== 1 ? "s" : ""}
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

                {/* Messages List — admin-agent design */}
                <ChatMessagesList setInput={setInput} inputRef={textareaRef} />

                {/* Guild picker placeholder inside chat area */}
                {showGuildPicker &&
                  guildPickerGuilds.length > 0 &&
                  messages.length === 0 && (
                    <div className="px-4 pb-3">
                      <div
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-card-border/40 bg-card px-4 py-3 text-sm text-foreground transition-colors hover:border-card-border"
                        onClick={() => setShowGuildPicker(false)}
                      >
                        <span className="flex-1">Select a server to manage:</span>
                        <span className="text-[11px] font-medium text-primary">Choose</span>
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

export default function AiChatAssistant(props: AiChatAssistantProps) {
  return (
    <ChatProvider>
      <AiChatAssistantContent {...props} />
    </ChatProvider>
  );
}
