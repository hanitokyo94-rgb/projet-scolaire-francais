import { useState, useCallback } from "react";
import { ChatSession, Message } from "./chat-types";
import { getToken, getCurrentGuildId, newMsgId } from "./chat-utils";

export function useChatStream({
  sessions,
  setSessions,
  activeId,
  ensureSession,
  setIsGenerating,
  setThinkingRound,
  setActiveQuestionFlow,
}: {
  sessions: ChatSession[];
  setSessions: React.Dispatch<React.SetStateAction<ChatSession[]>>;
  activeId: string | null;
  ensureSession: () => Promise<string | null>;
  setIsGenerating: (val: boolean) => void;
  setThinkingRound: (val: number | null) => void;
  setActiveQuestionFlow?: (val: any) => void;
}) {
  const [input, setInput] = useState("");

  const handleSend = useCallback(async (isGeneratingState: boolean, customText?: string, preferredModelId?: string) => {
    const textToSend = typeof customText === "string" ? customText : input;
    if (!textToSend.trim() || isGeneratingState) return;
    const resolvedActiveId = await ensureSession();
    if (!resolvedActiveId) return;

    if (customText === undefined) {
      setInput("");
    }
    setActiveQuestionFlow?.(null);
    setIsGenerating(true);
    setThinkingRound(null);

    const token = getToken();
    if (!token) { setIsGenerating(false); return; }
    const gId = getCurrentGuildId();
    const cachedGuilds = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
    const currentGuild = cachedGuilds.find((g: any) => g.id === gId);

    const userMsg: Message = { id: newMsgId("user"), role: "user", content: textToSend, steps: [] };
    const tempMsg: Message = { id: newMsgId("assistant"), role: "assistant", content: "", steps: [] };

    setSessions((prev) =>
      prev.map((s) =>
        s.id === resolvedActiveId
          ? {
              ...s,
              messages: [...s.messages, userMsg, tempMsg],
              updatedAt: Date.now(),
            }
          : s
      )
    );

    try {
      const res = await fetch("/api/ai/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          message: textToSend,
          guildId: gId,
          guildName: currentGuild?.name || "",
          stream: true,
          conversationId: resolvedActiveId,
          preferredModelId,
        }),
      });

      if (!res.ok) throw new Error(res.status === 401 ? "Session expired" : `Error ${res.status}`);
      if (!res.body) throw new Error("No response");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n");
        buffer = parts.pop() || "";
        for (const part of parts) {
          if (!part.startsWith("data: ")) continue;
          const raw = part.slice(6).trim();
          if (!raw) continue;
          try {
            const ev = JSON.parse(raw);
            if (ev.type === "done") continue;
            if (ev.type === "error") throw new Error(ev.content || "AI error");
            if (ev.type === "thinking") setThinkingRound(ev.round ?? null);
            if (ev.type === "checkpoint" && ev.checkpointId) {
              const cp = {
                id: ev.checkpointId,
                timestamp: ev.timestamp ?? new Date().toISOString(),
                messageCount: ev.messageCount ?? 0,
              };
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== resolvedActiveId) return s;
                  const msgs = [...s.messages];
                  const idx = msgs.findIndex((m) => m.role === "assistant");
                  if (idx !== -1) {
                    msgs[idx] = { ...msgs[idx], checkpointId: cp.id, checkpointAt: cp.timestamp };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
            if (ev.type === "title_update" && ev.title) {
              setSessions((prev) =>
                prev.map((s) => (s.id === resolvedActiveId ? { ...s, title: ev.title } : s))
              );
            }
            if (ev.type === "step" && ev.fn) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== resolvedActiveId) return s;
                  const msgs = [...s.messages];
                  let idx = -1;
                  for (let i = msgs.length - 1; i >= 0; i--) {
                    if (msgs[i].role === "assistant") {
                      idx = i;
                      break;
                    }
                  }
                  if (idx !== -1) {
                    msgs[idx] = {
                      ...msgs[idx],
                      steps: [...msgs[idx].steps, { fn: ev.fn!, label: ev.content || ev.fn, status: "running" as const }],
                    };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
            if (ev.type === "tool_result" && ev.fn) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== resolvedActiveId) return s;
                  const msgs = [...s.messages];
                  let idx = -1;
                  for (let i = msgs.length - 1; i >= 0; i--) {
                    if (msgs[i].role === "assistant") {
                      idx = i;
                      break;
                    }
                  }
                  if (idx !== -1) {
                    const updated: Message = {
                      ...msgs[idx],
                      steps: msgs[idx].steps.map((step) =>
                        step.fn === ev.fn ? { ...step, status: (ev.success ? "done" : "error") as "done" | "error", error: ev.error, label: ev.content || step.label } : step
                      ),
                    };
                    if (ev.checkpointId) {
                      updated.checkpointId = ev.checkpointId;
                      updated.checkpointAt = ev.timestamp;
                    }
                    msgs[idx] = updated;
                  }
                  return { ...s, messages: msgs };
                })
              );
              setThinkingRound(null);
            }
            if (ev.type === "token" && ev.content) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== resolvedActiveId) return s;
                  const msgs = [...s.messages];
                  let idx = -1;
                  for (let i = msgs.length - 1; i >= 0; i--) {
                    if (msgs[i].role === "assistant") {
                      idx = i;
                      break;
                    }
                  }
                  if (idx !== -1) {
                    msgs[idx] = { ...msgs[idx], content: msgs[idx].content + ev.content };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
            if (ev.type === "summary" && ev.content) {
              setSessions((prev) =>
                prev.map((s) => {
                  if (s.id !== resolvedActiveId) return s;
                  const msgs = [...s.messages];
                  let idx = -1;
                  for (let i = msgs.length - 1; i >= 0; i--) {
                    if (msgs[i].role === "assistant") {
                      idx = i;
                      break;
                    }
                  }
                  if (idx !== -1) {
                    msgs[idx] = { ...msgs[idx], content: ev.content };
                  }
                  return { ...s, messages: msgs };
                })
              );
            }
          } catch {}
        }
      }

      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== resolvedActiveId) return s;
          const msgs = [...s.messages];
          let idx = -1;
          for (let i = msgs.length - 1; i >= 0; i--) {
            if (msgs[i].role === "assistant") {
              idx = i;
              break;
            }
          }
          if (idx !== -1) {
            msgs[idx] = {
              ...msgs[idx],
              steps: msgs[idx].steps.map((st) => ({ ...st, status: "done" as const })),
            };
          }
          return { ...s, messages: msgs, updatedAt: Date.now() };
        })
      );
    } catch (err) {
      setSessions((prev) =>
        prev.map((s) => {
          if (s.id !== resolvedActiveId) return s;
          const msgs = s.messages.filter((m) => m.id !== tempMsg.id);
          msgs.push({ id: newMsgId("error"), role: "assistant", content: "", steps: [], error: err instanceof Error ? err.message : String(err) });
          return { ...s, messages: msgs, updatedAt: Date.now() };
        })
      );
    } finally {
      setIsGenerating(false);
      setThinkingRound(null);
    }
  }, [input, ensureSession, setSessions, setIsGenerating, setThinkingRound, setActiveQuestionFlow]);

  return {
    input,
    setInput,
    handleSend
  };
}
