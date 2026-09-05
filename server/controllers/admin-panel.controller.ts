import type { Request, Response } from "express";
import { adminPanelService } from "../services/admin-panel.service.js";
import { isGlobalAdmin } from "../middleware/require-admin.js";

/** Helper – extract caller's Discord ID from req.user safely */
function callerDiscordId(req: Request): string {
  const u = (req as any).user;
  return u?.discordId ?? u?.discord_id ?? "";
}

function callerUsername(req: Request): string | undefined {
  const u = (req as any).user;
  return u?.username ?? u?.globalName;
}

export class AdminPanelController {
  async getMe(req: Request, res: Response) {
    const u = (req as any).user;
    res.json({
      discordId: callerDiscordId(req),
      username: u?.username,
      globalName: u?.globalName,
      avatar: u?.avatar,
      isAdmin: isGlobalAdmin(callerDiscordId(req)),
    });
  }

  async getLogs(req: Request, res: Response) {
    try {
      const limit = Math.min(Number(req.query.limit) || 100, 500);
      const logs = await adminPanelService.getLogs(limit);
      res.json(logs);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch logs" });
    }
  }

  async getGuilds(req: Request, res: Response) {
    try {
      const guilds = await adminPanelService.getGuilds();
      res.json(guilds);
    } catch (err) {
      console.error("[Admin] Failed to construct admin guilds list:", err);
      res.status(500).json({ error: "Failed to construct guilds list" });
    }
  }

  async updateGuildPlan(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const { plan, durationDays } = req.body ?? {};
      const result = await adminPanelService.updateGuildPlan(
        guildId,
        plan,
        durationDays,
        callerDiscordId(req),
        callerUsername(req),
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      console.error("[Admin] Failed to update guild plan:", err);
      if (err.message === "plan is required") {
        res.status(400).json({ error: err.message });
      } else {
        res.status(500).json({ error: "Failed to update guild plan" });
      }
    }
  }

  async createCode(req: Request, res: Response) {
    try {
      const { plan, durationDays, price } = req.body ?? {};
      const result = await adminPanelService.createCode(
        plan,
        durationDays,
        price,
        callerDiscordId(req),
        callerUsername(req),
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      console.error("[Admin] Failed to create code:", err);
      if (err.message === "plan and durationDays are required") {
        res.status(400).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message || "Failed to create code" });
      }
    }
  }

  async getCodes(req: Request, res: Response) {
    try {
      const codes = await adminPanelService.getCodes();
      res.json(codes);
    } catch (err) {
      console.error("[Admin] Failed to list codes:", err);
      res.status(500).json({ error: "Failed to list codes" });
    }
  }

  async getUsers(req: Request, res: Response) {
    try {
      const users = await adminPanelService.getUsers();
      res.json(users);
    } catch (err) {
      console.error("[Admin] Failed to fetch users list:", err);
      res.status(500).json({ error: "Failed to fetch users list" });
    }
  }

  async getGuildConfig(req: Request, res: Response) {
    try {
      const cfg = await adminPanelService.getGuildConfig(req.params.guildId);
      res.json(cfg);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch guild config" });
    }
  }

  async updateGuildConfig(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const { config, botEnabled, adminNote } = req.body ?? {};
      const result = await adminPanelService.updateGuildConfig(
        guildId,
        config,
        botEnabled,
        adminNote,
        callerDiscordId(req),
        callerUsername(req),
        req.ip
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: "Failed to update guild config" });
    }
  }

  async getBans(req: Request, res: Response) {
    try {
      const bans = await adminPanelService.getBans();
      res.json(bans);
    } catch (err) {
      res.status(500).json({ error: "Failed to fetch bans" });
    }
  }

  async banUser(req: Request, res: Response) {
    try {
      const { discordId, reason, expiresAt } = req.body ?? {};
      const result = await adminPanelService.banUser(
        discordId,
        reason,
        expiresAt,
        callerDiscordId(req),
        callerUsername(req),
        req.ip,
        isGlobalAdmin
      );
      res.json(result);
    } catch (err: any) {
      if (err.message === "discordId is required" || err.message === "Cannot ban a global admin") {
        res.status(400).json({ error: err.message });
      } else {
        res.status(500).json({ error: "Failed to ban user" });
      }
    }
  }

  async unbanUser(req: Request, res: Response) {
    try {
      const { discordId } = req.params;
      const result = await adminPanelService.unbanUser(
        discordId,
        callerDiscordId(req),
        callerUsername(req),
        req.ip
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: "Failed to unban user" });
    }
  }

  async restartBot(req: Request, res: Response) {
    try {
      const result = await adminPanelService.restartBot(
        callerDiscordId(req),
        callerUsername(req),
        req.ip
      );
      res.json(result);
    } catch (err: any) {
      if (err.message === "Bot process not found") {
        res.status(503).json({ error: err.message });
      } else {
        res.status(500).json({ error: "Failed to restart bot" });
      }
    }
  }
}

export const adminPanelController = new AdminPanelController();
