import type { Request, Response } from "express";
import { BillingService } from "../services/billing.service.js";
import { auditGuildAction } from "../lib/audit.js";
import { userHasGuildAdminAccess } from "../routes/helpers.js";

export class BillingController {
  static async validateDiscount(req: Request, res: Response) {
    try {
      const { code, scope, amount, guildId } = req.body || {};
      const user = (req as any).user;

      if (!code || !scope || !amount) {
        return res.status(400).json({ error: "missing_fields" });
      }

      if (!["subscription", "topup"].includes(scope)) {
        return res.status(400).json({ error: "invalid_scope" });
      }

      const numAmount = Number(amount);
      if (numAmount <= 0 || !Number.isFinite(numAmount)) {
        return res.status(400).json({ error: "invalid_amount" });
      }

      const result = await BillingService.validateDiscount(code, scope, numAmount, user.id, guildId);
      res.json(result);
    } catch (error: any) {
      console.error("[Billing] discount validate error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  static async redeemCredit(req: Request, res: Response) {
    try {
      const { guildId, code } = req.body || {};
      const user = (req as any).user;

      if (!guildId || !code) {
        return res.status(400).json({ error: "missing_fields" });
      }

      const result = await BillingService.redeemCredit(code, user.id, guildId);
      if (!result.valid) {
        return res.status(400).json({ error: "invalid_code", reason: result.reason });
      }

      await auditGuildAction(req, guildId, "Credit code redeemed", { code, creditAmount: result.creditAmount });

      console.log(`[Billing] Credit code ${code} redeemed: +${result.creditAmount} to guild ${guildId} (balance=${result.balance})`);

      res.json({
        success: true,
        credited: result.creditAmount,
        balance: result.balance,
        code,
      });
    } catch (error: any) {
      console.error("[Billing] redeem credit error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  static async getBalance(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const bal = await BillingService.getBalance(guildId);
      res.json(bal);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getCreditHistory(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;
      const txns = await BillingService.getCreditHistory(guildId, limit);
      res.json({ transactions: txns });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getActivity(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const limit = req.query.limit ? Number(req.query.limit) : undefined;
      const txns = await BillingService.getActivity(guildId, limit);
      res.json({ activity: txns });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getUsageLogs(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const limit = req.query.limit ? Number(req.query.limit) : 100;
      const usage = await BillingService.getUsageLogs(guildId, limit);
      res.json({ usage });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getAnalytics(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const days = req.query.days ? Number(req.query.days) : 30;
      const data = await BillingService.getAnalytics(guildId, days);
      res.json(data);
    } catch (error: any) {
      console.error("[Billing] analytics error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  static async exportTransactions(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const txns = await BillingService.getTransactionsForExport(guildId);

      const csv = [
        "Date,Type,Amount,Balance After,Description,Reference",
        ...txns.map((item: any) => {
          const date = new Date(item.createdAt).toISOString();
          const type = item.type || "";
          const amount = item.amount || "0";
          const balance = item.balanceAfter || "0";
          const desc = (item.description || "").replace(/,/g, ";");
          const ref = (item.reference || "").replace(/,/g, ";");
          return `${date},${type},${amount},${balance},"${desc}","${ref}"`;
        }),
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="transactions-${guildId}-${Date.now()}.csv"`);
      res.send(csv);
    } catch (error: any) {
      console.error("[Billing] CSV export error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  static async exportUsage(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const usage = await BillingService.getUsageForExport(guildId);

      const csv = [
        "Timestamp,User ID,Type,Model,Input Tokens,Output Tokens,Cost (USD),Balance Before,Balance After,Duration (ms),Success",
        ...usage.map((u: any) => {
          const ts = new Date(u.timestamp).toISOString();
          const userId = u.userId || "";
          const type = u.type || "";
          const model = (u.model || "").replace(/,/g, ";");
          const inputTokens = u.inputTokens || 0;
          const outputTokens = u.outputTokens || 0;
          const cost = ((u.costMicroCredits || 0) / 1e6).toFixed(6);
          const balBefore = u.balanceBefore != null ? Number(u.balanceBefore).toFixed(6) : "";
          const balAfter = u.balanceAfter != null ? Number(u.balanceAfter).toFixed(6) : "";
          const duration = u.durationMs || 0;
          const success = u.success ? "true" : "false";
          return `${ts},${userId},${type},"${model}",${inputTokens},${outputTokens},${cost},${balBefore},${balAfter},${duration},${success}`;
        }),
      ].join("\n");

      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", `attachment; filename="usage-${guildId}-${Date.now()}.csv"`);
      res.send(csv);
    } catch (error: any) {
      console.error("[Billing] CSV export error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  static async getPlans(req: Request, res: Response) {
    try {
      const plans = await BillingService.getPlans();
      res.json({ plans });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getModelTiers(req: Request, res: Response) {
    try {
      const tiers = await BillingService.getModelTiers();
      // SECURITY: Sanitize for public / user dashboard — do NOT expose model IDs!
      const sanitized = (tiers || []).map((t) => ({
        tier: t.tier,
        label: t.label || t.tier,
        multiplier: t.multiplier,
        sortOrder: t.sortOrder,
      }));
      res.json({ tiers: sanitized });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getTransferStatus(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const status = await BillingService.getTransferStatus(guildId);
      res.json(status);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async transferData(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const { toGuildId } = req.body;
      const user = (req as any).user;
      const userId = user?.id || user?.discordId || "unknown";

      // SECURITY: only the SOURCE guild was access-checked; toGuildId came from
      // the request body unchecked, so a delegated manager could drain a
      // guild's paid balance into a guild they own. Require strict Discord
      // administrator access on the destination too.
      if (!toGuildId || typeof toGuildId !== "string") {
        return res.status(400).json({ error: "missing_fields", message: "toGuildId is required" });
      }
      if (toGuildId !== guildId && !(await userHasGuildAdminAccess(req, toGuildId))) {
        return res.status(403).json({
          error: "DESTINATION_FORBIDDEN",
          message: "You need Discord administrator access on the destination server.",
        });
      }

      const result = await BillingService.transferData(guildId, toGuildId, userId);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async deleteGuildData(req: Request, res: Response) {
    try {
      const { guildId } = req.params;
      const result = await BillingService.deleteGuildData(guildId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }
}
