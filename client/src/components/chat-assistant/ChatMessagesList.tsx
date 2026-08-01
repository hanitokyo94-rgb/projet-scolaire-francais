import { useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { User, Check, X, HelpCircle } from "lucide-react";
import { useChat } from "./chat-context";
import { StreamdownRenderer } from "../streamdown-renderer";
import droxLogo from "../../pages/drox.png";
import { STEP_ICONS, userAvatarUrl } from "./chat-utils";
export function StepIcon({
  fn,
  className,
}: {
  fn: string;
  className?: string;
}) {
  const Icon = STEP_ICONS[fn] || HelpCircle;
  return <Icon className={`w-3 h-3 ${className || ""}`} />;
}
export function ThinkingDots() {
  return (
    <span className="inline-flex items-center gap-[3px]">
      {" "}
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-[5px] h-[5px] rounded-full bg-muted-foreground"
          animate={{ opacity: [0.2, 0.8, 0.2] }}
          transition={{
            duration: 1.2,
            repeat: Infinity,
            delay: i * 0.2,
            ease: "easeInOut",
          }}
        />
      ))}{" "}
    </span>
  );
}
export function ChatMessagesList({
  setInput,
  inputRef,
}: {
  setInput: React.Dispatch<React.SetStateAction<string>>;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  const { messages, current, isGenerating, thinkingRound } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const userAvatar = userAvatarUrl();
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinkingRound, isGenerating]);
  return (
    <div
      onClick={(e) => {
        const target = e.target as HTMLElement;
        const mentionEl = target.closest(
          ".mention-channel, .mention-role, .emoji-code, .color-mention",
        );
        if (mentionEl) {
          const text = mentionEl.textContent || "";
          setInput((prev) => {
            const space = prev && !prev.endsWith(" ") ? " " : "";
            return prev + space + text + " ";
          });
          inputRef.current?.focus();
          navigator.clipboard.writeText(text);
        }
      }}
      className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-card-border/40 [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-orange-500/50"
    >
      {" "}
      {messages.map((msg) => (
        <div key={msg.id}>
          {" "}
          <div
            className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}
          >
            {" "}
            {/* Avatar */}{" "}
            <div
              className={`w-7 h-7 rounded-xl shrink-0 flex items-center justify-center mt-0.5 overflow-hidden ${msg.role === "assistant" ? "bg-gradient-to-br from-orange-500/15 to-purple-500/15" : "bg-card-border/10"}`}
            >
              {" "}
              {msg.role === "assistant" ? (
                <img src={droxLogo} alt="" className="w-5 h-5" />
              ) : userAvatar ? (
                <img
                  src={userAvatar}
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-card-border/30 flex items-center justify-center">
                  {" "}
                  <User className="w-3.5 h-3.5 text-muted-foreground" />{" "}
                </div>
              )}{" "}
            </div>{" "}
            {/* Bubble */}{" "}
            <div
              className={`flex-1 min-w-0 ${msg.role === "user" ? "text-right" : ""}`}
            >
              {" "}
              {msg.role === "user" ? (
                <div className="inline-block text-sm leading-relaxed text-foreground bg-orange-500/8 dark:bg-orange-500/12 border border-orange-500/15 rounded-2xl rounded-tr-md px-4 py-2.5 max-w-full sm:max-w-md text-left">
                  {" "}
                  {msg.content}{" "}
                </div>
              ) : (
                <>
                  {" "}
                  {/* Collapsible steps */}{" "}
                  {msg.steps.length > 0 && (
                    <details
                      className="mb-3 group"
                      open={msg.steps.some((s) => s.status === "running")}
                    >
                      {" "}
                      <summary className="text-[11px] text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors list-none flex items-center gap-1.5 mb-1.5">
                        {" "}
                        <motion.span
                          animate={{ rotate: 180 }}
                          className="inline-block text-[10px] group-open:rotate-0 group-open:duration-200"
                        >
                          ▸
                        </motion.span>{" "}
                        Steps (
                        {msg.steps.filter((s) => s.status === "done").length}/
                        {msg.steps.length}){" "}
                      </summary>{" "}
                      <div className="space-y-1.5">
                        {" "}
                        {msg.steps.map((step, i) => (
                          <motion.div
                            key={step.fn + i}
                            initial={{ opacity: 0, x: -8 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{
                              duration: 0.2,
                              ease: [0.25, 0.46, 0.45, 0.94],
                            }}
                            className="flex items-center gap-2.5 text-xs"
                          >
                            {" "}
                            {step.status === "running" ? (
                              <motion.div
                                animate={{ rotate: 360 }}
                                transition={{
                                  duration: 1,
                                  repeat: Infinity,
                                  ease: "linear",
                                }}
                                className="w-4 h-4 rounded-full border-2 border-orange-500/30 border-t-orange-500 shrink-0 flex items-center justify-center"
                              />
                            ) : step.status === "done" ? (
                              <div className="w-4 h-4 rounded-full bg-emerald-500/15 flex items-center justify-center shrink-0">
                                {" "}
                                <Check className="w-2.5 h-2.5 text-emerald-400" />{" "}
                              </div>
                            ) : step.status === "error" ? (
                              <div className="w-4 h-4 rounded-full bg-red-500/15 flex items-center justify-center shrink-0">
                                {" "}
                                <X className="w-2.5 h-2.5 text-red-400" />{" "}
                              </div>
                            ) : (
                              <div className="w-4 h-4 rounded-full border border-card-border/30 shrink-0" />
                            )}{" "}
                            <StepIcon
                              fn={step.fn}
                              className={`shrink-0 ${step.status === "error" ? "text-red-400" : step.status === "done" ? "text-emerald-400" : "text-muted-foreground"}`}
                            />{" "}
                            <span
                              className={`truncate ${step.status === "error" ? "text-red-400" : step.status === "done" ? "text-emerald-400" : "text-muted-foreground"}`}
                            >
                              {step.label}
                            </span>{" "}
                          </motion.div>
                        ))}{" "}
                      </div>{" "}
                    </details>
                  )}{" "}
                  {/* Thinking */}{" "}
                  {isGenerating &&
                    thinkingRound !== null &&
                    msg === current?.messages[current.messages.length - 1] && (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                        {" "}
                        <ThinkingDots /> <span>Thinking</span>{" "}
                      </div>
                    )}{" "}
                  {/* Content / Error */}{" "}
                  {msg.error ? (
                    <div className="text-sm leading-relaxed text-red-400 bg-red-500/8 border border-red-500/20 rounded-2xl px-4 py-2.5">
                      {msg.error}
                    </div>
                  ) : msg.content ? (
                    <StreamdownRenderer
                      content={msg.content}
                      isStreaming={
                        isGenerating &&
                        msg === current?.messages[current.messages.length - 1]
                      }
                    />
                  ) : null}{" "}
                </>
              )}{" "}
            </div>{" "}
          </div>{" "}
        </div>
      ))}{" "}
      <div ref={messagesEndRef} />{" "}
    </div>
  );
}
