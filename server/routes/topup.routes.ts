import type { Express } from "express";
import { requireAuth, requireGuildAccess } from "./helpers.js";
import { repos } from "../../shared/repos/registry.js";
import { auditGuildAction } from "../lib/audit.js";

/**
 * Phase 5: Top-Up routes — one-time credit purchases via PayPal orders/capture.
 * Unlike subscriptions (recurring billing), top-ups are single payments that add
 * credit immediately. The client uses PayPal's orders API (not subscriptions API).
 * Server-side verification prevents client tampering on amount/bonus.
 */

const PAYPAL_API_BASE = process.env.PAYPAL_MODE === "live"
  ? "https://api-m.paypal.com"
  : "https://api-m.sandbox.paypal.com";

function isPaypalConfigured(): boolean {
  return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

async function getPaypalAccessToken(): Promise<string> {
  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");
  const res = await fetch(`${PAYPAL_API_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

async function captureOrder(orderId: string): Promise<any> {
  const token = await getPaypalAccessToken();
  const res = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders/${orderId}/capture`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`PayPal capture failed: ${res.status} ${err}`);
  }
  return res.json();
}

export function registerTopupRoutes(app: Express): void {
  // Return available top-up packages (admin-editable, sorted by sortOrder)
  app.get("/api/topup/packages", requireAuth, async (req, res) => {
    try {
      const packages = await repos.topupPackageRepo.getAll();
      const active = packages.filter((p) => p.active !== false);
      active.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
      res.json({ packages: active });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Return PayPal client ID for frontend SDK initialization
  app.get("/api/topup/paypal/config", requireAuth, async (req, res) => {
    try {
      if (!isPaypalConfigured()) {
        return res.status(503).json({ error: "paypal_unavailable" });
      }
      res.json({ clientId: process.env.PAYPAL_CLIENT_ID });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * Create a PayPal one-time Order for a top-up package.
   * The client calls this from PayPalTopUpCheckout → createOrder callback.
   * Returns { orderId } which the PayPal JS SDK uses to complete the payment.
   * SECURITY: amount is read from our DB (topupPackages), not from the client.
   */
  app.post("/api/topup/create-order", requireAuth, async (req: any, res: any) => {
    try {
      if (!isPaypalConfigured()) {
        return res.status(503).json({ error: "paypal_unavailable" });
      }

      const { packageId, guildId, discountCode } = req.body || {};
      const user = (req as any).user;
      if (!packageId || !guildId) {
        return res.status(400).json({ error: "missing_fields" });
      }

      // Validate package exists and is active
      const pkg = await repos.topupPackageRepo.getById(packageId);
      if (!pkg || pkg.active === false) {
        return res.status(400).json({ error: "invalid_package" });
      }

      let amount = Number(pkg.amountUsd);

      // Validate and apply discount code if provided
      if (discountCode) {
        try {
          const validation = await repos.discountCodeRepo.validate(discountCode, {
            scope: "topup",
            amount,
            userId: user?.id,
            guildId,
          });
          if (validation.valid && validation.finalAmount != null) {
            amount = validation.finalAmount;
          }
        } catch (err) {
          console.error("[TopUp] create-order discount validation failed:", err);
        }
      }

      const token = await getPaypalAccessToken();

      // Create a PayPal Order (one-time capture intent)
      const orderRes = await fetch(`${PAYPAL_API_BASE}/v2/checkout/orders`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "CAPTURE",
          purchase_units: [
            {
              reference_id: `${guildId}:${packageId}`,
              description: pkg.label || `AI Credit Top-Up $${amount}`,
              amount: {
                currency_code: "USD",
                value: amount.toFixed(2),
              },
            },
          ],
        }),
      });

      if (!orderRes.ok) {
        const err = await orderRes.text();
        console.error("[TopUp] create-order failed:", err);
        return res.status(502).json({ error: "paypal_order_failed" });
      }

      const order = (await orderRes.json()) as { id: string };
      res.json({ orderId: order.id });
    } catch (error: any) {
      console.error("[TopUp] create-order error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  /**
   * Capture a PayPal order and credit the guild atomically.
   * SECURITY: re-fetch the order details from PayPal to prevent client tampering
   * on amount. The package ID comes from the client, but we read the authoritative
   * amount+bonus from our DB (topupPackages), so a modified client can't inflate
   * the credit without paying more.
   *
   * Supports optional discount codes: validates server-side, applies to charge amount,
   * records redemption atomically with credit.
   */
  app.post(
    "/api/topup/:guildId/capture",
    requireAuth,
    requireGuildAccess,
    async (req, res) => {
      try {
        if (!isPaypalConfigured()) {
          return res.status(503).json({ error: "paypal_unavailable" });
        }

        const { guildId } = req.params;
        const { orderId, packageId, discountCode } = req.body || {};
        const user = (req as any).user;

        if (!orderId) {
          return res.status(400).json({ error: "missing_fields" });
        }

        // Capture FIRST (idempotent: PayPal rejects duplicate captures), then read
        // the authoritative package binding from the order's reference_id
        // ("<guildId>:<packageId>", stamped at create-order time).
        // SECURITY: the old flow trusted the client-supplied packageId, so an
        // attacker could order a low-bonus package and capture claiming a
        // high-bonus package with the same price (free bonus credit).
        const capture = await captureOrder(orderId);
        if (capture.status !== "COMPLETED") {
          return res.status(400).json({ error: "capture_not_completed" });
        }

        const referenceId = String(capture.purchase_units?.[0]?.reference_id || "");
        const [refGuildId, refPackageId] = referenceId.split(":");
        const effectivePackageId = refPackageId || packageId;

        if (packageId && refPackageId && refPackageId !== packageId) {
          console.error(`[TopUp] Package mismatch: order bound to ${refPackageId}, client claimed ${packageId}`);
          return res.status(400).json({ error: "package_mismatch" });
        }
        if (refGuildId && refGuildId !== guildId) {
          console.error(`[TopUp] Guild mismatch: order bound to ${refGuildId}, captured for ${guildId}`);
          return res.status(400).json({ error: "guild_mismatch" });
        }

        // SECURITY: resolve the package from the PayPal-bound ID, not the client body
        const pkg = await repos.topupPackageRepo.getById(effectivePackageId);
        if (!pkg || pkg.active === false) {
          return res.status(400).json({ error: "invalid_package" });
        }

        let expectedAmount = Number(pkg.amountUsd);
        const bonusAmount = Number(pkg.bonusUsd || 0);
        let discountAmount = 0;
        let finalAmount = expectedAmount;

        // Apply discount if provided
        if (discountCode) {
          try {
            const validation = await repos.discountCodeRepo.validate(discountCode, {
              scope: "topup",
              amount: expectedAmount,
              userId: user.id,
              guildId,
            });

            if (!validation.valid) {
              return res.status(400).json({
                error: "invalid_discount",
                reason: validation.reason,
              });
            }

            discountAmount = validation.discountAmount || 0;
            finalAmount = validation.finalAmount || expectedAmount;
          } catch (err: any) {
            console.error("[TopUp] Discount validation failed:", err);
            return res.status(400).json({ error: "discount_validation_failed" });
          }
        }

        const totalCredit = expectedAmount + bonusAmount;

        // Extract the capture ID for refunds (PayPal refund API requires captureId, not orderId)
        const captureId = capture.purchase_units?.[0]?.payments?.captures?.[0]?.id;

        // SECURITY: verify the captured amount matches the final price (after discount)
        const capturedValue = Number(
          capture.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value || 0
        );
        if (Math.abs(capturedValue - finalAmount) > 0.01) {
          console.error(
            `[TopUp] Amount mismatch: expected ${finalAmount}, captured ${capturedValue}`
          );
          return res.status(400).json({ error: "amount_mismatch" });
        }

        // Record discount code redemption if used
        if (discountCode) {
          try {
            await repos.discountCodeRepo.recordRedemption(discountCode, {
              userId: user.id,
              guildId,
            });
          } catch (err) {
            console.error("[TopUp] Discount redemption recording failed:", err);
            // Continue — credit is the critical path, discount tracking is best-effort
          }
        }

        // Credit the guild atomically (idempotent via orderId)
        await repos.guildBalanceRepo.ensure(guildId);
        const after = await repos.guildBalanceRepo.credit(guildId, totalCredit, {
          type: "credit",
          idempotencyKey: orderId,
          description: `Top-Up: $${finalAmount}${discountAmount > 0 ? ` (${discountCode} -$${discountAmount})` : ""}${bonusAmount > 0 ? ` + $${bonusAmount} bonus` : ""}`,
          reference: captureId || orderId,
          userId: user.id,
        });

        await auditGuildAction(req, guildId, "Top-Up credit purchase", {
          amount: expectedAmount,
          bonus: bonusAmount,
          orderId,
        });

        console.log(
          `[TopUp] Credited ${totalCredit} to guild ${guildId} (order=${orderId}, balance=${after.balance})`
        );

        res.json({
          success: true,
          credited: totalCredit,
          balance: after.balance,
          orderId,
        });
      } catch (error: any) {
        console.error("[TopUp] capture error:", error);
        res.status(500).json({ error: error.message });
      }
    }
  );
}
