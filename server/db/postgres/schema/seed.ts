import { getDb } from "../client.js";
import { plans } from "./subscriptions.js";

export async function seedPlans(): Promise<void> {
  const db = getDb();
  const existing = await db.select().from(plans);
  if (existing.length > 0) return;

  await db.insert(plans).values([
    {
      code: "free",
      name: "Free",
      monthlyPrice: "0",
      yearlyPrice: "0",
      features: { aiCalls: 30, imageGen: 0, voice: false },
    },
    {
      code: "pro",
      name: "Pro",
      monthlyPrice: "9.99",
      yearlyPrice: "99.99",
      features: { aiCalls: 100, imageGen: 50, voice: true },
    },
    {
      code: "max",
      name: "Max",
      monthlyPrice: "19.99",
      yearlyPrice: "199.99",
      features: { aiCalls: -1, imageGen: 200, voice: true },
    },
  ] as any);
}
