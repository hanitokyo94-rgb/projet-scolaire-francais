// agent-chat-store.ts — generic local conversation store for agent chats.
//
// One factory, two instances:
//   · agent-chats.ts       → the Admin Agent console (/admin?tab=agent), key
//                            "drox.admin-agent-chats.v1", listed under the
//                            sidebar's "AGENT ADMIN" category.
//   · user-agent-chats.ts  → the hidden User Agent (/agent), key
//                            "drox.user-agent-chats.v1", listed under the
//                            sidebar's "AGENT" category (allowlisted user
//                            only — see navData.tsx + server user-agent
//                            routes).
//
// Conversations persist in localStorage so the sidebar can list them by
// name under their dedicated category. A tiny pub-sub keeps every
// subscriber (sidebar + chat page) in sync the moment a turn is appended,
// without any server round-trip.

import { useEffect, useState } from "react";

export type AgentStep = {
  fn: string;
  /** Human-readable Arabic sentence describing what actually happened. */
  text: string;
  status: "running" | "done" | "error";
  error?: string;
};

/** One disambiguation candidate (guild or user) shown for admin pick. */
export type AgentCandidateItem = {
  type: "guild" | "user";
  id: string;
  name: string;
  iconUrl?: string;
  avatarUrl?: string;
  username?: string;
  meta?: string;
};

/** Site mutation / result performed by the agent — mirrors server AdminAgentChange. */
export type AgentChange = {
  kind:
    | "blog"
    | "doc"
    | "plan"
    | "topup"
    | "discount"
    | "billing"
    | "image"
    | "guild"
    | "user"
    | "subscription"
    | "admin"
    | "stats"
    | "audit"
    | "ticket"
    | "health"
    | "candidates"
    | "model"
    | "provider"
    | "lavalink"
    | "botConfig"
    | "opCost"
    | "creditCode"
    | "balance"
    | "channel"
    | "role"
    | "moderation";
  action: "add" | "update" | "delete" | "info";
  id?: string;
  slug?: string;
  title: string;
  /** Real page on the site where this change is visible (blog/docs only). */
  viewUrl?: string;
  /** Generated image (kind === "image"). */
  imageUrl?: string;
  prompt?: string;
  size?: string;
  /** Guild icon (kind === "guild"). */
  iconUrl?: string;
  /** Member count (kind === "guild"). */
  memberCount?: number;
  /** User avatar (kind === "user"). */
  avatarUrl?: string;
  /** Discord @username (kind === "user"). */
  username?: string;
  /** Copyable subscription code (kind === "subscription"). */
  code?: string;
  /** Candidate list (kind === "candidates"). */
  items?: AgentCandidateItem[];
  /** Full written content snapshot for doc/blog changes (live-editor review). */
  content?: string;
  /** Human-readable Arabic lines describing exactly what changed. */
  lines?: string[];
};

export type AgentTurn =
  | { role: "user"; text: string; at: number }
  | {
      role: "agent";
      text: string;
      steps: AgentStep[];
      changes?: AgentChange[];
      /** The agent's visible chain-of-thought (streamed live, kept for review). */
      reasoning?: string;
      error?: string;
      at: number;
    };

export type AgentChat = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  turns: AgentTurn[];
};

export interface AgentChatStore {
  listAgentChats(): AgentChat[];
  getAgentChat(id: string): AgentChat | null;
  createAgentChat(firstTurn?: AgentTurn): string;
  appendAgentTurn(id: string, turn: AgentTurn): void;
  renameAgentChat(id: string, title: string): void;
  deleteAgentChat(id: string): void;
  subscribeAgentChats(fn: () => void): () => void;
  /** Re-renders the calling component whenever the store changes. */
  useAgentChatsVersion(): number;
}

export function createAgentChatStore(opts: {
  storageKey: string;
  changeEvent: string;
  maxChats?: number;
  maxTurnsPerChat?: number;
}): AgentChatStore {
  const STORAGE_KEY = opts.storageKey;
  const CHANGE_EVENT = opts.changeEvent;
  const MAX_CHATS = opts.maxChats ?? 30;
  const MAX_TURNS_PER_CHAT = opts.maxTurnsPerChat ?? 200;

  function readStore(): AgentChat[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (c): c is AgentChat =>
          !!c &&
          typeof c.id === "string" &&
          typeof c.title === "string" &&
          typeof c.createdAt === "number" &&
          typeof c.updatedAt === "number" &&
          Array.isArray(c.turns),
      );
    } catch {
      return [];
    }
  }

  function writeStore(chats: AgentChat[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    } catch {
      // Storage full / private mode — the chat still works in-memory for the
      // current session; persistence silently degrades.
    }
    window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
  }

  function titleFromText(text: string): string {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return "New chat";
    return clean.length > 48 ? `${clean.slice(0, 48)}…` : clean;
  }

  function titleFromTurn(turn: AgentTurn): string {
    return titleFromText(turn.text);
  }

  /** Newest first — the order rendered in the sidebar. */
  function listAgentChats(): AgentChat[] {
    return readStore().sort((a, b) => b.updatedAt - a.updatedAt);
  }

  function getAgentChat(id: string): AgentChat | null {
    return readStore().find((c) => c.id === id) ?? null;
  }

  function createAgentChat(firstTurn?: AgentTurn): string {
    const id = `ac_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const now = Date.now();
    const chat: AgentChat = {
      id,
      title: firstTurn && firstTurn.role === "user" ? titleFromText(firstTurn.text) : "New chat",
      createdAt: now,
      updatedAt: now,
      turns: firstTurn ? [firstTurn] : [],
    };
    writeStore([chat, ...readStore()].slice(0, MAX_CHATS));
    return id;
  }

  function appendAgentTurn(id: string, turn: AgentTurn): void {
    const chats = readStore();
    const idx = chats.findIndex((c) => c.id === id);
    const now = Date.now();

    if (idx === -1) {
      chats.unshift({
        id,
        title: turn.role === "user" ? titleFromTurn(turn) : "New chat",
        createdAt: now,
        updatedAt: now,
        turns: [turn],
      });
    } else {
      const chat = chats[idx];
      chats[idx] = {
        ...chat,
        title: chat.turns.length === 0 && turn.role === "user" ? titleFromTurn(turn) : chat.title,
        turns: [...chat.turns, turn].slice(-MAX_TURNS_PER_CHAT),
        updatedAt: now,
      };
    }

    writeStore(chats.slice(0, MAX_CHATS));
  }

  function renameAgentChat(id: string, title: string): void {
    const chats = readStore();
    const idx = chats.findIndex((c) => c.id === id);
    if (idx === -1) return;
    chats[idx] = { ...chats[idx], title: titleFromText(title) || chats[idx].title };
    writeStore(chats);
  }

  function deleteAgentChat(id: string): void {
    writeStore(readStore().filter((c) => c.id !== id));
  }

  /** Subscribe to any store mutation (also fires on cross-tab storage events). */
  function subscribeAgentChats(fn: () => void): () => void {
    window.addEventListener(CHANGE_EVENT, fn);
    window.addEventListener("storage", fn);
    return () => {
      window.removeEventListener(CHANGE_EVENT, fn);
      window.removeEventListener("storage", fn);
    };
  }

  function useAgentChatsVersion(): number {
    const [version, setVersion] = useState(0);
    useEffect(() => subscribeAgentChats(() => setVersion((v) => v + 1)), []);
    return version;
  }

  return {
    listAgentChats,
    getAgentChat,
    createAgentChat,
    appendAgentTurn,
    renameAgentChat,
    deleteAgentChat,
    subscribeAgentChats,
    useAgentChatsVersion,
  };
}
