import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
  ReactNode,
} from "react";
import { ChatSession, Message } from "./chat-types";
import {
  getToken,
  getCurrentGuildId,
  CURRENT_KEY,
  newSessionId,
} from "./chat-utils";
import { useChatStream } from "./useChatStream";
interface ChatContextValue {
  input: string;
  setInput: React.Dispatch<React.SetStateAction<string>>;
  sessions: ChatSession[];
  setSessions: React.Dispatch<React.SetStateAction<ChatSession[]>>;
  currentId: string | null;
  setCurrentId: React.Dispatch<React.SetStateAction<string | null>>;
  isGenerating: boolean;
  thinkingRound: number | null;
  showGuildPicker: boolean;
  setShowGuildPicker: React.Dispatch<React.SetStateAction<boolean>>;
  guildPickerGuilds: any[];
  setGuildPickerGuilds: React.Dispatch<React.SetStateAction<any[]>>;
  sessionsOpen: boolean;
  setSessionsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  handleSend: (customText?: string, preferredModelId?: string) => Promise<void>;
  newSession: () => Promise<void>;
  guildId: string | null;
  current: ChatSession | null;
  messages: Message[];
  activeQuestionFlow: any;
  setActiveQuestionFlow: React.Dispatch<React.SetStateAction<any>>;
}
const ChatContext = createContext<ChatContextValue | undefined>(undefined);
export function ChatProvider({ children }: { children: ReactNode }) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [thinkingRound, setThinkingRound] = useState<number | null>(null);
  const [activeQuestionFlow, setActiveQuestionFlow] = useState<any>(null);
  const [showGuildPicker, setShowGuildPicker] = useState(false);
  const [guildPickerGuilds, setGuildPickerGuilds] = useState<any[]>([]);
  const [sessionsOpen, setSessionsOpen] = useState(false);
  const fetchedSessionsRef = useRef<Set<string>>(new Set());
  const guildId = getCurrentGuildId();
  const current = sessions.find((s) => s.id === currentId) || null;
  const messages = current?.messages || [];
  useEffect(() => {
    if (!guildId) {
      setSessions([]);
      setCurrentId(null);
      return;
    }
    const fetchSessions = async () => {
      const token = getToken();
      if (!token) return;
      try {
        const res = await fetch(`/api/ai/conversations?guildId=${guildId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setSessions(data);
          const saved = localStorage.getItem(`${CURRENT_KEY}_${guildId}`);
          if (saved && data.find((s: any) => s.id === saved)) {
            setCurrentId(saved);
          } else if (data.length > 0) {
            setCurrentId(data[0].id);
          } else {
            setCurrentId(null);
          }
        }
      } catch {}
    };
    fetchSessions();
  }, [guildId]);
  useEffect(() => {
    if (currentId && guildId) {
      localStorage.setItem(`${CURRENT_KEY}_${guildId}`, currentId);
    }
  }, [currentId, guildId]);
  useEffect(() => {
    if (!currentId || !guildId) return;
    const currentSess = sessions.find((s) => s.id === currentId);
    if (currentSess && currentSess.messages.length === 0) {
      if (fetchedSessionsRef.current.has(currentId)) return;
      fetchedSessionsRef.current.add(currentId);
      const fetchMessages = async () => {
        const token = getToken();
        if (!token) return;
        try {
          const res = await fetch(`/api/ai/conversations/${currentId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            setSessions((prev) =>
              prev.map((s) =>
                s.id === currentId ? { ...s, messages: data.messages } : s,
              ),
            );
          }
        } catch {}
      };
      fetchMessages();
    }
  }, [currentId, guildId, sessions]);
  // Guarded guilds-cache read: parse failures / non-array payloads must not
  // break session creation (the parse previously sat outside the try blocks).
  function getCachedGuilds(token: string): any[] {
    try {
      const parsed = JSON.parse(localStorage.getItem(`guilds_cache_${token}`) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  async function ensureSession(): Promise<string | null> {
    if (currentId && sessions.find((s) => s.id === currentId)) return currentId;
    const token = getToken();
    if (!token || !guildId) return null;
    const guild = getCachedGuilds(token).find((g: any) => g.id === guildId);
    const id = newSessionId();
    try {
      const res = await fetch("/api/ai/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, guildId, guildName: guild?.name || "" }),
      });
      if (res.ok) {
        const newSess = await res.json();
        setSessions((prev) => [newSess, ...prev]);
        setCurrentId(id);
        return id;
      }
    } catch (e) {
      console.error("[AiChat] Error creating conversation:", e);
    }
    return null;
  }
  async function newSession() {
    const token = getToken();
    if (!token || !guildId) return;
    const guild = getCachedGuilds(token).find((g: any) => g.id === guildId);
    const id = newSessionId();
    try {
      const res = await fetch("/api/ai/conversations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ id, guildId, guildName: guild?.name || "" }),
      });
      if (res.ok) {
        const newSess = await res.json();
        setSessions((prev) => [newSess, ...prev]);
        setCurrentId(id);
      }
    } catch (e) {
      console.error("[AiChat] Error creating new session:", e);
    }
  }
  const { input, setInput, handleSend } = useChatStream({
    sessions,
    setSessions,
    activeId: currentId,
    ensureSession,
    setIsGenerating,
    setThinkingRound,
    setActiveQuestionFlow,
  });
  return (
    <ChatContext.Provider
      value={{
        input,
        setInput,
        sessions,
        setSessions,
        currentId,
        setCurrentId,
        isGenerating,
        thinkingRound,
        showGuildPicker,
        setShowGuildPicker,
        guildPickerGuilds,
        setGuildPickerGuilds,
        sessionsOpen,
        setSessionsOpen,
        handleSend: (customText?: string, preferredModelId?: string) => handleSend(isGenerating, customText, preferredModelId),
        newSession,
        guildId,
        current,
        messages,
        activeQuestionFlow,
        setActiveQuestionFlow,
      }}
    >
      {" "}
      {children}{" "}
    </ChatContext.Provider>
  );
}
export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
}
