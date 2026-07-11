# Drox — نظام التسعير والفوترة القائم على الرصيد (Master Plan)

## Context (لماذا هذا التغيير)

المستند `docs/NEW_PRICING_SYSTEM.md` يصف نظام تسعير متكامل قائم على **رصيد الذكاء الاصطناعي (AI Credits)**: كل عملية AI تخصم من رصيد السيرفر، والاشتراك يمنح رصيدًا شهريًا، مع نماذج بمضاعفات تكلفة، Top-Up، أكواد خصم، أكواد رصيد، فوترة، وتحليلات — والأهم: **كل شيء يُدار من لوحة الإدارة دون تعديل الكود**.

النظام الحالي يملك أساسًا قويًا (اشتراكات Free/PRO/MAX، تجربة مجانية، PayPal، أكواد اشتراك، لوحة إدارة، حدود يومية بالعدّ) لكن **محرك الرصيد غير مبني** — الـ schema موجودة (`transactions`, `userBalances`, `costMicroCredits` في usage-event) لكنها غير موصولة. الحدود الحالية بعدّ العمليات اليومي (100/30) ستُستبدل بخصم الرصيد.

### قرارات معمارية مثبتة (من المستخدم)
1. **الرصيد لكل سيرفر (Guild)** — نبني جدول `guild_balances` جديد (لا نعيد استخدام `userBalances` لكل مستخدم).
2. **الاشتراك يمنح رصيدًا محددًا** — مثال: اشتراك Pro يمنح $50 رصيد AI. قيمة المنحة وسعر الاشتراك وكل القيم **قابلة للتعديل من الواجهة**.
3. **كل القيم DB-driven من البداية** — الأسعار، الحدود، تكاليف العمليات، مضاعفات النماذج، المميزات، الضريبة — كلها في جداول قابلة للتعديل.
4. **خطة master مقسّمة لمراحل** تُنفّذ بالترتيب.

### مبادئ التصميم (توسّع + كود نظيف)
- **قابلية التوسع أولًا**: لا رقم مثبَّت في الكود. أي باقة/نموذج/عملية/عملة جديدة تُضاف من اللوحة بلا تعديل كود. الجداول مصمّمة بمفاتيح مرنة (op keys، tiers، scopes) تقبل قيمًا مستقبلية.
- **مصدر حقيقة واحد**: طبقة `pricingConfigRepo` هي المصدر الوحيد للأسعار/التكاليف — الـ backend وال�� bot والـ UI كلها تقرأ منها. حذف الأسعار المثبتة من `paypal.ts` و`subscriptions/constants.ts` تدريجيًا لصالحها.
- **فصل الاهتمامات**: خدمات نقية (`pricing.service`, `entitlements`) منفصلة عن المسارات (routes) وعن الوصول للبيانات (repos). البوت والسيرفر يتشاركان المنطق عبر `shared/`.
- **ذرّية وأمان مالي**: كل حركة رصيد عبر معاملة DB واحدة (`SELECT FOR UPDATE` + ledger + `idempotencyKey`) — لا خصم/منح مزدوج، لا رصيد سالب.
- **نمط متسق**: كل repo/route/tab/page جديد يتبع النمط الموجود (createMigratingRepo، AdminPanel tabs، useAppTheme/RTL) — لا اختراع أنماط جديدة.

### ملاحظة تسوية جوهرية: سعر الاشتراك ≠ الرصيد الممنوح
- **سعر الاشتراك** = ما يدفعه العميل (حاليًا PRO=$7، MAX=$14 في `paypal.ts` + `subscriptions/constants.ts`).
- **الرصيد الممنوح** = رصيد AI يُضاف للسيرفر عند الاشتراك (PRO=$50، MAX=$100 حسب المستند).
- محوران منفصلان، كلاهما يُخزَّن في جدول `plans` ويُعدَّل من اللوحة.

---

## البنية الأساسية المُعاد استخدامها (Reuse — لا نعيد البناء)

| المكوّن | المسار | الاستخدام |
|---|---|---|
| نقطة خصم الرصيد الوحيدة | `discord_bot/services/ai.service.js` → `executeWithFallback()` (سطر 124) | كل نداء LLM يمرّ هنا؛ نخصم الرصيد لكل نداء |
| حلقة الوكيل (×8 نداءات) | `discord_bot/core/agent-loop.js` → `runAgentLoop` (MAX_ITERATIONS=8) | الخصم لكل نداء لا لكل رسالة |
| نمط الخصم الذرّي المُثبَت | `server/db/postgres/repos/billing.integration.test.ts` | `db.transaction` + `SELECT ... FOR UPDATE` + تحديث الرصيد + إدراج ledger + `idempotencyKey` |
| Schema المقاييس (جاهزة) | `server/db/mongo/schemas/usage-event.schema.ts` | `model, inputTokens, outputTokens, costMicroCredits, durationMs, success, type` |
| نمط الـ repo | `shared/repos/registry.ts` + `interfaces.ts` + `createMigratingRepo` | `jsonDocumentRepo` سطر 76 سابقة لـ Pg repo مباشر بدون migrating wrapper |
| فوترة PayPal (recurring) | `server/lib/paypal.ts` + `client/.../PayPalCheckout.tsx` | إعادة استخدام لـ Top-Up (orders/capture) |
| أكواد | جدول `redeemCodes` (`domain.ts` سطر 101) بعمود `type` | توسيع لـ credit codes؛ discount codes جدول مستقل |
| config عام موجود | `botGlobalConfig` (`admin.ts` سطر 139، key-value) | إعادة استخدام لـ billingConfig (ضريبة/عملات/trial) |
| char usage precedent | `ai.service.js` `_updateCharUsage` (سطر 254) | سابقة عاملة لمقاييس per-model/per-day |
| لوحة الإدارة | `client/src/pages/AdminPanel/` (تبويبات) + `admin-panel.routes.ts` | إضافة تبويبات بنفس النمط |
| صفحة الفوترة | `client/src/pages/Billing/index.tsx` | توسيع بالأقسام الجديدة |
| تحذيرات الانتهاء (نمط DM) | `subscription.routes.ts` `checkExpiredSubs()` | سابقة لإشعارات الرصيد/الاشتراك |
| الثيم/الترجمة/RTL | `useAppTheme()`, `useTranslation()`, `dir=rtl` | كل صفحة جديدة |

> ⚠️ **تصحيح**: `notification-history.schema.ts` مخصص لإشعارات السوشيال (YouTube/TikTok) — **لا يُعاد استخدامه** للفوترة؛ نبني schema إشعارات فوترة جديد.

---

## المراحل (Phases)

### Phase 1 — طبقة البيانات القابلة للتعديل (DB Schema + Seed)
الأساس: كل القيم في جداول قابلة للتعديل من اللوحة، بلا أي رقم مثبَّت.

**ملف جديد `server/db/postgres/schema/billing.ts`:**
- `guildBalances` — `guildId` (PK, FK→guilds cascade)، `balance` numeric(18,6) default 0، `currency` default USD، `version` int (قفل تفاؤلي)، `updatedAt`.
- `opCosts` — تكاليف العمليات: `key` (PK: `ai_message`|`image`|`action`|`voice`، مفتوح لإضافات)، `costUsd` numeric، `active`، `updatedAt`. (بدائل: 0.01/0.02/0.03.)
- `modelTiers` — فئات المضاعفات: `tier` (PK: `lite`|`standard`|`pro`|`ultra`)، `multiplier` numeric default 1، `label`، `sortOrder`. (×1/×1.5/×2/×3.)
- `discountCodes` — `code` (PK)، `kind` (`percent`|`fixed`)، `value` numeric، `scope` (`subscription`|`topup`|`all`)، `startsAt`، `expiresAt`، `maxUses`، `usedCount`، `oncePerUser` bool، `oncePerGuild` bool، `active`، `createdBy`، `createdAt`.
- `discountRedemptions` — `id`، `code` FK، `userId`، `guildId`، `usedAt` (لفرض once-per-user/guild + سجل الاستخدام).
- `topupPackages` — حزم الشحن القابلة للتعديل: `id`، `amountUsd`، `label`، `bonusUsd` (رصيد إضافي اختياري)، `active`، `sortOrder`.
- `billingNotifications` (Mongo schema بدل Pg — نمط `usage-event`) — `guildId`، `type` (`low_balance`|`empty_balance`|`sub_expiring`|`topup_success`|`redeem_success`|`discount_success`|`transfer_complete`|`data_deleted`)، `sentAt`، `metadata` (لمنع التكرار مثل نمط near-expiry الموجود).
- `dataTransfers` — سجل عمليات النقل: `id`، `fromGuildId`، `toGuildId`، `userId`، `transferredAt` (لفرض قيد 14 يوم).
- `creditCodeRedemptions` — سجل استخدام أكواد الرصيد (نظير `discountRedemptions` لكن للأكواد type `credit`): `id`، `code` FK، `userId`، `guildId`، `redeemedAt`. **حرج**: بدونه لا يمكن فرض once-per-user/guild/maxUses لأكواد الرصيد ولا بناء "سجل الاستخدام" في اللوحة.

**توسيع `usage-event.schema.ts` (Mongo)** — الحقول الحالية (`model, inputTokens, outputTokens, costMicroCredits, durationMs, success, type, userId, guildId`) تنقصها حقول Usage Logs المطلوبة صراحةً في المستند: إضافة **`balanceBefore`** و**`balanceAfter`** (numeric) — يُكتبان في `chargeGuild` (Phase 3). `userId`/`guildId` موجودان أصلًا.

**توسيع `plans` (`subscriptions.ts`)** — استخدام عمود `features` jsonb الموجود ليحمل مخطط الاستحقاق الكامل:
```
{ creditGrant: 50, creditRenewal: "monthly",
  limits: { ticketPanel: 3, applicationPanel: 3, suggestionPanel: 3, feedbackPanel: 3 },
  features: { aiCharacters: false, botCustomization: false, advancedProtection: false, dataTransfer: true },
  allowedModelTiers: ["lite","standard","pro"] }
```
+ عمود `creditGrant` numeric صريح، + عمود `sortOrder` للترتيب في UI.

**توسيع `aiModels` (`admin.ts` سطر 81)** — إضافة عمود `costTier` text (default `lite`) لربط كل نموذج بمضاعف تكلفة + عمود `allowedPlans` text[] (اختياري، أو يُشتق من allowedModelTiers).

**توسيع `redeemCodes` (`domain.ts` سطر 101)** — استغلال `type`: `subscription` (حالي) + `credit` (جديد). أكواد الرصيد في `value` jsonb: `{ creditAmount, allowedPlans, oncePerUser, oncePerGuild, startsAt, expiresAt }`. الحدّ الأقصى للاستخدام عبر عمودَي `maxRedemptions`/`redeemedCount` الموجودين أصلًا في الجدول.

**`billingConfig`** — إعادة استخدام `botGlobalConfig` (key-value موجود): مفاتيح `tax.percent`، `currency.default`، `currency.enabled`، `trial.days`، `trial.credit`، `trial.allowReactivation`، `transfer.cooldownDays`، `balance.lowThreshold`.

**Seed** (`server/db/postgres/schema/seed.ts` أو migration) — **حرج**: تعبئة `plans` بأربع باقات كاملة **بما فيها `free_trial`** (المستند: Free Trial له tier=Lite وpanels=محدود ورصيد تجريبي) + `free`/`pro`/`max`، إضافة `opCosts`، `modelTiers`، `topupPackages` بقيم افتراضية. مثال منح الرصيد: free_trial=trial.credit، free=رصيد شهري صغير، pro=50، max=100. بدون seed يتعطّل النظام لأن الكود سيقرأها. القيم الحالية (7/14) تبقى للأسعار حتى تُعدَّل من اللوحة.

**Migration SQL** في `server/db/postgres/migrations/` (يدوي بنمط 0001-0003) + تحديث `schema/index.ts`.

**تحقق:** `drizzle-kit generate` نظيف؛ seed يعمل؛ استعلام يدوي يؤكد الصفوف.

---

### Phase 2 — طبقة الـ Repos والوصول الذرّي للرصيد
**`interfaces.ts` — واجهات جديدة:**
- `IGuildBalanceRepo`: `getByGuildId`, `ensure(guildId)`, `credit(guildId, amount, meta)`, `debit(guildId, amount, meta)` (ذرّي، يرمي `InsufficientCreditsError`).
- `IPricingConfigRepo`: `getPlans/getPlan`, `getOpCosts`, `getModelTiers`, `getTopupPackages`, `getBillingConfig` (Redis cache قصير مثل `PgSubscriptionRepo`).
- `IDiscountCodeRepo`: `getByCode`, `validate(code, ctx)`, `recordRedemption`, CRUD، `listRedemptions`.
- توسيع `ITransactionRepo` بـ `getByGuildId(guildId)` + فلترة بالنوع (لـ Credit History/Billing Activity).

**Repos جديدة في `server/db/postgres/repos/`:**
- `pg-guild-balance.repo.ts` — **القلب الحرج**. `debit()` بالنمط المُثبَت في `billing.integration.test.ts`:
  ```
  db.transaction(async tx => {
    const [bal] = await tx.select().from(guildBalances).where(eq(...)).for("update");
    if (Number(bal.balance) < amount) throw new InsufficientCreditsError();
    await tx.update(guildBalances).set({ balance: sql`balance - ${amount}`, version: sql`version+1`, updatedAt });
    await tx.insert(transactions).values({ type:"debit", amount, balanceAfter, guildId, idempotencyKey, description, reference });
  })
  ```
  `credit()` عكسه. `idempotencyKey` يمنع الازدواج.
- `pg-pricing-config.repo.ts`, `pg-discount-code.repo.ts`, `pg-topup-package.repo.ts`.
- JSON fallback impls في `shared/repos/json/` بنمط `json-transaction.repo.ts`.
- خطأ مطبوع مشترك: `shared/errors/insufficient-credits.error.ts` (يستورده البوت CommonJS والسيرفر TS).

**`registry.ts`** — تسجيل `guildBalanceRepo`, `pricingConfigRepo`, `discountCodeRepo`, `topupPackageRepo` (Pg مباشر أو migrating).

**خطر رئيسي:** الخصم عبر 8 iterations. `SELECT FOR UPDATE` يسلسل لكل guild؛ `idempotencyKey = ${messageId}:${iteration}` فريد.

**تحقق:** اختبار vitest (testcontainers) بنمط `billing.integration.test.ts` — خصم متزامن ×8 لا ينتج رصيدًا سالبًا ولا خصمًا مزدوجًا؛ اختبار حافة الرصيد الصفري.

---

### Phase 3 — محرك المقاييس والخصم في البوت
**`discord_bot/services/pricing.service.js` (جديد):**
- `resolveCost(opType, modelId)` — يقرأ `opCosts` + `modelTiers` + `aiModels.costTier` عبر registry → `cost = base × multiplier`.
- `chargeGuild(guildId, cost, meta)` — `guildBalanceRepo.debit` + `usageRepo.save(guildId, { userId, type, model, inputTokens, outputTokens, costMicroCredits, durationMs, success })` (الحقول موجودة، البوت لا يمرّرها اليوم). يُسجّل الرصيد قبل/بعد (لـ Usage Logs).
- `hasCredit(guildId, minCost)` — فحص مسبق.
- `getModelTierAccess(planCode)` — الفئات المسموحة للباقة (لتقييد النماذج).

**تعديل `executeWithFallback` (`ai.service.js` سطر 124):**
- تمرير `guildId`/`userId`/`opType` كمعاملات (حاليًا askAI/askOwnerDmAI/handleCharacterAI تستدعيه).
- **فحص مسبق** قبل النداء: `hasCredit(guildId, minCost)` → إن غير كافٍ، رمي `InsufficientCreditsError` قبل استهلاك أي نداء LLM.
- تقييد `targetModels` أيضًا بـ `allowedModelTiers` للباقة (فوق فلتر vip الموجود).
- بعد النجاح: `chargeGuild` بتكلفة `ai_message × multiplier`.

**⚠️ مسار انتشار الخطأ (حرج — كُشف بالمراجعة):**
- **مشكلة**: `askAI` حاليًا (`ai.service.js` سطر 302-314) يلتقط **كل** الأخطاء داخليًا ويعيد رسالة fallback — لا يرمي أبدًا. و`runAgentLoop` (`agent-loop.js` سطر 137-145) يبتلع أخطاء askAI ويعيد رسالة "خطأ اتصال" عامة. لو رُمي `InsufficientCreditsError` هنا سيتحوّل لرسالة "مشكلة فنية" خاطئة.
- **الحل**: في `askAI` — تمييز `InsufficientCreditsError` وإعادة رميه (لا ابتلاعه) بينما تبقى أخطاء الشبكة تُبتلع كالمعتاد. في `runAgentLoop` — `catch` يفحص `err instanceof InsufficientCreditsError` (عبر `shared/errors/insufficient-credits.error.js`) → إنهاء الحلقة برسالة "انتهى الرصيد، اشترك/اشحن" بدل رسالة الخطأ العامة. الخطأ في iteration وسط الحلقة (بعد تنفيذ أدوات) يوقف بأمان مع إبلاغ المستخدم.
- **الطبقة المسبقة** (Phase 4، message.handler سطر 730) تمنع بدء الحلقة أصلًا عند نفاد الرصيد؛ فحص الحلقة شبكة أمان للنفاد وسط مهمة طويلة (8 iterations قد تستهلك الرصيد تدريجيًا).

**توليد الصور** (`handleImageGeneration` في `message.handler.js` ~سطر 291 + مسار char image): خصم `image` cost منفصل بعد النجاح.
**الصوت (Voice)**: ميزة char (`features.voiceMessages`، `ai.service.js` سطر 366) — خصم `voice` cost عند الاستخدام.

**تحقق:** تشغيل البوت، رسالة AI → نقص `guildBalances` + صف `usage_events` بـ `costMicroCredits` والرصيد قبل/بعد.

---

### Phase 4 — البوابة (Gating): استبدال الحدّ اليومي + حدود المميزات
**استبدال الحدّ اليومي بفحص الرصيد** (`message.handler.js` ~سطر 730): استبدال `getDailyLimitStatus` بـ `pricing.hasCredit`؛ إن غير كافٍ → رسالة "اشترك/اشحن" + return. `usage.service.js` يبقى للتحليلات فقط.

**طبقة الاستحقاقات المشتركة `shared/entitlements.ts` (جديد):**
- `getEntitlements(planCode)` يقرأ `plans.features` (limits/features/allowedModelTiers) عبر `pricingConfigRepo`.
- دوال مساعدة: `canUseFeature(plan, key)`, `getLimit(plan, section)`, `getAllowedTiers(plan)`.

**فرض حدود الـ Panels server-side** قبل الإنشاء:
- Ticket: `ticket.routes.ts` POST — عدّ `ticketRepo.getByGuildId(guildId).length` ضد `limits.ticketPanel`.
- Application: `applications.routes.ts` — عدّ `panels[]` ضد `limits.applicationPanel`.
- ⚠️ **Suggestion/Feedback panels غير موجودة كأنظمة مستقلة** (Feedback فرعي من التذاكر فقط) — الحدّ يُطبَّق عند بنائها؛ يُسجَّل gap.

**فرض المميزات:**
- AI Characters (موجود gated لـ max في message.handler سطر 713) → قراءة `features.aiCharacters` من الاستحقاقات.
- تخصيص اسم/صورة البوت (`botprofile.routes.ts`) → `features.botCustomization`.
- الحماية المتقدمة (`protection.routes.ts`) → `features.advancedProtection`.
- نقل البيانات → `features.dataTransfer`.

**تحقق:** سيرفر Free يُمنع من panel ثانٍ ومن AI Characters؛ Max يُسمح؛ اختبار عند الحدّ بالضبط.

---

### Phase 5 — منح الرصيد: اشتراك + تجديد شهري + Free + Trial + Top-Up
**منح رصيد الاشتراك** (نقاط: paypal activate، redeem code، admin grant، webhook renewal في `subscription.routes.ts`) → `guildBalanceRepo.credit(guildId, plan.creditGrant, { type:"subscription", idempotencyKey })`.

**التجديد الشهري** (webhook `BILLING.SUBSCRIPTION.ACTIVATED`/`PAYMENT.SALE.COMPLETED`): إعادة المنحة. **حرج**: `idempotencyKey` لكل دورة فوترة (مثلاً `renew:${subId}:${periodStart}`) لمنع منح مزدوج.

**رصيد Free الشهري** (المستند: Free يحصل على رصيد مجاني شهري يتجدد): مهمة مجدولة (نمط `checkExpiredSubs` كل 60s أو cron يومي) تمنح `plans.free.creditGrant` شهريًا لسيرفرات Free، مرة/شهر عبر طابع في `guildBalances`/jsonDoc.

**Free Trial** (موجود في subscription.routes.ts، يخزّن `settings.usedFreeTrial` + Server ID في namespace `free_trials`): عند التفعيل منح `trial.credit`. **مرة واحدة لكل سيرفر** — التحقق الحالي بـ Server ID يبقى، لكن يُربط بـ `trial.allowReactivation` من `billingConfig` (إن true يسمح الأدمن بإعادة التفعيل). عند انتهاء 3 أيام (`checkExpiredSubs`): **حذف الرصيد التجريبي المتبقي** (المستند صريح). نفاد الرصيد قبل المدة → إيقاف AI (Phase 4).

**Top-Up (`server/routes/topup.routes.ts` جديد):**
- PayPal **orders/capture** (دفعة واحدة، ليس subscription). الحزم من `topupPackages`.
- التحقق server-side فقط (نمط `/activate` الموجود) → `credit(guildId, amount+bonus, { type:"credit", reference:orderId })`.
- Client: مكوّن Top-Up في Billing يعيد استخدام نمط `PayPalCheckout` بـ orders API.

**انتهاء الاشتراك المدفوع** (`checkExpiredSubs`): الرصيد المشحون/المدفوع يبقى (قرار)، الرصيد الممنوح من الباقة قد يُصفّى — قابل للضبط من `billingConfig`. يُسجَّل حدث `sub_expired` و`credit_expired` في الـ ledger لعرضه في Billing Activity.

**Refund (استرداد):** المستند يذكر Refund في Billing Activity. آلية: `POST /api/admin/refund` (admin فقط) → استدعاء PayPal refund API (لدفعات Top-Up/الاشتراك عبر `paypal.ts`) + سحب الرصيد المقابل عبر `debit` بنوع `refund` (موجود في enum `transactions.type`). يُسجَّل في Billing Activity. (استرداد ذاتي من المستخدم خارج النطاق — admin-initiated فقط.)

**تحقق:** اشتراك Pro يمنح creditGrant المحدد؛ Top-Up $10 يزيد الرصيد $10 + صف transaction؛ محاكاة webhook تجديد لا تمنح مرتين؛ Refund يسحب الرصيد ويظهر في Activity.

---

### Phase 6 — أكواد الخصم + أكواد الرصيد
**أكواد الخصم (Checkout) — `server/routes/billing.routes.ts`:**
- `POST /api/discount/validate` (code, scope, amount) → تحقق (تاريخ البداية/الانتهاء، maxUses، once-per-user/guild عبر `discountRedemptions`, scope) → يعيد {السعر قبل، بعد، التوفير}.
- تطبيق فعلي عند الشراء: تسجيل redemption ذرّيًا مع الدفع (منع سبا�� الاستخدام الأخير).

**أكواد الرصيد (Redeem Credits في Billing):**
- `POST /api/redeem-credit` — يقرأ `redeemCodes` type `credit`، تحقق (allowedPlans، once-per-user/guild عبر `creditCodeRedemptions`، التواريخ، `maxRedemptions`) → `credit(guildId, creditAmount, { type:"redeem" })` + تسجيل redemption ذرّيًا.
- **تمييز واضح عن أكواد الخصم**: أكواد الخصم (WELCOME10/SUMMER25/BLACKFRIDAY) تُخفّض السعر في Checkout فقط (نسبة/مبلغ، scope)؛ أكواد الرصيد (EID2026/DROX100K/DISCORDEVENT) تُضيف رصيد AI من صفحة Billing. جدولان وredemptions منفصلان.

**تحقق:** `WELCOME10` = 10% في Checkout؛ `EID2026` = +$10 رصيد؛ منع الاستخدام المزدوج ومخالفة scope؛ كود رصيد لباقة غير مسموحة يُرفض.

---

### Phase 7 — واجهة الفوترة (Billing) + Checkout
**تحويل `client/src/pages/Billing/index.tsx` لنمط `AdminPanel`** (تبويبات + `hooks/useBillingApi.ts` + `components/` + `types.ts`) بالأقسام:
- **Overview**: الاشتراك الحالي + تاريخ التجديد (موجود) + **الرصيد الحالي** + استهلاك الرصيد (chart، `ui/chart.tsx`).
- **Top-Up** (Phase 5) + **Redeem Credit Code** (Phase 6).
- **Billing Activity**: كل العمليات المالية (شراء، تجديد، topup، discount، redeem، **Refund**، انتهاء اشتراك، انتهاء رصيد) — من `transactions` + الأحداث.
- **Credit History**: حركة +/- بالعملية (`transactions` مفلترة).
- **Usage Logs**: جدول تفصيلي (الوقت، المستخدم، السيرفر، العملية، النموذج، التكلفة، **الرصيد قبل/بعد**، **مدة التنفيذ**، **حالة التنفيذ**) — من `usage_events`.
- **AI Usage Analytics**: حسب نوع (Chat/Images/Voice/Actions) + حسب مزوّد/نموذج (GPT/Claude/Gemini/Flux) — تجميع `usage_events`/`analytics_daily`. المزوّد يُشتق من `model` id (مثل `google/…`→Gemini، `black-forest-labs/…`→Flux) عبر خريطة في `pricing.service`، أو يُخزَّن `provider` صريحًا في usage-event.
- **Plan Comparison**: مكوّن جدول مقارنة الباقات (13 صف من المستند: مدة التجربة، رصيد AI، المميزات الأساسية/المتقدمة، AI Characters، تخصيص البوت، عدد الـPanels، النماذج المتاحة، نقل/حذف البيانات، Top Up، أكواد الخصم/الرصيد) — يُبنى ديناميكيًا من `plans` (Free Trial/Free/Pro/Max). يُعرض في Checkout و/أو صفحة ترقية.
- **Data**: نقل البيانات (مرة/14 يوم) + حذف البيانات (تأكيد مزدوج).

**Server `billing.routes.ts`**: `GET /api/billing/:guildId/{balance,credit-history,activity,usage-logs,analytics}`, `POST /api/billing/:guildId/{transfer,delete}`, discount/redeem (Phase 6).

**Checkout جديد** (توسيع `client/src/pages/subscriptions/`): باقة + مدة + السعر + **الضريبة** (`billingConfig.tax.percent`) + السعر النهائي + **حقل Discount Code** (قبل/بعد + التوفير). يعيد استخدام `PayPalCheckout`. تحويل `PLANS` في `subscriptions/constants.ts` (حاليًا ثابتة: pro 7/70، max 14/140، ووصف "100 actions/day") لتُقرأ من `/api/billing/plans` — بما فيها لغة المميزات (تتحوّل من "actions/day" إلى لغة الرصيد: "$50 رصيد AI شهري"). الاحتفاظ بدوال `formatDate`/`daysLeft`/`ERROR_MSGS` الموجودة.

**نقل/حذف البيانات:**
- **`transfer` = نقل (move) لا نسخ** — **حرج (سلامة مالية)**: نسخ الرصيد/الاشتراك يضاعف المال. الآلية الصحيحة: داخل معاملة واحدة، نقل كل بيانات repos السيرفر (settings, subscription, **balance**, panels, protection, tickets) للسيرفر الجديد **ثم تصفير/تعطيل رصيد واشتراك السيرفر المصدر** (balance=0، sub removed). قيد `transfer.cooldownDays` (14) عبر `dataTransfers`. الرصيد ينتقل كوحدة واحدة بلا ازدواج.
- **`delete`** يحذف كل بيانات السيرفر نهائيًا (تأكيد مزدوج).

**تحقق:** فتح Billing في المتصفح (E2E فعلي)، عرض الرصيد/السجلا��/التحليلات؛ Checkout مع كود خصم يعرض السعر الصحيح؛ RTL سليم عربي/إنجليزي/فرنسي.

---

### Phase 8 — لوحة الإدارة الكاملة (Admin Panel)
**تبويبات جديدة في `client/src/pages/AdminPanel/components/`** (نمط موجود: مكوّن + `useAdminApi.ts` + `types.ts`):
- **Plans** — CRUD: الأسعار، creditGrant، creditRenewal، limits لكل قسم، features (toggles)، allowedModelTiers، sortOrder.
- **Credits/Pricing** — `opCosts` (تكلفة رسالة/صورة/action/voice)، `modelTiers` (المضاعفات)، `topupPackages` (الحزم)، رصيد Free الشهري/التجريبي.
- **Models Cost** — توسيع تبويب Model Registry: ربط `costTier` + الباقات المسموحة + الافتراضي + تعطيل.
- **Discount Codes** — CRUD + سجل الاستخدام (`discountRedemptions`).
- **Redeem Codes** — توسيع `CodesTab` لدعم type `credit`.
- **Trial Settings** — مدة، قيمة الرصيد، السماح بإعادة التفعيل.
- **Billing Config** — الضريبة، العملات (العرض الافتراضي USD؛ إن دُعم تعدد العملات لاحقًا يُضاف سعر صرف في `billingConfig` وتحويل عند العرض فقط — التخزين يبقى USD)، مراقبة العمليات، **تصدير السجلات (CSV)**، **Refund** (زر استرداد لعملية مالية → Phase 5).

**Server (`admin-billing.routes.ts` جديد)**: CRUD لكل جدول أعلاه، محمي بـ `requireGlobalAdmin`، مع `adminLogRepo` (audit). كل تعديل **يُبطل Redis cache** لـ `pricingConfigRepo` (نشر `config:update` مثل model-monitor).

**تحقق:** تعديل creditGrant لـ Pro 50→60 من اللوحة → اشتراك جديد يمنح 60 دون كود؛ تعديل تكلفة الرسالة → البوت يخصم الجديد فورًا (بعد إبطال cache).

---

### Phase 9 — الإشعارات + التحليلات + الصقل
- **Notifications** (`discord_bot` DM + dashboard): رصيد منخفض (`balance.lowThreshold`)، رصيد منتهٍ، اشتراك قارب الانتهاء، نجاح Top-Up/Redeem/Discount، اكتمال النقل، حذف البيانات. عبر `billingNotifications` (منع التكرار) بنمط near-expiry الموجود في `checkExpiredSubs`.
- **AI Usage Analytics**: تجميع `usage_events` (`analytics-daily.schema.ts` موجود) حسب op/model/provider للعرض في Billing.
- صقل: تعدد العملات، تصدير CSV، حواف RTL/i18n، رسائل واضحة عند نفاد الرصيد.

---

## المخاطر الرئيسية (ترتيب الأولوية)
1. **الخصم الذرّي عبر حلقة الوكيل ×8** — `SELECT FOR UPDATE` + `idempotencyKey` فريد/iteration (مُثبَت في `billing.integration.test.ts`).
2. **منح رصيد التجديد المزدوج** — webhook قد يصل مرتين؛ `idempotencyKey` لكل دورة فوترة.
3. **التحقق من دفع Top-Up** — server-side فقط، نمط `/activate`.
4. **حساب تكلفة الصور/الصوت** — مسارات منفصلة غير مقيسة؛ خصم صريح بعد النجاح.
5. **Suggestion/Feedback panels غير موجودة** — gap موثّق، تُطبَّق عند بنائها.
6. **تعايش `guildSettings.plan` (string) مع النظام الجديد** — يبقى مصدر البوابة السريعة؛ الجداول تُثري لا تستبدل.
7. **إبطال cache الأسعار** — تعديل من اللوحة يجب أن ينعكس فورًا على البوت (نشر Redis).

## استراتيجية التنفيذ الآمنة
- كل مرحلة قابلة للدمج مستقلة؛ Phase 1-2 بلا أثر سلوكي.
- Seed افتراضي يمنع كسر النظام (الأسعار 7/14 تبقى).
- الخصم الفعلي (Phase 3-4) خلف الجداول؛ يمكن ضبط التكاليف صفرًا مؤقتًا للاختبار دون خصم فعلي (feature-flag عبر `billingConfig`).

## التحقق النهائي (End-to-End)
1. `npm run dev` (server+client) + تشغيل البوت.
2. اشتراك س��رفر Pro → منح creditGrant في `guild_balances`.
3. رسالة AI في Discord → خصم، صف `usage_events`، ظهوره في Billing → Usage Logs مع الرصيد قبل/بعد.
4. استنزاف الرصيد → البوت يوقف + رسالة نفاد.
5. Top-Up $10 → زيادة الرصيد؛ كود خصم في Checkout → سعر صحيح؛ كود رصيد → زيادة.
6. تعديل قيمة من اللوحة (creditGrant/تكلفة رسالة) → انعكاس فوري دون تعديل كود.
7. سيرفر Free يُمنع من panel ثانٍ ومن AI Characters؛ إشعار رصيد منخفض يصل مرة واحدة.
8. نقل بيانات سيرفر → الرصيد ينتقل والمصدر يُصفّر (لا ازدواج)؛ محاولة ثانية خلال 14 يوم → مرفوضة.
9. تفعيل Free Trial مرتين لنفس السيرفر → مرفوض (إلا إن فعّل الأدمن allowReactivation).
10. Refund من الأدمن → سحب الرصيد + ظهوره في Billing Activity.
11. جدول مقارنة الباقات يُعرض بأربع باقات ديناميكيًا من DB.
