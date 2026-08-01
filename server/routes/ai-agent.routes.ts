import type { Express } from "express";
import { rateLimiter } from "../middleware/rate-limiter.js";
import { aiAgentController } from "../controllers/ai-agent.controller.js";

const agentLimiter = rateLimiter({ windowMs: 60_000, maxRequests: 20, keyPrefix: "ai-agent" });

export function registerAiAgentRoutes(app: Express) {
  app.get("/api/ai/conversations", aiAgentController.getConversations.bind(aiAgentController));
  app.get("/api/ai/conversations/:id", aiAgentController.getConversation.bind(aiAgentController));
  app.post("/api/ai/conversations", aiAgentController.createConversation.bind(aiAgentController));
  app.delete("/api/ai/conversations/:id", aiAgentController.deleteConversation.bind(aiAgentController));
  
  app.post("/api/ai/agent", agentLimiter, aiAgentController.handleAgentRequest.bind(aiAgentController));
  
  app.get("/api/ai/models", aiAgentController.getModels.bind(aiAgentController));
}
