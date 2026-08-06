# ⚡ Dorx — Discord Bot & SaaS Management Platform

<p align="center">
  <b>منصة سحابية متكاملة لإدارة سيرفرات ديسكورد وتقديم خدمات SaaS وبوتات الذكاء الاصطناعي</b>
  <br />
  <i>Comprehensive Cloud-Native Discord Bot SaaS & Server Management Platform</i>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-20.x-green?style=for-the-badge&logo=node.js" alt="Node.js" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-blue?style=for-the-badge&logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react" alt="React" />
  <img src="https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express" alt="Express" />
  <img src="https://img.shields.io/badge/Discord.js-14.25-5865F2?style=for-the-badge&logo=discord" alt="Discord.js" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Redis-BullMQ-DC382D?style=for-the-badge&logo=redis" alt="Redis" />
  <img src="https://img.shields.io/badge/Docker-Ready-2496ED?style=for-the-badge&logo=docker" alt="Docker" />
  <img src="https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge" alt="License" />
</p>

---

## 📌 حالة المشروع (Project Status)

> 🟢 **الوضع الحالي:** جاهز للإنتاج (Production-Ready) — تم إكمال المراحل 0 إلى 10 بنجاح مع بنية تحتية سحابية متكاملة (Cloud-Native Infrastructure)، دعم كامل للمراقبة والجيل الجديد من البوت ولوحة التحكم.

---

## 📖 فهرس المحتويات (Table of Contents)

- [نظرة عامة](#-نظرة-عامة-overview)
- [المميزات الرئيسية](#-المميزات-الرئيسية-key-features)
- [المعمارية والبنية التحتية](#-المعمارية-والبنية-التحتية-system-architecture)
- [هيكل المشروع المفصل](#-هيكل-المشروع-المفصل-directory-structure)
- [مصفوفة التقنيات](#-مصفوفة-التقنيات-technology-stack)
- [دليل التشغيل السريع](#-دليل-التشغيل-السريع-quick-start)
- [متغيرات البيئة](#-متغيرات-البيئة-environment-variables)
- [النشر والتشغيل](#-النشر-والتشغيل-deployment--ops)
- [أدلة التصحيح والتشغيل (Runbooks)](#-أدلة-التصحيح-والتشغيل-runbook-index)
- [خريطة الطريق](#-خريطة-الطريق-roadmap)
- [الترخيص](#-الترخيص-license)

---

## 🌟 نظرة عامة (Overview)

**Dorx** هو نظام SaaS متكامل ومحرك بوت ديسكورد عالي الأداء مصمم لإدارة مجتمعات وسيرفرات Discord الاحترافية وتوليد الإيرادات. يوفر المشروع لوحة تحكم ويب حديثة ومستجيبة تعتمد على React و Express، متصلة بشكل مباشر ومباشر مع بوت ديسكورد قوي يتضمن محرك ذكاء اصطناعي متعدد الموفرين (OpenAI, OpenRouter, Google GenAI)، نظام تذاكر المبيعات والدعم الفني، مشغل موسيقى عالي الأداء عبر Lavalink، ونظام حماية وإدارة اشتراكات متقدم.

---

## 🔥 المميزات الرئيسية (Key Features)

### 🤖 الذكاء الاصطناعي والمحادثات (AI Engine)
- **دعم متعدد الموفرين**: تكامل مع OpenAI، OpenRouter، و Google GenAI (`@google/genai`).
- **Character AI**: تخصيص شخصيات البوت، سياق المحادثة، والذاكرة المؤقتة.
- **توليد الصور والصوت**: إمكانية توليد صور عالية الجودة والتحادث الصوتي التفاعلي (Voice AI).
- **نظام Prompts ديناميكي**: مستويات متعددة للبرومبت حسب باقة المستخدم (FREE / PRO / MAX).

### 🎫 نظام التذاكر والمشاريع (Ticket & Project Management)
- **لوحات تذاكر متعددة الفئات**: إنشاء وإدارة تذاكر الدعم والمبيعات مع أزرار تفاعلية وقوائم اختيار.
- **سجلات التذاكر (Transcripts)**: أرشفة المحادثات بالكامل وتصديرها بصيغ متعددة.
- **إسناد المهام والمشاريع**: ربط التذاكر بمهام العمل وإسناد الأعضاء وتتبع حالات التنفيذ.

### 🎵 مشغل الموسيقى المتطور (Music & Audio Engine)
- **تشغيل عبر Lavalink & Shoukaku**: أداء صوتي عالي النقاء وبدون تقطيع.
- **تحكم كامل بالطابور**: تشغيل، إيقاف، تخطي، تكرار، قائمة انتظار (Queue Management).
- **لوحة تحكم موسيقية تفاعلية**: أزرار تحكم بالصوت والتشغيل داخل الديسكورد ولوحة الويب.

### 👋 الترحيب ونظام المستويات (Welcome & Leveling)
- **بطاقات ترحيب مخصصة Canvas**: إنشاء بطاقات ترحيب جذابة تلقائياً عند انضمام الأعضاء.
- **نظام XP والمستويات**: تتبع تفاعل الأعضاء ومستوياتهم وإتاحة لوحة متصدرين (Leaderboard).
- **التعيين التلقائي للأدوار (Auto-Roles)**: إعطاء الرتب تلقائياً بناءً على مستوى العضو أو انضمامه.

### 🛡️ الحماية والنسخ الاحتياطي (Security & Moderation)
- **أنظمة حماية تلقائية**: Anti-Raid، Anti-Spam، الفلترة التلقائية للروابط والكلمات المحظورة.
- **سجل المراقبة والتنبيهات**: تسجيل كافة العمليات والإجراءات الإدارية.
- **نظام النسخ الاحتياطي والأنماط (Backup & Rollback)**: إمكانية حفظ واسترجاع كامل إعدادات السيرفر والأدوار والقنوات بضغطة زر.

### 💰 الاشتراكات والفوترة (Subscriptions & Billing)
- **نظام باقات متعدد المستويات**: Free و Pro و Tiered Custom.
- **إدارة الكوبونات والخصومات**: نظام أكواد ترويجية وتتبع استخدامها.
- **تكامل دفع PayPal**: استقبال وتسديد اشتراكات الميزات المدفوعة بسهولة.

### 📊 المراقبة والقياس عن بعد (Telemetry & Observability)
- **OpenTelemetry & Jaeger**: تتبع مسار الطلبات بين الخدمات (Distributed Tracing).
- **Prometheus Metrics & Grafana**: تجميع وتصدير المقاييس عبر نقطة `/metrics` المحمية.
- **BullMQ Dashboard**: لوحة تحكم مخصصة لإدارة طوابير المهام الخلفية (Background Queues).
- **Sentry Integration**: تتبع الأخطاء البرمجية والاستثناءات لحظياً.

---

## 🏗️ المعمارية والبنية التحتية (System Architecture)

يعتمد **Dorx** على معمارية سحابية مقسمة بوضوح (Cloud-Native Decoupled Architecture):

```
                                  +-----------------------+
                                  |    Discord API /      |
                                  |   Webhooks & Events   |
                                  +-----------+-----------+
                                              |
                                              v
+------------------------+        +-----------+-----------+        +------------------------+
|   Client (React SPA)   | <----> |  Express API Gateway  | <----> |  Discord Bot Engine    |
| React 18 / Tailwind    |        |  (Server Layer)       |        |  Discord.js 14 / Voice |
+------------------------+        +-----------+-----------+        +------------------------+
                                              |
                       +----------------------+----------------------+
                       |                      |                      |
                       v                      v                      v
            +----------+----------+ +---------+----------+ +---------+----------+
            |   PostgreSQL DB     | |     MongoDB        | |    Redis Cache     |
            |   (Drizzle ORM)     | |  (Logs & Sessions) | |   & BullMQ Queue |
            +---------------------+ +--------------------+ +--------------------+
                       |                      |                      |
                       +----------------------+----------------------+
                                              |
                                              v
                                  +-----------+-----------+
                                  | Prometheus / Grafana  |
                                  | OpenTelemetry Tracing |
                                  +-----------------------+
```

---

## 📂 هيكل المشروع المفصل (Directory Structure)

```
dorx/
├── client/                        # الواجهة الأمامية (React 18 + Vite + TailwindCSS + shadcn/ui)
│   ├── src/
│   │   ├── components/            # مكونات الواجهة Reusable UI Components
│   │   ├── hooks/                 # React Custom Hooks
│   │   ├── lib/                   # مكتبات المساعدة والأدوات
│   │   ├── locales/               # ملفات الترجمة وتعدد اللغات (i18n)
│   │   ├── pages/                 # صفحات لوحة التحكم (Tickets, Login, Settings, Dashboard, etc.)
│   │   ├── types/                 # تعريفات TypeScript للواجهة
│   │   ├── App.tsx                # المكون الرئيسي ومحرك المسارات Wouter
│   │   ├── ServerWelcome.tsx      # صفحة الترحيب للسيرفر
│   │   └── main.tsx               # نقطة دخول React
│   ├── index.html                 # مستند HTML الرئيسي
│   └── vite.config.ts             # إعدادات Vite
│
├── server/                        # سيرفر الخلفية (Express + TypeScript API Gateway)
│   ├── controllers/               # متحكمات معالجة الطلبات
│   ├── db/                        # اتصال وإعدادات PostgreSQL و MongoDB
│   ├── lib/                       # أدوات التشفير والـ S3 والمساعدة
│   ├── middleware/                # المصادقة (Auth)، إدارة الأخطاء، معدل الطلبات (Rate Limiters)
│   ├── queues/                    # طوابير المهام الخلفية BullMQ
│   ├── repositories/              # طبقة التعامل مع البيانات (Data Access Layer)
│   ├── routes/                    # مقسم إلى 14 Module متكامل:
│   │   ├── auth.routes.ts         # تسجيل الدخول عبر Discord OAuth2
│   │   ├── guild.routes.ts        # إدارة السيرفرات والأعضاء والأدوار
│   │   ├── settings.routes.ts     # إعدادات النظام والسيرفر
│   │   ├── ticket.routes.ts       # التذاكر والمشاريع والإدارة
│   │   ├── subscription.routes.ts # باقات الاشتراك والاشتراكات
│   │   ├── protection.routes.ts   # إعدادات الحماية والأمان
│   │   ├── level.routes.ts        # نظام XP والركب
│   │   ├── welcome.routes.ts      # إعدادات الترحيب والبطاقات
│   │   ├── character.routes.ts    # الذكاء الاصطناعي والشخصيات
│   │   ├── botprofile.routes.ts   # ملف تعريف البوت
│   │   ├── rollback.routes.ts     # النسخ الاحتياطي والاستعادة
│   │   ├── file.routes.ts         # رفع وإدارة الملفات (MinIO / S3)
│   │   ├── user.routes.ts         # بيانات ورصيد المستخدمين
│   │   └── helpers.ts             # الأدوات المساعدة للروابط
│   ├── services/                  # منطق الأعمال الأساسي (Business Logic Services)
│   ├── workers/                   # العمال الخفيون لمعالجة الطوابير (Bull Workers)
│   ├── index.ts                   # نقطة تشغيل السيرفر الرئيسية
│   └── routes.ts                  # المحرك الموحد المجمع لجميع الـ Routes
│
├── discord_bot/                   # بوت ديسكورد (Discord.js 14 + Music + AI)
│   ├── actions/                   # معالجات الأوامر والإجراءات (Admin, Mod, Tickets, Music, Fun, AI)
│   ├── ActionTools/               # أدوات مساعدة للتذاكر والحماية
│   ├── core/                      # محرك التنفيذ، الـ Parser، وفحص الصلاحيات
│   ├── handlers/                  # معالجات الأحداث (Message, Interaction, Member, Voice, Ready)
│   ├── lavalink/                  # إعدادات وتكامل سيرفر Lavalink
│   ├── level/                     # معالج النقاط والـ XP للبوت
│   ├── managers/                  # مديري التوقيت، طوابير الموسيقى، الهدايا، والمحادثات
│   ├── memory/                    # إدارة الذاكرة مؤقتاً ومزامنتها
│   ├── music/                     # نظام مشغل الموسيقى والتشغيل
│   ├── owner/                     # أوامر المالك والتحكم الخاص
│   ├── prompts/                   # أنظمة التوجيه الذكي (FREE / PRO / MAX)
│   ├── services/                  # خدمات AI والمزامنة والتنبيهات
│   ├── action.js                  # معالج الأفعال المباشر
│   ├── index.js                   # نقطة تشغيل البوت الرئيسية
│   └── owner_dm.js                # معالج أوامر المالك عبر الرسائل الخاصة
│
├── shared/                        # الكود والأنواع المشتركة بين السيرفر والبوت
│   ├── config.ts                  # إعدادات الذكاء الاصطناعي وموديلات النظام الموحدة
│   ├── schema.ts                  # مخطط قاعدة البيانات الشامل (Drizzle Schema)
│   └── utils/                     # أدوات التشفير و JSON Store المشتركة
│
├── docs/                          # التوثيق الشامل والمعمارية
│   ├── architecture/              # مخططات النظام والمعمارية
│   ├── dashboards/                # توثيق لوحات القياس Prometheus/Grafana
│   ├── runbooks/                  # 18 دليل تشغيل ومعالجة الأعطال السريعة
│   └── plans/                     # خطط التطوير الهيكلي
│
├── scripts/                       # سكربتات التشغيل والأتمتة والصيانة
│   ├── ops/                       # سكربتات إدارة قواعد البيانات وفحوصات التشغيل
│   ├── build.ts                   # سكربت بناء المشروع للإنتاج
│   ├── setup-domain.sh            # إعداد النطاقات والنظام
│   └── add-applications-i18n.mjs  # سكربتات التوثيق وتدويل النصوص
│
├── k8s/                           # ملفات نشر Kubernetes
├── docker-compose.yml             # ملف التشغيل الحاوي المحلي للمطورين (Postgres, Mongo, Redis, MinIO, Prometheus, Grafana, Jaeger)
├── drizzle.config.ts              # إعدادات Drizzle ORM
├── vite.config.ts                 # إعدادات البناء للواجهة Frontend
└── package.json                   # التبعيات والسكربتات الرئيسية
```

---

## 🛠️ مصفوفة التقنيات (Technology Stack)

| الطبقة | التقنيات والأدوات |
|---|---|
| **الواجهة الأمامية (Frontend)** | React 18, TypeScript, Vite 7, Tailwind CSS 3, shadcn/ui, Radix UI, Recharts, Framer Motion, Wouter, Lucide Icons |
| **السيرفر (Backend Server)** | Node.js 20, Express 4, TypeScript, tsx, Drizzle ORM, Zod, Passport OAuth2, Pino Logging |
| **محرك ديسكورد (Discord Engine)** | Discord.js 14, Lavalink, Shoukaku, @discordjs/voice, DisTube YTDL, Canvas |
| **قواعد البيانات والتخزين (Data & Storage)** | PostgreSQL 16 (Drizzle ORM), MongoDB (Mongoose), Redis (ioredis), MinIO / S3 (`@aws-sdk/client-s3`) |
| **طوابير المهام (Queue Processing)** | BullMQ, Bull-Board (لوحة متابعة الطوابير) |
| **الذكاء الاصطناعي (AI Integration)** | OpenAI API, OpenRouter API, Google GenAI SDK (`@google/genai`) |
| **المراقبة والأداء (Observability)** | OpenTelemetry (OTLP), Prometheus Client (`prom-client`), Grafana, Sentry (`@sentry/node`), Jaeger |
| **البنية والحاويات (DevOps & Infra)** | Docker, Docker Compose, Kubernetes (K8s), Helm / Kustomize Ready |

---

## 🚀 دليل التشغيل السريع (Quick Start)

### المتطلبات الأساسية (Prerequisites)
- **Node.js**: `v20.x` أو أحدث
- **npm**: `v10.x` أو أحدث
- **Docker & Docker Compose**: للتشغيل المحلي للخدمات (Postgres, Redis, Mongo, MinIO, Jaeger, Prometheus)

### الخطوات (Step-by-Step Installation)

```bash
# 1. استنساخ المستودع والدخول للمجلد
git clone https://github.com/your-org/dorx.git
cd dorx

# 2. تثبيت الحزم والتبعيات
npm install

# 3. نسخ وتكوين ملف البيئة
cp .env.example .env
# قم بتعديل .env وإضافة مفاتيح Discord والذكاء الاصطناعي وقواعد البيانات

# 4. تشغيل جميع الخدمات المساندة عبر Docker Compose
docker compose up -d

# 5. تطبيق تحديثات وقواعد البيانات (Migrations & Indexes)
npm run db:push
npx tsx scripts/ops/mongo-create-indexes.ts

# 6. تشغيل النظام في وضع التطوير (Dev Mode)
npm run dev
```

---

## 🔑 متغيرات البيئة (Environment Variables)

يوجد توثيق شامل في ملف [`.env.example`](.env.example). أبرز المتغيرات المطلوبة:

### 1. إعدادات السيرفر والمصادقة (Core Server)
| المتغير | الوصف | مثال / القيمة |
|---|---|---|
| `PORT` | منفذ تشغيل سيرفر Express | `5000` |
| `NODE_ENV` | وضع التشغيل | `development` / `production` |
| `SESSION_SECRET` | نص التشفير السري للجلسات | `your-super-secret-key` |
| `ENCRYPTION_KEY` | مفتاح تشفير البيانات الحساسة (Base64, 32 bytes) | `AES-256-GCM Key` |

### 2. قواعد البيانات والذاكرة المؤقتة (Databases & Caching)
| المتغير | الوصف |
|---|---|
| `DATABASE_URL` | رابط الاتصال بقاعدة بيانات PostgreSQL |
| `MONGO_URI` | رابط الاتصال بقاعدة بيانات MongoDB |
| `REDIS_URL` | رابط الاتصال بخادم Redis (أو استخدام `REDIS_SENTINELS`) |

### 3. تطبيق ديسكورد (Discord Application Credentials)
| المتغير | الوصف |
|---|---|
| `DISCORD_CLIENT_ID` | Client ID الخاص بتطبيق Discord |
| `DISCORD_CLIENT_SECRET` | Client Secret الخاص بتطبيق Discord |
| `DISCORD_BOT_TOKEN` | توكن البوت (Bot Token) |
| `DISCORD_CALLBACK_URL` | رابط العودة بعد تسجيل الدخول عبر Discord OAuth2 |

### 4. خدمات الذكاء الاصطناعي (AI Keys & Providers)
| المتغير | الوصف |
|---|---|
| `OPENAI_API_KEY` | مفتاح API الخاص بـ OpenAI |
| `OPENROUTER_API_KEY` | مفتاح API الخاص بـ OpenRouter |
| `GEMINI_API_KEY` | مفتاح API الخاص بـ Google Gemini |

### 5. المراقبة والتتبع (Observability & Tracking)
| المتغير | الوصف |
|---|---|
| `SENTRY_DSN` | رابط تتبع الأخطاء Sentry DSN |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | نقطة تجميع OpenTelemetry / Jaeger (مثال: `http://localhost:4318`) |
| `METRICS_TOKEN` | توكن حماية نقطة القياس المترية `/metrics` |

---

## 📦 النشر والتشغيل (Deployment & Ops)

### الأوامر البرمجية الأساسية

```bash
# تشغيل خادم التطوير (Server + Bot + React Frontend)
npm run dev

# بناء المشروع للإنتاج (Production Build)
npm run build

# تشغيل النسخة المبنية (Start Production Server)
npm start

# إرسال تحديثات المخطط لقاعدة البيانات (Drizzle Push)
npm run db:push

# فحص أنواع TypeScript
npm run check
```

### النشر عبر Docker
```bash
# بناء والتشغيل عبر Docker Compose
docker compose -f docker-compose.yml up --build -d
```

### النشر على Kubernetes (K8s)
تتوفر مانفيستات الموارد داخل مجلد [`k8s/`](k8s/) للتشغيل على بيئات Kubernetes الإنتاجية.

---

## 📑 أدلة التصحيح والتشغيل (Runbook Index)

يحتوي مجلد [`docs/runbooks/`](docs/runbooks/) على 18 دليل تشغيل مباشر لمواجهة وسيناريوهات الأعطال وإدارتها بالكامل:

| الدليل (Runbook) | السيناريو والمهمة |
|---|---|
| [`db-failover.md`](docs/runbooks/db-failover.md) | التعامل مع تعطل قاعدة PostgreSQL الرئيسية (Primary Failover) |
| [`redis-outage.md`](docs/runbooks/redis-outage.md) | انقطاع أو عدم استجابة خادم Redis |
| [`bot-crash.md`](docs/runbooks/bot-crash.md) | تعطل جميع عمال البوت (Bot Worker Crash) |
| [`ddos.md`](docs/runbooks/ddos.md) | هجمات حجب الخدمة وزيادة الحركة المفاجئة (DDoS / Traffic Spike) |
| [`data-breach.md`](docs/runbooks/data-breach.md) | تسريب توكن أو اختراق بيانات (Token Leak / Data Breach) |
| [`ai-provider-down.md`](docs/runbooks/ai-provider-down.md) | توقف موفر خدمة الذكاء الاصطناعي (AI Provider Outage) |
| [`queue-backlog.md`](docs/runbooks/queue-backlog.md) | تراكم المهام في طابور BullMQ بأكثر من 10 آلاف مهمة |
| [`restore-postgres.md`](docs/runbooks/restore-postgres.md) | استعادة قاعدة PostgreSQL من النسخ الاحتياطي في S3 |
| [`restore-mongo.md`](docs/runbooks/restore-mongo.md) | استعادة قاعدة MongoDB من S3 |
| [`rotate-discord-token.md`](docs/runbooks/rotate-discord-token.md) | تدوير توكن البوت بدون توقف الخدمة (Zero-Downtime Token Rotation) |
| [`json-archive.md`](docs/runbooks/json-archive.md) | الاستعلام عن أرشيف ملفات JSON القديمة |
| [`tail-logs.md`](docs/runbooks/tail-logs.md) | تتبع وتصفية السجلات المنظمة (Structured Logs) |
| [`db-tuning.md`](docs/runbooks/db-tuning.md) | تحسين أداء الاستعلامات الضخمة وتعديل ضبط قواعد البيانات |
| [`redis-keyspace.md`](docs/runbooks/redis-keyspace.md) | توزيع ومحيط المفاتيح داخل Redis |
| [`sharding-notes.md`](docs/runbooks/sharding-notes.md) | إعدادات وجاهزية الشاردنج (Sharding Readiness) |
| [`dr-drill-results.md`](docs/runbooks/dr-drill-results.md) | نتائج تمارين التعافي من الكوارث (DR Drill RTO/RPO) |
| [`load-test-results.md`](docs/runbooks/load-test-results.md) | نتائج اختبارات الحمل والأداء الجسيم |
| [`input-validation-audit.md`](docs/runbooks/input-validation-audit.md) | تدقيق أمان فحص وتطهير المدخلات |

---

## 🗺️ خريطة الطريق والتقدم (Roadmap)

### 🟢 مكتمل (Completed Phases)
- [x] إزالة الكود القديم وإعادة صياغة البنية التحتية بالكامل.
- [x] إنشاء بنية تحتية مشتركة للتشفير والـ middleware ومعدل الطلبات.
- [x] تقسيم `routes.ts` إلى 14 Module منفصل ومستقل.
- [x] تأمين وحفظ جميع المفاتيح الحساسة داخل `.env`.
- [x] إعداد البنية السحابية المتقدمة (Docker, OpenTelemetry, Prometheus, Grafana, Sentry).
- [x] إنشاء 18 دليل تشغيل تفصيلي (Runbooks).

### 🟡 قيد التطوير والتحسين (Active Engineering)
- [ ] استكمال تحويل باقي أجزاء البوت إلى TypeScript بنسبة 100%.
- [ ] تقسيم المكونات الضخمة في الواجهة الأمامية (`TicketSettings.tsx`, `Login.tsx`, `custom-actions.tsx`).
- [ ] إضافة التقسيم الديناميكي (Lazy Loading) لجميع الصفحات الكبيرة.

### 🟣 الرؤية المستقبلية (Future Roadmap)
- 🤖 **Agent أذكى**: توسيع قدرات البوت لاتخاذ قرارات آليه معقدة داخل السيرفر بناءً على الذكاء الاصطناعي.
- 🌐 **دعم كامل لتعدد اللغات (i18n)**: التبديل التلقائي بين العربية والإنجليزية والفرنسية للواجهة والبوت.
- ⚡ **تحديثات لحظية WebSocket**: ربط الأحداث المباشرة من البوت مباشرة بلوحة التحكم لحظياً.

---

## 📄 الترخيص (License)

هذا المشروع مرخص بموجب رخصة **MIT**. لمزيد من التفاصيل، راجع ملف [`SECURITY.md`](SECURITY.md).

---

<p align="center">
  <b>تم التطوير والتحسين بواسطة فريق Dorx 🚀</b>
</p>
