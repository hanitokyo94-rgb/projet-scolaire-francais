# Runbook: DDoS / Traffic Spike Response

## Purpose
Respond to unexpected traffic spikes or active DDoS attacks.

## Prerequisites
- Cloudflare account access (for WAF/block rules)
- Environment variable access (to tighten rate limits)
- Server admin access

## Step-by-step Procedure

### 1. Detect
```bash
# Check Grafana: APIHighErrorRate or extreme rate(http_requests_total[1m]) spike
# Check rate-limited counter:
curl http://localhost:9090/api/v1/query?query=rate(http_rate_limited_total[1m])
```

### 2. Identify the attack vector
```bash
# Top IPs by request count (nginx log)
awk '{print $1}' /var/log/nginx/access.log | sort | uniq -c | sort -rn | head -20
# OR from app metrics: check http_requests_total by route
```

### 3. Block at Cloudflare
- Go to Cloudflare Dashboard → Security → WAF → Create Rule
- Block suspicious IPs or ASNs
- Enable "Under Attack Mode" if volumetric

### 4. Tighten application rate limits
```bash
# Update env and restart
export MAX_REQUESTS_PER_MIN=10
# Or adjust DEFAULT_MAX_REQUESTS in server/middleware/rate-limiter.ts
docker compose restart dorx-api
```

### 5. Scale down expensive endpoints temporarily
```bash
# Enable maintenance mode for AI endpoints only:
MAINTENANCE_MODE=true docker compose restart dorx-api
```

### 6. Monitor recovery
```bash
curl http://localhost:1096/health/ready
# Watch Grafana: request rate should normalize
```

## Rollback
- Disable Cloudflare block rules once traffic normalizes
- Reset `MAINTENANCE_MODE=false`
- Restore original rate limits

## Escalation
- Cloudflare support for volumetric attacks exceeding WAF capacity
- Cloud provider for upstream network-level mitigation
