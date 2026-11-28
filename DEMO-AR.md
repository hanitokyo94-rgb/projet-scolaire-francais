# DORX — النسخة التجريبية (Demo Build)

هذه نسخة معدّلة من `dorx-agent-discord` وفق طلبك:

1. **Landing page القديم بنموذج الوردة (Lily/Orbit)** — مسترجَع من الكوميت `d3531c0` (2026-10-01، قبل شهر تقريباً من اليوم 2026-11-27)، وهو آخر شكل للصفحة قبل أن يستبدله الكوميت `afdcc48` (2026-11-23) بتصميم Landing v3.
2. **الدخول الافتراضي demo** — زر الدخول ينفّذ تسجيل دخول تجريبي فوري بنقرة واحدة (بدون Discord OAuth حقيقي) عبر نظام `OAUTH_MOCK` الموجود أصلاً في المشروع.
3. **صفحة واحدة فقط بعد الدخول: دردشة الوكيل `/agent`** — كل الصفحات الأخرى (Dashboard، Pricing، Blog، Docs، Admin...) محذوفة من التوجيه: أي رابط آخر يرتد إلى `/agent` إذا كنت مسجلاً، أو إلى الـ landing إذا لم تكن مسجلاً. السايدبار نفسه يعرض قسم الوكيل (AGENT) فقط.

---

## التشغيل (خطوتان)

```bash
# 1) التثبيت (يوجد تعارض peer-deps معروف في المشروع — استخدم legacy-peer-deps)
npm install --legacy-peer-deps

# 2) بناء الواجهة
./node_modules/.bin/vite build

# 3) تشغيل postgres مدمج في التيرمينال الأول (جدول users في postgres —
#    تسجيل الدخول لا يعمل بدونه)
./node_modules/.bin/tsx scripts/demo-postgres.ts

# 4) في تيرمينال ثانٍ: إنشاء جداول قاعدة البيانات (أول مرة فقط)
./node_modules/.bin/drizzle-kit push

# 5) في التيرمينال الثاني أيضاً: تشغيل السيرفر (mongo + redis في الذاكرة)
OAUTH_MOCK=1 ./node_modules/.bin/tsx scripts/run-preview.ts
```

ثم افتح: **http://127.0.0.1:3000**

> ملف `.env` الجاهز للتجربة مرفق في `.env.demo` — انسخه إلى `.env` قبل التشغيل:
> `cp .env.demo .env`

## ماذا يحدث عند التشغيل؟

1. تفتح الـ landing القديم (الوردة Lily مع مدار Orbit وتتبع الماوس) — كما كان قبل شهر تماماً.
2. اضغط زر الدخول → جلسة تجريبية فورية (`preview-user`) بدون أي خطوة خارجية.
3. ينتقل التطبيق تلقائياً إلى صفحة دردشة الوكيل `/agent` — الواجهة الوحيدة الموجودة.
4. جرّب أي رابط آخر (مثل `/dashboard` أو `/pricing`) → يرتد تلقائياً إلى `/agent`.

## لكي يرد الوكيل فعلياً في الدردشة

محرك الوكيل يستخدم مزوّد AI متوافق مع OpenAI. ضع مفتاحك الحقيقي في `.env`:

```
AI_BASE_URL=https://api.ktai.io/v1
AI_MODEL=gpt-5.4-nano
AI_API_KEY=<مفتاحك هنا>
```

بدون المفتاح: الصفحة والدردشة يعملان والإرسال يبدأ، لكن ردّ الذكاء الاصطناعي سيفشل برسالة خطأ لطيفة.

## الملفات التي عُدّلت (كلها موثّقة بتعليقات `Demo build`)

| الملف | التعديل |
|---|---|
| `client/src/pages/Login/**` + `client/public/images/lily-*.png` | استرجاع landing الوردة القديم من كوميت `d3531c0` |
| `client/src/lib/demo.ts` | مفتاح الوضع التجريبي `IS_DEMO` (جديد) |
| `client/src/pages/Login/hooks/useLogin.ts` | الدخول التجريبي الفوري = الافتراضي |
| `client/src/pages/Login/index.tsx` | انتقال تلقائي إلى `/agent` بعد الدخول + زر Dashboard → `/agent` |
| `client/src/pages/AuthCallback/index.tsx` | التوجيه بعد الدخول → `/agent` في وضع الـ demo |
| `client/src/components/app/router.tsx` | راوتر demo (landing + `/agent` فقط) — الراوتر الإنتاجي الكامل محفوظ داخل الملف ويُفعَّل بـ `VITE_DEMO_MODE=0` |
| `client/src/components/sidebar/navData.tsx` | السايدبار يعرض قسم AGENT فقط في وضع الـ demo |
| `client/src/pages/Agent/user-agent-chats.ts` + `server/routes/user-agent.routes.ts` | إضافة هوية المستخدم التجريبي (`1268500000000000001`) لقائمة المسموح لهم بالوكيل |
| `scripts/demo-postgres.ts` | تشغيل postgres مدمج للتجربة (جديد — تسجيل الدخول يحتاج جدول users في postgres) |
| `.env.demo` | قالب متغيرات البيئة التجريبية (جديد) |

## الرجوع للنسخة الإنتاجية الكاملة

```bash
# بناء مع تعطيل وضع الـ demo (يرجع Discord OAuth الحقيقي + كل الصفحات)
VITE_DEMO_MODE=0 ./node_modules/.bin/vite build
```

> ⚠️ لا تفعّل `OAUTH_MOCK=1` في بيئة يخدمها مستخدمون حقيقيون — هذا مكتوب أيضاً في تعليقات كود المشروع الأصلي.

## رابط معاينة عام (نفق Cloudflare)

سيرفر التطبيق يعمل محلياً على المنفذ 3000. لمشاركته عبر الإنترنت:

```bash
# cloudflared — نفق سريع مجاني بدون حساب
/home/z/my-project/tools/cloudflared tunnel --url http://127.0.0.1:3000 --protocol http2
```

سيطبع الرابط العام `https://<اسم-عشوائي>.trycloudflare.com` — افتحه في المتصفح:
تدفق الدخول والتحويلات يعمل عبره مباشرة (السيرفر يفرض https لأي دومين عام).

ملاحظات:
- النفق السريع يعطي رابطاً عشوائياً **جديداً عند كل تشغيل** — لرابط ثابت يلزم نفق
  مسمى بحساب Cloudflare (`cloudflared tunnel login` ثم `--cred-file`).
- المراقب `scripts/watch-demo.sh` (شغّله بالخلفية) يعيد تشغيل postgres والسيرفر
  والنفق تلقائياً إذا ماتت، ويكتب الرابط الحالي في `tools/tunnel-url.txt`.
