# خطة إعادة تنظيم لايوت الداشبورد (Grid Layout System)

> **الهدف:** تحويل صفحات الداشبورد من **عمود واحد ممطوط** إلى **نظام Grid احترافي وموحّد** يستغل عرض الشاشة الكامل (1440px+) بشكل منطقي — بدون تغيير أي مكوّن أساسي أو إضافة UI جديد.

---

## 1. المشكلة

بعد توسيع الحاوية الرئيسية لتملأ الشاشة (`PageShell` صار `w-full`)، أصبحت الصفحات المصممة أصلاً لعرض 576–960px تبدو **ممطوطة**: كارت واحد يمتد على 1440px، حقول نصية عريضة جداً، ومساحة بيضاء مهدرة على اليمين واليسار.

**السبب الجذري:** المحتوى مرتّب في `space-y-*` (تكديس عمودي) بدل `grid` (توزيع أفقي ذكي).

---

## 2. الرؤية التصميمية (مستخلصة من الصور المرجعية)

| # | النمط | متى يُستخدم | مثال من الصور |
|---|-------|------------|----------------|
| P1 | **Stat Row 4-col** | صف الإحصائيات العلوي | Submissions / Pending / Accepted / Acceptance rate |
| P2 | **Toggle Pair 2-col** | إعدادان متقابلان (تشغيل/إيقاف) | Restrict Protection ↔ Restrict Permissions |
| P3 | **Message Pair 2-col** | حقلا رسالة/إيمبيد متقابلان | Submitted DM ↔ Acceptance DM |
| P4 | **Field Pair 2-col** | حقلان مترابطان داخل فورم | Min value ↔ Max value / Applies to ↔ Duration |
| P5 | **Card Grid 3-col** | بطاقات عناصر متكررة | Past Events / Sections في مودال الصلاحيات |
| P6 | **Full-width Table** | الجداول والقوائم | Application panels / Top members |
| P7 | **Full-width Rich Block** | محررات معقّدة تحتاج كل العرض | EmbedEditor / Components Messages / الرسم البياني |
| P8 | **Full-width Tabs** | شريط تبويبات الصفحة | General · Questions · Roles · Workflow · Messages |
| P9 | **Sidebar + Editor (3/9)** | قائمة جانبية + محرر | Applications (list ↔ panel editor) |

### القاعدة الذهبية للـ Breakpoints (RTL-safe)

```
grid-cols-1                       → موبايل (< 768px): عمود واحد دائماً
md:grid-cols-2 / md:grid-cols-4   → تابلت (768–1024px)
lg:grid-cols-2 / lg:grid-cols-3   → ديسكتوب (> 1024px)
```

> كل الأنماط تبدأ من `grid-cols-1` لضمان الـ responsive، والـ `grid` يعمل تلقائياً بشكل صحيح مع `dir="rtl"`.

---

## 3. الاستراتيجية المعمارية

### المبدأ الأساسي — لا نلمس المكوّنات، نعيد ترتيبها فقط

المكوّنات المشتركة (`SectionCard`, `SettingRow`, `PageHeader`, `SubTabs`, `EmbedEditor`) تبقى **كما هي**. التغيير الوحيد هو **حاوية الترتيب** حول العناصر داخل كل صفحة.

### تعديل تمكيني واحد (Enabler)

`SectionCard` حالياً لا يقبل `className`، فلا يمكن التحكم في امتداده داخل grid (مثل `col-span-full`). نضيف prop اختياري:

```diff
// client/src/components/dashboard/SectionCard.tsx
  interface SectionCardProps {
    children: ReactNode;
    /* ...existing props... */
    accent?: boolean;
+   className?: string;
  }

- export function SectionCard({ children, title, /* ... */, accent = false }: SectionCardProps) {
+ export function SectionCard({ children, title, /* ... */, accent = false, className = "" }: SectionCardProps) {
    /* ... */
-   <div className="p-5 rounded-2xl transition-all" style={{ /* ... */ }}>
+   <div className={`p-5 rounded-2xl transition-all ${className}`} style={{ /* ... */ }}>
```

هذا يسمح بكتابة `<SectionCard className="lg:col-span-2">` لأي كارت يحتاج امتداداً كاملاً داخل grid من عمودين.

### الطبقة المشتركة (لا تُعدّل، للمرجع فقط)

- `PageShell` → `w-full space-y-6` مع padding responsive و `dir` تلقائي.
- `SubTabs` → شريط تبويبات full-width (النمط P8).

---

## 4. مصفوفة الصفحات (Coverage Matrix)

كل صفحات الداشبورد الفعلية (من `App.tsx`). الحالة الحالية مستخرجة من الكود.

| الصفحة | الملف | أسطر | الحالة الحالية | الأنماط المطلوبة | الأولوية |
|--------|-------|:----:|----------------|-------------------|:--------:|
| Protection | `Protection/index.tsx` | 178 | عمود واحد | P2, P5 | 🔴 عالية |
| Permissions | `Permissions/index.tsx` | 680 | grid-cols-1 فقط | P2, P5, P6 + مودال Sections (P5) | 🔴 عالية |
| Server Setup | `server-setup/index.tsx` | 283 | عمود واحد | P2, P4 | 🔴 عالية |
| Serverlevel | `Serverlevel/index.tsx` | 508 | grid-2/3 جزئي | P1, P4, P5, P8 | 🔴 عالية |
| AutoRole | `autorole/index.tsx` | 217 | عمود واحد | P2, P6 | 🟡 متوسطة |
| ServerLogs | `ServerLogs/index.tsx` | 152 | SubTabs فقط | P8 + محتوى التابات (P2) | 🟡 متوسطة |
| CustomizeMsg | `CustomizeMsg/index.tsx` | 326 | Tabs + 3× EmbedEditor | P3, P7, P8 | 🔴 عالية |
| Applications | `Applications/index.tsx` | 765 | grid-12 + partial | P1, P3, P4, P8, P9 | 🟢 جيدة (لمسات) |
| Scheduler | `scheduler/index.tsx` | 515 | grid-2 جزئي | P5, P6 | 🟡 متوسطة |
| Billing | `Billing/index.tsx` | 102 | عمود واحد | P1, P6, delegate | 🟡 متوسطة |
| Usage | `Usage/index.tsx` | 201 | grid-4 | P1 ✅, charts 2-col | 🟢 جيدة |
| Logs | `Logs/index.tsx` | 214 | عمود واحد | P1 (فلاتر), P6 | 🟡 متوسطة |
| AutoSystems | `AutoSystems/index.tsx` | 203 | SubTabs فقط | P5, P8 | 🟡 متوسطة |
| BotProfile | `botprofile/index.tsx` | 206 | عمود واحد | P4, preview split | 🟡 متوسطة |
| Character AI | `character-ai/index.tsx` | 553 | grid-2/3 جزئي | P4, P5 | 🟡 متوسطة |
| Welcome | `Welcome/index.tsx` | 295 | SubTabs | P3, P7, P8 | 🔴 عالية |
| TempVoice | `tempvoice/index.tsx` | 302 | grid-2 جيد | P2, P5 (تحسين) | 🟢 جيدة |
| Custom Actions | `custom-actions/index.tsx` | 899 | grid-2/3/4 جيد | P5 (مراجعة) | 🟢 جيدة |
| Tickets | `tickets/*` | — | مكوّنات فرعية | P1, P4, P6 | 🔴 عالية |
| Subscriptions | `subscriptions/index.tsx` | 454 | عمود واحد | P1, P5 | 🟡 متوسطة |
| Dashboard (home) | `Dashboard/index.tsx` | 103 | delegate للفرعيات | يتأثر تلقائياً | 🟢 |
| Notifications ×4 | `notifications/NotificationPage.tsx` | — | مشترك | P2, P7 | 🟡 متوسطة |
| Rollback | `rollback/index.tsx` | 256 | grid-cols-1 | P6 (قائمة) | ⚪ منخفضة |

### صفحات مستثناة (لا تحتاج تعديل)

| الصفحة | السبب |
|--------|-------|
| Login / AuthCallback | تصميم مستقل خارج الداشبورد |
| Docs | تصميم توثيقي مستقل |
| AdminPanel | لايوت خاص بالأدمن |
| _sandbox | صفحة تجريبية |

---

## 5. المواصفات التفصيلية لكل صفحة

> رمز `[FW]` = full-width (`col-span-full` أو خارج الـ grid). كل الأمثلة تفترض `gap-4`.

### 🔴 Protection — حماية السيرفر
`Protection/index.tsx`

```
[FW]  Main enable toggle
      ┌─────────────────────┬─────────────────────┐  grid lg:grid-cols-2
      │ Protection rule      │ Protection rule      │  (P2 — قواعد الحماية)
      └─────────────────────┴─────────────────────┘
      ┌─────────────────────┬─────────────────────┐  grid lg:grid-cols-2
      │ Whitelist            │ Auto Restore         │  (P2)
      ├──────────────────────────────────────────┤
      │ Log Channel  (className="lg:col-span-2")  │  [FW]
      └──────────────────────────────────────────┘
```

### 🔴 Permissions — إدارة الصلاحيات
`Permissions/index.tsx` (يطابق الصورة المرجعية مباشرةً)

```
[FW]  عنوان "Dashboard Permissions"
      ┌─────────────────────┬─────────────────────┐  grid lg:grid-cols-2 (P2)
      │ Restrict Protection  │ Restrict Permissions │
      └─────────────────────┴─────────────────────┘
[FW]  Section Access  (جدول ROLES/USERS — P6)
```
**مودال "Create Section Access":**
- Roles ↔ Discord Users → `grid grid-cols-1 md:grid-cols-2` (P4)
- شبكة الأقسام (General / AI / Moderation / Community) → `grid grid-cols-1 md:grid-cols-2` بحيث كل مجموعة عمود (P5)

### 🔴 Server Setup — إعداد البوت
`server-setup/index.tsx`

```
┌──────────────────┬──────────────────┐  grid lg:grid-cols-2 (P2)
│ AI Toggle         │ Plan / Model      │
├──────────────────┼──────────────────┤
│ Language          │ Response Method   │  (P4)
└──────────────────┴──────────────────┘
[FW]  Exception channels (multi-select عريض)
```

### 🔴 Serverlevel — نظام المستويات (يطابق صور Leveling)
`Serverlevel/index.tsx`

```
[FW]  Enable toggle
[FW]  SubTabs: Main · XP Event · Level-Up Msgs · Reward Roles (P8)

Main:       Quick Stats → grid-cols-2 md:grid-cols-4  (ترقية من grid-cols-3)
XP Event:   Applies to ↔ Duration → grid lg:grid-cols-2 (P4)
            XP Multiplier slider → [FW]
            Past Events → grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 (P5)
            Event Details: 5 stat cards → grid md:grid-cols-5
                           Breakdown ↔ Top Contributors → grid lg:grid-cols-2
                           Top members → جدول [FW] (P6)
Reward:     Roles list → grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 (P5)
```

### 🔴 CustomizeMsg — تخصيص الرسائل
`CustomizeMsg/index.tsx` (3× EmbedEditor)

```
[FW]  SubTabs (P8)
      Moderation DMs → grid lg:grid-cols-2  (Warn↔Mute, Kick↔Ban — P3)
      Verify fields  → md:grid-cols-3 ✅ (موجود)
[FW]  كل EmbedEditor يبقى full-width (P7 — لا يُوضع داخل عمود ضيق)
```

### 🔴 Welcome — رسائل الترحيب
`Welcome/index.tsx`

```
[FW]  SubTabs (P8)
      Welcome ↔ Leave message cards → grid lg:grid-cols-2 (P3)
[FW]  EmbedEditor لكل قسم يبقى full-width (P7)
      Enable toggle داخل كل كارت
```

### 🔴 Tickets — التذاكر
`tickets/TicketOverview.tsx` · `tickets/TicketPanel.tsx` · `tickets/TicketList.tsx`

```
Overview:  Stats cards → grid grid-cols-2 md:grid-cols-4 (P1)
           Top staff chart → [FW] (P7)
Panel:     Step form fields → grid grid-cols-1 md:grid-cols-2 (P4)
           Step tabs → [FW] (P8)
List:      جدول التذاكر → [FW] (P6)
```

### 🟢 Applications — التقديمات (لمسات فقط)
`Applications/index.tsx` — بنية `lg:grid-cols-12` (sidebar 3 / editor 9) ممتازة (P9).

```
[FW]  Stat row: Submissions/Pending/Accepted/Rate → grid grid-cols-2 md:grid-cols-4 (P1)
[FW]  Application panels → جدول (P6)
Editor tabs (P8):
  General:    الحقول → md:grid-cols-2 ✅
  Questions:  Type↔Question, Min↔Max → md:grid-cols-2 ✅ (P4)
  Messages:   Submitted DM ↔ Acceptance DM, Denial ↔ Nickname → lg:grid-cols-2 ✅ (P3)
              Submitted Embed ↔ Acceptance Embed → lg:grid-cols-2 (P3+P7)
```

### 🟡 AutoRole
```
┌──────────────┬──────────────┐  grid lg:grid-cols-2 (P2)
│ Human Roles   │ Bot Roles     │
└──────────────┴──────────────┘
[FW]  Restore toggle · Invite rules list (P6)
```

### 🟡 ServerLogs
- SubTabs full-width ✅ (P8).
- **يتطلب فحص المكوّنات الفرعية** (`GeneralTab`, `ChannelsTab` …): تطبيق `grid lg:grid-cols-2` على صفوف الإعدادات المتقابلة (P2).

### 🟡 Scheduler
```
Scheduled items → grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 (P5)
Create/Edit form fields → grid md:grid-cols-2 (P4)
```

### 🟡 Billing
```
[FW]  Overview stats → grid grid-cols-2 md:grid-cols-4 (P1)
[FW]  Credit history table (P6)
      Analytics charts → grid lg:grid-cols-2 (P7)
```
> الصفحة قصيرة (102 سطر) وتفوّض لمكوّنات فرعية — يُطبّق الـ grid داخلها.

### 🟢 Usage
- Stats → `grid-cols-4` موجود ✅ (نضيف `grid-cols-2` للموبايل).
- Charts → `grid lg:grid-cols-2` (P7).

### 🟡 Logs
```
Filters → grid grid-cols-2 md:grid-cols-4 (P1-style)
[FW]  Log entries table (P6)
```

### 🟡 AutoSystems
- SubTabs ✅ (P8).
- Rule cards → `grid grid-cols-1 md:grid-cols-2` (P5).

### 🟡 BotProfile & Character AI
```
Settings fields → grid lg:grid-cols-2 (P4)
Preview area → عمود منفصل على lg (split view) أو [FW] أسفل الحقول
Character AI: personas/cards → grid md:grid-cols-2 lg:grid-cols-3 (P5)
```

### 🟢 TempVoice (جيد — تحسين طفيف)
- Settings toggles → `grid lg:grid-cols-2` ✅ (موجود).
- Permission/interface cards → `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3` (P5).

### 🟢 Custom Actions (جيد — مراجعة اتساق)
- Action cards موجودة بـ grid-2/3/4 — مراجعة توحيد على `md:grid-cols-2 lg:grid-cols-3` (P5).

### 🟡 Notifications (YouTube · TikTok · Twitch · Kick)
`notifications/NotificationPage.tsx` (مشترك بين الأربعة)
- إعدادات القناة ↔ الرسالة → `grid lg:grid-cols-2` (P2).
- EmbedEditor للإشعار → [FW] (P7).

### 🟡 Subscriptions
- Plan cards → `grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3` (P5).
- Current plan summary → stat row (P1).

### 🟢 Dashboard (home) & ⚪ Rollback
- Dashboard يفوّض لمكوّنات Overview — يتأثر تلقائياً بعد تعديلها.
- Rollback قائمة بسيطة → جدول [FW] (P6)، أولوية منخفضة.

---

## 6. مكوّن EmbedEditor / Components Messages (قاعدة خاصة)

`client/src/components/embed-editor/EmbedEditor.tsx` (879 سطر) — محرّر Discord Components v2 الغني (Containers, Sections, Text Displays, Media Galleries, Files, Separators, Action Rows + أزرار تفاعلية).

> [!IMPORTANT]
> هذا المكوّن **يبقى full-width دائماً (P7)**. لا يُوضع أبداً داخل عمود من `lg:grid-cols-2`، لأن الـ live preview والـ drag-and-drop builder يحتاجان العرض الكامل. عند وجود إيمبيدين متقابلين (مثل Submitted ↔ Acceptance في Applications)، الـ grid يلفّ **الكاردات الحاوية**، وكل EmbedEditor يأخذ عرض عموده كاملاً — دون تصغير داخلي إضافي.

---

## 7. ملخص نطاق العمل

| الفئة | العدد | الملفات |
|-------|:-----:|---------|
| مكوّن مشترك (enabler) | 1 | `SectionCard.tsx` (+`className`) |
| صفحات أولوية عالية 🔴 | 6 | Protection, Permissions, server-setup, Serverlevel, CustomizeMsg, Welcome, Tickets |
| صفحات أولوية متوسطة 🟡 | ~10 | AutoRole, ServerLogs, Scheduler, Billing, Logs, AutoSystems, BotProfile, CharacterAI, Notifications, Subscriptions |
| صفحات جيدة (لمسات) 🟢 | ~5 | Applications, Usage, TempVoice, Custom Actions, Dashboard |
| مكوّنات فرعية (tabs) | ~10 | ServerLogs tabs, Billing sub, tickets/* |
| **المجموع المقدّر** | **~32 ملف** | |

### ترتيب التنفيذ المقترح (Phases)

1. **Phase 0 — Enabler:** إضافة `className` لـ `SectionCard`.
2. **Phase 1 — 🔴 العالية:** Protection, Permissions, server-setup, Serverlevel, CustomizeMsg, Welcome, Tickets.
3. **Phase 2 — 🟡 المتوسطة:** بقية الصفحات المستقلة.
4. **Phase 3 — الفرعيات:** مكوّنات التابات الداخلية (ServerLogs, Billing, tickets).
5. **Phase 4 — 🟢 اللمسات + التحقق:** توحيد Applications/Usage/TempVoice/Custom Actions.

---

## 8. خطة التحقق (QA Checklist)

- [ ] `npm run build` ينجح بدون أخطاء TypeScript.
- [ ] كل صفحة على **1440px**: البطاقات موزّعة في grid، لا امتداد ممطوط.
- [ ] كل صفحة على **768px**: ترجع لعمودين أو عمود واحد بسلاسة.
- [ ] **375px**: عمود واحد نظيف (`grid-cols-1`).
- [ ] **RTL** (عربي): الـ grid يوزّع من اليمين لليسار بشكل صحيح.
- [ ] المودالات والـ dialogs (مثل Create Section Access) لم تتأثر سلباً.
- [ ] **EmbedEditor** يظل full-width في كل مكان (لا تصغير داخل أعمدة).
- [ ] الجداول (P6) لم تُكسر ولم تُحشر في أعمدة.

> [!NOTE]
> الخطة **لا تضيف UI جديد ولا تغيّر منطق أي صفحة** — فقط تعيد ترتيب العناصر الموجودة داخل شبكات responsive. المكوّنات المشتركة تبقى كما هي، عدا إضافة `className` واحدة تمكينية لـ `SectionCard`.

> [!WARNING]
> الصفحات التي تفوّض لمكوّنات فرعية (ServerLogs, Billing, Dashboard, tickets) لن تتغير بمجرد تعديل `index.tsx` — يجب فتح المكوّنات الفرعية وتطبيق نفس الأنماط داخلها (Phase 3).
