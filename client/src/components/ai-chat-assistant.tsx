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
      {" "}
      {!isOpen && (
        <motion.div
          initial={{ scale: 0.8, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.8, opacity: 0, y: 20 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed bottom-6 right-6 z-[100]"
        >
          {" "}
          <button
            onClick={toggleOpen}
            className="w-14 h-14 rounded-full bg-gradient-to-br from-[#E8380D] to-[#c0300a] flex items-center justify-center shadow-[0_8px_24px_rgba(232,56,13,0.35)] transition-all duration-300 hover:scale-110 hover:shadow-[0_10px_28px_rgba(232,56,13,0.45)] group active:scale-95 cursor-pointer relative"
            title={lang === "ar" ? "شات المساعد الذكي" : "AI Assistant Chat"}
          >
            {" "}
            <img
              src={droxLogo}
              alt=""
              className="w-7 h-7 rounded-lg group-hover:rotate-12 transition-transform duration-300 filter brightness-0 invert"
            />{" "}
            {/* Subtle pulsing glow ring around the button */}{" "}
            <span className="absolute inset-0 rounded-full border border-orange-500/30 animate-ping pointer-events-none opacity-40 scale-105" />{" "}
          </button>{" "}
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
              className="fixed top-0 right-0 h-full max-w-full bg-card border-l border-card-border/40 shadow-[-8px_0_32px_rgba(0,0,0,0.15)] flex flex-col overflow-hidden z-[250] pointer-events-auto"
            >
              {" "}
              {/* Resizing Handle */}{" "}
              <div
                className="absolute left-0 top-0 w-1.5 h-full cursor-ew-resize z-[300] hover:bg-orange-500/20 active:bg-orange-500/30 transition-colors"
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
