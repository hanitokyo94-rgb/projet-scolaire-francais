import type { Request, Response } from "express";
import { adminAiService } from "../services/admin-ai.service.js";

function callerDiscordId(req: Request): string {
  const u = (req as any).user;
  return u?.discordId ?? u?.discord_id ?? "";
}

export class AdminAiController {
  // ── Models ───────────────────────────────────────────────────────────────

  async getAllModels(_req: Request, res: Response) {
    try {
      const models = await adminAiService.getAllModels();
      res.json(models);
    } catch (err) {
      console.error("[Admin AI] Failed to fetch models:", err);
      res.status(500).json({ error: "Failed to fetch models" });
    }
  }

  async createModel(req: Request, res: Response) {
    try {
      const model = await adminAiService.createModel(req.body ?? {});
      res.json(model);
    } catch (err: any) {
      console.error("[Admin AI] Failed to create model:", err);
      if (err.message === "modelId and displayName are required") {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to create model" });
    }
  }

  async updateModel(req: Request, res: Response) {
    try {
      const updated = await adminAiService.updateModel(req.params.id, req.body ?? {});
      res.json(updated);
    } catch (err: any) {
      console.error("[Admin AI] Failed to update model:", err);
      res.status(500).json({ error: err.message || "Failed to update model" });
    }
  }

  async deleteModel(req: Request, res: Response) {
    try {
      const result = await adminAiService.deleteModel(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to delete model:", err);
      if (err.message === "Model not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      if (err.message === "Cannot delete the primary model. Assign another model as primary first.") {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to delete model" });
    }
  }

  async setPrimaryModel(req: Request, res: Response) {
    try {
      const result = await adminAiService.setPrimaryModel(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to set primary model:", err);
      res.status(500).json({ error: err.message || "Failed to set primary model" });
    }
  }

  async toggleModel(req: Request, res: Response) {
    try {
      const result = await adminAiService.toggleModel(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to toggle model:", err);
      if (err.message === "Model not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      if (err.message === "Cannot disable the primary model.") {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to toggle model" });
    }
  }

  async testModel(req: Request, res: Response) {
    try {
      const result = await adminAiService.testModel(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to test model:", err);
      if (err.message === "Model not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      if (err.message === "Model has no AI Provider linked" || err.message === "AI Provider not found") {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to test model" });
    }
  }

  // ── Providers ────────────────────────────────────────────────────────────

  async getAllProviders(_req: Request, res: Response) {
    try {
      const providers = await adminAiService.getAllProviders();
      res.json(providers);
    } catch (err) {
      console.error("[Admin AI] Failed to fetch providers:", err);
      res.status(500).json({ error: "Failed to fetch providers" });
    }
  }

  async createProvider(req: Request, res: Response) {
    try {
      const provider = await adminAiService.createProvider(req.body ?? {});
      res.json(provider);
    } catch (err: any) {
      console.error("[Admin AI] Failed to create provider:", err);
      if (err.message === "name and baseUrl are required") {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to create provider" });
    }
  }

  async updateProvider(req: Request, res: Response) {
    try {
      const updated = await adminAiService.updateProvider(req.params.id, req.body ?? {});
      res.json(updated);
    } catch (err: any) {
      console.error("[Admin AI] Failed to update provider:", err);
      if (err.message === "Provider not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to update provider" });
    }
  }

  async deleteProvider(req: Request, res: Response) {
    try {
      const result = await adminAiService.deleteProvider(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to delete provider:", err);
      if (err.message.startsWith("Cannot delete provider")) {
        res.status(400).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to delete provider" });
    }
  }

  async saveProviderKey(req: Request, res: Response) {
    try {
      const result = await adminAiService.saveProviderKey(req.params.id, req.body ?? {});
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to save key:", err);
      if (err.message === "label and key are required") {
        res.status(400).json({ error: err.message });
        return;
      }
      if (err.message === "Provider not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to save key" });
    }
  }

  async deleteProviderKey(req: Request, res: Response) {
    try {
      const result = await adminAiService.deleteProviderKey(req.params.id, req.params.label);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to delete key:", err);
      if (err.message === "Provider not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to delete key" });
    }
  }

  async testProvider(req: Request, res: Response) {
    try {
      const result = await adminAiService.testProvider(req.params.id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin AI] Failed to test provider:", err);
      if (err.message === "Provider not found") {
        res.status(404).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: err.message || "Failed to test provider" });
    }
  }

  // ── Config ───────────────────────────────────────────────────────────────

  async getAllConfig(_req: Request, res: Response) {
    try {
      const config = await adminAiService.getAllConfig();
      res.json(config);
    } catch (err) {
      console.error("[Admin Config] Failed to fetch config:", err);
      res.status(500).json({ error: "Failed to fetch bot config" });
    }
  }

  async saveConfig(req: Request, res: Response) {
    try {
      const adminId = callerDiscordId(req);
      const result = await adminAiService.saveConfig(req.body ?? {}, adminId);
      res.json(result);
    } catch (err) {
      console.error("[Admin Config] Failed to save config:", err);
      res.status(500).json({ error: "Failed to save bot config" });
    }
  }
}

export const adminAiController = new AdminAiController();
