# خطة إعادة هيكلة مشروع Dorx Agent Discord

---
**آخر تحديث:** 19 مايو 2026
**الإنجاز الكلي:** ~80% (Sprint 0 ✅, Phase 1 ✅, Phase 2 ✅, Phase 3.1 ✅, Phase 3.2 ✅, Phase 3.3 ✅, Phase 3.4 ✅, Phase 3.5 ✅, Phase 3.6 ✅, Phase 3.7 ✅, Phase 5 ✅, Uploads ✅ | المتبقي: Phase 4, 6, 7)
---

## 🚮 Sprint 0: إزالة ميزة Agent4 بالكامل

**الهدف:** حذف ملف `server/agent4-routes.ts` (4802 سطر), `client/src/pages/agent4.tsx` (5453 سطر), وكل شي متعلق به

### 0.0 تحليل التبعيات — 9 ملفات تتأثر

| الملف | التأثير | الإجراء |
|-------|---------|---------|
| `server/agent4-routes.ts` | الملف الأساسي — 45 route + 1700 سطر inline prompt | **🗑️ حذف كامل** |
| `client/src/pages/agent4.tsx` | صفحة الفرونت — 5453 سطر | **🗑️ حذف كامل** |
| `server/routes.ts` | يستورد `registerAgent4Routes` ويستدعيها | **✂️ إزالة import + call** |
| `client/src/App.tsx` | يستورد Agent4Page ويعرف `/agent4` route | **✂️ إزالة import + route + isCodexPage** |
| `client/src/components/app-sidebar.tsx` | رابط تنقل إلى `/agent4` | **✂️ إزالة الرابط** |
| `discord_bot/action.js` | يقرأ `agent4$.json` للرصيد | **🔧 تحويل لقراءة من users.json** |
| `discord_bot/owner_dm.js` | يقرأ `agent4$.json` للرصيد | **🔧 تحويل لقراءة من users.json** |
| `agent4$.json` | ملف بيانات الأرصدة | **🗑️ حذف — نقل الأرصدة لـ users.json** |
| `AGENT4DATA/` | مجلد مشاريع المستخدمين | **🗑️ حذف المجلد** |

### 0.1 التنفيذ خطوة بخطوة

#### الخطوة 1: حذف الفرونت — `client/src/pages/agent4.tsx`
- حذف الملف كاملاً (5453 سطر)

#### الخطوة 2: حذف السيرفر — `server/agent4-routes.ts`
- حذف الملف كاملاً (4802 سطر)

#### الخطوة 3: إزالة import + route من `client/src/App.tsx`
- إزالة `import Agent4Page from "@/pages/agent4";` (line 21)
- إزالة route: `{isLoggedIn && <Route path="/agent4" component={Agent4Page} />}` (line 193)
- إزالة route: `<Route path="/:userId/agent4" component={Agent4Page} />` (line 194)
- إزالة أو تعديل `isCodexPage` في layout logic (line 308)

#### الخطوة 4: إزالة import + call من `server/routes.ts`
- إزالة `import { registerAgent4Routes } from "./agent4-routes.js";` (line 148)
- إزالة `registerAgent4Routes(app);` (line 155)

#### الخطوة 5: إزالة رابط التنقل من `client/src/components/app-sidebar.tsx`
- إزالة عنصر القائمة: `{ title: lang === "ar" ? "وكيل الذكاء" : "Agent Builder", url: ... }` (line 655)
- تعديل أقسام القائمة إذا كانت تعتمد على agent4

#### الخطوة 6: تحويل `discord_bot/action.js` — مسار `agent4$.json`
- تغيير `const balPath = path.join(__dirname, '..', 'agent4$.json')` (line 3003)
- استبدال بقراءة `users.json` أو `JSON/users.json`
- منطق الأرصدة ينتقل إلى `JSON/users.json` حق `auth.ts`

#### الخطوة 7: تحويل `discord_bot/owner_dm.js` — مسار `agent4$.json`
- تغيير `const BAL_PATH = path.join(__dirname, '..', 'agent4$.json')` (line 19)
- استبدال بقراءة `users.json` أو `JSON/users.json`
- دمج مع `getBalance`, `setBalance`, `addBalance` الموجودين في `auth.ts`

#### الخطوة 8: ترحيل بيانات `agent4$.json`
- قراءة الأرصدة الحالية من `agent4$.json`
- دمجها مع `JSON/users.json`
- حذف `agent4$.json`

#### الخطوة 9: حذف `AGENT4DATA/` المجلد
- حذف المجلد بالكامل (جميع مشاريع المستخدمين — تحذير!)

#### الخطوة 10: Build test + تشغيل
- تشغيل `npm run check` (typecheck)
- التأكد من عدم وجود imports يشير لـ agent4

### 0.2 ملفات ستزال بالكامل (11255 سطر أقل)

| الملف | السطور |
|-------|--------|
| `server/agent4-routes.ts` | 4802 |
| `client/src/pages/agent4.tsx` | 5453 |
| `agent4$.json` | 30 |
| `AGENT4DATA/` (مجلد) | متغير |

**المجموع: ~10285 سطر كود أقل + مجلد كامل**

---

## 🏗️ Phase 1: إعادة هيكلة المشروع الشاملة

## 📊 الملفات المستهدفة التي تزيد عن 500 سطر (بعد إزالة Agent4)

| # | الملف | السطور | الأولوية |
|---|------|--------|----------|
| 1 | `server/routes.ts` | 2436 | 🔴 1 |
| 2 | `discord_bot/action.js` | 4096 | 🔴 1 |
| 3 | `discord_bot/index.js` | 2345 | 🔴 1 |
| 4 | `discord_bot/ActionTools/ticket.js` | 2026 | 🔴 2 |
| 5 | `client/src/pages/TicketSettings.tsx` | 1917 | 🔴 2 |
| 6 | `client/src/pages/Login.tsx` | 1210 | 🔴 2 |
| 7 | `client/src/pages/custom-actions.tsx` | 1015 | 🔴 2 |
| 8 | `client/src/pages/Welcomesettings.tsx` | 993 | 🔴 2 |
| 9 | `client/src/pages/Docs.tsx` | 964 | 🟡 3 |
| 10 | `client/src/pages/charctareai.tsx` | 946 | 🟡 3 |
| 11 | `client/src/components/app-sidebar.tsx` | 823 | 🟡 3 |
| 12 | `discord_bot/owner_dm.js` | 813 | 🟡 3 |
| 13 | `client/src/components/ui/sidebar.tsx` | 727 | 🟡 3 |
| 14 | `discord_bot/ActionTools/droxy.js` | 691 | 🟡 3 |
| 15 | `discord_bot/music_panel.js` | 680 | 🟡 3 |
| 16 | `client/src/pages/Serverlevel.tsx` | 661 | 🟡 3 |
| 17 | `client/src/pages/pro.tsx` | 642 | 🟡 3 |
| 18 | `client/src/pages/Protection.tsx` | 614 | 🟡 4 |
| 19 | `client/src/pages/Usage.tsx` | 597 | 🟡 4 |
| 20 | `client/src/pages/autorole.tsx` | 583 | 🟡 4 |
| 21 | `client/src/components/TourDemo.tsx` | 566 | 🟡 4 |
| 22 | `discord_bot/prompts.js` | 562 | 🟡 4 |

---

## 🏗️ Phase 1: البنية التحتية المشتركة
**الهدف:** توحيد الكود المكرر قبل البدء بالتقسيم

### 1.1 استخراج `loadJSON` / `saveJSON` الموحد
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

### 1.2 استخراج Encryption Utils
**ملف المصدر:** `server/routes.ts:115-132`

**الإجراء:**
- إنشاء `shared/utils/encryption.ts`:
  - `encrypt(text: string): string` — AES-256-GCM (بدلاً من CBC) مع HMAC
  - `decrypt(encrypted: string): string`
  - استخدام `process.env.RESPONSE_ENCRYPTION_KEY` فقط — بدون fallback
  - إضافة `generateEncryptionKey(): string` للـ setup

### 1.3 استخراج Auth Middleware الموحد
**ملف المصدر:** `server/auth.ts`, `server/routes.ts`

**الإجراء:**
- إنشاء `server/middleware/auth.ts`:
  - `requireAuth` — middleware يتحقق من Bearer token
  - `requireGuildAccess(guildId)` — middleware يتحقق من صلاحية الوصول للسيرفر
  - `requireAdmin` — middleware للتحقق من صلاحيات الأدمن
  - `requireBotOwner` — للتحقق من مالك البوت
- تطبيق `requireAuth` على كل routes (بما فيها Agent4 routes)

### 1.4 استخراج Error Handling الموحد
**ملف المصدر:** `server/index.ts`, `server/routes.ts`

**الإجراء:**
- إنشاء `server/middleware/error-handler.ts`:
  - `AppError` class مع `statusCode`, `code`, `details`
  - `errorHandler` middleware لـ Express
  - `wrapAsync` — لف الـ async handlers لتقليل try/catch المكرر
  - أنواع الأخطاء: `NotFoundError`, `AuthError`, `ValidationError`, `PermissionError`, `RateLimitError`

### 1.5 استخراج Discord API Helper
**ملف المصدر:** `server/routes.ts:650-730`, `discord_bot/owner_dm.js:39-58`

**الإجراء:**
- إنشاء `shared/utils/discord-api.ts`:
  - `getGuild(guildId)` — جلب معلومات السيرفر
  - `getMember(guildId, userId)` — جلب معلومات العضو
  - `getGuildRoles(guildId)` — جلب الرتب
  - `assignRole(guildId, userId, roleId)` — إضافة رتبة
  - `sendDM(userId, content)` — إرسال رسالة خاصة
- استخدام `DISCORD_BOT_TOKEN` من env فقط

### 1.6 توحيد Config Management
**ملف المصدر:** `codexagent.json`, `discord_bot/index.js`, `server/agent4-routes.ts`

**الإجراء:**
- إنشاء `shared/config.ts`:
  - `loadConfig()` — قراءة `codexagent.json`
  - `getModelForTier(tier)` — تحديد الموديل حسب الخطة
  - `getDiscordToken()` — من env
  - `getAIKey()` — من env (إزالة من الكود!)
- إضافة أنواع TypeScript صارمة للـ config

---

## 🗂️ Phase 2: إعادة هيكلة السيرفر (Server) ✅ كاملة
**الهدف:** تقسيم `routes.ts` (2436 سطر → 253 سطر — استخراج 90%)

**الهيكل الحالي بعد الاستخراج:**
```
server/routes/
├── helpers.ts                  # مشترك — requireAuth, requireGuildAccess, encryptData, re-exports
├── auth.routes.ts              # ✅ /api/user, /api/me, /api/me/balance, /api/auth/session, /api/verify-session, OAuth
├── guild.routes.ts             # ✅ /api/public/bot-guilds, /api/guilds, /api/guilds/:guildId
├── settings.routes.ts          # ✅ /api/settings/get, /api/settings/export, /api/settings/update
├── file.routes.ts              # ✅ /api/files/all, /api/files, /api/files/content, /api/files/save
├── user.routes.ts              # ✅ /api/user/preferences, /api/users, /api/transactions
├── level.routes.ts             # ✅ /api/levels/:guildId + custom actions CRUD
├── protection.routes.ts        # ✅ /api/protection/:guildId, /api/protection/update
├── subscription.routes.ts      # ✅ /api/subscription/* — free-trial, redeem, billing, cancel
├── botprofile.routes.ts        # ✅ /api/botprofile/:guildId
├── character.routes.ts         # ✅ /api/modalai, /api/character/:guildId CRUD + stats
├── welcome.routes.ts           # ✅ /api/welcome/*, /api/welcome/bg-image, /api/upload-bg, /api/agent-overview, /api/server-overview, /api/usage
├── rollback.routes.ts          # ✅ /api/rollback/* — backup, import, list, delete, restore
├── ticket.routes.ts            # ✅ /api/tickets/*, /api/autorole/*, /api/projects/*, /api/admin/*, /api/server-settings, /api/setup, /api/auth/me
└── (index.ts — غير مستخدم بعد) # تجميع
```

**جميع المسارات (12 module files + helpers):**
| الملف | المسارات | السطور |
|-------|----------|--------|
| `helpers.ts` | shared middleware + utils | 80 |
| `auth.routes.ts` | المصادقة و OAuth | 167 |
| `guild.routes.ts` | السيرفرات والأدوار والقنوات | 141 |
| `settings.routes.ts` | الإعدادات | 30 |
| `file.routes.ts` | الملفات | 77 |
| `user.routes.ts` | المستخدمين | 52 |
| `level.routes.ts` | المستويات | 116 |
| `protection.routes.ts` | الحماية | 24 |
| `subscription.routes.ts` | الاشتراكات | 250 |
| `botprofile.routes.ts` | بروفايل البوت | 72 |
| `character.routes.ts` | الذكاء الاصطناعي | 90 |
| `welcome.routes.ts` | الترحيب والإحصائيات | 234 |
| `rollback.routes.ts` | النسخ الاحتياطي | 249 |
| `ticket.routes.ts` | التذاكر + الرتب التلقائية + المشاريع + الإدارة | 368 |

**النتيجة: `routes.ts` من 2436 سطر → 253 سطر (إزالة 2183 سطر — 90%)**

## 📁 تنظيم ملفات الرفع (Uploads)
**الهدف:** تجميع كل ملفات الرفع (صور الترحيب، التذاكر، وغيرها) في `uploads/` مع مجلد فرعي لكل نظام

### المسارات الجديدة
```
uploads/
├── welcome/          # خلفيات الترحيب (بدلاً من discord_bot/image/welcome)
├── tickets/          # صور ومرفقات التذاكر
├── gallery/          # معرض الصور المولدة
└── [system]/         # أي نظام جديد له مجلد خاص
```

### الملفات المتأثرة
| الملف | المسار القديم | المسار الجديد |
|-------|--------------|---------------|
| `server/routes/welcome.routes.ts` | `discord_bot/image/welcome/` | `uploads/welcome/` |
| `discord_bot/ActionTools/welcome.js` | `discord_bot/image/welcome/` | `uploads/welcome/` |
| `server/index.ts` | Static serve مبعثر | `/uploads/*` موحد |
| `server/upload.ts` | مسار واحد `uploads/` | `uploads/{category}/` |

### خطوات التنفيذ
1. إنشاء `uploads/welcome/`, `uploads/tickets/`, `uploads/gallery/`
2. تحديث `welcome.routes.ts` — upload + serve paths
3. تحديث `welcome.js` — IMAGE_DIR + local path
4. تحديث `server/index.ts` — static serve paths
5. تحديث `server/upload.ts` — دعم category-based مسارات
6. ترحيل الملفات الموجودة من `discord_bot/image/welcome/` → `uploads/welcome/`

---

## 🤖 Phase 3: إعادة هيكلة بوت الديسكورد (Discord Bot)
**الهدف:** تقسيم `action.js` (4096), `index.js` (2345), `ticket.js` (2026)

### 3.1 تقسيم `discord_bot/action.js` (4096 سطر → 20 ملف) ✅ كاملة

**الوضع الحالي:** ملف واحد 4096 سطر, 196 action handler

**الوضع بعد التقسيم:**
```
discord_bot/
├── actions/                        # ✅ 19 module files, 215 handlers
│   ├── index.js                    # buildActions() — تجميع كل الأكشنز
│   ├── channel.actions.js          # 25 handler — إدارة القنوات
│   ├── role.actions.js             # 19 handler — إدارة الرتب
│   ├── member.actions.js           # 23 handler — الأعضاء
│   ├── message.actions.js          # 14 handler — الرسائل
│   ├── server.actions.js           # 15 handler — السيرفر
│   ├── emoji.actions.js            # 3 handler — الإيموجي
│   ├── moderation.actions.js       # 9 handler — الرقابة
│   ├── ticket.actions.js           # 5 handler — التذاكر
│   ├── music.actions.js            # 15 handler — الموسيقى
│   ├── giveaway.actions.js         # 4 handler — السحوبات
│   ├── welcome.actions.js          # 7 handler — الترحيب
│   ├── utility.actions.js          # 21 handler — أدوات
│   ├── timed.actions.js            # 7 handler — مؤقتات
│   ├── owner.actions.js            # 16 handler — المالك
│   ├── level.actions.js            # 7 handler — المستويات
│   ├── warn.actions.js             # 4 handler — التحذيرات
│   ├── poll.actions.js             # 3 handler — الاستطلاعات
│   ├── ai.actions.js               # 5 handler — ذكاء اصطناعي
│   └── deployment.actions.js       # 7 handler — نشر وتحديث
├── managers/                        # ✅ 4 modules
│   ├── index.js                    # واجهة موحدة (timer, giveaway, musicQueue)
│   ├── timer.manager.js            # Timer system (125 lines)
│   ├── giveaway.manager.js         # Giveaway system (109 lines)
│   └── music-queue.manager.js      # Music queue (26 lines)
└── utils/
    └── helpers.js                  # ✅ أدوات مشتركة (resolveChannel, resolveRole, إلخ)
```

**النتيجة:** 215 handler في 19 module (بدلاً من 196 handler في ملف واحد)

### 3.2 تقسيم `discord_bot/index.js` (2345 سطر → 10 ملفات) ✅ كاملة

**الوضع الحالي:** ملف واحد 2345 سطر (client init, AI, usage, subscription, handlers)

**الوضع بعد التقسيم:**
```
discord_bot/
├── index.js                      # 75 سطر — Entry point + IPC + Lavalink
├── config.js                     # ✅ Bot config + paths + constants (39 lines)
├── state.js                      # ✅ Shared state maps (11 lines)
├── handlers/
│   ├── message.handler.js        # ✅ MessageCreate handler (799 lines)
│   ├── interaction.handler.js    # ✅ Interactions (171 lines)
│   ├── member.handler.js         # ✅ Guild member events (67 lines)
│   └── ready.handler.js          # ✅ Ready init (44 lines)
├── services/
│   ├── ai.service.js             # ✅ askAI, askOwnerDmAI, handleCharacterAI (302 lines)
│   ├── usage.service.js          # ✅ trackUsage, logActivity, daily limits (165 lines)
│   └── subscription.service.js   # ✅ checkAndExpireSubscriptions (57 lines)
├── utils/
│   └── permissions.js            # ✅ isUserAllowed, USER_ACTIONS (21 lines)
└── (managers/, actions/ من Phase 3.1)
```

**النتيجة:** 2345 سطر → 75 سطر في `index.js` (97% reduction) + 10 ملفات منظمة

### 3.3 ✅ تقسيم `discord_bot/ActionTools/ticket.js` (2026 سطر → 9 ملفات)

```
discord_bot/ActionTools/ticket/
├── index.js                      # إعادة تصدير جميع الوحدات
├── utils.js                      # loadTickets, saveTickets, formatDuration, DISCORD_STYLE_MAP, adjustPoints
├── transcript.js                  # sendRatingToFeedbackChannel, collectTranscript, generateHtmlTranscript
├── components.js                  # buildTicketRows, buildTicketContainer, generateMessageOptions
├── interactions.js                # handleInteraction (675 سطر — المعالج الرئيسي)
├── channel.js                     # createTicketChannel, sendWelcomeMessage
├── log-dm.js                      # sendLogToLogChannel, sendCloseDM
├── idle-checker.js                # updateLastMessage, startIdleChecker
└── panel.js                       # handleTicketUpdate, updateTicketMessage (IPC panel management)
```

**ملاحظة:** `ticket.json` أُعيدت تسميته إلى `ticket-store.json` لتجنب تعارض المسار مع `require('./ActionTools/ticket')` (لأن Node يفضّل `ticket.json` على `ticket/index.js`)

### 3.4 ✅ تقسيم `discord_bot/owner_dm.js` (813 سطر → 4 ملفات)

```
discord_bot/owner/
├── index.js                      # إعادة تصدير + systemPromptOwnerDm
├── utils.js                      # constants, file helpers, role API, pagination builders
├── commands.js                   # handle() + handleButton() (regex-based DM commands)
└── exec.js                       # exec* functions (برمجة API للاشتراكات والرصيد)
```

**ملاحظة:** `owner_dm.js` بقي كملف redirect يشير إلى `require('./owner')` للحفاظ على التوافق مع `require('../owner_dm')` في handler files.

### 3.5 ✅ إعادة هيكلة `discord_bot/ActionTools/droxy.js` (691 سطر → 6 ملفات)

```
discord_bot/ActionTools/droxy/
├── index.js                      # main exports (re-exports all modules)
├── utils.js                      # persistence, item helpers, MODEL_ID_MAP, constants
├── style.js                      # autoDetectStyle, translateToEnglish, analyzeShowcaseStyle
├── prompt-builder.js             # buildAssetPrompt, buildShowcasePrompt
├── image-generator.js            # generateImage, retry logic
└── interactions.js               # generatePackage, handleButton, render functions
```

### 3.6 ✅ تقسيم `discord_bot/music_panel.js` (680 سطر → 5+1 ملفات)

```
discord_bot/
├── music/
│   ├── index.js                  # إعادة تصدير جميع الوحدات
│   ├── components.js             # buildMusicPanel, buildMusicButtons, buildPlaylistSelect, buildSongSelect
│   ├── interactions.js           # handleMusicButton, handleMusicSelect, updatePanelMessage
│   ├── storage.js                # playlists.json — getUserPlaylists, addToFavorites, addToPlaylist, createPlaylist
│   └── canvas.js                 # generateSongCard — رسم بطاقة الأغنية (720×240px)
└── lavalink/
    └── index.js                  # Player + Queue + Search — initLavalink, playMusic, stopMusic, skipTrack,
                                  # pauseMusic, resumeMusic, showQueue, setVolume, toggleLoop, joinVoice,
                                  # leaveVoice, getQueue, resolveWithFallback (search + fallback nodes)
```

**المستهلكون بعد التحديث:**
| الملف | قبل | بعد |
|-------|-----|-----|
| `handlers/message.handler.js` | `require('../music_panel')` | `require('../music')` ✅ |
| `handlers/interaction.handler.js` | `require('../music_panel')` | `require('../music')` ✅ |
| `lavalink/index.js` | داخلي | `require('../music')` لـ updatePanelMessage ✅ |

### 3.7 ✅ فصل `discord_bot/prompts.js` (562 سطر → 4 ملفات)

```
discord_bot/prompts/
├── index.js                      # إعادة تصدير: systemPrompt, systemPromptChat, executionSummaryPrompt, systemPromptOwnerDm
├── system.js                     # systemPrompt — PRO/MAX drox prompt (345 سطر)
├── chat.js                       # systemPromptChat — FREE Flyt chat prompt + free trial logic (101 سطر)
├── summary.js                    # executionSummaryPrompt — رسالة ختامية بعد تنفيذ الأكشنز (22 سطر)
└── owner-dm.js                   # systemPromptOwnerDm — Owner DM prompt + قائمة إجراءات الأونر (106 سطر)
```

**المستهلكون بعد التحديث:**
| الملف | قبل | بعد |
|-------|-----|-----|
| `services/ai.service.js` (askAI) | `require('../prompts')` | `require('../prompts')` ✅ |
| `services/ai.service.js` (askOwnerDmAI) | `require('../owner')` | `require('../prompts')` ✅ |
| `owner/index.js` | prompt مضمّن inline (107 سطر) | `require('../prompts/owner-dm')` ✅ |

---

## 🎨 Phase 4: إعادة هيكلة الواجهة الأمامية (Frontend)
**الهدف:** تقسيم الـ Pages الكبيرة مع إضافة lazy loading

> **ملاحظة:** ملف `agent4.tsx` (5453 سطر) تم حذفه بالكامل في Sprint 0

### 4.1 تقسيم `client/src/pages/TicketSettings.tsx` (1917 سطر → 5 ملفات)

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

### 4.2 تقسيم `client/src/pages/Login.tsx` (1210 سطر → 4 ملفات)

```
client/src/pages/login/
├── index.tsx                     # المكون الرئيسي
├── ServerList.tsx                # قائمة السيرفرات
├── LoginButton.tsx               # زر تسجيل الدخول
└── components/
    ├── AnimatedBackground.tsx     # الخلفية المتحركة
    └── ProModal.tsx              # نافذة الترقية
```

### 4.3 تقسيم باقي الـ Pages الكبيرة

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

### 4.4 إضافة Lazy Loading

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

### 4.5 توحيد Fetch Logic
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

### 4.6 استخراج Hooks مشتركة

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

## 🔒 Phase 5: إصلاح الثغرات الأمنية
**الهدف:** إزالة الـ hardcoded secrets وإضافة المصادقة

### 5.1 إزالة الـ Hardcoded Secrets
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

### 5.2 إصلاح Path Traversal
**المواقع المستهدفة:**
- `server/routes.ts:1814` — `/api/projects/:id/files/:filename`
- `server/routes.ts:2035` — `/api/files/save`
- `server/routes.ts:2063` — `/api/files/content`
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

### 5.3 إصلاح Session Token في URL
**الموقع:** `server/routes.ts:1831`

**الإجراء:**
- نقل session data من URL query string إلى `Set-Cookie` header مع `httpOnly`, `secure`, `sameSite=strict`
- أو استخدام `postMessage` + window.opener

### 5.4 إضافة Rate Limiting
**إنشاء `server/middleware/rate-limiter.ts`:**
- لكل endpoint, تقييد عدد الطلبات
- استخدام in-memory store (أو Redis لاحقاً)
- حدود مختلفة للـ authenticated vs unauthenticated

### 5.5 إصلاح Security Filter
**الموقع:** `server/index.ts:171-177`

**الإجراء:**
- استخدام `toLowerCase()` قبل المقارنة
- إضافة `path.resolve()` قبل التحقق
- فصلها إلى middleware قبل `express.static`

### 5.6 إصلاح OAuth State
**الموقع:** `server/routes.ts:1831`

**الإجراء:**
- توليد `state` parameter باستخدام `crypto.randomUUID()`
- تخزينه في session مؤقت (10 دقائق)
- التحقق منه في callback

### 5.7 إصلاح AI Punishment System
**الموقع:** `discord_bot/ActionTools/security.js:170-196`

**الإجراء:**
- إضافة fallback: لو AI مش متاح، استخدم keyword matching محلي
- إضافة cooldown: ما يعاقب نفس المستخدم أكثر من مرة في 5 دقائق
- إضافة نظام review: الأعضاء الجدد (< 7 أيام) ما يتعاقبون أوتوماتيكياً
- تغيير threshold: ban عند 15+ إنذار بدلاً من 10

### 5.8 إصلاح Prompt Injection
**الموقع:** `discord_bot/prompts.js:19`

**الإجراء:**
- تعديل prompt: "اطلب تأكيد لأي إجراء خطير (ban, kick, delete channels, mass DM)"
- إضافة قائمة بالإجراءات التي تتطلب تأكيد
- إضافة cooldown على الإجراءات الجماعية

### 5.9 إصلاح Upload
**الموقع:** `server/upload.ts`

**الإجراء:**
- إضافة `requireAuth` middleware
- إضافة `fileFilter` — فقط صور وملفات ZIP
- إضافة `limits.fileSize` — حد أقصى 50MB
- إزالة التحكم من العميل بالـ path (تحديد المسار مسبقاً)

---

## 🗄️ Phase 6: ترحيل قاعدة البيانات (Database Migration)
**الهدف:** استبدال JSON files بـ PostgreSQL/Drizzle

### 6.1 إنشاء Drizzle Schema كامل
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

### 6.2 إنشاء Data Access Layer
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

### 6.3 ترحيل تدريجي
**الاستراتيجية:**
1. إنشاء الـ schemas والـ repositories
2. إضافة `migrationMode` env var (JSON | DUAL | POSTGRES)
3. في DUAL mode، يكتب للـ JSON و PostgreSQL معاً (verify)
4. تشغيل script ينقل البيانات من JSON → PostgreSQL
5. بعد التأكد، تحويل إلى POSTGRES mode

### 6.4 إنشاء Backup System
- تفعيل `pg_dump` اسبوعياً
- الاحتفاظ بآخر 7 نسخ
- إمكانية استرجاع من أي نسخة

---

## 🧪 Phase 7: الاختبارات (Testing)
**الهدف:** تغطية الكود بالاختبارات

### 7.1 إعداد الـ Testing Framework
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

### 7.2 اختبارات الوحدة (Unit Tests)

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

### 7.3 اختبارات التكامل (Integration Tests)
- API endpoints testing مع supertest
- Discord bot mock testing
- Database CRUD testing

### 7.4 CI/CD
```
.github/
└── workflows/
    └── test.yml                   # تشغيل الاختبارات على كل PR
```

---

## 📋 جدول التنفيذ المقترح

| Phase | المحتوى | الوقت المتوقع |
|-------|---------|---------------|
| **Sprint 0** | إزالة Agent4 بالكامل | يوم 1 |
| **1** | البنية التحتية المشتركة (JSON store, auth, encryption, error handling) | يوم 2-3 |
| **2.1** | تقسيم `routes.ts` (2436→12 ملف) | يوم 4-6 |
| **2.2** | تحسين `server/index.ts` | يوم 6 |
| **3.1** | تقسيم `action.js` | ✅ تم |
| **3.2** | تقسيم `index.js` | ✅ تم |
| **3.3-3.7** | باقي البوت (ticket, owner_dm, droxy, music, prompts) | يوم 11-13 |
| **4.1-4.3** | تقسيم الـ Pages الكبيرة (TicketSettings, Login, باقي) | يوم 14-17 |
| **4.4-4.6** | Lazy loading + Fetch + Hooks | يوم 17-18 |
| **5** | الثغرات الأمنية (secrets, path traversal, rate limit, إلخ) | يوم 19-21 |
| **6** | ترحيل قاعدة البيانات (JSON → PostgreSQL/Drizzle) | يوم 22-26 |
| **7** | الاختبارات (Unit + Integration + CI) | يوم 27-29 |

**المجموع:** ~29 يوم عمل (بعد إزالة Agent4)

---

## ✅ مبادئ إعادة الهيكلة

1. **لا تغيير في السلوك:** كل تعديل يحافظ على نفس المخرجات والوظائف
2. **خطوة بخطوة:** كل تغيير صغير + commit → build → test
3. **TypeScript صارم:** إزالة `any`، إضافة أنواع لكل شيء
4. **Environments:** لا hardcoded secrets، كل شيء في `.env`
5. **التنظيم:** كل ملف < 300 سطر، كل دالة < 50 سطر
6. **الصيانة:** كود readable، comments مفيدة، no dead code

---

