#!/bin/bash

DOMAIN="droxbot.online"
PORT=1096

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  إعداد دومين *.${DOMAIN} تلقائياً"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

SERVER_IP=$(curl -s ifconfig.me 2>/dev/null || curl -s icanhazip.com 2>/dev/null || echo "غير متاح")
echo ""
echo "✅ IP الخادم: ${SERVER_IP}"
echo ""

if ! command -v nginx &>/dev/null; then
  echo "📦 تثبيت Nginx..."
  apt-get update -qq && apt-get install -y nginx
fi

NGINX_CONF="/etc/nginx/sites-available/${DOMAIN}"

cat > "$NGINX_CONF" <<EOF
server {
    listen 80;
    listen [::]:80;
    server_name *.${DOMAIN} ${DOMAIN};

    location / {
        proxy_pass http://127.0.0.1:${PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 120s;
        proxy_connect_timeout 10s;
    }
}
EOF

ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default 2>/dev/null

if nginx -t 2>/dev/null; then
  systemctl reload nginx 2>/dev/null || nginx -s reload 2>/dev/null
  echo "✅ Nginx شغّال وجاهز"
else
  echo "⚠️  مشكلة في إعداد Nginx، تحقق من الإعدادات"
  exit 1
fi

if command -v certbot &>/dev/null; then
  echo ""
  echo "🔒 تثبيت SSL..."
  certbot --nginx -d "*.${DOMAIN}" -d "${DOMAIN}" --non-interactive --agree-tos -m "admin@${DOMAIN}" 2>/dev/null \
    && echo "✅ SSL مثبت بنجاح" \
    || echo "⚠️  SSL يحتاج Wildcard — يدوي عبر: certbot certonly --manual --preferred-challenges dns -d '*.${DOMAIN}'"
else
  echo ""
  echo "💡 لإضافة HTTPS (اختياري):"
  echo "   apt install certbot python3-certbot-nginx"
  echo "   certbot --nginx -d '*.${DOMAIN}' -d '${DOMAIN}'"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "  الخطوة الأخيرة — أضف في DNS الدومين:"
echo ""
echo "  Type: A   Name: *   Value: ${SERVER_IP}"
echo "  Type: A   Name: @   Value: ${SERVER_IP}"
echo ""
echo "  بعدها أي مشروع تشغّله يصبح تلقائياً"
echo "  متاح على: https://projectname.${DOMAIN}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
