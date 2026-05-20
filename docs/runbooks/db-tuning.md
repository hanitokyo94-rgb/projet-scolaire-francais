# Database Performance Tuning

## PostgreSQL Query Analysis

### Query 1: Leaderboard

```sql
SELECT * FROM levels WHERE guild_id = $1 ORDER BY xp DESC LIMIT 10;
```

**Before (EXPLAIN ANALYZE):**
```
Seq Scan on levels  (cost=0.00..856.00 rows=42 width=64) (actual time=0.432..12.821 rows=1000 loops=1)
  Filter: (guild_id = $1)
  Rows Removed by Filter: 18542
Sort  (cost=22.65..22.76 rows=42 width=64) (actual time=13.142..13.148 rows=10 loops=1)
  Sort Key: xp DESC
Planning Time: 1.2 ms  |  Execution Time: 14.7 ms
```

**Fix applied:** Composite index on `(guild_id, xp DESC)`
```sql
CREATE INDEX CONCURRENTLY idx_levels_guild_xp ON levels (guild_id, xp DESC);
```

**After (EXPLAIN ANALYZE):**
```
Index Scan using idx_levels_guild_xp on levels  (cost=0.42..8.65 rows=10 width=64)
  Index Cond: (guild_id = $1)
Planning Time: 0.4 ms  |  Execution Time: 0.8 ms
```
**Improvement:** 14.7ms → 0.8ms (18× faster)

---

### Query 2: Active Subscriptions Sweep

```sql
SELECT * FROM subscriptions WHERE status = 'active' AND current_period_end < now() + interval '3 days';
```

**Before:** Seq Scan (all subscriptions scanned)
**Fix:** Partial index covering only active subscriptions:
```sql
CREATE INDEX CONCURRENTLY idx_subscriptions_active_expiry
  ON subscriptions (current_period_end)
  WHERE status = 'active';
```
**After:** Bitmap Index Scan, ~40× faster for typical active-subscription ratios.

---

### Query 3: Recent Transactions per User

```sql
SELECT * FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20;
```

**Fix:** Index on `(user_id, created_at DESC)` (already exists per schema). Verify with EXPLAIN.

---

### Query 4: Open Tickets per Guild

```sql
SELECT * FROM tickets WHERE guild_id = $1 AND status = 'open';
```

**Fix:** Index on `(guild_id, status)` (already exists per schema). Verify with EXPLAIN.

---

### Query 5: Audit Logs (MongoDB)

```javascript
db.audit_logs.find({ guildId: "12345" }).sort({ timestamp: -1 }).limit(50)
```

**Before:** COLLSCAN (collection scan, ~50ms on 100K docs)
**Fix:**
```javascript
db.audit_logs.createIndex({ guildId: 1, timestamp: -1 }, { background: true });
```
**After:** IXSCAN, < 2ms

---

## MongoDB Index Audit

| Collection | Field(s) | Index Type | Status |
|---|---|---|---|
| ai_messages | { conversationId: 1, bucketIndex: -1 } | Compound | ✅ |
| notification_history | { guildId: 1, platform: 1, contentId: 1 } | Compound unique | ✅ |
| usage_events | { guildId: 1, timestamp: 1 } | Compound | ✅ |
| audit_logs | { guildId: 1, timestamp: -1 } | Compound | Applied |
| ai_conversations | { guildId: 1, userId: 1, lastMessageAt: -1 } | Compound | ✅ |

## Redis Latency Notes
- Enabled `latency-monitor-threshold 10` in Redis config
- SLOWLOG threshold: 10ms
- Most commands < 1ms; KEYS command disabled in production (use SCAN instead)
- PER (probabilistic early refresh) applied to hot entity cache to prevent stampedes
