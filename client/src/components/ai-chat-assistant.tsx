import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PanelLeft, X, Server } from "lucide-react";
import droxLogo from "../pages/drox.png";
import { ChatProvider, useChat } from "./chat-assistant/chat-context";
import { ChatMessagesList } from "./chat-assistant/ChatMessagesList";
import { ChatInputArea } from "./chat-assistant/ChatInputArea";
import { AssistantSettings } from "./chat-assistant/AssistantSettings";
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
  return (
    <>
      {/* AI Input - Glassmorphism with animated text */}
      {!isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-[420px] z-[100]"
        >
          <div 
            onClick={toggleOpen}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="relative cursor-pointer group"
          >
            {/* Pure Glassmorphism Input Bar */}
            <div className="relative px-5 py-4 rounded-2xl overflow-hidden"
              style={{
                background: "linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(255,255,255,0.04) 100%)",
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                border: "1px solid rgba(255,255,255,0.15)",
                boxShadow: "0 8px 40px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.2)",
              }}
            >
              {/* Subtle white border on hover */}
              <div 
                className="absolute inset-0 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                style={{
                  border: "1px solid rgba(255,255,255,0.25)",
                }}
              />
              
              <div className="relative flex items-center justify-center gap-3">
                {/* Animated Text */}
                <div className="flex-1 text-center">
                  <AnimatePresence mode="wait">
                    <motion.span
                      key={flipIdx}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.3, ease: "easeOut" }}
                      className="text-sm font-medium text-white/80"
                    >
                      {flipTexts[flipIdx]}
                    </motion.span>
                  </AnimatePresence>
                </div>
                
                {/* White sparkle indicator */}
                <motion.div
                  animate={{ 
                    scale: [1, 1.2, 1],
                    opacity: [0.4, 0.8, 0.4]
                  }}
                  transition={{ 
                    duration: 2,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                  className="w-2 h-2 rounded-full bg-white/60 shrink-0"
                />
              </div>
            </div>
            
            {/* Subtle hint */}
            <div className="absolute -bottom-5 left-0 right-0 text-center text-[10px] text-white/40">
              {lang === "ar" ? "اضغط للدردشة مع الذكاء" : "Click to chat with AI"}
            </div>
          </div>
        </motion.div>
      )}{" "}
      <AnimatePresence>
        {" "}
        {isOpen && (
          <div className="fixed inset-0 z-[200] pointer-events-none">
            {" "}
            {/* Mobile backdrop */}{" "}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="absolute inset-0 bg-black/40 sm:hidden pointer-events-auto"
              onClick={toggleOpen}
            />{" "}
            {/* Sidebar drawer */}{" "}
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
              style={{width: width, background: "linear-gradient(180deg, rgba(30,30,35,0.92) 0%, rgba(25,25,30,0.95) 100%)", backdropFilter: "blur(40px)", WebkitBackdropFilter: "blur(40px)", borderLeft: "1px solid rgba(255,255,255,0.06)", boxShadow: "-20px 0 80px rgba(0,0,0,0.5), -10px 0 40px rgba(0,0,0,0.35), inset 1px 0 0 rgba(255,255,255,0.04)"}} className="fixed top-0 right-0 h-full max-w-full flex flex-col overflow-hidden z-[250] pointer-events-auto"
            >
              {" "}
              {/* Resizing Handle */}{" "}
              <div
                className="absolute left-0 top-0 w-1.5 h-full cursor-ew-resize z-[300] hover:bg-white/10 active:bg-white/15 transition-colors"
                onMouseDown={handleMouseDown}
              />{" "}
              {/* Main */}{" "}
              <div className="flex-1 flex flex-col min-w-0 min-h-0">
                {" "}
                {/* Header */}{" "}
                <div className="flex items-center justify-between px-4 py-3 border-b border-card-border/30 shrink-0">
                  {" "}
                  <div className="flex items-center gap-3 min-w-0">
                    {" "}
                    <button
                      onClick={() => setSessionsOpen(true)}
                      className="p-1 rounded-md hover:bg-card-border/15 transition-colors shrink-0 relative"
                    >
                      {" "}
                      <PanelLeft className="w-4 h-4 text-muted-foreground" />{" "}
                      {sessions.length > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-orange-500" />
                      )}{" "}
                    </button>{" "}
                    <img
                      src={droxLogo}
                      alt=""
                      className="w-7 h-7 rounded-xl shrink-0"
                    />{" "}
                    <div className="min-w-0">
                      {" "}
                      <h2 className="text-sm font-semibold text-foreground truncate">
                        Dashboard Agent
                      </h2>{" "}
                      <button
                        onClick={() => setSessionsOpen(true)}
                        className="text-[10px] text-orange-500/70 hover:text-orange-500 transition-colors text-left"
                      >
                        {" "}
                        {sessions.length} session
                        {sessions.length !== 1 ? "s" : ""}{" "}
                      </button>{" "}
                    </div>{" "}
                  </div>{" "}
                  <button
                    onClick={toggleOpen}
                    className="w-8 h-8 rounded-lg hover:bg-card-border/15 flex items-center justify-center transition-colors shrink-0"
                  >
                    {" "}
                    <X className="w-4 h-4 text-muted-foreground" />{" "}
                  </button>{" "}
                </div>{" "}
                {/* Messages List */}{" "}
                <ChatMessagesList setInput={setInput} inputRef={inputRef} />{" "}
                {/* Guild picker placeholder inside chat area */}{" "}
                {showGuildPicker &&
                  guildPickerGuilds.length > 0 &&
                  messages.length === 0 && (
                    <div className="px-4 pb-3">
                      {" "}
                      <div
                        className="flex items-center gap-2 px-4 py-3 rounded-xl bg-background/50 border border-card-border/20 text-sm text-foreground cursor-pointer"
                        onClick={() => setShowGuildPicker(false)}
                      >
                        {" "}
                        <Server className="w-4 h-4 text-muted-foreground" />{" "}
                        <span className="flex-1">
                          Select a server to manage:
                        </span>{" "}
                        <span className="text-[11px] text-orange-500 font-medium">
                          Choose
                        </span>{" "}
                      </div>{" "}
                    </div>
                  )}{" "}
                {/* Input Area */} <ChatInputArea inputRef={inputRef} />{" "}
              </div>{" "}
            </motion.div>{" "}
          </div>
        )}{" "}
      </AnimatePresence>{" "}
      <AssistantSettings />{" "}
    </>
  );
}
export default function AiChatAssistant(props: AiChatAssistantProps) {
  return (
    <ChatProvider>
      {" "}
      <AiChatAssistantContent {...props} />{" "}
    </ChatProvider>
  );
}
