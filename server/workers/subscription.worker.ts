import { Worker } from "bullmq";
import { getQueueRedis } from "../db/redis/queue-client.js";
import { getRedis } from "../db/redis/client.js";
import { withLock, LockAcquireError } from "../../shared/redis/locks.js";
import { getLogger } from "../../shared/log/index.js";
import { repos } from "../../shared/repos/registry.js";

const log = getLogger();
const LEADER_KEY = "leader:subscription-renewal";
const LEADER_TTL_MS = 60_000;

async function isLeader(): Promise<boolean> {
  const redis = getRedis();
  const instanceId = process.env.INSTANCE_ID ?? "default";
  const result = await redis.set(LEADER_KEY, instanceId, "PX", LEADER_TTL_MS, "NX");
  if (result) return true;
  const current = await redis.get(LEADER_KEY);
  return current === instanceId;
}

async function expireGuildSub(guildId: string): Promise<void> {
  const sub = await repos.subscriptionRepo.getByGuildId(guildId) as any;
  if (!sub || sub.status !== "active") return;
  if (new Date(sub.expiresAt) > new Date()) return;

  sub.status = "expired";
  await repos.subscriptionRepo.save(sub);

  try {
    const settings = await repos.guildSettingsRepo.getByGuildId(guildId) as any || {};
    settings.plan = "free";
    await repos.guildSettingsRepo.save(guildId, settings);
  } catch (err: any) {
    log.error({ err, guildId }, "failed_to_downgrade_settings_on_expire");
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

    const res = await repos.subscriptionRepo.getAll();
    const subscriptions = Array.isArray(res) ? res : (res?.subscriptions || []) as any[];
    const activeIds = [
      ...new Set(
        subscriptions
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
