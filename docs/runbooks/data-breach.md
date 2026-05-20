# Runbook: Data Breach / Token Leak Response

## Purpose
Immediate response checklist for a confirmed or suspected token leak or data breach.

## Prerequisites
- Discord Developer Portal access
- Environment variable access on all servers
- Database admin access

## Step-by-step Procedure

### 1. Detect & Confirm
- Unexpected Discord API usage from unknown IPs
- Sentry alert for unauthorized access
- User reports of unauthorized bot actions

### 2. Immediately revoke Discord tokens
```bash
# In Discord Developer Portal:
# Application → Bot → Reset Token
# Update DISCORD_BOT_TOKEN in all environments immediately
```

### 3. Rotate JWT and Encryption keys
```bash
# Generate new keys:
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# Update JWT_SIGNING_KEY and ENCRYPTION_KEY in .env / Doppler
# This invalidates ALL existing sessions immediately
```

### 4. Force logout all active sessions
```bash
# Flush Redis session store:
redis-cli -h localhost FLUSHDB  # DEV ONLY
# Or selectively:
redis-cli -h localhost KEYS "session:*" | xargs redis-cli DEL
```

### 5. Re-encrypt any potentially exposed tokens
```bash
npx tsx scripts/ops/verify-token-encryption.ts
# If plaintext tokens found, run encryption migration
```

### 6. Audit trail review
```bash
# Query audit logs for suspicious actions in last 24h:
curl "http://localhost:1096/api/admin/audit?limit=200" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### 7. Notify affected users
- Post in Discord server(s) affected
- Email if PII was involved (GDPR/CCPA compliance)

### 8. Post-incident review
- Document timeline in incident report
- File in `docs/architecture/rfcs/` folder

## Rollback
- N/A — security incidents cannot be "rolled back"; focus on containment

## Escalation
- Legal team if PII data was exposed
- Cloud provider security team
- Discord API team if OAuth credentials were compromised
