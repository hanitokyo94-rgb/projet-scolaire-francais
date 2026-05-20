# Runbook: Bot Worker Crash Recovery

## Purpose
Safely restart all crashed Discord bot workers with zero data loss.

## Prerequisites
- Docker CLI or process manager (PM2) access
- Redis accessible (BullMQ job state is persisted there)

## Step-by-step Procedure

### 1. Detect
```bash
docker ps --filter "name=dorx-bot"
# Should show container as Exited or not present
# Check logs:
docker logs dorx-bot --tail 50
```

### 2. Check BullMQ jobs are safe
```bash
redis-cli llen bull:ai-generation:wait
redis-cli llen bull:transcript:wait
# Jobs should still be in queue — not lost
```

### 3. Verify no in-flight messages (idempotency)
All message processing uses idempotency keys. Even if a job was mid-processing,
reprocessing it will be a no-op thanks to the `idem:` Redis key check.

### 4. Restart the bot worker
```bash
docker start dorx-bot
# OR with docker-compose:
docker compose restart dorx-bot
```

### 5. Verify recovery
```bash
docker logs -f dorx-bot | grep "shard_ready"
# Should see shard ready events within 30s
# Check Grafana: discord_events_total should resume
```

### 6. Check for duplicate messages
```bash
redis-cli keys "idem:*" | head -20
# Verify the count is not growing faster than expected
```

## Rollback
- If the bot fails to reconnect, check `DISCORD_BOT_TOKEN` validity: `docs/runbooks/rotate-discord-token.md`
- If crash loop, check `server/workers/*.ts` logs for unhandled errors

## Escalation
- On-call if bot does not recover within 5 minutes
- Discord API status page: https://discordstatus.com
