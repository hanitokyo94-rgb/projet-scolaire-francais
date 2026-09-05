import type { Express } from "express";
import { rateLimiter } from "../middleware/rate-limiter.js";
import { aiAgentController } from "../controllers/ai-agent.controller.js";

import { requireAuth } from "./helpers.js";

const agentLimiter = rateLimiter({ windowMs: 60_000, maxRequests: 20, keyPrefix: "ai-agent" });

export function registerAiAgentRoutes(app: Express) {
  app.get("/api/ai/conversations", requireAuth, aiAgentController.getConversations.bind(aiAgentController));
  app.get("/api/ai/conversations/:id", requireAuth, aiAgentController.getConversation.bind(aiAgentController));
  app.post("/api/ai/conversations", requireAuth, aiAgentController.createConversation.bind(aiAgentController));
  app.delete("/api/ai/conversations/:id", requireAuth, aiAgentController.deleteConversation.bind(aiAgentController));
  
  app.post("/api/ai/agent", requireAuth, agentLimiter, aiAgentController.handleAgentRequest.bind(aiAgentController));

  app.get("/api/ai/models", requireAuth, aiAgentController.getModels.bind(aiAgentController));

  app.get("/api/ai/checkpoints/:id", requireAuth, aiAgentController.listCheckpoints.bind(aiAgentController));
  app.post("/api/ai/checkpoints/:id/:checkpointId/restore", requireAuth, aiAgentController.restoreCheckpoint.bind(aiAgentController));
}
