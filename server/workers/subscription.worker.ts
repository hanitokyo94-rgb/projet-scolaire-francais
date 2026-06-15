import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { getRedis } from "../db/redis/client.js";
import { withLock, LockAcquireError } from "../../shared/redis/locks.js";
import { getLogger } from "../../shared/log/index.js";
import fs from "fs";
import path from "path";

const log = getLogger();
const SUBS_PATH = path.join(process.cwd(), "discord_bot", "data", "subs.json");
const SETTINGS_PATH = path.join(process.cwd(), "discord_bot", "data", "settings.json");
const LEADER_KEY = "leader:subscription-renewal";
const LEADER_TTL_MS = 60_000;

type SubEntry = {
  guildId: string;
  status: string;
  plan: string;
  expiresAt: string;
};
type SubsData = { subscriptions: SubEntry[] };

async function isLeader(): Promise<boolean> {
  const redis = getRedis();
  const instanceId = process.env.INSTANCE_ID ?? "default";
  const result = await redis.set(LEADER_KEY, instanceId, "PX", LEADER_TTL_MS, "NX");
  if (result) return true;
  const current = await redis.get(LEADER_KEY);
  return current === instanceId;
}

async function expireGuildSub(guildId: string): Promise<void> {
  if (!fs.existsSync(SUBS_PATH)) return;

  const subsData: SubsData = JSON.parse(fs.readFileSync(SUBS_PATH, "utf-8"));
  const sub = subsData.subscriptions.find(
    (s) => s.guildId === guildId && s.status === "active"
  );
  if (!sub) return;
  if (new Date(sub.expiresAt) > new Date()) return;

  sub.status = "expired";
  fs.writeFileSync(SUBS_PATH, JSON.stringify(subsData, null, 2));

  if (fs.existsSync(SETTINGS_PATH)) {
    const settings: Record<string, { plan?: string }> = JSON.parse(
      fs.readFileSync(SETTINGS_PATH, "utf-8")
    );
    if (settings[guildId]) {
      settings[guildId].plan = "free";
      fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2));
    }
  }
  log.info({ guildId }, "subscription_expired");
}

export const subscriptionRenewalWorker = new Worker(
  "cleanup",
  async (job) => {
    if (job.name !== "subscription-sweep") return;

    const leader = await isLeader();
    if (!leader) {
      log.debug("subscription_sweep_not_leader");
      return;
    }

    if (!fs.existsSync(SUBS_PATH)) return;
    const subsData: SubsData = JSON.parse(fs.readFileSync(SUBS_PATH, "utf-8"));
    const activeIds = [
      ...new Set(
        subsData.subscriptions
          .filter((s) => s.status === "active")
          .map((s) => s.guildId)
      ),
    ];

    for (const guildId of activeIds) {
      try {
        await withLock(`sub:${guildId}`, 60_000, async () => {
          await expireGuildSub(guildId);
        });
      } catch (err) {
        if (err instanceof LockAcquireError) {
          log.debug({ guildId }, "sub_sweep_lock_busy");
        } else {
          log.warn({ err, guildId }, "sub_sweep_error");
        }
      }
    }
  },
  { connection: getQueueRedis() }
);
