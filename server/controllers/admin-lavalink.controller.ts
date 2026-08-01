import type { Request, Response } from "express";
import { AdminLavalinkService } from "../services/admin-lavalink.service.js";

export class AdminLavalinkController {
  static async getAllNodes(_req: Request, res: Response) {
    try {
      const nodes = await AdminLavalinkService.getAllNodes();
      res.json(nodes);
    } catch (err) {
      console.error("[Admin Lavalink] Failed to fetch nodes:", err);
      res.status(500).json({ error: "Failed to fetch Lavalink nodes" });
    }
  }

  static async createNode(req: Request, res: Response) {
    try {
      const node = await AdminLavalinkService.createNode(req.body ?? {});
      res.json(node);
    } catch (err: any) {
      console.error("[Admin Lavalink] Failed to create node:", err);
      if (err.message === "name, host and password are required") {
        return res.status(400).json({ error: err.message });
      }
      res.status(500).json({ error: err.message || "Failed to create node" });
    }
  }

  static async deleteNode(req: Request, res: Response) {
    try {
      const { id } = req.params;
      await AdminLavalinkService.deleteNode(id);
      res.json({ success: true });
    } catch (err: any) {
      console.error("[Admin Lavalink] Failed to delete node:", err);
      res.status(500).json({ error: err.message || "Failed to delete node" });
    }
  }

  static async pingNode(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const result = await AdminLavalinkService.pingNode(id);
      res.json(result);
    } catch (err: any) {
      console.error("[Admin Lavalink] Failed to ping node:", err);
      if (err.message === "Node not found") {
        return res.status(404).json({ error: err.message });
      }
      res.status(500).json({ error: err.message || "Failed to ping node" });
    }
  }

  static async reloadNodes(_req: Request, res: Response) {
    try {
      AdminLavalinkService.reloadNodes();
      res.json({ success: true, message: "Reload signal sent to bot process" });
    } catch (err: any) {
      console.error("[Admin Lavalink] Failed to reload nodes:", err);
      if (err.message === "Discord bot process is not running") {
        return res.status(503).json({ error: err.message });
      }
      res.status(500).json({ error: err.message || "Failed to send reload signal" });
    }
  }
}
