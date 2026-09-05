import { useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { User } from "lucide-react";
import { useChat } from "./chat-context";
import { StreamdownRenderer } from "../streamdown-renderer";
import droxLogo from "../../pages/drox.png";
import { userAvatarUrl } from "./chat-utils";
import { ChainOfThought, ThinkingDots } from "./ChainOfThought";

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
      className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scroll-smooth"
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
                  {/* ── Chain-of-Thought panel ── */}
                  {(msg.steps.length > 0 ||
                    (isGenerating &&
                      msg === current?.messages[current.messages.length - 1])) && (
                    <ChainOfThought
                      steps={msg.steps}
                      isThinking={
                        isGenerating &&
                        msg === current?.messages[current.messages.length - 1]
                      }
                      thinkingLabel={
                        typeof window !== "undefined" &&
                        localStorage.getItem("ui-lang") === "ar"
                          ? "يفكر..."
                          : "Thinking..."
                      }
                    />
                  )}{" "}
                  {/* ── Content / Error ── */}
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
