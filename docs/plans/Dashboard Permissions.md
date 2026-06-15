# خطة إضافة نظام إدارة الصلاحيات للداشبورد (Dashboard Permissions)

إنشاء نظام متقدم يتيح لأونر السيرفر التحكم الكامل في صلاحيات الوصول للداشبورد، بما في ذلك تعيين الأدوار، تحديد صلاحيات مخصصة لكل مستخدم أو رول، ومنع/سماح الوصول لأقسام معينة.

## الحالة الحالية

- جدول `guild_permissions` موجود بالفعل في [guilds.ts](file:///d:/Malek-3mk/proj/dorx/server/db/postgres/schema/guilds.ts#L23-L32) لكنه **غير مستخدم** حالياً
- نظام الوصول الحالي يعتمد فقط على Discord `ADMINISTRATOR` permission (0x8) في [requireGuildAccess](file:///d:/Malek-3mk/proj/dorx/server/routes/helpers.ts#L50-L85)
- لا يوجد نظام أدوار مخصص داخل الداشبورد
- الأونر والأدمن متساويين حالياً في الصلاحيات

---

## المفاهيم الأساسية

### هيكل الصلاحيات

| مستوى | الوصف | يقدر يدير صلاحيات؟ |
|---|---|---|
| **owner** | أونر السيرفر - صلاحيات كاملة غير قابلة للسحب | ✅ دائماً |
| **co-admin** | مساعد الأونر - كل الصلاحيات **بما فيها** إدارة الصلاحيات (قابل للتفعيل من الأونر) | ✅ إذا أعطاه الأونر `manage_permissions` |
| **moderator** | مشرف - صلاحيات محددة يحددها الأونر | ❌ |
| **viewer** | مشاهد فقط - قراءة بدون تعديل | ❌ |
| **custom** | مخصص - صلاحيات يحددها الأونر لكل مستخدم/رول | حسب التعيين |

> [!IMPORTANT]
> **تفويض إدارة الصلاحيات**: الأونر يقدر يعطي شخص معين صلاحية `manage_permissions` → هذا الشخص يصير يقدر يضيف/يعدل/يحذف أدوار ويعيّن مستخدمين. لكن **ما يقدر** يعطي أحد صلاحية أعلى من صلاحياته (منع escalation).

### أنواع الصلاحيات (Permission Scopes)

كل صلاحية لها **بُعدين**: `view` (مشاهدة) و `manage` (تعديل)

```
manage_permissions     - إدارة صلاحيات المستخدمين (أونر + من فوّضه)
manage_protection      - تعديل إعدادات الحماية
manage_welcome         - تعديل إعدادات الترحيب
manage_levels          - تعديل نظام المستويات
manage_tickets         - تعديل نظام التذاكر
manage_autorole        - تعديل الرتب التلقائية
manage_botprofile      - تعديل ملف البوت
manage_character       - تعديل شخصية الذكاء
manage_custom_actions  - تعديل الإجراءات المخصصة
manage_rollback        - النسخ الاحتياطي والاستعادة
manage_notifications   - تعديل إشعارات (YouTube, TikTok, etc.)
manage_server_setup    - تعديل إعداد السيرفر
view_logs              - مشاهدة السجلات
view_usage             - مشاهدة الاستخدام
view_overview          - مشاهدة النظرة العامة
```

### ربط الصلاحيات بالصفحات في السايدبار

| صفحة في السايدبار | الصلاحية المطلوبة للظهور | الصلاحية المطلوبة للتعديل |
|---|---|---|
| نظرة عامة (Overview) | `view_overview` | — |
| إعداد السيرفر | `manage_server_setup` | `manage_server_setup` |
| ملف البوت | `manage_botprofile` أو المشاهدة | `manage_botprofile` |
| شخصية الذكاء | `manage_character` أو المشاهدة | `manage_character` |
| الاستخدام | `view_usage` | — |
| سجل لوحة التحكم | `view_logs` | — |
| الحماية | `manage_protection` أو المشاهدة | `manage_protection` |
| نسخ احتياطي | `manage_rollback` | `manage_rollback` |
| التذاكر | `manage_tickets` أو المشاهدة | `manage_tickets` |
| المستويات | `manage_levels` أو المشاهدة | `manage_levels` |
| الترحيب | `manage_welcome` أو المشاهدة | `manage_welcome` |
| الرتب التلقائية | `manage_autorole` أو المشاهدة | `manage_autorole` |
| الإجراءات المخصصة | `manage_custom_actions` أو المشاهدة | `manage_custom_actions` |
| YouTube/TikTok/Twitch/Kick | `manage_notifications` أو المشاهدة | `manage_notifications` |
| إدارة الصلاحيات ⭐ | `manage_permissions` | `manage_permissions` |

---

## سلوك النظام للمستخدم

### 🔒 السايدبار — إخفاء/إظهار ذكي

```
المستخدم يفتح الداشبورد
  ↓
API /api/guilds/:guildId/permissions/my → يرجع قائمة صلاحياته
  ↓
السايدبار يعرض فقط الصفحات المسموح له فيها
  ↓
الصفحات الباقية مخفية تماماً — ما تظهر أصلاً
```

> [!IMPORTANT]
> **الأونر و Discord ADMINISTRATOR** → يشوفون كل الصفحات دائماً بدون قيود.

### 🔐 داخل الصفحة — Read-Only vs Full Access

```
المستخدم يفتح صفحة مسموح له يشوفها
  ↓
هل عنده manage_xxx لهذه الصفحة؟
  ├─ ✅ نعم → يشوف الصفحة كاملة + يقدر يعدل ويحفظ
  └─ ❌ لا (عنده view فقط) →
       • كل الـ inputs تكون readonly/disabled
       • أزرار الحفظ مخفية أو disabled
       • يظهر بانر أعلى الصفحة: "🔒 أنت في وضع المشاهدة — ليس لديك صلاحية التعديل"
       • لو حاول يرسل POST/PUT/DELETE للـ API → 403 من الـ middleware
```

### 👑 تفويض إدارة الصلاحيات

```
الأونر يفتح صفحة إدارة الصلاحيات
  ↓
يقدر:
  1. يضيف دور جديد (مثلاً "مشرف المستويات")
  2. يحدد الصلاحيات (مثلاً: manage_levels + view_usage + view_logs)
  3. يعيّن مستخدم أو رول Discord على هذا الدور
  4. يفعّل "manage_permissions" لشخص معين → هذا الشخص يصير يقدر يدير الصلاحيات
     ⚠️ لكن ما يقدر يعطي صلاحيات أكثر مما عنده
```

---

## التغييرات المقترحة

### 1. تحديث مخطط قاعدة البيانات

#### [MODIFY] [guilds.ts](file:///d:/Malek-3mk/proj/dorx/server/db/postgres/schema/guilds.ts)

تحديث الملف بإضافة جدولين جديدين:

```typescript
// جدول أدوار الداشبورد
export const dashboardRoles = pgTable("dashboard_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
  name: text("name").notNull(),             // "co-admin", "moderator", اسم مخصص
  level: text("level").notNull(),            // "co-admin" | "moderator" | "viewer" | "custom"
  permissions: jsonb("permissions").notNull().default([]),  // ["manage_levels", "view_logs", ...]
  color: text("color"),                      // لون اختياري للعرض
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  createdBy: text("created_by").notNull(),   // Discord ID
}, (t) => ({
  guildIdx: index("dashboard_roles_guild_idx").on(t.guildId),
}));

// جدول تعيين المستخدمين/الرولات على أدوار الداشبورد
export const dashboardRoleAssignments = pgTable("dashboard_role_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  guildId: text("guild_id").notNull().references(() => guilds.id, { onDelete: "cascade" }),
  discordUserId: text("discord_user_id"),     // تعيين مباشر لمستخدم
  discordRoleId: text("discord_role_id"),     // تعيين لرول Discord
  dashboardRoleId: uuid("dashboard_role_id").notNull()
    .references(() => dashboardRoles.id, { onDelete: "cascade" }),
  assignedBy: text("assigned_by").notNull(),
  assignedAt: timestamp("assigned_at", { withTimezone: true }).defaultNow(),
}, (t) => ({
  guildIdx: index("role_assign_guild_idx").on(t.guildId),
  userIdx: index("role_assign_user_idx").on(t.discordUserId),
  roleIdx: index("role_assign_role_idx").on(t.discordRoleId),
}));
```

---

### 2. Backend - Permission Repo

#### [NEW] [pg-dashboard-permissions.repo.ts](file:///d:/Malek-3mk/proj/dorx/server/db/postgres/repos/pg-dashboard-permissions.repo.ts)

ريبو جديد لإدارة الصلاحيات:
- `getRolesForGuild(guildId)` — جلب كل الأدوار
- `createRole(guildId, data)` — إنشاء دور جديد
- `updateRole(roleId, data)` — تعديل دور
- `deleteRole(roleId)` — حذف دور
- `getAssignmentsForGuild(guildId)` — جلب كل التعيينات
- `assignRole(guildId, assignment)` — تعيين مستخدم/رول لدور
- `removeAssignment(assignmentId)` — إزالة تعيين
- `getUserEffectivePermissions(guildId, discordUserId, discordRoleIds)` — جلب **كل** الصلاحيات الفعلية لمستخدم (بدمج صلاحيات المستخدم + صلاحيات رولاته)
- `hasPermission(guildId, discordUserId, discordRoleIds, scope)` — فحص صلاحية واحدة

---

### 3. Backend - Middleware

#### [NEW] [require-dashboard-permission.ts](file:///d:/Malek-3mk/proj/dorx/server/middleware/require-dashboard-permission.ts)

ميدلوير جديد يُضاف **بعد** `requireAuth` و `requireGuildAccess`:

```typescript
export function requireDashboardPermission(scope: string) {
  return async (req, res, next) => {
    const guildId = req.params.guildId;
    const user = req.user;
    
    // 1. جلب ownerId من جدول guilds + تحديثه من Discord API لو قديم
    // 2. إذا المستخدم هو الأونر → bypass → next()
    // 3. إذا المستخدم عنده Discord ADMINISTRATOR → bypass → next()
    // 4. جلب رولات المستخدم من Discord API (الأعضاء)
    // 5. فحص dashboard_role_assignments + dashboard_roles من Postgres
    // 6. إذا عنده الصلاحية المطلوبة → next()
    // 7. إذا ما عنده → 403 { error: "INSUFFICIENT_PERMISSION", required: scope }
    
    // نضيف req.userPermissions = [...] لاستخدامه في الروت
  };
}
```

**حماية ضد Privilege Escalation:**
```typescript
// عند إنشاء/تعديل دور بواسطة شخص مفوّض (ليس الأونر):
// - لا يقدر يضيف صلاحية ما عنده هو نفسه
// - لا يقدر يعين أحد بدور فيه صلاحيات أعلى من صلاحياته
```

#### [MODIFY] [helpers.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/helpers.ts)

تعديل `requireGuildAccess` ليسمح بالوصول أيضاً للمستخدمين الذين لديهم تعيين في `dashboard_role_assignments` **حتى لو ما عندهم Discord ADMINISTRATOR**:

```typescript
// السلوك الجديد:
// 1. أونر السيرفر → مسموح دائماً
// 2. Discord ADMINISTRATOR → مسموح دائماً (السلوك الحالي)
// 3. عنده تعيين في dashboard_role_assignments → مسموح
// 4. غير ذلك → 403
```

---

### 4. Backend - API Routes

#### [NEW] [permissions.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/permissions.routes.ts)

```
GET    /api/guilds/:guildId/permissions           → جلب كل الأدوار والتعيينات (للأونر/المفوض)
GET    /api/guilds/:guildId/permissions/my         → صلاحيات المستخدم الحالي (لأي مستخدم مصرح)
POST   /api/guilds/:guildId/permissions/roles      → إنشاء دور جديد
PUT    /api/guilds/:guildId/permissions/roles/:id  → تعديل دور
DELETE /api/guilds/:guildId/permissions/roles/:id  → حذف دور
POST   /api/guilds/:guildId/permissions/assign     → تعيين مستخدم/رول
DELETE /api/guilds/:guildId/permissions/assign/:id  → إزالة تعيين
```

- `GET /permissions` و `POST/PUT/DELETE` محمية بـ `requireDashboardPermission("manage_permissions")`
- `GET /permissions/my` محمية بـ `requireAuth` + `requireGuildAccess` فقط (كل مستخدم مصرح يقدر يعرف صلاحياته)

#### [MODIFY] [routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes.ts)

تسجيل `registerPermissionRoutes` في ملف التسجيل الرئيسي.

#### [MODIFY] الروتس الموجودة (إضافة حماية بصلاحيات)

إضافة `requireDashboardPermission` على عمليات **الكتابة فقط** (POST/PUT/DELETE):

| Route File | Permission Scope |
|---|---|
| [protection.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/protection.routes.ts) | `manage_protection` |
| [welcome.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/welcome.routes.ts) | `manage_welcome` |
| [level.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/level.routes.ts) | `manage_levels` |
| [ticket.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/ticket.routes.ts) | `manage_tickets` |
| [botprofile.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/botprofile.routes.ts) | `manage_botprofile` |
| [character.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/character.routes.ts) | `manage_character` |
| [rollback.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/rollback.routes.ts) | `manage_rollback` |
| [notification.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/notification.routes.ts) | `manage_notifications` |
| [settings.routes.ts](file:///d:/Malek-3mk/proj/dorx/server/routes/settings.routes.ts) | `manage_server_setup` |

> [!NOTE]
> عمليات القراءة (GET) تبقى متاحة لأي مستخدم مصرح عبر `requireGuildAccess` — حتى يقدر يشوف الصفحة readonly.

---

### 5. Frontend - صفحة إدارة الصلاحيات

#### [NEW] [client/src/pages/Permissions/index.tsx](file:///d:/Malek-3mk/proj/dorx/client/src/pages/Permissions/index.tsx)

صفحة جديدة متكاملة تحتوي على:

1. **قسم الأدوار (Roles)**
   - عرض الأدوار الموجودة في بطاقات (cards)
   - كل بطاقة تظهر: اسم الدور، لونه، عدد المستخدمين المعينين، قائمة الصلاحيات كـ toggles
   - زر إضافة دور جديد يفتح Modal
   - Modal لإنشاء/تعديل دور يتضمن:
     - اسم الدور
     - لون الدور
     - نوع الدور (co-admin, moderator, viewer, custom)
     - toggles لكل صلاحية — **مع إخفاء الصلاحيات الأعلى من المستخدم الحالي** (anti-escalation)

2. **قسم التعيينات (Assignments)**
   - جدول يعرض المستخدمين/الرولات المعينين
   - كل صف يعرض: صورة المستخدم/أيقونة الرول، الاسم، ID، الدور المعين، من عينه، متى
   - زر إضافة تعيين جديد يفتح Modal لاختيار:
     - **مستخدم** من أعضاء السيرفر (مع بحث) — يستخدم API `/api/guilds/:guildId` الموجود
     - **أو رول Discord** من رولات السيرفر
     - والدور المطلوب من القائمة

3. **بطاقة معلومات (Info Card)**
   - تنبيه يوضح أن الأونر لديه كل الصلاحيات تلقائياً
   - شرح بسيط للنظام

---

### 6. Frontend - إخفاء/إظهار ذكي في السايدبار

#### [NEW] [client/src/hooks/use-permissions.ts](file:///d:/Malek-3mk/proj/dorx/client/src/hooks/use-permissions.ts)

Hook مخصص:

```typescript
export function usePermissions(guildId?: string) {
  // يستدعي GET /api/guilds/:guildId/permissions/my
  // يرجع:
  return {
    permissions: string[],      // ["manage_levels", "view_logs", ...]
    isOwner: boolean,           // هل هو أونر السيرفر؟
    isDiscordAdmin: boolean,    // هل عنده Discord ADMINISTRATOR?
    isFullAccess: boolean,      // isOwner || isDiscordAdmin
    isLoading: boolean,
    hasPermission: (scope: string) => boolean,  // فحص صلاحية
    canView: (page: string) => boolean,         // هل يقدر يشوف هذه الصفحة؟
    canManage: (page: string) => boolean,       // هل يقدر يعدل فيها؟
  };
}
```

#### [MODIFY] [app-sidebar.tsx](file:///d:/Malek-3mk/proj/dorx/client/src/components/app-sidebar.tsx)

**التغيير الأهم — السايدبار يتحكم في الصفحات الظاهرة:**

```typescript
// قبل (حالياً): كل الصفحات تظهر لكل المستخدمين
const discordCategories = [
  { items: [{ title: "Overview", url: "..." }, ...] },
  ...
];

// بعد: كل صفحة لها صلاحية مربوطة → تتفلتر حسب صلاحيات المستخدم
const discordCategories = [
  {
    category: "GENERAL",
    items: [
      { title: "Overview",     url: "...", requiredPerm: "view_overview" },
      { title: "Server Setup", url: "...", requiredPerm: "manage_server_setup" },
      { title: "Bot Profile",  url: "...", requiredPerm: "manage_botprofile" },
      // ...
    ].filter(item => permissions.isFullAccess || permissions.canView(item.requiredPerm)),
  },
  // ...
];

// صفحة "إدارة الصلاحيات" تظهر فقط لمن عنده manage_permissions
{
  title: "إدارة الصلاحيات",
  url: `/dashboard/${guildId}/permissions`,
  icon: IconPermissions,
  requiredPerm: "manage_permissions"
}
```

> [!IMPORTANT]
> إذا المستخدم عنده `isFullAccess` (أونر أو Discord Admin) → **كل الصفحات تظهر** بدون فلترة.

#### [MODIFY] [App.tsx](file:///d:/Malek-3mk/proj/dorx/client/src/App.tsx)

- إضافة Route جديد: `/dashboard/:guildId/permissions` → `PermissionsPage`
- إضافة import للصفحة الجديدة

---

### 7. Frontend - تطبيق Read-Only على كل الصفحات الموجودة

#### [NEW] [client/src/components/permission-gate.tsx](file:///d:/Malek-3mk/proj/dorx/client/src/components/permission-gate.tsx)

كومبوننت مساعد لتغليف المحتوى:

```tsx
// بانر التنبيه — يظهر أعلى الصفحة عندما المستخدم في وضع المشاهدة
export function ReadOnlyBanner({ lang }: { lang: string }) {
  return (
    <div className="...">
      🔒 {lang === "ar" 
        ? "أنت في وضع المشاهدة — ليس لديك صلاحية التعديل في هذه الصفحة" 
        : "You are in view-only mode — you don't have edit permissions for this page"}
    </div>
  );
}

// تغليف أزرار الحفظ/التعديل
export function PermissionGate({ 
  scope, guildId, children, fallback 
}: { 
  scope: string; guildId: string; children: ReactNode; fallback?: ReactNode 
}) {
  const { canManage } = usePermissions(guildId);
  if (!canManage(scope)) return fallback ?? null;
  return <>{children}</>;
}
```

#### تعديل الصفحات الموجودة

كل صفحة تتعدل لتدعم وضع القراءة فقط:

| الصفحة | التعديل |
|---|---|
| [Protection](file:///d:/Malek-3mk/proj/dorx/client/src/pages/Protection/index.tsx) | إضافة `ReadOnlyBanner` + `disabled` على toggles وأزرار الحفظ |
| [Welcomesettings](file:///d:/Malek-3mk/proj/dorx/client/src/pages/Welcomesettings) | نفس النمط |
| [Serverlevel](file:///d:/Malek-3mk/proj/dorx/client/src/pages/Serverlevel) | نفس النمط |
| [TicketSettings](file:///d:/Malek-3mk/proj/dorx/client/src/pages/TicketSettings) | نفس النمط |
| [botprofile](file:///d:/Malek-3mk/proj/dorx/client/src/pages/botprofile) | نفس النمط |
| [charctareai](file:///d:/Malek-3mk/proj/dorx/client/src/pages/charctareai) | نفس النمط |
| [custom-actions](file:///d:/Malek-3mk/proj/dorx/client/src/pages/custom-actions) | نفس النمط |
| [RollbackServer](file:///d:/Malek-3mk/proj/dorx/client/src/pages/RollbackServer) | نفس النمط |
| [notifications/*](file:///d:/Malek-3mk/proj/dorx/client/src/pages/notifications) | نفس النمط |
| [ServerSetup](file:///d:/Malek-3mk/proj/dorx/client/src/pages/ServerSetup) | نفس النمط |

**النمط الموحد لكل صفحة:**
```tsx
function SomePage() {
  const { guildId } = useParams();
  const { canManage, isLoading } = usePermissions(guildId);
  const readOnly = !canManage("manage_xxx");

  return (
    <div>
      {readOnly && <ReadOnlyBanner lang={lang} />}
      
      {/* inputs تصير disabled */}
      <input disabled={readOnly} ... />
      
      {/* أزرار الحفظ تختفي أو تكون disabled */}
      {!readOnly && <button onClick={save}>حفظ</button>}
    </div>
  );
}
```

---

## سيناريو كامل — مثال

```
1. أونر السيرفر "مالك" يدخل الداشبورد
   → يشوف كل الصفحات + صفحة "إدارة الصلاحيات"

2. مالك ينشئ دور "مشرف المستويات":
   permissions: ["manage_levels", "view_usage", "view_logs", "view_overview"]

3. مالك يعيّن "أحمد" على هذا الدور

4. أحمد يدخل الداشبورد:
   → السايدبار يظهر له فقط:
     - نظرة عامة (view_overview)
     - الاستخدام (view_usage → readonly)
     - السجلات (view_logs → readonly)
     - المستويات (manage_levels → full access)
   → باقي الصفحات مخفية تماماً

5. أحمد يفتح صفحة المستويات → يقدر يعدل ويحفظ ✅
6. أحمد يفتح صفحة الاستخدام → يشوف البيانات لكن ما يقدر يعدل 🔒

7. مالك ينشئ دور "نائب الأونر":
   permissions: ["manage_permissions", "manage_protection", "manage_welcome", ...]
   
8. مالك يعيّن "سارة" على هذا الدور
   
9. سارة تفتح صفحة "إدارة الصلاحيات":
   → تقدر تضيف أدوار وتعيّن مستخدمين
   → لكن ما تقدر تعطي أحد manage_permissions (لأنها ما تقدر تعطي صلاحية أعلى)
   ⚠️ Anti-escalation: سارة ما تقدر تعطي صلاحيات ما عندها هي
```

---

## Open Questions

> [!IMPORTANT]
> **كيف نجلب ownerId؟** 
> الخيار الأول: من جدول `guilds.owner_id` في Postgres (أبسط).
> الخيار الثاني: من Discord API `/guilds/:id` عبر Bot token (أدق لكن أبطأ).
> **اقتراحي**: نستخدم الجدول + نحدثه عند كل زيارة للداشبورد.

> [!IMPORTANT]
> **هل نريد أن نسمح للمستخدمين بدون Discord ADMINISTRATOR بالوصول للداشبورد؟**
> حالياً `requireGuildAccess` يتطلب Discord ADMINISTRATOR (0x8). إذا أراد الأونر إعطاء صلاحيات لمشرف عادي (بدون admin في Discord)، نحتاج تعديل الميدلوير. **اقتراحي**: نعم، نسمح — لأن هذه هي الفائدة الأساسية من النظام.

---

## خطة التحقق (Verification)

### اختبارات يدوية
1. أونر السيرفر يفتح صفحة الصلاحيات → يقدر يضيف أدوار ✅
2. أونر يعين مستخدم بدور "viewer" → المستخدم يدخل الداشبورد لكن يشوف فقط الصفحات المسموحة + readonly ✅
3. أونر يعين رول Discord → كل أعضاء الرول يدخلون الداشبورد ✅
4. مستخدم بدون أي تعيين يحاول الوصول → ما يظهر له السيرفر أصلاً ✅
5. مستخدم "moderator" يفتح صفحة محظورة → الصفحة مخفية من السايدبار + لو دخل الرابط مباشر → redirect ✅
6. مستخدم عنده view فقط → يشوف الصفحة readonly مع بانر التنبيه ✅
7. شخص مفوض يحاول إعطاء صلاحيات أعلى من صلاحياته → مرفوض ✅

### اختبارات أمنية
- محاولة تعديل صلاحيات بدون أن يكون الأونر أو مفوض → 403
- محاولة escalation (رفع صلاحيات نفسك) → مرفوض
- فحص أن الأونر دائماً لديه كل الصلاحيات حتى لو حُذف من الجدول
- محاولة POST/PUT/DELETE بدون الصلاحية المطلوبة → 403 من middleware
