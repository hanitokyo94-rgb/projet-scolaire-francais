# Runbook: BullMQ Queue Backlog (> 10K jobs)

## Purpose
Drain an oversized BullMQ queue and restore normal processing.

## Prerequisites
- Redis CLI access
- BullMQ Bull-Board UI access (admin): http://localhost:1096/admin/queues

## Step-by-step Procedure

### 1. Detect
- Grafana alert: `QueueBacklog` fires when `bullmq_jobs_waiting > 10000` for 15m
- Check current depths:
```bash
redis-cli llen bull:ai-generation:wait
redis-cli llen bull:transcript:wait
redis-cli llen bull:image:wait
```

### 2. Identify root cause
- Worker crashed? → See `bot-crash.md`
- AI provider slow? → See `ai-provider-down.md`
- Memory pressure? Check `node --max-old-space-size`

### 3. Pause the queue
```bash
# Via Bull-Board UI or directly:
redis-cli set bull:ai-generation:paused 1
```

### 4. Drain stale jobs (older than 1 hour)
```bash
# Count jobs
redis-cli llen bull:ai-generation:wait

# Remove jobs by draining — WARNING: this discards unprocessed jobs
# Only do this if jobs are retryable/recreatable
redis-cli del bull:ai-generation:wait
```

### 5. Scale workers
```bash
# Temporarily increase worker concurrency:
BULLMQ_AI_CONCURRENCY=10 docker compose restart dorx-bot
```

### 6. Resume the queue
```bash
redis-cli del bull:ai-generation:paused
```

### 7. Verify drain
```bash
watch -n5 "redis-cli llen bull:ai-generation:wait"
# Should decrease steadily
```

## Rollback
If draining caused data loss, restore from the most recent backup.

## Escalation
- On-call if queue does not drain within 30 minutes after scaling
