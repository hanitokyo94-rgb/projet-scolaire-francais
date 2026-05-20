# Redis Keyspace Layout

## Purpose
Documents every Redis key pattern used by the Dorx application.

## Key Patterns

| Pattern | Purpose | TTL | Cardinality | Peak Memory |
|---|---|---|---|---|
| `lock:{resource}` | Distributed locks (withLock) | 30s | Low (~100 concurrent) | < 1 MB |
| `idem:{hash}` | Idempotency keys | 86400s (24h) | High (1 per Discord event) | ~50 MB |
| `cache:{entity}:{id}` | Entity cache (settings, perms) | 60–300s | High | ~100 MB |
| `rl:{prefix}:{ip}` | Rate limit counters | 60s | High (per IP) | ~10 MB |
| `bull:{queue}:*` | BullMQ job queues | Managed by BullMQ | Variable | ~50 MB |
| `session:{token}` | User sessions | 604800s (7d) | Medium | ~5 MB |
| `sub:{guildId}` | Subscription cache | 300s | Medium | ~2 MB |
| `balance:{userId}` | Balance cache | 60s | Medium | ~2 MB |

## Notes

### Hash Slots (for future Redis Cluster migration)
- All keys use a flat namespace — no `{}` hash tag forcing
- Single-key operations (GET/SET/DEL) are cluster-safe
- Multi-key operations (MGET, pipelines) will need review if Cluster is enabled
- BullMQ uses Lua scripts which are cluster-incompatible — would need separate Redis for queues

### Key Hygiene
- `KEYS` command is disabled in production (use `SCAN`)
- All non-BullMQ keys have explicit TTLs
- BullMQ configured with `removeOnComplete: { count: 100, age: 86400 }` to prevent unbounded growth

### Memory Estimation (typical deployment)
- Total estimated: ~220 MB baseline
- Recommended maxmemory: 512 MB (leaves headroom for spikes)
- Eviction policy: `allkeys-lru` (configured in docker-compose)
