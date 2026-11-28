/* ChatMessagesList — the Dorx AI Assistant transcript, rendered with the
   EXACT admin-agent visual language (components/chat-assistant/agent-visual):
   borderless layout, bare DROX mark per assistant turn, user turns as soft
   muted bubbles, live "تنفيذات" step rows (spinner → check) while tools run,
   the collapsible تنفيذات box once done, markdown-lite replies with a
   blinking caret while tokens stream in, red error text, and the checkpoint
   restore marker. */
import { useEffect, useRef, useState } from "react";
import { useChat } from "./chat-context";
import { AgentSteps, DroxMark, renderReply } from "./agent-visual";
import { TextShimmer } from "@/components/ui/shimmer-text";
import { TaskItem } from "@/components/ai-elements/task";
import { Checkpoint, CheckpointIcon, CheckpointTrigger } from "../ai-elements/checkpoint";
import { getToken } from "./chat-utils";

const isArLang = () =>
  typeof window !== "undefined" && localStorage.getItem("ui-lang") === "ar";

export function ChatMessagesList({
  setInput,
  inputRef,
}: {
  setInput: React.Dispatch<React.SetStateAction<string>>;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { messages, current, isGenerating, thinkingRound, currentId } = useChat();
  const messagesEndRef = useRef<HTMLDivElement>(null);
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

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, thinkingRound, isGenerating]);

  const isAr = isArLang();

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
          navigator.clipboard.writeText(text);
          inputRef.current?.focus();
        }
      }}
      className="agent-chat-clip flex-1 overflow-y-auto px-4 py-4 sm:px-5"
    >
      <div className="mx-auto max-w-2xl space-y-5">
        {messages.map((msg, idx) => {
          const isLast = current ? msg === current.messages[current.messages.length - 1] : idx === messages.length - 1;
          const streaming = isGenerating && isLast;

          if (msg.role === "user") {
            return (
              <div key={msg.id} className="agent-turn-in flex justify-end">
                <div
                  dir="auto"
                  className="agent-user-bubble max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-ee-md px-4 py-2.5 text-[14px] leading-relaxed text-foreground"
                >
                  {msg.content}
                </div>
              </div>
            );
          }

          const running = msg.steps.filter((s) => s.status === "running");
          const settled = msg.steps.filter((s) => s.status !== "running");
          const liveSteps = streaming ? msg.steps : running;

          return (
            <div key={msg.id} className="agent-turn-in flex w-full justify-start gap-3">
              {/* bare DROX mark — no chip, no background */}
              <DroxMark />
              <div className="min-w-0 w-full space-y-3">
                {/* live tool rows — spinner flips to check exactly where the
                    event lands, admin-agent style */}
                {liveSteps.length > 0 && (
                  <div className="agent-surface space-y-0.5 rounded-xl bg-muted/60 px-3 py-2">
                    {liveSteps.map((s, j) => (
                      <TaskItem
                        key={`${msg.id}-live-${j}`}
                        status={s.status === "done" ? "completed" : s.status === "error" ? "error" : "pending"}
                      >
                        <span dir="auto" className={s.status === "running" ? "text-foreground/90" : undefined}>
                          {s.status === "error" ? s.error || "فشل التنفيذ" : s.label || s.fn}
                        </span>
                      </TaskItem>
                    ))}
                  </div>
                )}

                {/* finished steps collapse into ONE "تنفيذات" box */}
                {settled.length > 0 && !streaming && <AgentSteps steps={settled.map((s) => ({
                  fn: s.fn,
                  text: s.label || s.fn,
                  status: s.status === "error" ? ("error" as const) : ("done" as const),
                  ...(s.error ? { error: s.error } : {}),
                }))} />}

                {/* thinking shimmer while the model plans (no tokens yet) */}
                {streaming && !msg.content && liveSteps.length === 0 && (
                  <TextShimmer as="span" className="text-[14px] font-light tracking-tight" duration={2}>
                    {isAr ? "الوكيل يفكر..." : "Thinking..."}
                  </TextShimmer>
                )}

                {/* reply text — markdown-lite + blinking caret while live */}
                {msg.error ? (
                  <p dir="auto" className="whitespace-pre-wrap text-[14px] leading-relaxed text-red-500">
                    {msg.error}
                  </p>
                ) : msg.content ? (
                  <p dir="auto" className="text-[14px] leading-relaxed text-foreground">
                    {renderReply(msg.content)}
                    {streaming && (
                      <span
                        aria-hidden
                        className="ms-0.5 inline-block h-4 w-[2px] translate-y-[3px] animate-pulse rounded-full bg-foreground/70"
                      />
                    )}
                  </p>
                ) : null}

                {/* checkpoint marker — restore the server settings snapshot */}
                {msg.checkpointId && (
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
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}
