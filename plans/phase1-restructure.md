# Phase 1: إعادة هيكلة المشروع الشاملة

## 📊 الملفات المستهدفة التي تزيد عن 500 سطر

| # | الملف | السطور | الأولوية |
|---|------|--------|----------|
| 1 | `server/agent4-routes.ts` | 4802 | 🔴 1 |
| 2 | `server/routes.ts` | 2436 | 🔴 1 |
| 3 | `discord_bot/action.js` | 4096 | 🔴 1 |
| 4 | `discord_bot/index.js` | 2345 | 🔴 1 |
| 5 | `client/src/pages/agent4.tsx` | 5453 | 🔴 1 |
| 6 | `discord_bot/ActionTools/ticket.js` | 2026 | 🔴 2 |
| 7 | `client/src/pages/TicketSettings.tsx` | 1917 | 🔴 2 |
| 8 | `client/src/pages/Login.tsx` | 1210 | 🔴 2 |
| 9 | `client/src/pages/custom-actions.tsx` | 1015 | 🔴 2 |
| 10 | `client/src/pages/Welcomesettings.tsx` | 993 | 🔴 2 |
| 11 | `client/src/pages/Docs.tsx` | 964 | 🟡 3 |
| 12 | `client/src/pages/charctareai.tsx` | 946 | 🟡 3 |
| 13 | `client/src/components/app-sidebar.tsx` | 823 | 🟡 3 |
| 14 | `discord_bot/owner_dm.js` | 813 | 🟡 3 |
| 15 | `client/src/components/ui/sidebar.tsx` | 727 | 🟡 3 |
| 16 | `discord_bot/ActionTools/droxy.js` | 691 | 🟡 3 |
| 17 | `discord_bot/music_panel.js` | 680 | 🟡 3 |
| 18 | `client/src/pages/Serverlevel.tsx` | 661 | 🟡 3 |
| 19 | `client/src/pages/pro.tsx` | 642 | 🟡 3 |
| 20 | `client/src/pages/Protection.tsx` | 614 | 🟡 4 |
| 21 | `client/src/pages/Usage.tsx` | 597 | 🟡 4 |
| 22 | `client/src/pages/autorole.tsx` | 583 | 🟡 4 |
| 23 | `client/src/components/TourDemo.tsx` | 566 | 🟡 4 |
| 24 | `discord_bot/prompts.js` | 562 | 🟡 4 |

---

## 🏗️ Phase 0: البنية التحتية المشتركة
**الهدف:** توحيد الكود المكرر قبل البدء بالتقسيم

### 0.1 استخراج `loadJSON` / `saveJSON` الموحد
**ملفات المصدر:** `server/routes.ts`, `server/auth.ts`, `discord_bot/index.js`, `discord_bot/owner_dm.js`, `discord_bot/level-system.js`, `discord_bot/ActionTools/ticket.js`, `discord_bot/ActionTools/welcome.js`, `discord_bot/ActionTools/autorole.js`

**الإجراء:**
- إنشاء `shared/utils/json-store.ts` — واجهة موحدة للقراءة/الكتابة:
  - `readJSON<T>(filePath: string): T`
  - `writeJSON<T>(filePath: string, data: T): void` — مع atomic write (write to temp + rename)
  - `mutateJSON<T>(filePath: string, mutator: (data: T) => T): T` — read-modify-write في خطوة واحدة
  - `readJSONAsync / writeJSONAsync` — نسخ async لعدم حظر event loop

**ملاحظات:**
- atomic write: يكتب لملف `.tmp` ثم `rename()` — يضمن عدم تلف الملف لو انقطع التيار
- إضافة file locking بسيط (in-memory mutex per path) لمنع concurrent writes

### 0.2 استخراج Encryption Utils
**ملف المصدر:** `server/routes.ts:115-132`

**الإجراء:**
- إنشاء `shared/utils/encryption.ts`:
  - `encrypt(text: string): string` — AES-256-GCM (بدلاً من CBC) مع HMAC
  - `decrypt(encrypted: string): string`
  - استخدام `process.env.RESPONSE_ENCRYPTION_KEY` فقط — بدون fallback
  - إضافة `generateEncryptionKey(): string` للـ setup

### 0.3 استخراج Auth Middleware الموحد
**ملف المصدر:** `server/auth.ts`, `server/routes.ts`

**الإجراء:**
- إنشاء `server/middleware/auth.ts`:
  - `requireAuth` — middleware يتحقق من Bearer token
  - `requireGuildAccess(guildId)` — middleware يتحقق من صلاحية الوصول للسيرفر
  - `requireAdmin` — middleware للتحقق من صلاحيات الأدمن
  - `requireBotOwner` — للتحقق من مالك البوت
- تطبيق `requireAuth` على كل routes (بما فيها Agent4 routes)

### 0.4 استخراج Error Handling الموحد
**ملف المصدر:** `server/index.ts`, `server/routes.ts`

**الإجراء:**
- إنشاء `server/middleware/error-handler.ts`:
  - `AppError` class مع `statusCode`, `code`, `details`
  - `errorHandler` middleware لـ Express
  - `wrapAsync` — لف الـ async handlers لتقليل try/catch المكرر
  - أنواع الأخطاء: `NotFoundError`, `AuthError`, `ValidationError`, `PermissionError`, `RateLimitError`

### 0.5 استخراج Discord API Helper
**ملف المصدر:** `server/routes.ts:650-730`, `discord_bot/owner_dm.js:39-58`

**الإجراء:**
- إنشاء `shared/utils/discord-api.ts`:
  - `getGuild(guildId)` — جلب معلومات السيرفر
  - `getMember(guildId, userId)` — جلب معلومات العضو
  - `getGuildRoles(guildId)` — جلب الرتب
  - `assignRole(guildId, userId, roleId)` — إضافة رتبة
  - `sendDM(userId, content)` — إرسال رسالة خاصة
- استخدام `DISCORD_BOT_TOKEN` من env فقط

### 0.6 توحيد Config Management
**ملف المصدر:** `codexagent.json`, `discord_bot/index.js`, `server/agent4-routes.ts`

**الإجراء:**
- إنشاء `shared/config.ts`:
  - `loadConfig()` — قراءة `codexagent.json`
  - `getModelForTier(tier)` — تحديد الموديل حسب الخطة
  - `getDiscordToken()` — من env
  - `getAIKey()` — من env (إزالة من الكود!)
- إضافة أنواع TypeScript صارمة للـ config

---

## 🗂️ Phase 1: إعادة هيكلة السيرفر (Server)
**الهدف:** تقسيم `routes.ts` (2436) و `agent4-routes.ts` (4802)

### 1.1 تقسيم `server/routes.ts` (2436 سطر → 12 ملف)

**الهيكل الجديد:**
```
server/
├── routes/
│   ├── index.ts                  # تجميع كل الـ routers
│   ├── auth.routes.ts            # OAuth + تسجيل الدخول (من routes.ts:1831-1947)
│   ├── guild.routes.ts           # إدارة السيرفرات (من routes.ts:228-310)
│   ├── settings.routes.ts        # الإعدادات العامة (من routes.ts:400-600)
│   ├── subscription.routes.ts    # الاشتراكات والكوبونات (من routes.ts:460-900)
│   ├── botprofile.routes.ts      # بروفايل البوت (من routes.ts:400-500)
│   ├── welcome.routes.ts         # نظام الترحيب (من routes.ts:900-1100)
│   ├── protection.routes.ts      # الحماية (من routes.ts:1100-1300)
│   ├── rollback.routes.ts        # النسخ الاحتياطي (من routes.ts:1300-1500)
│   ├── ticket.routes.ts          # التذاكر (من routes.ts:1500-1700)
│   ├── leveling.routes.ts        # نظام المستويات (من routes.ts:1700-1830)
│   ├── file.routes.ts            # إدارة الملفات (من routes.ts:1814-2090)
│   ├── admin.routes.ts           # لوحة التحكم (من routes.ts:2121-2245)
│   └── user.routes.ts            # إعدادات المستخدم (من routes.ts:2262-2293)
├── services/
│   ├── auth.service.ts           # منطق OAuth + إدارة الجلسات
│   ├── subscription.service.ts   # منطق الاشتراكات
│   ├── discord.service.ts        # التفاعل مع Discord API
│   ├── rollback.service.ts       # منطق النسخ الاحتياطي
│   └── file.service.ts           # منطق إدارة الملفات (مع validation!)
├── middleware/
│   ├── auth.ts                   # مصادقة (من Phase 0.3)
│   ├── error-handler.ts          # معالجة الأخطاء (من Phase 0.4)
│   ├── rate-limiter.ts           # تحديد المعدل
│   └── validate.ts               # Zod validation middleware
└── index.ts                      # السيرفر الرئيسي (من index.ts الحالي)
```

**خطوات التنفيذ لكل ملف:**
1. إنشاء `server/middleware/auth.ts` مع `requireAuth`, `requireGuildAccess`
2. إنشاء `server/middleware/error-handler.ts` مع `AppError`, `wrapAsync`, `errorHandler`
3. إنشاء `server/services/discord.service.ts` لـ Discord API calls
4. إنشاء `server/services/subscription.service.ts` لـ subscription logic
5. إنشاء كل ملف `*.routes.ts` واستخراج routes من `routes.ts` حسب المجال
6. إنشاء `server/routes/index.ts` يجمع كل routers
7. تعديل `server/index.ts` ليستخدم `registerRoutes` من `routes/index.ts`

**المحافظة على السياق:**
- كل endpoint يبقى بنفس الـ method, path, parameters
- الـ response format يبقى متطابق
- الـ middleware (auth, validation) ينضاف كطبقة إضافية بدون تغيير السلوك

### 1.2 تقسيم `server/agent4-routes.ts` (4802 سطر → 8 ملفات)

**ملاحظة:** هذا الملف الأكبر ويحتوي على:
- ~2500 سطر System Prompt inline
- ~2300 سطر Route Logic

**الهيكل الجديد:**
```
server/
├── agent4/
│   ├── index.ts                  # Router تجميعي
│   ├── chat.routes.ts            # `/api/agent4/chat` — AI chat
│   ├── file.routes.ts            # `/api/agent4/save-files, file-content, file`
│   ├── exec.routes.ts            # `/api/agent4/exec` — تشغيل الأوامر
│   ├── project.routes.ts         # `/api/agent4/projects`
│   ├── config.routes.ts          # `/api/agent4/config`
│   ├── db.routes.ts              # `/api/agent4/droxdb/*`
│   ├── screenshot.routes.ts      # `/api/agent4/screenshot`
│   ├── system-prompt.ts          # الـ prompt المنفصل (بدلاً من inline)
│   ├── services/
│   │   ├── project.service.ts    # إدارة المشاريع
│   │   ├── exec.service.ts       # تشغيل الأكواد
│   │   ├── file.service.ts       # إدارة الملفات (مع validation)
│   │   ├── chat.service.ts       # AI chat logic
│   │   └── port-scanner.ts       # فحص المنافذ
│   └── utils/
│       ├── process-manager.ts    # إدارة العمليات (بدلاً من global Map)
│       └── model-map.ts          # DROX_MODEL_MAP وكل config
```

**خطوات التنفيذ:**
1. استخراج `system-prompt.ts` — نقل الـ 1700+ سطر prompt إلى ملف منفصل
2. استخراج `utils/model-map.ts` — DROX_MODEL_MAP
3. استخراج `utils/process-manager.ts` — `runProcesses` Map مع cleanup
4. استخراج `services/chat.service.ts` — AI chat logic
5. استخراج `services/exec.service.ts` — تشغيل الأكواد (مع إضافة auth!)
6. إنشاء `middleware/auth.ts` وإضافته لكل Agent4 routes
7. إنشاء ملفات `*.routes.ts` المنفصلة

**حرج:** إضافة auth لجميع Agent4 routes (حالياً بدون أي مصادقة!)

### 1.3 إعادة تنظيم `server/index.ts` (223 سطر)

- فصل `setupNginx()` إلى `server/services/nginx.ts`
- تعديل error handlers لتكون أقل صمتاً (ما نبتلع `TOKEN_INVALID`)
- إضافة graceful shutdown (SIGTERM → kill bot process → close server)
- تحسين security filter لدعم الـ case-insensitive paths

---

## 🤖 Phase 2: إعادة هيكلة بوت الديسكورد (Discord Bot)
**الهدف:** تقسيم `action.js` (4096), `index.js` (2345), `ticket.js` (2026)

### 2.1 تقسيم `discord_bot/action.js` (4096 سطر → 10+ ملفات)

**الوضع الحالي:** ملف واحد يحتوي على 140+ action handler، timer manager، giveaways

**الهيكل الجديد:**
```
discord_bot/
├── actions/
│   ├── index.ts                  # buildActions() — تجميع كل الأكشنز
│   ├── admin.actions.ts          # الإجراءات الإدارية (ban, kick, timeout, role)
│   ├── moderation.actions.ts     # إجراءات الرقابة (warn, mute, purge)
│   ├── channel.actions.ts        # إدارة القنوات (create, delete, edit)
│   ├── voice.actions.ts          # الصوت (join, leave, move)
│   ├── music.actions.ts          # الموسيقى (play, skip, queue, loop)
│   ├── welcome.actions.ts        # الترحيب (set-welcome, test-welcome)
│   ├── ticket.actions.ts         # التذاكر (ticket-create, ticket-close)
│   ├── level.actions.ts          # المستويات (set-xp, rank, leaderboard)
│   ├── role.actions.ts           # الرتب (add-role, remove-role, autorole)
│   ├── fun.actions.ts            # الترفيه (giveaway, poll, quran)
│   ├── info.actions.ts           # المعلومات (server-info, user-info, help)
│   ├── image.actions.ts          # الصور (generate-image, avatar)
│   ├── owner.actions.ts          # المالك (add-balance, set-plan, broadcast)
│   ├── char-ai.actions.ts        # الـ Character AI
│   ├── security.actions.ts       # الحماية (anti-raid, anti-spam)
│   ├── user.actions.ts           # إجراءات المستخدمين العادية
│   └── deployment.actions.ts     # create_community_gaming_server إلخ
├── core/
│   ├── executor.ts               # Executor class (من executor.js)
│   ├── parser.ts                 # [action: param=value] parser
│   ├── permission-checker.ts     # فحص الصلاحيات المتقدم
│   ├── dependency-resolver.ts    # حل التبعيات بين الـ actions
│   └── action-context.ts         # Context object للـ action
├── managers/
│   ├── timer.manager.ts          # Timer system
│   ├── giveaway.manager.ts       # Giveaway system
│   ├── queue.manager.ts          # Music queue
│   └── conversation.manager.ts   # AI conversation history
└── utils/
    ├── formatters.ts             # parseDuration, formatDuration, resolveChannel إلخ
    └── validators.ts             # Snowflake validation, permission validation
```

**طريقة التقسيم:**
1. إنشاء `actions/index.ts` — يستورد كل action modules ويجمعهم في object واحد
2. كل `*.actions.ts` يحتوي على مجموعة أكشنز مترابطة
3. استخراج `core/parser.ts` — regex parser لـ `[action: param=value]`
4. استخراج `core/permission-checker.ts` — فحص الصلاحيات الحقيقي (بدلاً من `executor.js` الـ basic)
5. استخراج `managers/` — timer, giveaway, queue, conversation
6. كل action module يبقى يحتفظ بنفس الـ signature: `async (msg, params) => string`

### 2.2 تقسيم `discord_bot/index.js` (2345 سطر → 6 ملفات)

**الهيكل الجديد:**
```
discord_bot/
├── bot.ts                        # Client initialization + event loop
├── config.ts                     # Bot config (token, keys من env)
├── handlers/
│   ├── message.handler.ts        # معالجة الرسائل (AI, actions)
│   ├── interaction.handler.ts    # معالجة التفاعلات (buttons, select menus)
│   ├── voice.handler.ts          # Voice state updates
│   ├── member.handler.ts         # Guild member events (join, leave)
│   └── ready.handler.ts          # on('ready') initialization
├── services/
│   ├── ai.service.ts             # AI chat (askAI)
│   ├── usage.service.ts          # Daily limits + tracking
│   ├── subscription.service.ts   # فحص وتجديد الاشتراكات
│   ├── memory.service.ts         # readData/saveData
│   └── security.service.ts       # فحص الرسائل الأمني
├── utils/
│   ├── json-store.ts             # استيراد من shared/utils/json-store
│   ├── clean-response.ts         # cleanAIResponse
│   └── permissions.ts            # isUserAllowed, permission helpers
└── index.js                      # Entry point (يستورد bot.ts)
```

### 2.3 تقسيم `discord_bot/ActionTools/ticket.js` (2026 سطر → 5 ملفات)

```
discord_bot/ActionTools/ticket/
├── index.ts                      # main export (createTicket, closeTicket, إلخ)
├── components.ts                  # بناء button rows, select menus, panels
├── embed.ts                      # بناء embeds (ticket panel, log, close)
├── transcript.ts                  # جمع وجمع HTML transcript
├── interactions.ts                # معالجة الـ interactions (buttons, modals)
├── idle-checker.ts                # Idle checker
└── utils.ts                      # formatDuration, resolveChannelName, DISCORD_STYLE_MAP
```

### 2.4 تقسيم `discord_bot/owner_dm.js` (813 سطر → 3 ملفات)

```
discord_bot/
├── owner/
│   ├── dm-handler.ts             # معالجة الـ DM messages
│   ├── commands.ts               # أوامر المالك (subs, balance, codes, broadcast)
│   └── support-role.ts           # إدارة Support roles
```

### 2.5 إعادة هيكلة `discord_bot/ActionTools/droxy.js` (691 سطر)

```
discord_bot/ActionTools/droxy/
├── index.ts                      # main exports
├── image-generator.ts            # generateImage, retry logic
├── style-detector.ts             # autoDetectStyle, analyzeShowcaseStyle
├── prompt-builder.ts             # buildAssetPrompt, buildShowcasePrompt
└── gallery.ts                    # حفظ وعرض الصور (persistence)
```

### 2.6 تقسيم `discord_bot/music_panel.js` (680 سطر)

```
discord_bot/music/
├── panel.ts                      # Music control panels
├── player.ts                     # Playback logic
├── queue.ts                      # Queue management
└── search.ts                     # Search + resolve
```

### 2.7 فصل `discord_bot/prompts.js` (562 سطر)

```
discord_bot/
└── prompts/
    ├── pro-max.ts                 # نظام PRO/MAX prompt
    ├── free.ts                    # نظام FREE prompt (من promptschat.js)
    └── owner-dm.ts                # Owner DM prompt
```

---

## 🎨 Phase 3: إعادة هيكلة الواجهة الأمامية (Frontend)
**الهدف:** تقسيم الـ Pages الكبيرة مع إضافة lazy loading

### 3.1 تقسيم `client/src/pages/agent4.tsx` (5453 سطر → 8 ملفات)

**أكبر ملف في المشروع — يحتوي على Chat UI, File tree, Terminal, كل شي**

```
client/src/pages/agent4/
├── index.tsx                     # المكون الرئيسي + tabs
├── components/
│   ├── ChatPanel.tsx             # واجهة المحادثة
│   ├── FileExplorer.tsx          # شجرة الملفات
│   ├── Terminal.tsx              # الطرفية
│   ├── Toolbar.tsx               # شريط الأدوات
│   ├── MessageBubble.tsx         # فقاعة الرسالة
│   └── WelcomeScreen.tsx         # شاشة الترحيب
├── hooks/
│   ├── useAgent4Chat.ts          # منطق المحادثة
│   ├── useAgent4Files.ts         # إدارة الملفات
│   └── useAgent4Exec.ts          # تشغيل الأكواد
└── utils/
    └── agent4-api.ts             # API calls للـ Agent4
```

### 3.2 تقسيم `client/src/pages/TicketSettings.tsx` (1917 سطر → 5 ملفات)

```
client/src/pages/tickets/
├── index.tsx                     # المكون الرئيسي
├── TicketPanel.tsx               # إعدادات الـ panel
├── TicketCategories.tsx          # إدارة التصنيفات
├── TicketLogs.tsx                # سجل التذاكر
└── components/
    ├── CategoryCard.tsx
    ├── PanelPreview.tsx
    └── RoleSelector.tsx
```

### 3.3 تقسيم `client/src/pages/Login.tsx` (1210 سطر → 4 ملفات)

```
client/src/pages/login/
├── index.tsx                     # المكون الرئيسي
├── ServerList.tsx                # قائمة السيرفرات
├── LoginButton.tsx               # زر تسجيل الدخول
└── components/
    ├── AnimatedBackground.tsx     # الخلفية المتحركة
    └── ProModal.tsx              # نافذة الترقية
```

### 3.4 تقسيم باقي الـ Pages الكبيرة

**`custom-actions.tsx` (1015 سطر):**
```
client/src/pages/custom-actions/
├── index.tsx
├── ActionForm.tsx                # نموذج الإجراء
├── ActionList.tsx                # قائمة الإجراءات
└── components/
    ├── EmojiPicker.tsx
    ├── ColorPicker.tsx
    └── ActionPreview.tsx
```

**`Welcomesettings.tsx` (993 سطر):**
```
client/src/pages/welcome/
├── index.tsx
├── MessageTab.tsx                # تبويب الرسالة
├── ImageTab.tsx                  # تبويب الصورة
├── RolesTab.tsx                  # تبويب الرتب
└── components/
    ├── WelcomePreview.tsx
    ├── ImageUploader.tsx
    └── VariableList.tsx
```

**`charctareai.tsx` (946 سطر):**
```
client/src/pages/character-ai/
├── index.tsx
├── CharacterForm.tsx             # نموذج الشخصية
├── PersonalitySelector.tsx       # اختيار الشخصية
├── MemoryViewer.tsx              # عرض الذاكرة
└── components/
    ├── ProviderIcons.tsx
    ├── ModelSelector.tsx
    └── LanguageSelector.tsx
```

**`app-sidebar.tsx` (823 سطر):**
```
client/src/components/sidebar/
├── index.tsx                     # المكون الرئيسي
├── NavItems.tsx                  # عناصر التنقل
├── GuildSection.tsx              # قسم السيرفرات
├── UserSection.tsx               # قسم المستخدم
└── icons.tsx                     # SVG icons منفصلة
```

**`TourDemo.tsx` (566 سطر):**
```
client/src/components/tour/
├── index.tsx                     # المكون الرئيسي
├── TourStep.tsx                  # خطوة الجولة
└── steps.ts                      # تعريف الخطوات
```

### 3.5 إضافة Lazy Loading

**في `client/src/App.tsx`:**
```typescript
const Login = lazy(() => import('./pages/login'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Agent4 = lazy(() => import('./pages/agent4'));
const TicketSettings = lazy(() => import('./pages/tickets'));
const Usage = lazy(() => import('./pages/Usage'));
// ... كل الصفحات
```

**إضافة:**
- `Suspense` wrapper مع fallback skeleton
- `ErrorBoundary` لكل صفحة
- Loading states حقيقية (بدلاً من "Loading..." text)

### 3.6 توحيد Fetch Logic
**استبدال `fetch()` المباشر في كل صفحة بـ:**
```typescript
// client/src/lib/api.ts
export function api<T = unknown>(path: string, options?: RequestInit): Promise<T>
export function apiUrl(path: string, params?: Record<string, string>): string
```

**تطبيق على:**
- `Login.tsx` — raw fetch
- `agent4.tsx` — raw fetch
- `custom-actions.tsx` — raw fetch
- `TicketSettings.tsx` — raw fetch
- كل الملفات التي تستخدم `fetch()` مباشر بدلاً من `queryClient.ts`

### 3.7 استخراج Hooks مشتركة

```
client/src/hooks/
├── useAuth.ts                    # إدارة الجلسة
├── useGuilds.ts                  # قائمة السيرفرات
├── useGuildSettings.ts           # إعدادات السيرفر
├── useSubscription.ts            # الاشتراكات
├── useTheme.ts                   # السمة (dark/light)
├── useLanguage.ts                # اللغة (ar/en)
├── useToast.ts                   # الإشعارات
└── useConfirm.ts                 # تأكيد العمليات
```

---

## 🔒 Phase 4: إصلاح الثغرات الأمنية
**الهدف:** إزالة الـ hardcoded secrets وإضافة المصادقة

### 4.1 إزالة الـ Hardcoded Secrets
**المفاتيح المكشوفة:**
1. `routes.ts:477` — `MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y`
2. `discord_bot/index.js:21` — `MTMxNzM1ODU2MDY2OTIwODYwNw.GJpb99.65Lfwa62G82EAJ2GmoJaF9HSc-OClH8CWgo_TI`
3. `discord_bot/index.js:22` — `sk-ZrlZFogUeATFw0zwetWOOV31TLN2fOFgUf8z0ESZ1tx6anLX`
4. `discord_bot/owner_dm.js:24` — `MTM4NjY1MjMzOTE3OTYyMjUwNA.GqOJJu.BEBgYldvePWuF-fwhvTUWT5vuvzzOXyBJveq8Y`
5. `discord_bot/voice_ai.js:31` — `sk-jTi7LGKHnNWmLVm7HDftWBfVK36xAkNAiGql5a2rUORuuKdo`
6. `discord_bot/ActionTools/droxy.js:25` — `sk-jTi7LGKHnNWmLVm7HDftWBfVK36xAkNAiGql5a2rUORuuKdo`
7. `discord_bot/ActionTools/security.js:13` — `sk-ZrlZFogUeATFw0zwetWOOV31TLN2fOFgUf8z0ESZ1tx6anLX`
8. `server/routes.ts:115` — `fallback_key_32_chars_long_12345`
9. `discord_bot/music_lavalink.js:11-14` — `youshallnotpass`, `BatuManaBisa`

**الإجراء:**
1. إضافة المتغيرات إلى `.env`:
   - `DISCORD_BOT_TOKEN`
   - `OPENROUTER_API_KEY`
   - `KTAI_API_KEY`
   - `ENCRYPTION_KEY`
   - `LAVALINK_PASSWORD_1`, `LAVALINK_PASSWORD_2`
2. إنشاء `shared/env.ts` يتحقق من وجود كل المتغيرات عند startup
3. تعديل كل ملف ليقرأ من env بدلاً من hardcoded values

### 4.2 إضافة Auth لـ Agent4 Routes
**المواقع المستهدفة:**
- `agent4-routes.ts` — كل الـ endpoints (chat, save-files, exec, file, config, droxdb, screenshot)

**الإجراء:**
1. تطبيق `requireAuth` middleware على كل Agent4 routes
2. إضافة صلاحيات خاصة: `requireProjectAccess(userId, projectId)`
3. التحقق من أن userId match مع session user

### 4.3 إصلاح Path Traversal
**المواقع المستهدفة:**
- `server/routes.ts:1814` — `/api/projects/:id/files/:filename`
- `server/routes.ts:2035` — `/api/files/save`
- `server/routes.ts:2063` — `/api/files/content`
- `agent4-routes.ts:790` — Config.json key injection
- `server/getjson.ts:5,19,37` — guildId غير موثوق
- `server/upload.ts:10` — client-controlled path

**الإجراء:**
1. إنشاء `shared/utils/path-safe.ts`:
   ```typescript
   function safePath(base: string, userInput: string): string {
     const resolved = path.resolve(base, userInput)
     if (!resolved.startsWith(path.resolve(base))) throw new AppError(403, 'Path traversal detected')
     return resolved
   }
   ```
2. تطبيق `safePath` على كل المواقع المذكورة
3. إضافة `path.basename()` للـ filenames

### 4.4 إصلاح Session Token في URL
**الموقع:** `server/routes.ts:1831`

**الإجراء:**
- نقل session data من URL query string إلى `Set-Cookie` header مع `httpOnly`, `secure`, `sameSite=strict`
- أو استخدام `postMessage` + window.opener

### 4.5 إضافة Rate Limiting
**إنشاء `server/middleware/rate-limiter.ts`:**
- لكل endpoint, تقييد عدد الطلبات
- استخدام in-memory store (أو Redis لاحقاً)
- حدود مختلفة للـ authenticated vs unauthenticated

### 4.6 إصلاح Security Filter
**الموقع:** `server/index.ts:171-177`

**الإجراء:**
- استخدام `toLowerCase()` قبل المقارنة
- إضافة `path.resolve()` قبل التحقق
- فصلها إلى middleware قبل `express.static`

### 4.7 إصلاح OAuth State
**الموقع:** `server/routes.ts:1831`

**الإجراء:**
- توليد `state` parameter باستخدام `crypto.randomUUID()`
- تخزينه في session مؤقت (10 دقائق)
- التحقق منه في callback

### 4.8 إصلاح AI Punishment System
**الموقع:** `discord_bot/ActionTools/security.js:170-196`

**الإجراء:**
- إضافة fallback: لو AI مش متاح، استخدم keyword matching محلي
- إضافة cooldown: ما يعاقب نفس المستخدم أكثر من مرة في 5 دقائق
- إضافة نظام review: الأعضاء الجدد (< 7 أيام) ما يتعاقبون أوتوماتيكياً
- تغيير threshold: ban عند 15+ إنذار بدلاً من 10

### 4.9 إصلاح Prompt Injection
**الموقع:** `discord_bot/prompts.js:19`

**الإجراء:**
- تعديل prompt: "اطلب تأكيد لأي إجراء خطير (ban, kick, delete channels, mass DM)"
- إضافة قائمة بالإجراءات التي تتطلب تأكيد
- إضافة cooldown على الإجراءات الجماعية

### 4.10 إصلاح Upload
**الموقع:** `server/upload.ts`

**الإجراء:**
- إضافة `requireAuth` middleware
- إضافة `fileFilter` — فقط صور وملفات ZIP
- إضافة `limits.fileSize` — حد أقصى 50MB
- إزالة التحكم من العميل بالـ path (تحديد المسار مسبقاً)

---

## 🗄️ Phase 5: ترحيل قاعدة البيانات (Database Migration)
**الهدف:** استبدال JSON files بـ PostgreSQL/Drizzle

### 5.1 إنشاء Drizzle Schema كامل
**حالياً:** `shared/schema.ts` يحتوي على جدول `views` فقط

**الجداول الجديدة:**
```typescript
// shared/schema.ts
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  discordId: text('discord_id').unique().notNull(),
  username: text('username').notNull(),
  avatar: text('avatar'),
  sessionToken: text('session_token'),
  discordToken: text('discord_token'),
  discordRefreshToken: text('discord_refresh_token'),
  githubToken: text('github_token'),
  balance: integer('balance').default(0),
  currency: integer('currency').default(0),
  totalTransactions: integer('total_transactions').default(0),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
})

export const guildSettings = pgTable('guild_settings', {
  id: serial('id').primaryKey(),
  guildId: text('guild_id').notNull().unique(),
  settings: jsonb('settings').notNull().default({}),
  updatedAt: timestamp('updated_at').defaultNow(),
})

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  guildId: text('guild_id').notNull(),
  plan: text('plan').notNull().default('free'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow(),
})

export const usageStats = pgTable('usage_stats', {
  id: serial('id').primaryKey(),
  guildId: text('guild_id').notNull(),
  date: date('date').notNull(),
  actions: integer('actions').default(0),
  commands: integer('commands').default(0),
})

export const tickets = pgTable('tickets', {
  id: serial('id').primaryKey(),
  guildId: text('guild_id').notNull(),
  channelId: text('channel_id'),
  userId: text('user_id').notNull(),
  status: text('status').default('open'),
  category: text('category'),
  createdAt: timestamp('created_at').defaultNow(),
  closedAt: timestamp('closed_at'),
})

export const levels = pgTable('levels', {
  id: serial('id').primaryKey(),
  guildId: text('guild_id').notNull(),
  userId: text('user_id').notNull(),
  xp: integer('xp').default(0),
  level: integer('level').default(1),
  lastMessageAt: timestamp('last_message_at'),
})
```

### 5.2 إنشاء Data Access Layer
```
server/
└── db/
    ├── index.ts                   # Pool + db instance
    ├── migrations/                # Auto-generated migrations
    ├── repositories/
    │   ├── user.repo.ts           # CRUD للمستخدمين
    │   ├── settings.repo.ts       # إعدادات السيرفرات
    │   ├── subscription.repo.ts   # الاشتراكات
    │   ├── usage.repo.ts          # إحصائيات الاستخدام
    │   ├── ticket.repo.ts         # التذاكر
    │   └── level.repo.ts          # المستويات
    └── seed.ts                    # بيانات أولية
```

### 5.3 ترحيل تدريجي
**الاستراتيجية:**
1. إنشاء الـ schemas والـ repositories
2. إضافة `migrationMode` env var (JSON | DUAL | POSTGRES)
3. في DUAL mode، يكتب للـ JSON و PostgreSQL معاً (verify)
4. تشغيل script ينقل البيانات من JSON → PostgreSQL
5. بعد التأكد، تحويل إلى POSTGRES mode

### 5.4 إنشاء Backup System
- تفعيل `pg_dump` اسبوعياً
- الاحتفاظ بآخر 7 نسخ
- إمكانية استرجاع من أي نسخة

---

## 🧪 Phase 6: الاختبارات (Testing)
**الهدف:** تغطية الكود بالاختبارات

### 6.1 إعداد الـ Testing Framework
**التقنية:** Vitest (متوافق مع Vite و TypeScript)

**إضافة لـ package.json:**
```json
{
  "scripts": {
    "test": "vitest",
    "test:run": "vitest run",
    "test:coverage": "vitest run --coverage"
  }
}
```

### 6.2 اختبارات الوحدة (Unit Tests)

```
tests/
├── server/
│   ├── auth.test.ts
│   ├── subscription.test.ts
│   ├── encryption.test.ts
│   └── path-safe.test.ts
├── discord_bot/
│   ├── actions/
│   │   ├── admin-actions.test.ts
│   │   ├── moderation-actions.test.ts
│   │   └── parser.test.ts
│   ├── permission-checker.test.ts
│   └── utils/
│       └── formatters.test.ts
├── frontend/
│   ├── hooks/
│   │   ├── useAuth.test.ts
│   │   └── useGuilds.test.ts
│   └── components/
│       ├── Login.test.tsx
│       └── Sidebar.test.tsx
└── shared/
    └── utils/
        ├── json-store.test.ts
        └── validation.test.ts
```

### 6.3 اختبارات التكامل (Integration Tests)
- API endpoints testing مع supertest
- Discord bot mock testing
- Database CRUD testing

### 6.4 CI/CD
```
.github/
└── workflows/
    └── test.yml                   # تشغيل الاختبارات على كل PR
```

---

## 📋 جدول التنفيذ المقترح

| Phase | المحتوى | الوقت المتوقع |
|-------|---------|---------------|
| **0** | البنية التحتية المشتركة | يوم 1-2 |
| **1.1** | تقسيم `routes.ts` | يوم 3-5 |
| **1.2** | تقسيم `agent4-routes.ts` | يوم 5-7 |
| **1.3** | تحسين `server/index.ts` | يوم 7 |
| **2.1** | تقسيم `action.js` | يوم 8-10 |
| **2.2** | تقسيم `index.js` | يوم 10-12 |
| **2.3-2.7** | باقي البوت | يوم 12-14 |
| **3.1-3.4** | تقسيم الـ Pages الكبيرة | يوم 15-18 |
| **3.5-3.7** | Lazy loading + Hooks | يوم 18-19 |
| **4** | الثغرات الأمنية | يوم 20-22 |
| **5** | ترحيل قاعدة البيانات | يوم 23-27 |
| **6** | الاختبارات | يوم 28-30 |

**المجموع:** ~30 يوم عمل

---

## ✅ مبادئ إعادة الهيكلة

1. **لا تغيير في السلوك:** كل تعديل يحافظ على نفس المخرجات والوظائف
2. **خطوة بخطوة:** كل تغيير صغير + commit → build → test
3. **TypeScript صارم:** إزالة `any`، إضافة أنواع لكل شيء
4. **Environments:** لا hardcoded secrets، كل شيء في `.env`
5. **التنظيم:** كل ملف < 300 سطر، كل دالة < 50 سطر
6. **الصيانة:** كود readable، comments مفيدة، no dead code

---

