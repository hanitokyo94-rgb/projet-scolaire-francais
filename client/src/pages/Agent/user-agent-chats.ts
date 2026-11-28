// user-agent-chats.ts — Local conversation store for the hidden User Agent.
//
// The User Agent console (/agent) is the admin agent's engine opened to one
// allowlisted user (server: routes/user-agent.routes.ts, sidebar: the
// "AGENT" category rendered only for that Discord ID). Conversations persist
// in localStorage under their OWN key so they never mix with the Admin
// Agent's "AGENT ADMIN" list, and the sidebar can list them by name the
// same way.

import { createAgentChatStore } from "../AdminPanel/agent-chat-store";

const userAgentChats = createAgentChatStore({
  storageKey: "drox.user-agent-chats.v1",
  changeEvent: "drox:user-agent-chats-changed",
});

export type {
  AgentStep,
  AgentCandidateItem,
  AgentChange,
  AgentTurn,
  AgentChat,
} from "../AdminPanel/agent-chat-store";

/** Newest first — the order rendered in the sidebar. */
export const listUserAgentChats = userAgentChats.listAgentChats;
export const getUserAgentChat = userAgentChats.getAgentChat;
export const createUserAgentChat = userAgentChats.createAgentChat;
export const appendUserAgentTurn = userAgentChats.appendAgentTurn;
export const renameUserAgentChat = userAgentChats.renameAgentChat;
export const deleteUserAgentChat = userAgentChats.deleteAgentChat;
/** Subscribe to any store mutation (also fires on cross-tab storage events). */
export const subscribeUserAgentChats = userAgentChats.subscribeAgentChats;
/**
 * Re-renders the calling component whenever the conversation store changes.
 * Used by the sidebar (so new chats appear instantly) and by the chat page
 * (so appended turns render from the single source of truth).
 */
export const useUserAgentChatsVersion = userAgentChats.useAgentChatsVersion;

// ── Allowlist (mirror of the server gate in routes/user-agent.routes.ts) ──
// The server is the source of truth (403 for anyone else); this mirror only
// drives the client-side hidden state + the locked empty state when someone
// types /agent directly.
export const USER_AGENT_DISCORD_IDS: readonly string[] = (
  // 1268500000000000001 = the deterministic demo identity (OAUTH_MOCK preview
  // user, server/lib/auth.ts getMockDiscordUser) — allowed so the demo login
  // can open /agent without touching the production allowlist.
  (import.meta as any).env?.VITE_USER_AGENT_DISCORD_IDS ??
    "1170686818224705607,1268500000000000001"
)
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function isUserAgentAllowed(discordId?: string | null): boolean {
  return !!discordId && USER_AGENT_DISCORD_IDS.includes(discordId);
}
