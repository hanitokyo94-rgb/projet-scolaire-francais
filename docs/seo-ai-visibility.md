# SEO + AI Visibility — دليل Drox

> آخر تحديث: 2026-09-25 · النطاق: https://droxbot.online

## ما الذي أُضيف؟

### 1. ملفات الاكتشاف (ديناميكية، تُبنى من محتوى الموقع الحقيقي)

| المسار | الوظيفة |
|---|---|
| `/robots.txt` | يسمح صراحةً لكل زواحف البحث والـ AI (Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-User, Claude-SearchBot, anthropic-ai, PerplexityBot, Perplexity-User, Google-Extended, Applebot(-Extended), YouBot, Bytespider, CCBot, Amazonbot, Meta-ExternalAgent...) ويمنع `/api/`, `/dashboard`, `/admin`, `/uploads/` + يعلن Sitemap |
| `/sitemap.xml` | الصفحات الثابتة + كل `/blog/:slug` وكل `/docs/:slug` من مخزن المحتوى (Postgres أو الملف المحلي) — يتحدث تلقائياً مع كل مقال جديد |
| `/llms.txt` | وفق مواصفة llmstxt.org: عنوان H1 + ملخص blockquote + أقسام Docs/Blog/Pages بروابط |
| `/llms-full.txt` | المحتوى الكامل نصاً: نظرة عامة (EN/AR) + الأسعار + المزايا + كل مقال دوكس وكل تدوينة |
| `/:key.txt` | ملف IndexNow — يُفعّل تلقائياً عند إضافة `INDEXNOW_KEY` إلى البيئة |

### 2. عرض HTML كامل للزواحف (Bot Rendering)

الموقع SPA (كل المحتوى يُبنى بالجافاسكربت)، ومعظم زواحف الـ AI لا تنفذ JS — فكانوا يرون صفحة فارغة. الآن:

- عند ورود طلب من زاحف معروف (User-Agent) على صفحة عامة (`/`, `/home`, `/login`, `/pricing`, `/blog`, `/blog/:slug`, `/docs`, `/docs/:docId`) يُعاد **HTML كامل بدون سكربتات** فيه:
  - title/description فريدة + canonical مطلق
  - Open Graph + Twitter Cards كاملة (الصورة `/drox-perview.png` 1679×875)
  - JSON-LD: Organization, SoftwareApplication (BotApplication/Discord + featureList), WebSite, BlogPosting (التدوينات), TechArticle + BreadcrumbList (الدوكس), FAQPage (16 سؤالاً حقيقياً مستخرجاً حرفياً من قسم الأسئلة الشائعة)
  - المحتوى النصي الكامل (تحويل markdown-lite إلى HTML)
  - `lang`/`dir` صحيحان (عربي RTL للمحتوى العربي)
- الزواحف على `/dashboard` والصفحات الخاصة تحصل على `X-Robots-Tag: noindex, nofollow` (حماية من فهرسة لوحة التحكم)
- المستخدم البشري **لا يتأثر إطلاقاً** — نفس الـ SPA السابق

### 3. تحسينات client/index.html

- عنوان ووصف محسّنان + `robots` + canonical + `theme-color` + `color-scheme`
- Open Graph وTwitter Cards كاملة بصورة مطلقة الصحة وبأبعاد صحيحة
- أيقونات 64/512 + `apple-touch-icon` + `site.webmanifest` (جديد)
- 3 × JSON-LD ثابتة (Organization + WebSite + SoftwareApplication)
- **حذف 25 عائلة خطوط Google لم تكن مستخدمة** (كانت تُحمَّل عند كل زيارة!) — الخطوط الفعلية: Geist Sans/Mono من jsdelivr + Plex Arabic محلي + Playfair Display (محرر البانرات فقط)

## الملفات

| ملف | النوع |
|---|---|
| `server/seo/html.ts` | جديد — أدوات HTML/escape + محول markdown-lite |
| `server/seo/seo-content.ts` | جديد — محتوى ثنائي اللغة للرئيسية/الأسعار (من وثائق المستودع فقط) |
| `server/seo/bot-render.ts` | جديد — كشف الزواحف + عرض الصفحات |
| `server/seo/llms.ts` | جديد — robots/sitemap/llms.txt/llms-full.txt/IndexNow |
| `server/seo/faq-data.ts` | مولَّد — أسئلة FAQ مستخرجة حرفياً |
| `server/seo/seo-index.ts` | جديد — نقطة التسجيل الواحدة |
| `server/index.ts` | تعديل — استيراد `registerSeo` وتسجيله قبل الـ SPA fallback |
| `client/index.html` | إعادة بناء الـ head |
| `client/public/site.webmanifest` | جديد |
| `scripts/extract-faq.mjs` | جديد — يعيد توليد faq-data.ts بعد أي تعديل على الأسئلة الشائعة |
| `scripts/seo-verify.ts` | جديد — اختبارات HTTP حقيقية لكل المسارات |
| `scripts/debug-*.ts/.mjs`, `scripts/.seo-verify.cjs`, `.env.seo-test` | ملفات تشخيص مؤقتة — يمكن حذفها بأمان |

## كيف تُحدَّث؟

- **مقال جديد/معدل** (من لوحة الأدمن أو الـ agent): يظهر تلقائياً في sitemap وllms.txt — لا خطوة إضافية.
- **تعديل أسئلة FAQ** في `client/src/pages/Docs/sections/FaqLegal.tsx`: شغّل `node scripts/extract-faq.mjs` ثم أعد البناء.
- **تغيير DOMAIN**: عدّل fallback `https://droxbot.online` في `server/seo/html.ts` أو اضبط `SITE_URL` في البيئة.

## اختبار محلي

```bash
# اختبارات التحقق (42 فحصاً)
npx esbuild scripts/seo-verify.ts --bundle --platform=node --format=esm --packages=external --outfile=scripts/.seo-verify.mjs
node scripts/.seo-verify.mjs

# محاكاة Googlebot على الرئيسية
curl -A "Mozilla/5.0 (compatible; Googlebot/2.1)" http://localhost:1096/ | head -50

# محاكاة GPTBot على تدوينة
curl -A "GPTBot/1.0" http://localhost:1096/blog/drox-new-version-launch | head -50

# الملفات
curl http://localhost:1096/robots.txt
curl http://localhost:1096/sitemap.xml
curl http://localhost:1096/llms.txt
curl http://localhost:1096/llms-full.txt
```

## خطوات خارج الكود (مطلوبة للتفعيل الفعلي)

### Google Search Console
1. افتح https://search.google.com/search-console وأضف خاصية `droxbot.online` (Domain property).
2. تحقق من الملكية عبر DNS (TXT record).
3. أرسل `https://droxbot.online/sitemap.xml` من قسم Sitemaps.
4. استخدم URL Inspection لطلب فهرسة `/` و`/pricing` و`/blog` و`/docs`.

### Bing Webmaster Tools
1. https://www.bing.com/webmasters — استورد الموقع من GSC أو أضفه بتحقق DNS.
2. أرسل نفس الـ sitemap. (Bing يغذي Copilot/ChatGPT search جزئياً).

### IndexNow (Bing + Yandex + Seznam فوراً)
1. ولّد مفتاحاً: `node -e "console.log(require('crypto').randomBytes(16).toString('hex'))"`.
2. أضف `INDEXNOW_KEY=<المفتاح>` إلى بيئة السيرفر (بدون إعادة بناء).
3. تحقق: `curl https://droxbot.online/<المفتاح>.txt` يجب أن يطبع المفتاح.
4. أرسل الروابط: `curl -X POST https://api.indexnow.org/indexnow -H "Content-Type: application/json" -d '{"host":"droxbot.online","key":"<المفتاح>","keyLocation":"https://droxbot.online/<المفتاح>.txt","urlList":["https://droxbot.online/","https://droxbot.online/pricing"]}'`.
5. كرر الإرسال عند نشر مقال جديد.

### التحقق من الوصول للزواحف
- تأكد أن nginx/الجدار الناري لا يمنع User-Agents الخاصة بالزواحف.
- راقب اللوجات: `grep -E "GPTBot|ClaudeBot|PerplexityBot" /var/log/nginx/access.log`.

### بناء السلطة (Off-page)
- أضف البوت إلى **أدلة بوتات ديسكورد** (top.gg, discord.me, bots.ondiscord.xyz...) بروابط للنطاق — أقوى مصدر backlinks لبوتات ديسكورد.
- فعّل **Discord App Directory** بوصف منتج غني بالكلمات المفتاحية.
- انشر مقالات المدونة بانتظام (أسئلة حقيقية يبحث عنها أصحاب السيرفرات: "حماية سيرفر ديسكورد من الريد"، "أفضل بوت ترحيب"...).
- تأكد من أن صفحات العرض على top.gg تحمل روابط canonical للنطاق.

## ملاحظات صدق مهمة

- **llms.txt**: لا يوجد إعلان رسمي من OpenAI/Anthropic/Google أنهم يستخدمونه في الإنتاج حتى الآن — لكنه معيار ناشئ بلا تكلفة، ونشره مع llms-full.txt يضمن جاهزية الموقع لأي agent يطلبه.
- **FAQPage** مبني على أسئلة حقيقية من قسم FAQ فقط، دون اختلاق.
- **datePublished** للتدوينات لا يُنشر إلا إذا وُجد تاريخ ISO صريح (حقل `date` الحالي نص عرض عربي — يُفضل إضافة حقل ISO مستقبلاً عند إنشاء المقالات).
