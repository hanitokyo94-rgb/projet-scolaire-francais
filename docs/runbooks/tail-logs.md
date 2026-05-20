# Runbook: Tailing Structured Logs

## Purpose
Explains how to access and filter structured pino JSON logs in production.

## Prerequisites
- Docker CLI or SSH access to servers
- `jq` installed (for pretty-printing)
- Optional: Grafana Loki datasource configured

## Docker Logs

### Tail raw JSON logs
```bash
docker logs -f dorx-api
```

### Pretty-print with jq
```bash
docker logs -f dorx-api | jq '.'
```

### Filter by level (error and above)
```bash
docker logs -f dorx-api | jq 'select(.level >= 50)'
```

### Filter by correlationId
```bash
docker logs -f dorx-api | jq 'select(.correlationId == "ABCD1234")'
```

### Filter by event type
```bash
docker logs -f dorx-api | jq 'select(.msg == "audit_event")'
```

## Log Levels
| pino level | numeric | meaning |
|---|---|---|
| fatal | 60 | process about to exit |
| error | 50 | operation failed |
| warn | 40 | degraded, recoverable |
| info | 30 | lifecycle events |
| debug | 20 | disabled in production |

## Journald (systemd)
```bash
journalctl -u dorx-api -f --output=json | jq '._MESSAGE | fromjson'
```

## Loki Query Examples (Grafana)
```logql
# All errors in the last hour
{service="dorx-api"} | json | level="error"

# By correlation ID
{service="dorx-api"} | json | correlationId="ABCD1234"

# Audit events only
{service="dorx-api"} | json | msg="audit_event"

# Slow HTTP requests (> 500ms)
{service="dorx-api"} | json | duration > 500
```

## Setting Log Level
Change via `LOG_LEVEL` env var. Valid values: `fatal error warn info debug trace`.
Production should use `info`. Use `debug` only in development.
