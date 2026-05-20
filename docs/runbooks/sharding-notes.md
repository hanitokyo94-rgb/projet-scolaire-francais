# Sharding Readiness Notes

## Purpose
Documents sharding strategy and audit of current query patterns. Sharding is NOT yet enabled.

## PostgreSQL Partitioning

### Transactions (pg_partman range by created_at)
```sql
-- Convert to partitioned table (one-time migration)
CREATE TABLE transactions_new (LIKE transactions INCLUDING ALL)
  PARTITION BY RANGE (created_at);

-- Create 3 months of partitions
CREATE TABLE transactions_2026_05 PARTITION OF transactions_new
  FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE transactions_2026_06 PARTITION OF transactions_new
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE transactions_2026_07 PARTITION OF transactions_new
  FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
```

### Partition key audit
| Table | Future partition key | All WHERE clauses include it? |
|---|---|---|
| levels | guild_id | ✅ Yes |
| tickets | guild_id | ✅ Yes |
| transactions | user_id + created_at | ✅ Yes |
| audit_logs | guild_id (Mongo) | ✅ Yes |
| subscriptions | guild_id | ✅ Yes |

### Cross-shard queries (to avoid)
- `SELECT COUNT(*) FROM transactions` (no filter) — analytics only, OK to run on replica
- `SELECT * FROM subscriptions WHERE status = 'active'` — sweep query, needs partial index, not cross-shard

## MongoDB Sharding Strategy

### ai_conversations: `{ guildId: "hashed" }`
- Estimated cardinality: > 1000 unique guildId values ✅
- No single guild should exceed 20% of documents (hotspot check via `scripts/ops/shard-readiness-check.ts`)
- Pattern: `db.ai_conversations.find({ guildId })` — all queries include shard key ✅

### usage_events: `{ guildId: 1, timestamp: 1 }`
- Range-based for time series queries
- Most queries: `{ guildId, timestamp: { $gte, $lte } }` — aligned ✅

## Redis Cluster Considerations
- Current keyspace does NOT use hash tags `{}`
- BullMQ Lua scripts are NOT Redis Cluster compatible
- **Recommendation:** Run BullMQ on a separate single-node/Sentinel Redis if Cluster is enabled

## Next Steps
1. Run `npx tsx scripts/ops/shard-readiness-check.ts` in production to verify cardinality
2. Execute transactions partitioning migration during a low-traffic window
3. Enable pg_partman auto-maintenance job
4. Defer MongoDB sharding until ai_conversations > 50M documents
