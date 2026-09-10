import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PanelLeft, X } from "lucide-react";
import { Server, Sparkles } from "@/components/ui/glass-icons";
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
  width,
  onWidthChange,
  isDragging,
  onDraggingChange,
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
  const [flipIdx, setFlipIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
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
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isOpen) setTimeout(() => inputRef.current?.focus(), 300);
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
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    onDraggingChange(true);
    const startX = e.clientX;
    const startWidth = width;
    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const newWidth = Math.max(
        320,
        Math.min(Math.min(800, window.innerWidth - 200), startWidth - deltaX),
      );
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
  const [isExpanded, setIsExpanded] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      const timer = setTimeout(() => setIsExpanded(false), 3000);
      return () => clearTimeout(timer);
    } else {
      setIsExpanded(true);
    }
  }, [isOpen]);

  return (
    <>
      {/* AI Input - Minimal Style */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="fixed bottom-5 right-5 z-[100]"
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
            {/* Mobile backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-black/50 sm:hidden pointer-events-auto"
              onClick={toggleOpen}
            />
            {/* Sidebar drawer - Gemini style */}
            <motion.div
              style={{ width: width }}
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={
                isDragging
                  ? { duration: 0 }
                  : { type: "spring", damping: 28, stiffness: 260 }
              }
              className="fixed top-0 right-0 h-full max-w-full flex flex-col overflow-hidden z-[250] pointer-events-auto bg-background text-foreground border-l border-card-border/40"
            >
              {/* Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-card-border/40 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => setSessionsOpen(true)}
                    className="p-1.5 rounded-full hover:bg-muted/60 transition-colors shrink-0 relative"
                  >
                    <PanelLeft className="w-5 h-5 text-muted-foreground" />
                    {sessions.length > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-primary" />
                    )}
                  </button>
                  <img
                    src={droxLogo}
                    alt=""
                    className="w-9 h-9 object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="text-sm font-medium text-foreground truncate">
                      Dorx AI Assistant
                    </h2>
                    <button
                      onClick={() => setSessionsOpen(true)}
                      className="text-[11px] text-primary hover:opacity-80 transition-colors text-left"
                    >
                      {sessions.length} conversation{sessions.length !== 1 ? "s" : ""}
                    </button>
                  </div>
                </div>
                <button
                  onClick={toggleOpen}
                  className="w-8 h-8 rounded-full hover:bg-muted/60 flex items-center justify-center transition-colors"
                >
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>
              {/* Messages List */}
              <ChatMessagesList setInput={setInput} inputRef={inputRef} />
              {/* Guild picker placeholder inside chat area */}
              {showGuildPicker &&
                guildPickerGuilds.length > 0 &&
                messages.length === 0 && (
                  <div className="px-4 pb-3">
                    <div
                      className="flex items-center gap-2 px-4 py-3 rounded-xl bg-card border border-card-border/40 text-sm text-foreground cursor-pointer hover:border-card-border transition-colors"
                      onClick={() => setShowGuildPicker(false)}
                    >
                      <Server className="w-4 h-4 text-muted-foreground" />
                      <span className="flex-1">Select a server to manage:</span>
                      <span className="text-[11px] text-primary font-medium">Choose</span>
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

              {/* Input Area */}
              <ChatInputArea inputRef={inputRef} />
            </motion.div>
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
