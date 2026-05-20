# Final System Architecture Diagram — Dorx Platform
**Post Phase 10 — All entities at DUAL_WRITE / cloud-primary**

```
                    ┌─────────────────────────────────────────┐
                    │         Cloudflare WAF / CDN            │
                    └──────────────┬──────────────────────────┘
                                   │ HTTPS
                    ┌──────────────▼──────────────────────────┐
                    │          HAProxy / Nginx LB             │
                    └────┬──────────────┬───────────────┬─────┘
                         │              │               │
             ┌───────────▼───┐  ┌───────▼───┐  ┌───────▼───┐
             │  API Node #1  │  │API Node #2│  │API Node N │
             │ Express 4     │  │(stateless)│  │(stateless)│
             │ port 1096     │  └───────────┘  └───────────┘
             └───────────────┘
                    │
        ┌───────────┼──────────────────────────────────┐
        │           │                                  │
┌───────▼──────┐  ┌─▼───────────────┐  ┌──────────────▼────────┐
│ PostgreSQL 16│  │   MongoDB 7      │  │     Redis 7           │
│  (Primary)   │  │  (Replica Set)   │  │  (Sentinel, 3 nodes)  │
│  + Replica   │  │                  │  │                       │
│              │  │  Collections:    │  │  Keys:                │
│  Tables:     │  │  ai_conversations│  │  lock:{resource}      │
│  users       │  │  usage_events    │  │  idem:{key}           │
│  guilds      │  │  audit_logs      │  │  cache:{entity}:{id}  │
│  subscriptions│  │  ai_messages     │  │  bull:*               │
│  transactions │  │  notification_h. │  │  session:{token}      │
│  levels      │  │  server_memory   │  │  rl:{prefix}:{ip}     │
│  tickets     │  │  ticket_transcrp.│  └───────────────────────┘
│  plans       │  │  character_chats │          │
│  autoroles   │  │  moderation_warns│          │ BullMQ queues
│  protection  │  └──────────────────┘    ┌─────▼──────────────┐
│  welcome     │                          │  Job Workers        │
│  user_tokens │                          │  ai.worker.ts       │
└──────────────┘                          │  image.worker.ts    │
                                          │  transcript.worker  │
                    ┌─────────────────────│  subscription.worker│
                    │                     └─────────────────────┘
        ┌───────────▼────────────┐
        │   Discord Bot Shards   │
        │  Shard #0, #1, ... #N  │
        │  discord.js v14        │
        │  Lavalink (music)      │
        └────────────────────────┘

External Services:
┌────────────────────┐  ┌─────────────────────┐  ┌──────────────────────┐
│  S3 / R2 / MinIO   │  │  Doppler / Vault     │  │  Sentry              │
│  dorx-uploads      │  │  Secrets Manager     │  │  Error Tracking      │
│  dorx-backups      │  │  ENCRYPTION_KEY      │  │  Distributed Tracing │
│  dorx-transcripts  │  │  JWT_SIGNING_KEY     │  │  (via OTel / Jaeger) │
└────────────────────┘  └─────────────────────┘  └──────────────────────┘

Observability:
┌────────────────────┐  ┌─────────────────────┐  ┌──────────────────────┐
│  Prometheus        │  │  Grafana             │  │  Jaeger              │
│  port 9090         │  │  port 3001           │  │  port 16686          │
│  scrapes /metrics  │  │  6 dashboards        │  │  OTLP traces         │
│  every 15s         │  │  9 alert rules       │  │  via OTel SDK        │
└────────────────────┘  └─────────────────────┘  └──────────────────────┘

CI/CD Pipeline (GitHub Actions):
  push → TypeCheck → SecurityAudit (npm audit --audit-level=high)
       → Gitleaks (secret scan) → SmokeTest (staging)

Migration State (post Phase 10):
  All entities: DUAL_WRITE → CLOUD_READS → CLOUD_ONLY
  JSON files: archived to archive/<timestamp>/ (see docs/runbooks/json-archive.md)
```

## Component Summary

| Component | Technology | Port | Purpose |
|---|---|---|---|
| API Server | Express 4 + Node 20 | 1096 | REST API |
| Bot | discord.js 14 | — | Discord integration |
| PostgreSQL | v16 + PgBouncer | 5432/6432 | Relational data |
| MongoDB | v7 Replica Set | 27017 | Document data |
| Redis | v7 Sentinel | 6379 | Cache + coordination |
| Lavalink | v3 | 2333 | Music streaming |
| MinIO | latest | 9000/9001 | Object storage |
| Prometheus | v2.52 | 9090 | Metrics collection |
| Grafana | v10.4 | 3001 | Dashboards |
| Jaeger | v1.57 | 16686 | Distributed tracing |
