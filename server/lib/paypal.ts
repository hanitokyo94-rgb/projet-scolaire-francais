import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";

// PayPal Subscriptions (recurring billing) REST client.
// Uses the global fetch (Node 18+); no node-fetch import — see model-monitor.ts note.

// Prices mirror client/src/pages/subscriptions/constants.ts PLANS.
// Keep these two in sync (PRO=7/70, MAX=14/140).
const PLAN_PRICING = {
  pro: { name: "PRO", monthly: "7.00", yearly: "70.00" },
  max: { name: "MAX", monthly: "14.00", yearly: "140.00" },
} as const;

type TierKey = keyof typeof PLAN_PRICING;
type CycleKey = "monthly" | "yearly";
export type PlanKey = `${TierKey}_${CycleKey}`;

interface ProvisionedPlans {
  productId: string;
  plans: Record<string, string>; // planKey -> paypal plan_id
  env: string;
}

const isLive = () => (process.env.PAYPAL_ENV || "sandbox").toLowerCase() === "live";

export function getPaypalBase(): string {
  return isLive() ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
}

export function isPaypalConfigured(): boolean {
  return Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
}

export function planKeyFor(plan: string, yearly: boolean): PlanKey | null {
  const tier = (plan || "").toLowerCase();
  if (tier !== "pro" && tier !== "max") return null;
  return `${tier as TierKey}_${yearly ? "yearly" : "monthly"}`;
}

// ── OAuth2 access token (client-credentials), cached until ~60s before expiry ──
let tokenCache: { token: string; expiresAt: number } | null = null;

export async function getAccessToken(): Promise<string> {
  if (!isPaypalConfigured()) throw new Error("paypal_not_configured");
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt > now) return tokenCache.token;

  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  const res = await fetch(`${getPaypalBase()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`paypal_token_failed:${res.status}:${text.slice(0, 200)}`);
  }
  const json: any = await res.json();
  tokenCache = {
    token: json.access_token,
    expiresAt: now + Math.max(0, (json.expires_in ?? 3600) - 60) * 1000,
  };
  return tokenCache.token;
}

async function papi(path: string, init: RequestInit = {}): Promise<any> {
  const token = await getAccessToken();
  const res = await fetch(`${getPaypalBase()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    throw new Error(`paypal_api_error:${path}:${res.status}:${text.slice(0, 300)}`);
  }
  return json;
}

// ── Idempotent boot provisioning of Product + 4 Billing Plans ──────────────────
const PROVISION_NS = "paypal";
const PROVISION_KEY = "plans";

export async function getProvisionedPlans(): Promise<ProvisionedPlans | null> {
  return pgJsonDocuments.get(PROVISION_NS, PROVISION_KEY) as Promise<ProvisionedPlans | null>;
}

let provisioning: Promise<ProvisionedPlans | null> | null = null;

export async function ensurePaypalPlans(): Promise<ProvisionedPlans | null> {
  if (!isPaypalConfigured()) {
    console.warn("[PayPal] PAYPAL_CLIENT_ID/SECRET not set — skipping plan provisioning.");
    return null;
  }
  if (provisioning) return provisioning;
  provisioning = (async () => {
    try {
      const env = isLive() ? "live" : "sandbox";
      const existing = await getProvisionedPlans();
      // Reuse only if provisioned for the same environment (sandbox/live plan ids differ).
      if (existing && existing.env === env && existing.productId && Object.keys(existing.plans || {}).length >= 4) {
        return existing;
      }

      const productId = existing?.productId && existing.env === env
        ? existing.productId
        : (await papi("/v1/catalogs/products", {
            method: "POST",
            body: JSON.stringify({
              name: "Droxy Subscription",
              description: "Droxy bot premium subscription",
              type: "SERVICE",
              category: "SOFTWARE",
            }),
          })).id;

      const plans: Record<string, string> = { ...(existing?.plans || {}) };

      for (const tier of Object.keys(PLAN_PRICING) as TierKey[]) {
        for (const cycle of ["monthly", "yearly"] as CycleKey[]) {
          const key = `${tier}_${cycle}`;
          if (plans[key]) continue;
          const pricing = PLAN_PRICING[tier];
          const value = cycle === "yearly" ? pricing.yearly : pricing.monthly;
          const created = await papi("/v1/billing/plans", {
            method: "POST",
            body: JSON.stringify({
              product_id: productId,
              name: `${pricing.name} ${cycle === "yearly" ? "Yearly" : "Monthly"}`,
              status: "ACTIVE",
              billing_cycles: [
                {
                  frequency: {
                    interval_unit: cycle === "yearly" ? "YEAR" : "MONTH",
                    interval_count: 1,
                  },
                  tenure_type: "REGULAR",
                  sequence: 1,
                  total_cycles: 0, // 0 = infinite (auto-renew until cancelled)
                  pricing_scheme: {
                    fixed_price: { value, currency_code: "USD" },
                  },
                },
              ],
              payment_preferences: {
                auto_bill_outstanding: true,
                setup_fee_failure_action: "CANCEL",
                payment_failure_threshold: 3,
              },
            }),
          });
          plans[key] = created.id;
        }
      }

      const doc: ProvisionedPlans = { productId, plans, env };
      await pgJsonDocuments.save(PROVISION_NS, PROVISION_KEY, doc);
      console.info(`[PayPal] Provisioned ${Object.keys(plans).length} billing plans (${env}).`);
      return doc;
    } catch (e) {
      console.error("[PayPal] Plan provisioning failed:", e);
      return null;
    } finally {
      provisioning = null;
    }
  })();
  return provisioning;
}

// ── Server-side subscription verification ──────────────────────────────────────
export async function getSubscription(subscriptionId: string): Promise<any> {
  return papi(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, { method: "GET" });
}

// Cancel a PayPal subscription (stops future auto-renew billing). Returns 204 on
// success. A 404 or an already-cancelled subscription is treated as success.
export async function cancelPaypalSubscription(subscriptionId: string, reason: string): Promise<boolean> {
  try {
    await papi(`/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason: reason.slice(0, 127) }),
    });
    return true;
  } catch (e) {
    const msg = String((e as Error)?.message || "");
    // Already cancelled / not found — nothing more to do on PayPal's side.
    if (msg.includes(":404:") || msg.includes(":422:")) return true;
    console.error("[PayPal] cancel subscription error:", e);
    return false;
  }
}

// ── Webhook signature verification ─────────────────────────────────────────────
export async function verifyWebhookSignature(headers: Record<string, any>, rawBody: Buffer | string): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID;
  if (!webhookId) {
    console.error("[PayPal] PAYPAL_WEBHOOK_ID not set — rejecting webhook.");
    return false;
  }
  const h = (name: string) => headers[name] || headers[name.toLowerCase()];
  let event: unknown;
  try {
    event = JSON.parse(rawBody.toString());
  } catch {
    return false;
  }
  try {
    const result = await papi("/v1/notifications/verify-webhook-signature", {
      method: "POST",
      body: JSON.stringify({
        auth_algo: h("paypal-auth-algo"),
        cert_url: h("paypal-cert-url"),
        transmission_id: h("paypal-transmission-id"),
        transmission_sig: h("paypal-transmission-sig"),
        transmission_time: h("paypal-transmission-time"),
        webhook_id: webhookId,
        webhook_event: event,
      }),
    });
    return result.verification_status === "SUCCESS";
  } catch (e) {
    console.error("[PayPal] Webhook verification error:", e);
    return false;
  }
}
