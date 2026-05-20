# Dorx — Discord Bot SaaS Platform

بوت ديسكورد SaaS متكامل مع لوحة تحكم ويب — إدارة السيرفر بالكامل من مكان واحد.

> **حالة المشروع:** 🟢 Phases 0–10 Complete — Production-Ready Cloud-Native Architecture

---

## Quick Start

```bash
# 1. Clone and install
git clone https://github.com/your-org/dorx.git && cd dorx
npm install

# 2. Copy env and configure
cp .env.example .env
# Edit .env with your Discord credentials, DB URLs, etc.

# 3. Start all services (Postgres, Mongo, Redis, MinIO, Prometheus, Grafana, Jaeger)
docker compose up -d

# 4. Run DB migrations
npm run db:push
npx tsx scripts/ops/mongo-create-indexes.ts

# 5. Start development server
npm run dev
```

## Environment Variables

See [`.env.example`](.env.example) for a full reference. Key variables:

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `MONGO_URI` | MongoDB connection string |
| `REDIS_URL` | Redis URL (or use `REDIS_SENTINELS`) |
| `DISCORD_BOT_TOKEN` | Discord bot token |
| `ENCRYPTION_KEY` | AES-256-GCM key (base64, 32 bytes) |
| `SENTRY_DSN` | Sentry error tracking DSN |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Jaeger/OTLP endpoint (e.g. `http://localhost:4318`) |
| `METRICS_TOKEN` | Bearer token to protect `/metrics` endpoint |

## Architecture

See [`docs/architecture/final-system-diagram.md`](docs/architecture/final-system-diagram.md) for a full ASCII diagram of all components.

---

## المميزات

- **🤖 ذكاء اصطناعي** — محادثة ذكية مع البوت، Character AI، توليد صور
- **🎫 نظام التذاكر** — لوحة تذاكر كاملة مع إحصائيات
- **🎵 موسيقى** — تشغيل موسيقى عبر Lavalink مع تحكم كامل
- **👋 نظام الترحيب** — رسائل ترحيب مخصصة لكل سيرفر
- **📊 مستويات ** — نظام XP ومستويات تلقائي
- **🛡️ حماية** — anti-raid, anti-spam, فلترة تلقائية
- **🔁 النسخ الاحتياطي** — backup/rollback كامل لإعدادات السيرفر
- **🎮 أوامر مخصصة** — إنشاء أوامر مخصصة بدون برمجة
- **💰 نظام اشتراكات** — Free/Pro مع كوبونات وفوترة
- **🔧 إعدادات متقدمة** — لوحة تحكم شاملة لكل الإعدادات

## هيكل المشروع

```
dorx-agent-discord/
├── server/                    # السيرفر الرئيسي (Express + TypeScript)
│   ├── routes.ts              # ~250 سطر — يستورد route modules
│   ├── routes/                # 14 ملف Module لكل مجموعة endpoints
│   │   ├── auth.routes.ts     # المصادقة (Discord OAuth)
│   │   ├── guild.routes.ts    # السيرفرات والأدوار
│   │   ├── settings.routes.ts # الإعدادات
│   │   ├── file.routes.ts     # إدارة الملفات
│   │   ├── user.routes.ts     # المستخدمين
│   │   ├── level.routes.ts    # نظام المستويات
│   │   ├── protection.routes.ts    # الحماية
│   │   ├── subscription.routes.ts  # الاشتراكات
│   │   ├── botprofile.routes.ts    # بروفايل البوت
│   │   ├── character.routes.ts     # الذكاء الاصطناعي
│   │   ├── welcome.routes.ts       # الترحيب والإحصائيات
│   │   ├── rollback.routes.ts      # النسخ الاحتياطي
│   │   ├── ticket.routes.ts        # التذاكر + المشاريع + الإدارة
│   │   └── helpers.ts              # middleware مشترك
│   ├── middleware/            # Auth, error handler, rate limiter
│   ├── auth.ts                # إدارة الجلسات
│   └── index.ts               # نقطة الدخول
├── client/                    # الواجهة الأمامية (React + Vite + shadcn)
│   └── src/pages/             # ~20 صفحة
├── discord_bot/               # بوت الديسكورد (JavaScript)
│   ├── action.js              # 140+ action handler
│   ├── index.js               # نقطة دخول البوت
│   ├── owner_dm.js            # أوامر المالك عبر DM
│   ├── music_panel.js         # لوحة الموسيقى
│   ├── voice_ai.js            # الذكاء الاصطناعي الصوتي
│   ├── prompts.js             # نظام PRO/MAX/FREE prompts
│   └── ActionTools/           # أدوات إضافية (تذاكر, حماية, الخ)
├── shared/                    # كود مشترك بين السيرفر والبوت
│   ├── config.ts              # إعدادات موحدة (AI keys, models)
│   ├── schema.ts              # Drizzle schema
│   └── utils/                 # تشفير, JSON store
├── JSON/                      # قاعدة بيانات JSON مؤقتة
└── plans/                     # خطة إعادة الهيكلة
```

## التقنيات

| الطبقة | التقنيات |
|--------|---------|
| **الواجهة** | React 18, TypeScript, Tailwind CSS 3, shadcn/ui, Recharts, Framer Motion |
| **السيرفر** | Express 4, TypeScript, tsx, Drizzle ORM |
| **قاعدة البيانات** | PostgreSQL (Drizzle ORM), JSON files (مؤقت) |
| **البوت** | Discord.js 14, Lavalink, @discordjs/voice |
| **الذكاء الاصطناعي** | OpenAI API, OpenRouter, Google GenAI |
| **الأدوات** | Vite 7, Zod validation, Canvas, Multer |

## التشغيل

```bash
# متغيرات البيئة — انسخ .env.example إلى .env واملأ القيم
cp .env.example .env

# تشغيل السيرفر + البوت + الواجهة
npm run dev

# بناء للإنتاج
npm run build

# فحص الأخطاء
npm run check
```

### متغيرات البيئة المطلوبة

| المتغير | الوصف |
|---------|-------|
| `DISCORD_CLIENT_ID` | Client ID تطبيق Discord |
| `DISCORD_CLIENT_SECRET` | Client Secret تطبيق Discord |
| `DISCORD_BOT_TOKEN` | توكن البوت |
| `SESSION_SECRET` | مفتاح تشفير الجلسات |
| `OPENROUTER_API_KEY` | مفتاح OpenRouter (اختياري) |
| `DATABASE_URL` | رابط PostgreSQL |

## الهيكل المستقبلي (قيد التطوير)

```
dorx-agent-discord/
├── server/                          # Express + TypeScript
│   ├── routes/                      # 14 Module (مستقر ✅)
│   │   ├── auth.routes.ts
│   │   ├── guild.routes.ts
│   │   ├── settings.routes.ts
│   │   ├── file.routes.ts
│   │   ├── user.routes.ts
│   │   ├── level.routes.ts
│   │   ├── protection.routes.ts
│   │   ├── subscription.routes.ts
│   │   ├── botprofile.routes.ts
│   │   ├── character.routes.ts
│   │   ├── welcome.routes.ts
│   │   ├── rollback.routes.ts
│   │   └── ticket.routes.ts
│   └── middleware/                   # Auth, error handling, rate limiting
├── discord_bot/                     # JavaScript → TypeScript (قيد التطوير 🔄)
│   ├── actions/                     # 17+ Module لكل مجموعة أوامر
│   │   ├── admin.actions.ts         # ban, kick, timeout, role
│   │   ├── moderation.actions.ts    # warn, mute, purge
│   │   ├── channel.actions.ts       # create, delete, edit channels
│   │   ├── voice.actions.ts         # join, leave, move
│   │   ├── music.actions.ts         # play, skip, queue, loop
│   │   ├── welcome.actions.ts       # set-welcome, test-welcome
│   │   ├── ticket.actions.ts        # ticket-create, ticket-close
│   │   ├── level.actions.ts         # set-xp, rank, leaderboard
│   │   ├── role.actions.ts          # add-role, remove-role, autorole
│   │   ├── fun.actions.ts           # giveaway, poll, quran
│   │   ├── info.actions.ts          # server-info, user-info, help
│   │   ├── image.actions.ts         # generate-image, avatar
│   │   ├── owner.actions.ts         # add-balance, set-plan, broadcast
│   │   ├── char-ai.actions.ts       # Character AI
│   │   ├── security.actions.ts      # anti-raid, anti-spam
│   │   ├── user.actions.ts          # إجراءات المستخدمين
│   │   └── deployment.actions.ts    # create guild, setup templates
│   ├── core/                        # المحرك الأساسي
│   │   ├── executor.ts              # Executor class
│   │   ├── parser.ts                # [action: param=value] parser
│   │   └── permission-checker.ts    # فحص الصلاحيات
│   ├── managers/                    # مديري الأنظمة
│   │   ├── timer.manager.ts         # المؤقتات
│   │   ├── giveaway.manager.ts      # الهدايا
│   │   ├── queue.manager.ts         # طابور الموسيقى
│   │   └── conversation.manager.ts  # تاريخ المحادثات
│   ├── handlers/                    # معالجات الأحداث
│   │   ├── message.handler.ts
│   │   ├── interaction.handler.ts
│   │   ├── voice.handler.ts
│   │   ├── member.handler.ts
│   │   └── ready.handler.ts
│   ├── services/                    # خدمات
│   │   ├── ai.service.ts            # محادثة ذكية
│   │   ├── usage.service.ts         # الحدود اليومية
│   │   ├── subscription.service.ts  # الاشتراكات
│   │   └── memory.service.ts        # قراءة/حفظ JSON
│   └── prompts/                     # أنظمة الـ prompts
│       ├── pro-max.ts
│       ├── free.ts
│       └── owner-dm.ts
├── client/                          # React + Vite (قيد التطوير 🔄)
│   └── src/pages/                   # Lazy loading لكل صفحة
│       ├── TicketSettings/          # مقسم إلى 5 مكونات
│       ├── Login/                   # مقسم إلى 3 مكونات
│       └── custom-actions/          # مقسم إلى 4 مكونات
└── shared/                          # كود مشترك (مستقر ✅)
    ├── config.ts
    ├── schema.ts
    └── utils/
        ├── encryption.ts
        └── json-store.ts
```

## خريطة الطريق (Roadmap)

### 🟢 مكتمل
- [x] إزالة Agent4 بالكامل (12000+ سطر)
- [x] بنية تحتية مشتركة (تشفير، middleware، rate limiting)
- [x] تقسيم routes.ts إلى 14 module (2431 → 253 سطر)
- [x] إزالة 12 hardcoded secret إلى `.env`
- [x] README + خطة إعادة الهيكلة

### 🟡 قيد التطوير (Phase 3)
- [ ] تقسيم `action.js` (4096 سطر) → 17 module
- [ ] تقسيم `index.js` (2345 سطر) → 6 handler/service modules
- [ ] تقسيم `ticket.js` (2026 سطر) → 5 ticket modules
- [ ] تقسيم `owner_dm.js`, `music_panel.js`, `prompts.js`
- [ ] تحويل البوت إلى TypeScript

### 🔵 المرحلة القادمة (Phase 4)
- [ ] تقسيم `TicketSettings.tsx` (1917 سطر)
- [ ] تقسيم `Login.tsx` (1210 سطر)
- [ ] تقسيم `custom-actions.tsx` (1015 سطر)
- [ ] إضافة Lazy Loading لكل الصفحات الكبيرة

### 🟣 قريباً (Phase 5-7)
- [ ] ترحيل JSON → PostgreSQL/Drizzle
- [ ] إضافة اختبارات (unit + integration)
- [ ] WebSocket للـ real-time updates
- [ ] CI/CD pipeline

### 🚀 الرؤية المستقبلية
- **Agent أذكى** — قدرة البوت على تنفيذ إجراءات أكثر في السيرفر (إدارة كاملة بدون تدخل يدوي)
- **إجراءات غير محدودة** — إضافة action handlers جديدة باستمرار (moderation, automation, analytics)
- **Dashboard احترافي** — إعادة تصميم كامل للوحة التحكم (UI/UX محسّن، responsive، fast)
- **تعدد اللغات** — دعم كامل للعربية، الإنجليزية، الفرنسية — والبوت يرد بلغة المستخدم
- **أداء عالي** — تحسين سرعة الاتصال، تقليل زمن الاستجابة، منع الـ rate limits والـ crashes
- **استقرار تام** — معالجة الأخطاء، fallbacks ذكية، Zero-downtime deployments

## Runbook Index

| Runbook | Scenario |
|---|---|
| [db-failover.md](docs/runbooks/db-failover.md) | PostgreSQL primary fails |
| [redis-outage.md](docs/runbooks/redis-outage.md) | Redis master unreachable |
| [bot-crash.md](docs/runbooks/bot-crash.md) | All bot workers crash |
| [ddos.md](docs/runbooks/ddos.md) | DDoS / traffic spike |
| [data-breach.md](docs/runbooks/data-breach.md) | Token leak / data breach |
| [ai-provider-down.md](docs/runbooks/ai-provider-down.md) | AI provider unavailable |
| [queue-backlog.md](docs/runbooks/queue-backlog.md) | BullMQ depth > 10K |
| [restore-postgres.md](docs/runbooks/restore-postgres.md) | PG restore from S3 |
| [restore-mongo.md](docs/runbooks/restore-mongo.md) | Mongo restore from S3 |
| [rotate-discord-token.md](docs/runbooks/rotate-discord-token.md) | Zero-downtime token rotation |
| [json-archive.md](docs/runbooks/json-archive.md) | JSON archive queries |
| [tail-logs.md](docs/runbooks/tail-logs.md) | Tailing structured logs |
| [db-tuning.md](docs/runbooks/db-tuning.md) | DB query performance |
| [redis-keyspace.md](docs/runbooks/redis-keyspace.md) | Redis key layout |
| [sharding-notes.md](docs/runbooks/sharding-notes.md) | Sharding readiness |
| [dr-drill-results.md](docs/runbooks/dr-drill-results.md) | DR drill RTO/RPO |
| [load-test-results.md](docs/runbooks/load-test-results.md) | Load test results |
| [input-validation-audit.md](docs/runbooks/input-validation-audit.md) | Input validation audit |

## الترخيص

MIT
