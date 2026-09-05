export interface StepEvent {
  fn: string;
  label: string;
  status: "pending" | "running" | "done" | "error";
  error?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  steps: StepEvent[];
  error?: string;
  checkpointId?: string;
  checkpointAt?: string;
}

export interface ChatSession {
  id: string;
  title: string;
  guildId: string | null;
  guildName: string;
  createdAt: number;
  updatedAt: number;
  totalMessages?: number;
  messages: Message[];
}

import { StreamEvent } from "./chat-types";

export interface StreamEvent {
  type: "thinking" | "step" | "tool_result" | "token" | "summary" | "round_done" | "error" | "done" | "question_flow" | "checkpoint";
  content?: string;
  fn?: string;
  round?: number;
  toolCount?: number;
  success?: boolean;
  error?: string;
  data?: any;
  checkpointId?: string;
  timestamp?: string;
  messageCount?: number;
}
