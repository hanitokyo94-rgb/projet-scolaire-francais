// agent-chats.ts — Local conversation store for the Admin Agent chat.
//
// The Admin Agent console (/admin?tab=agent) persists its conversations in
// localStorage so the sidebar can list them by name under the dedicated
// "AGENT ADMIN" category (see sidebar/navData.tsx).
//
// Implementation lives in agent-chat-store.ts (shared with the hidden User
// Agent store, which uses its own storage key so the two agents never mix
// conversations). This file instantiates the ADMIN store and re-exports it
// under the same names the codebase has always imported.

import { createAgentChatStore } from "./agent-chat-store";

const adminAgentChats = createAgentChatStore({
  storageKey: "drox.admin-agent-chats.v1",
  changeEvent: "drox:agent-chats-changed",
});

export type {
  AgentStep,
  AgentCandidateItem,
  AgentChange,
  AgentTurn,
  AgentChat,
} from "./agent-chat-store";

/** Newest first — the order rendered in the sidebar. */
export const listAgentChats = adminAgentChats.listAgentChats;
export const getAgentChat = adminAgentChats.getAgentChat;
export const createAgentChat = adminAgentChats.createAgentChat;
export const appendAgentTurn = adminAgentChats.appendAgentTurn;
export const renameAgentChat = adminAgentChats.renameAgentChat;
export const deleteAgentChat = adminAgentChats.deleteAgentChat;
/** Subscribe to any store mutation (also fires on cross-tab storage events). */
export const subscribeAgentChats = adminAgentChats.subscribeAgentChats;
/**
 * Re-renders the calling component whenever the conversation store changes.
 * Used by the sidebar (so new chats appear instantly) and by the chat page
 * (so appended turns render from the single source of truth).
 */
export const useAgentChatsVersion = adminAgentChats.useAgentChatsVersion;
