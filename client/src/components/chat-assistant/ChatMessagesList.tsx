import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { User } from "@/components/ui/glass-icons";
import { useChat } from "./chat-context";
import { StreamdownRenderer } from "../streamdown-renderer";
import droxLogo from "../../pages/drox.png";
import { userAvatarUrl, getToken } from "./chat-utils";
import { ChainOfThought, ThinkingDots } from "./ChainOfThought";
import { Checkpoint, CheckpointIcon, CheckpointTrigger } from "../ai-elements/checkpoint";

export function ChatMessagesList({
  setInput,
  inputRef,
}: {
  setInput: React.Dispatch<React.SetStateAction<string>>;
  inputRef: React.RefObject<HTMLInputElement>;
}) {
  const { messages, current, isGenerating, thinkingRound, currentId } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const userAvatar = userAvatarUrl();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [restoredIds, setRestoredIds] = useState<Set<string>>(new Set());

  const restoreCheckpoint = async (checkpointId: string, msgId: string) => {
    if (!currentId || restoringId) return;
    setRestoringId(checkpointId);
    try {
      const token = getToken();
      const res = await fetch(`/api/ai/checkpoints/${currentId}/${checkpointId}/restore`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setRestoredIds((prev) => new Set(prev).add(checkpointId));
      }
    } catch {
      // keep silent — the chat stays usable either way
    } finally {
      setRestoringId(null);
    }
  };

  const isAr = typeof window !== "undefined" && localStorage.getItem("ui-lang") === "ar";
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
                <img src={droxLogo} alt="" className="w-6 h-6 object-contain" />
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
          {/* Checkpoint marker — shown when this assistant message triggered a settings snapshot */}
          {msg.role === "assistant" && msg.checkpointId && (
            <Checkpoint className="mt-1 mb-0.5">
              <CheckpointIcon />
              <CheckpointTrigger
                onClick={() => restoreCheckpoint(msg.checkpointId!, msg.id)}
                disabled={restoringId === msg.checkpointId}
                tooltip={isAr ? "استعادة إعدادات السيرفر لهذه النقطة" : "Restore server settings to this checkpoint"}
              >
                {restoringId === msg.checkpointId
                  ? isAr ? "جارٍ الاستعادة..." : "Restoring..."
                  : restoredIds.has(msg.checkpointId)
                    ? isAr ? "تمت الاستعادة ✓" : "Restored ✓"
                    : isAr ? "استعادة النقطة" : "Restore checkpoint"}
              </CheckpointTrigger>
            </Checkpoint>
          )}
        </div>
      ))}{" "}
      <div ref={messagesEndRef} />{" "}
    </div>
  );
}
