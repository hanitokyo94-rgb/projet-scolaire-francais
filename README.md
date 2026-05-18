# Dorx Agent Discord

بوت ديسكورد متكامل مع لوحة تحكم ويب — إدارة السيرفر بالكامل من مكان واحد.

> **حالة المشروع:** قيد التطوير — هيكلة الكود جارية (40% مكتمل)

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

## الترخيص

MIT
