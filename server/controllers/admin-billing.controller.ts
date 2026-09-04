import { Request, Response } from "express";
import { AdminBillingService } from "../services/admin-billing.service.js";

export class AdminBillingController {
  // Plans
  static async getPlans(req: Request, res: Response) {
    try {
      const plans = await AdminBillingService.getPlans();
      res.json({ plans });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getPlan(req: Request, res: Response) {
    try {
      const plan = await AdminBillingService.getPlan(req.params.code);
      if (!plan) return res.status(404).json({ error: "plan_not_found" });
      res.json(plan);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async updatePlan(req: Request, res: Response) {
    try {
      const { code } = req.params;
      const updates = req.body;
      const updated = await AdminBillingService.updatePlan(code, updates);
      res.json({ success: true, plan: updated });
    } catch (error: any) {
      console.error("[Admin] Plan update error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  // Op Costs
  static async getOpCosts(req: Request, res: Response) {
    try {
      const costs = await AdminBillingService.getOpCosts();
      res.json({ costs });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async updateOpCost(req: Request, res: Response) {
    try {
      const { key } = req.params;
      const updates = req.body;
      const updated = await AdminBillingService.updateOpCost(key, updates);
      res.json({ success: true, cost: updated });
    } catch (error: any) {
      console.error("[Admin] OpCost update error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  // Model Tiers
  static async getModelTiers(req: Request, res: Response) {
    try {
      const tiers = await AdminBillingService.getModelTiers();
      res.json({ tiers });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async updateModelTier(req: Request, res: Response) {
    try {
      const { tier } = req.params;
      const updates = req.body;
      const updated = await AdminBillingService.updateModelTier(tier, updates);
      res.json({ success: true, tier: updated });
    } catch (error: any) {
      console.error("[Admin] ModelTier update error:", error);
      res.status(500).json({ error: error.message });
    }
  }

  // Top-Up Packages
  static async getTopupPackages(req: Request, res: Response) {
    try {
      const packages = await AdminBillingService.getTopupPackages();
      res.json({ packages });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createTopupPackage(req: Request, res: Response) {
    try {
      const pkg = await AdminBillingService.upsertTopupPackage(req.body);
      res.json({ package: pkg });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async deleteTopupPackage(req: Request, res: Response) {
    try {
      await AdminBillingService.deleteTopupPackage(req.params.id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // Discount Codes
  static async getDiscountCodes(req: Request, res: Response) {
    try {
      const codes = await AdminBillingService.getDiscountCodes();
      res.json({ codes });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getDiscountCode(req: Request, res: Response) {
    try {
      const code = await AdminBillingService.getDiscountCode(req.params.code);
      if (!code) return res.status(404).json({ error: "code_not_found" });
      res.json(code);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createDiscountCode(req: Request, res: Response) {
    try {
      await AdminBillingService.upsertDiscountCode(req.body);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async deleteDiscountCode(req: Request, res: Response) {
    try {
      await AdminBillingService.deleteDiscountCode(req.params.code);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async getDiscountCodeRedemptions(req: Request, res: Response) {
    try {
      const redemptions = await AdminBillingService.getDiscountCodeRedemptions(req.params.code);
      res.json({ redemptions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // Billing Config
  static async getBillingConfig(req: Request, res: Response) {
    try {
      const config = await AdminBillingService.getBillingConfig();
      res.json({ config });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async updateBillingConfig(req: Request, res: Response) {
    try {
      const { config } = req.body || {};
      const user = (req as any).user;
      if (!config || typeof config !== "object") {
        return res.status(400).json({ error: "missing_config" });
      }
      await AdminBillingService.updateBillingConfig(config, user?.username || user?.id);
      const updated = await AdminBillingService.getBillingConfig();
      res.json({ success: true, config: updated });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  // Refunds
  static async refund(req: Request, res: Response) {
    try {
      const { transactionId, guildId, amount, reason } = req.body || {};
      const admin = (req as any).user;

      if (!guildId || !amount || !transactionId) {
        return res.status(400).json({ error: "missing_fields" });
      }

      const refundAmount = Number(amount);
      if (refundAmount <= 0 || !Number.isFinite(refundAmount)) {
        return res.status(400).json({ error: "invalid_amount" });
      }

      const result = await AdminBillingService.refund(transactionId, guildId, refundAmount, reason, admin);
      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      console.error("[Refund] error:", error);
      // Determine if it was a 400 or 500 equivalent based on the message or custom error classes if present
      if (error.message.startsWith("Insufficient balance")) {
         res.status(400).json({ error: error.message });
      } else {
         res.status(500).json({ error: error.message });
      }
    }
  }

  // Adjust Credit
  static async adjustCredit(req: Request, res: Response) {
    try {
      const { guildId, amount, reason } = req.body || {};
      const admin = (req as any).user;

      if (!guildId || !amount) {
        return res.status(400).json({ error: "missing_fields" });
      }

      const adjustAmount = Number(amount);
      if (!Number.isFinite(adjustAmount) || adjustAmount === 0) {
        return res.status(400).json({ error: "invalid_amount" });
      }

      const result = await AdminBillingService.adjustCredit(guildId, adjustAmount, reason, admin);
      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      console.error("[AdminAdjust] error:", error);
      res.status(500).json({ error: error.message });
    }
  }
}
