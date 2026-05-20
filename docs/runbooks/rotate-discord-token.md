# Discord Bot Token Rotation Runbook

**Phase 8 — Cloud DB Migration**

## When to Rotate

- Token is compromised / leaked (check GitHub, logs, error alerts)
- Scheduled rotation (recommended every 90 days)
- Before/after major infrastructure changes

---

## Steps

### 1. Generate a New Token

1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Select your application → **Bot** tab
3. Click **Reset Token** → confirm
4. Copy the new token immediately (shown only once)

### 2. Update the Secret

**Using Doppler (production):**
```bash
doppler secrets set DISCORD_BOT_TOKEN="<new-token>" --project dorx --config prd
```

**Using environment variable directly:**
```bash
# Update .env (dev) or your secrets manager
DISCORD_BOT_TOKEN=<new-token>
```

**Using AWS Secrets Manager / Parameter Store:**
```bash
aws ssm put-parameter \
  --name "/dorx/prd/DISCORD_BOT_TOKEN" \
  --value "<new-token>" \
  --type SecureString \
  --overwrite
```

### 3. Restart the Bot

```bash
# PM2
pm2 restart dorx-bot

# Docker
docker restart dorx-bot

# Kubernetes
kubectl rollout restart deployment/dorx-bot -n dorx
```

### 4. Verify

```bash
# Check bot is online in Discord
# Check logs for successful login
pm2 logs dorx-bot --lines 50 | grep "Logged in"
```

---

## Emergency Rotation (Token Leaked)

If the token was leaked:

1. **Immediately** reset the token in Discord Developer Portal (invalidates old one)
2. Revoke any webhook URLs that used the token
3. Check audit logs for unauthorized access
4. Follow steps 2–4 above to deploy new token
5. Notify team and document the incident

---

## Notes

- The bot will disconnect when the old token is invalidated
- Rolling restart (zero-downtime) is possible if running multiple bot shards
- Discord will send an email if suspicious activity is detected
