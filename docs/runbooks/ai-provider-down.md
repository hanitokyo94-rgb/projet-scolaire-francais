# Runbook: AI Provider Unavailable (OpenRouter / KTAI)

## Purpose
Respond to an AI provider outage and switch to a fallback model.

## Prerequisites
- Environment variable access
- Sentry / Grafana monitoring access

## Step-by-step Procedure

### 1. Detect
```bash
# Check Grafana: ai_calls_total{status="error"} rate spike
# Check Sentry for AI-related errors
# Check provider status pages:
# - OpenRouter: https://status.openrouter.ai
# - Check KTAI dashboard
```

### 2. Identify the failing provider
Look at `model` label in `ai_calls_total{status="error"}` metric.

### 3. Switch to fallback provider
```bash
# Option A: Change the default model via env var
AI_DEFAULT_MODEL=gpt-4o-mini  # fallback to OpenAI directly
AI_PROVIDER=openai
docker compose restart dorx-api dorx-bot

# Option B: Disable the failing route in the AI service
# Set in discord_bot/core/memory/model config
```

### 4. Verify recovery
```bash
# Watch: ai_calls_total{status="success"} should resume
# Test manually:
curl -X POST http://localhost:1096/api/ai/test \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"message":"test"}'
```

### 5. Switch back when provider recovers
```bash
# Revert env vars and restart
docker compose restart dorx-api dorx-bot
```

## Rollback
Revert `AI_DEFAULT_MODEL` and `AI_PROVIDER` to original values.

## Escalation
- OpenRouter support: support@openrouter.ai
- Check if the issue is API key exhaustion (check ai_tokens_total for quota spike)
