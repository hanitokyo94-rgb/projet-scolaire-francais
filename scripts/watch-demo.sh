#!/bin/bash
# dorx demo watchdog — heals crashed demo processes every 60s.
# Survives between turns; dies only when the whole sandbox is recycled.
# After a recycle: postgres cluster + node_modules persist (from the backup
# zip); the cloudflared quick tunnel gets a NEW random URL on restart —
# the live URL is written to /home/z/my-project/tools/tunnel-url.txt.
cd /home/z/my-project/dorx-agent-discord || exit 1
TOOLS=/home/z/my-project/tools
PGCTL=./node_modules/@embedded-postgres/linux-x64/native/bin/pg_ctl

while true; do
  # postgres (cluster must exist — created once by scripts/demo-postgres.ts)
  if ! (exec 3<>/dev/tcp/127.0.0.1/5432) 2>/dev/null; then
    "$PGCTL" -D .pgdata-demo -l demo-pg.log start >/dev/null 2>&1
  fi
  # demo server (API + static client on the preview gateway port)
  if ! ss -tln 2>/dev/null | grep -q ':3000'; then
    (OAUTH_MOCK=1 ./node_modules/.bin/tsx scripts/run-preview.ts >> demo-server.log 2>&1 &)
    sleep 20
  fi
  # cloudflared quick tunnel (URL changes if this has to restart)
  if ! pgrep -f "cloudflared.*--url" >/dev/null 2>&1; then
    sleep 5
    pgrep -f "cloudflared.*--url" >/dev/null 2>&1 || (
      cd "$TOOLS" || exit 1
      nohup ./cloudflared tunnel --url http://127.0.0.1:3000 --protocol http2 \
        --logfile tunnel.log > /dev/null 2>&1 &
      sleep 12
      grep -oE "https://[a-z0-9-]+\.trycloudflare\.com" tunnel.log | head -1 > tunnel-url.txt
    )
  fi
  sleep 60
done
