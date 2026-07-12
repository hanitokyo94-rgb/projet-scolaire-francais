# خطة إعادة هيكلة الداشبورد — Dashboard Restructure Plan

> الهدف: توحيد شكل كل أقسام الداشبورد، تبسيط الأنظمة الكبيرة، حل التهنيج والجلتشات،
> وبناء **طبقة بنية تحتية + طبقة كمبوننتات مشتركة** تمنع تكرار الكود وتخلي التطوير أسهل —
> مع الحفاظ على بنية قوية.
>
> **استثناء:** صفحة `Login` تُترك كما هي بالكامل. لا تُلمَس.

---

## المبادئ الحاكمة (تُطبَّق على كل الصفحات)

1. **مصدر واحد للشكل**: كل صفحة تُبنى من كمبوننتات مشتركة فقط. ممنوع أي صفحة تعمل كارت/هيدر/زر حفظ/combobox خاص بيها.
2. **مصدر واحد للبيانات**: كل صفحة تجيب config عبر hook مشترك + api client واحد. ممنوع بناء Authorization header يدويًا في أي صفحة.
3. **قاعدة التقسيم**:
   - نظام فيه **≤ ٣ أجزاء** تُقرأ مع بعض → صفحة واحدة فيها `SectionCard`s متراصّة.
   - نظام فيه **٤+ أجزاء مستقلة** → **category قابل للطي في السايدبار**، وكل جزء صفحة صغيرة مستقلة (lazy-loaded) تستخدم نفس الطبقة المشتركة.
4. **توكن واحد للألوان**: نلغي ازدواجية `--app-*` / shadcn، والبرتقالي `#E8380D` يصبح token واحد.
5. **الأداء جزء من الاحترافية**: lazy routes + قفل `refetchOnWindowFocus` + skeletons موحّدة.
6. **الترحيل الآمن**: نبني البنية التحتية أولاً، ثم الطبقة البصرية، ثم نرحّل صفحة pilot، نتأكد، ثم نكرّر. لا ترحيل جماعي دفعة واحدة.

### معايير كتابة الكود (Clean Code — إلزامية في كل Phase)
> كل كود يُكتب في هذه الخطة يلتزم بمبادئ *Clean Code*. المراجعة قبل أي commit تتحقق منها.

**التسمية (Meaningful Names)**
- أسماء تكشف النية: `useGuildConfig` لا `useGC`، `isDirty` لا `flag`. ممنوع الاختصارات الغامضة (`s`, `hd`, `O`, `TA`) الموجودة حاليًا — تُستبدل بأسماء واضحة عند الترحيل.
- ثابت واحد بمعنى واحد: `BRAND_ORANGE` مصدر وحيد، لا `O`/`ORANGE`/`"#E8380D"` متفرقة.

**الدوال (Functions)**
- صغيرة، تعمل **شيئًا واحدًا** على مستوى تجريد واحد. الدالة التي "تجيب + تحوّل + تحفظ" تُقسَّم.
- عدد وسائط قليل (≤ 3)؛ ما زاد يُجمَّع في object. ممنوع boolean flags تغيّر السلوك — دالتان أوضح.
- ممنوع side effects خفية؛ اسم الدالة يعِد بما تفعله فقط.

**التعليقات (Comments)**
- الكود يشرح نفسه؛ التعليق فقط لـ *لماذا* غير البديهي (قيد، workaround، سبب قرار). ممنوع تعليقات تشرح *ماذا* أو كود معلَّق ميت.

**البنية (Structure & SRP)**
- كل ملف/كمبوننت مسؤولية واحدة: صفحة لا تخلط fetch + form + modal + combobox (سبب ملفات الـ 1700 سطر). المنطق في hooks، العرض في components.
- **DRY**: لا نسخ-لصق (CustomSelect ×6، auth header ×28) — تُستخرج مرة.
- **مستويات تجريد متسقة** داخل الدالة الواحدة؛ لا خلط تفاصيل منخفضة مع تنسيق عالي.

**معالجة الأخطاء (Error Handling)**
- استخدام `try/catch` + `ErrorState`/toast، لا إرجاع `null`/`-1` صامت ولا `catch {}` فارغ يبتلع الخطأ.

**الأنواع (Types over `any`)**
- ممنوع `any` جديد؛ كل config يُنمَّط في `types/config.ts`. الأنواع جزء من التوثيق الذاتي.

**Boy Scout Rule**
- أي ملف نلمسه نتركه أنظف مما وجدناه (اسم أوضح، سطر مكرر يُستخرج) — لكن ضمن نطاق الـ Phase، لا refactor استطرادي خارج المهمة.

**حدود التطبيق (لا إفراط في الهندسة)**
- تبسيط لا تعقيد: لا abstractions تخمينية لمتطلبات غير موجودة، لا طبقات لا يحتاجها الكود الآن. ثلاثة أسطر متشابهة أفضل من abstraction سابق لأوانه — الاستخراج يبدأ من تكرار **مؤكَّد** (كما في جدول التكرار أعلاه).

### ترابط المراحل (لماذا هذا الترتيب)
```
Phase 0 (أداء)  ─┐
Phase 1 (تنظيف) ─┴─► أساس نظيف بلا كود ميت وبلا بطء
Phase 2 (بنية تحتية: api client + hooks + types)  ─► كل صفحة بعدها تُرحَّل بنصف الكود
Phase 3 (طبقة بصرية مشتركة + توكن + sidebar nesting) ─► الشكل الموحّد
Phase 4 (كمبوننتات مشتركة كبيرة: CustomSelect, EmojiPickerModal, TagMultiSelect) ─► تُستهلك ��ي Phase 5-6
Phase 5 (pilot: autorole) ─► مرجع بصري + إثبات أن 2/3/4 تعمل معًا
Phase 6 (الأنظمة الكبيرة → categories) ─► يعتمد على كل ما سبق
Phase 7 (باقي الصفحات)
Phase 8 (تلميع)
```
كل Phase تستهلك مخرجات التي قبلها؛ لا تبدأ واحدة قبل التحقق من سابقتها.

---

## الوضع الحالي (خريطة موثّقة من الكود بفحص عميق)

**التقنية**: React + Vite + wouter (routing) + TanStack Query + axios + Tailwind + shadcn/ui.

### مشاكل بنيوية مؤكَّدة
- **لا طبقة بيانات موحّدة**: `grep axios.create` = صفر. **٢٨ ملف** يستورد axios ويبني `{ Authorization: Bearer ${session.token} }` يدويًا. يوجد `authHeaders()` في `lib/auth.ts:54` تعمل هذا بالضبط لكن **٦ ملفات فقط** تستخدمها. كما يوجد `lib/queryClient.ts` (fetch + react-query) → طبقتا بيانات متوازيتان في نفس المشروع.
- **لا hook لبيانات الجيلد**: ~٢٠ صفحة تجيب roles/channels/categories بنفس الكود المكرر (`useEffect([guildId]) → Promise.all → setState`).
- **لا types مشتركة**: ~٣٩٨ استخدام لـ `: any` / `useState<any>` عبر ٧٥ ملف. كل config عبارة عن `any`.
- **لا `PageShell`/`PageHeader`/`SectionCard`/`SaveBar` مشترك** — كل صفحة تبني شكلها.
- **نظامان للتوكن**: `--app-*` (inline عبر `useAppTheme`) + shadcn tokens. `#E8380D` مكتوب بـ ٤ طرق: `import O`، `const O="#E8380D"`، `import ORANGE`، و`"#E8380D"` مباشر ~٢٠ مرة في Serverlevel/Protection.
- **لا `React.lazy`/`Suspense`** في `App.tsx` (كل الصفحات static import → تهنيج عند الفتح).
- `queryClient.ts:67` → `refetchOnWindowFocus: true` (جلتشات عند العودة للتاب).
- ملفات عملاقة بلا memoization/virtualization: `AutoSystems` (1837)، `tickets` (1715)، `ServerLogs` (1345).
- `tickets/index.tsx:190` يكتب draft كامل في localStorage عند كل تغيير (لاج أثناء الكتابة).

### كود مكرر مؤكَّد (الأولوية القصوى)
| المكرر | أماكن التكرار | الحجم | الحل |
|---|---|---|---|
| **`CustomSelect`** (portal combobox) | AutoSystems L35-212، ServerLogs L355-545، Applications L64-184، scheduler L385-603، tempvoice L378-610، Welcome L664-892 | **~٦٠٠+ سطر × ٦** | `components/ui/custom-select.tsx` واحد |
| **EmojiPicker overlay** | tickets L1120/1144/1467/1570، custom-actions | ٤+ مرات | `components/ui/emoji-picker-modal.tsx` |
| **بناء auth header يدوي** | ٢٨ ملف | كل ملف | api client + `authHeaders()` |
| **load config useEffect** | ٨+ صفحات | ~٢٠ سطر/صفحة | `useGuildConfig(endpoint)` |
| **dirty diff** `JSON.stringify(s)!==JSON.stringify(init)` | ٨ صفحات | كل صفحة | `useDirtyState(current, initial)` |
| **floating SaveBar pill** | server-setup L344، Protection L212، Serverlevel L539، botprofile L210، autorole L208، Welcome L621 | ٦ مرات | `<SaveBar>` |
| **cardStyle/inputStyle/selectStyle** | server-setup، Serverlevel، botprofile، tempvoice | ٥+ صفحات | `useConfigStyles()` / توكن |

### فولدرات مكررة (re-exports بسطر واحد — تُحذف وتُصحَّح استيراداتها في App.tsx)
`Welcomesettings`→`Welcome` · `TicketSettings`→`tickets` · `ServerSetup`→`server-setup` · `RollbackServer`→`rollback` · `charctareai`→`character-ai` · `pro`→`pro-page`

### كود ميت مؤكَّد (تحقّقنا بـ grep)
- **`pages/Views/`** (171 سطر) — **صفر importers، صفر routes** → يُحذف مع `hooks/use-views.ts` و`components/CreateViewDialog.tsx` (تحقق أنهما لا يُستخدمان في مكان آخر أولاً).
- **`pages/Applications/index.tsx.bak`** و**`index.v2.bak`** → يُحذفان.
- routes → `NotFound`: `App.tsx:368-371` (`/analytics`, `/documents`, `/team`) → تُحذف.
- `/notifications` **مُعرَّف مرتين** (L359 → Dashboard، L371 → NotFound؛ الثاني unreachable) → يُنظَّف.
- mocks `WebsiteAgentPage`/`ProjectDashboardPage` (`App.tsx:108-109`) غير مربوطة بأي route → تُحذف.

### صفحات "مستخدمة لكن عبر switchboard هش" (تُعالَج في Phase 1، لا تُحذف)
`overview`, `overviewserver`, `UserOverview`, `subscriptions` (كـ Credits), `pro-page`, `rollback` — كلها تُستدعى عبر `Dashboard/index.tsx` الذي يوزّع بـ **string-matching هش على `location`** (`location.includes("/overview")` إلخ). فرع `/rollbackserver` (L؟) **لا يطابق أبدًا** الـ route الفعلي `/rollback` → فرع ميت داخل الswitchboard.

---

## الطبقة التحتية الجديدة (Phase 2 — تُبنى مرة، تُستهلك في كل صفحة)

المكان: `client/src/lib/` و `client/src/hooks/`

| الوحدة | الدور | يحل محل |
|---|---|---|
| `lib/api.ts` | `axios.create` + interceptor يحقن `authHeaders()` + baseURL | ٢٨ نسخة يدوية من بناء الهيدر |
| `hooks/useGuildConfig.ts` | `useGuildConfig({endpoint})` → `{ data, setData, initial, loading, reload }` | load useEffect المكرر في ٨+ صفحات |
| `hooks/useDirtyState.ts` | `useDirtyState(current, initial)` → `{ dirty, commit }` | `JSON.stringify` diff في ٨ صفحات |
| `hooks/useGuildData.ts` | `useGuildData(guildId)` → `{ roles, channels, categories, emojis, loading }` مع react-query cache | ~٢٠ صفحة تجيبها منفصلة |
| `types/config.ts` | types للـ config objects (welcome, ticket panel, autorole...) بدل `any` | ~٣٩٨ `any` |

> **ملاحظة**: توحيد طبقة البيانات على **react-query** (الموجودة أصلًا) بدل axios الخام تدريجيًا؛ `useGuildData` يستفيد من الـ cache فيمنع إعادة الجلب المتكرر (سبب إضافي للجلتشات).

## الطبقة البصرية المشتركة (Phase 3)

المكان: `client/src/components/dashboard/`

| الكمبوننت | الدور |
|---|---|
| `PageShell` | غلاف: max-width, padding, خلفية موحّدة, RTL |
| `PageHeader` | breadcrumb + H1 + وصف + slot أزرار |
| `SectionCard` | الكارت الموحّد الوحيد |
| `SettingRow` | صف إعداد: اسم+شرح / كنترول |
| `SaveBar` | بار حفظ ثابت يظهر ع��د `dirty` فقط (يستهلك `useDirtyState`) |
| `SubTabs` | تبويبات أفقية للأنظمة الكبيرة |
| `LoadingState` / `EmptyState` / `ErrorState` | حالات موحّدة (تلفّ `SkeletonConfig`) |

## الكمبوننتات المشتركة الكبيرة (Phase 4)
| الكمبوننت | يوحّد |
|---|---|
| `components/ui/custom-select.tsx` | الـ ٦ نسخ من CustomSelect |
| `components/ui/emoji-picker-modal.tsx` | الـ ٤ overlays في tickets/custom-actions |
| `components/dashboard/TagMultiSelect.tsx` | "chip list + adder" المتكرر ٩ مرات في AutoSystems |
| `components/dashboard/RuleCard.tsx` | بطاقات القواعد الثلاث في AutoSystems |
| `lib/setPath.ts` | نمط `field.includes('.')` nested-set في tickets/custom-actions |

**كمبوننتات موجودة تُعاد للاستخدام**: `components/ui/*` (shadcn الكامل)، `embed-editor/EmbedEditor` (custom-actions يعيد اختراعه inline — يجب أن يستهلكه)، `smart-textarea`، `image-uploader`، `permission-gate` (`ReadOnlyBanner`)، `skeleton`.

**رسم بنية الصفحة بعد التوحيد**:
```tsx
const { data, setData, initial, loading } = useGuildConfig({ endpoint: `/autorole/${guildId}` });
const { dirty, commit } = useDirtyState(data, initial);
return (
  <PageShell loading={loading}>
    <PageHeader title="…" description="…" />
    <SectionCard title="…">
      <SettingRow label="…" hint="…"><Switch/></SettingRow>
    </SectionCard>
    <SaveBar dirty={dirty} onSave={() => save().then(commit)} onReset={reset} />
  </PageShell>
);
```

---

## توحيد التوكن (مع Phase 3)
- مجموعة توكن واحدة (shadcn HSL)؛ ربط `--app-*` كـ aliases مؤقتة ثم إزالتها في Phase 8.
- إضافة `--brand` (البرتقالي)، واستبدال كل `#E8380D`/`O`/`ORANGE` به.

---

## الأنظمة الكبيرة → categories في السايدبار (Phase 6)

### آلية السايدبار (تغيير بنيوي واحد يخدم الكل)
`components/app-sidebar.tsx`: توسيع نوع `item` ليقبل `children?: Item[]`. بلا children = لينك عادي (لا كسر)؛ بـ children = قابل للطي يستخدم `components/ui/collapsible`. الفلترة بالصلاحيات تُطبَّق على children أيضًا.

### أ. التذاكر (1715 سطر، 21 useState، defaultConfig L124-177 يخلط ٨ اهتمامات)
```
🎫 نظام التذاكر
   ├── اللوحات (Panels)      /tickets
   ├── الإعدادات ال��امة      /tickets/settings   (support hours, feedback, points)
   └── السجلات والإحصائيات   /tickets/overview
```
- الـ wizard الـ ٦ خطوات → ملفات: `steps/StepAppearance.tsx` (L480-745)، `StepOptions` (L748-1165، ٤٠٠+ سطر)، `StepPermissions` (L1168-1254)، `StepPoints` (L1257-1351)، `StepFeatures` (L1354-1594)، `StepDestination` (L1597-1684).
- `defaultConfig` يُقسَّم لـ sub-configs مُنمَّطة تطابق ملفات الخطوات.
- الـ ٢١ useState → `useReducer` أو object واحد للـ ui toggles (L114-122).

### ب. رسائل الأعضاء (Welcome، 955 سطر، `section` state بـ ٥ أنظمة)
يُعاد تسميته "رسائل الأعضاء / Member Messages":
```
👋 رسائل الأعضاء
   ├── الترحيب  ├── المغادرة  ├── صورة الترحيب  ├── Greet  └── Boost
```
- كل قسم صفحة تستخدم `SectionCard` + `EmbedEditor`. CustomSelect المكرر (L664-892) يُحذف لصالح المشترك.
- **قيد الـ backend**: الأقسام الخمسة تُحمَّل وتُحفَظ عبر **endpoint واحد** (`GET /api/welcome/:guildId` + `POST /api/welcome/update`) — الكل blob واحد.
  لذلك **ممنوع** أن تحمّل كل صفحة فرعية الـ blob وتحفظه مستقلة (ستدوس صفحة على تعديلات أختها).
  الحل: **parent يحمّل مرة واحدة (`useGuildConfig`) ويمرّر القسم لكل صفحة فرعية عبر context/props**، والـ SaveBar يحفظ الـ blob كامل. أو تقسيم الـ endpoint في الـ backend لاحقًا (خارج نطاق هذه الخطة).

### ج. AutoSystems (1837 سطر، ٣ مودالات ~٣٣٠ سطر لكل واحد)
`SubTabs` داخل صفحة واحدة: `Overview | Anti-Spam | Anti-Raid | Auto-Mod | Logging`.
- المودالات الثلاث (L856-1187, L1190-1494, L1497-1834) → `AutoLineModal`/`AutoReactionModal`/`AutoReplyModal`.
- الـ CRUD functions الست (L325-391) → hook عام `useRuleset(key)`.
- CustomSelect inline → المشترك.

### د. ServerLogs (1345 سطر)
- `translations` (L29-339، **٣١٠ سطر**) → `translations.ts`.
- ٦ tab panels → ملفات تحت `tabs/`. presets (L1170-1239) → مصفوفة `PRESETS` data-driven.

---

# المراحل (Phases)

## Phase 0 — إصلاحات أداء سريعة (أعلى عائد / أقل خطر)
**لا تلمس شكل أي صفحة.**
1. `queryClient.ts:67` → `refetchOnWindowFocus: false`.
2. `App.tsx` → كل استيرادات الصفحات إلى `React.lazy` + `<Suspense fallback>`.
3. `tickets/index.tsx:190` → debounce (~500ms) لكتابة الـ draft.

**تحقق**: تبديل تابات المتصفح بلا وميض، تحميل أول أسرع، كتابة التكت سلسة. `npm run build` ينجح.

## Phase 1 — تنظيف الكود الميت والمكرر
1. حذف الفولدرات المكررة الستة (re-exports) + تصحيح استيرادات `App.tsx`.
2. حذف `pages/Views/` + `use-views.ts` + `CreateViewDialog.tsx` (بعد تأكيد عدم الاستخدام) + ملفات `.bak`.
3. حذف routes الوهمية (`/analytics`, `/documents`, `/team`) + `/notifications` المكرر + mocks `WebsiteAgentPage`/`ProjectDashboardPage`.
4. توحيد route الترحيب (`/welcome` + `/welcome-settings` → واحد).
5. **إصلاح Dashboard switchboard**: استبدال `location.includes(...)` الهش بـ routes صريحة أو مطابقة دقيقة؛ إزالة فرع `/rollbackserver` الميت.

**تحقق**: `npm run build` ينجح بلا استيرادات مكسورة؛ كل route في السايدبار يفتح؛ overview/membership/settings تعمل.

## Phase 2 — البنية التحتية (api client + hooks + types)
1. `lib/api.ts` (axios instance + interceptor) → استبدال بناء الهيدر اليدوي في الـ ٢٨ ملف تدريجيًا (يبدأ بالأسهل).
2. `hooks/useGuildData.ts` (react-query، مُخزَّن) للـ roles/channels/categories/emojis.
3. `hooks/useGuildConfig.ts` + `hooks/useDirtyState.ts`.
4. `types/config.ts` — تنميط أول ٣-٤ configs (autorole, welcome, ticket panel).

**تحقق**: صفحة واحدة (autorole مؤقتًا) تُبدَّل لاستخدام الـ hooks وتعمل بلا تغيير سلوكي. `npm run build` + typecheck.

## Phase 3 — الطبقة البصرية المشتركة + التوكن
1. `components/dashboard/` بكل الكمبوننتات.
2. توحيد التوكن + `--brand` + استبدال `#E8380D`.
3. آلية السايدبار المعشّشة (`children`) — دون تفعيل category فرعي بعد.

**تحقق**: صفحة sandbox تعرض كل الكمبوننتات في light/dark/RTL سليمة.

## Phase 4 — الكمبوننتات المشتركة الكبيرة
`custom-select.tsx` · `emoji-picker-modal.tsx` · `TagMultiSelect` · `RuleCard` · `lib/setPath.ts`.

**تحقق**: استبدال نسخة واحدة من CustomSelect (مثلًا scheduler) بالمشترك والتأكد أنها تعمل، قبل استبدال الباقي.

## Phase 5 — ترحيل صفحة Pilot (autorole — الأصغر، 229 سطر)
إعادة بناء `autorole` بالكامل على البنية التحتية + الطبقة البصرية. المرجع البصري لكل ما بعده. (autorole حاليًا **بلا permission gate** — تُضاف عبر الـ hook المشترك.)

**تحقق**: مقارنة قبل/بعد، الحفظ، read-only، light/dark/RTL.

## Phase 6 — ترحيل الأنظمة الكبيرة (categories)
بالترتيب: **رسائل الأعضاء** → **التذاكر** → **AutoSystems** → **ServerLogs**. تفعيل التعشيش في السايدبار.

**تحقق**: لكل نظام — التنقل بين أقسامه، الحفظ، عدم فقدان بيانات، الأداء أثناء الكتابة.

## Phase 7 — باقي الصفحات المتوسطة/الصغيرة
الحجم كبير (١٦ صفحة، كل واحدة إعادة بناء كاملة على الطبقة المشتركة) → **تُقسَّم لمراحل فرعية**،
كل مرحلة دفعة متجانسة تنتهي ببوابة بناء خضراء + commit مستقل. **كل الصفحات تبقى موجودة وشكلها موحّد.**

| المرحلة | الصفحات | المنطق | الخطر |
|---|---|---|---|
| **7.1 — إنهاء المجموعة A** | `server-setup`, `tempvoice`, `CustomizeMsg`, `Permissions` | أصلاً على `useTranslation`+`@/lib/api`؛ تبقّى قشرة PageShell + حذف `CustomSelect` inline / `const O` / `const ORANGE` + dirty يدوي→`useDirtyState`. | منخفض |
| **7.2 — legacy config بسيط** | `Protection`, `Serverlevel`, `scheduler`, `character-ai` | تحويل كامل: لغة قديمة→`useTranslation`، `any`→`useGuildConfig` مُنمَّط، SaveBar عائم→`SaveBar`. الأب يُرحَّل ويُبقي عقد الأبناء (`lang`/`colors`). | متوسط |
| **7.3 — legacy config معقّد** | `custom-actions` (يستهلك `EmbedEditor` المشترك), `Applications` | ملفات كبيرة، `SectionCard`/`CustomSelect` محلية، مسودّات — تُعزل. | مرتفع |
| **7.4 — صفحات للقراءة فقط** | `Billing`, `Usage`, `Logs` | PageShell + PageHeader + SectionCard + Loading/Empty/Error المشتركة. **بلا `useDirtyState`/`SaveBar`.** | منخفض |
| **7.5 — حاويات/حالات خاصة** | `Dashboard` (switchboard) + overviews, `botprofile` (بوابة MAX), notifications (`NotificationPage` + stubs `youtube/tiktok/twitch/kick`) | لا تنطبق عليها وصفة config العادية؛ كل واحدة bespoke. أخيرًا لأن Dashboard يمرّر `lang` لأبناء تستهلكها الدفعات السابقة. | متوسط-مرتفع |

**بنود عرضية (ضمن المراحل):**
- توحيد `ReadOnlyBanner` (تناقض API `lang` vs `scope`): الحل = إزالة الـ prop-ين الميتين نهائيًا (البانر يقرأ اللغة داخليًا عبر `useTranslation`) + تنظيف كل مواضع الاستدعاء. يُنفَّذ أول 7.1.
- ترحيل الصفحات ذات lang handling المفترق (Protection/botprofile/Serverlevel/character-ai/scheduler/…) لـ `useTranslation` — مدمج في وصفة 7.2/7.5.
- CustomizeMsg → التحميل عبر `PageShell loading` (الطبقة المشتركة) بدل `Loader2`.
- لون البراند `#E8380D`/`O`/`ORANGE` → `BRAND_ORANGE`/توكن `brand` في كل ملف يُلمَس (Boy Scout، تقريب لـ Phase 8).

**بوابة كل مرحلة فرعية:** `npx vite build --outDir dist_check --emptyOutDir` أخضر ثم حذفه
(لا `npm run build` كامل والـ dev server يعمل — EBUSY).

**تحقق:** مرور على كل صفحة — الشكل موحّد، لا جلتشات، الحفظ يعمل.

## Phase 8 — تلميع نهائي ✅ (منجَز)
- ✅ إزالة `--app-*` نهائيًا: أُعيد توصيل `useAppTheme` لتوكنات shadcn، فُرِّغت كل الاستخدامات (235 عبر 24 ملفًا)، وحُذفت التعريفات السبعة من `index.css`. صفر `--app-` في `client/src`.
- ✅ توحيد axios: كان منجَزًا فعلًا — `lib/api.ts` هو المستورد الوحيد. أُضيف `getApiErrorMessage`/`getApiErrorCode` كمساعدَين مشتركَين.
- ✅ تقليص `any`: صفر `catch (…: any)` وصفر `colors: any` (نوع `AppColors` مشترك مُصدَّر من `use-app-theme`).
- ✅ أداء: virtualization لقائمة سج��ّات `Logs` عبر `@tanstack/react-virtual` (كانت الجدول غير المحدود الوحيد؛ ServerLogs صفحة تبويبات لا قائمة طويلة)، وحُذفت أنيميشن الدخول لكل صف (`delay: idx*0.02`) غير المناسبة تحت الـ virtualization. الـ routes مُقسَّمة بـ lazy مسبقًا؛ تحذير حجم الـ chunk المتبقّي استشاري.

---

---

## استراتيجية التحقق (مهم: لا توجد tests في المشروع)
الفحص أكّد **صفر test/spec files**؛ التحقق الآلي الوحيد هو `npm run check` (tsc) و `npm run build`.
لذلك التحقق يدوي بالأساس، ولتقليل خطر الـ regressions:
1. **بعد كل Phase**: `npm run check` + `npm run build` يجب أن ينجحا (بوابة إلزامية قبل الانتقال).
2. **لكل صفحة تُرحَّل**: قائمة فحص ثابتة — (أ) تحميل الصفحة بلا خطأ، (ب) تعديل حقل → ظهور SaveBar، (ج) حفظ ونجاحه، (د) إعادة التحميل والتأكد من ثبات القيمة، (هـ) وضع read-only، (و) light + dark + RTL.
3. **قبل حذف أي ملف**: grep على اسم الاستيراد للتأكد من صفر مستخدمين (مطبَّق فعلًا على Views/‏.bak).
4. **الحفظ على git**: كل Phase (أو كل صفحة في Phase 6/7) في commit مستقل، ليسهل الـ revert لو ظهر regression.
5. **(اختياري لكن موصى به) Phase 2.5**: إضافة Vitest + React Testing Library وكتابة smoke test واحد لـ `useDirtyState`/`useGuildConfig` — لأنهما نواة كل الصفحات بعد الترحيل.

## المخاطر وكيفية احتوائها
| الخطر | الاحتواء |
|---|---|
| ترحيل صفحة يكسر الحفظ بصمت (لا tests) | قائمة فحص الصفحة أعلاه + commit مستقل لكل صفحة |
| صفحات Welcome الفرعية تدوس على بعضها (endpoint واحد) | parent يحمّل/يحفظ blob واحد؛ الأبناء props فقط |
| interceptor `lib/api.ts` يغيّر سلوك ٢٨ ملف دفعة واحدة | تبديل ملف واحد أولًا والتأكد، ثم الباقي تدريجيًا |
| توحيد التوكن يغيّر ألوان صفحات لم تُرحَّل بعد | `--app-*` تبقى aliases تعمل حتى Phase 8؛ لا إزالة مبكرة |
| `React.lazy` يُظهر وميض fallback بين الصفحات | `LoadingState` هادئ + prefetch للـ route المجاور اختياريًا |
| تفكيك ملف عملاق يفقد حالة/سلوك خفي | الاحتفاظ بالـ state في parent وتمريره؛ نقل JSX فقط لا المنطق أولًا |

## ملاحظات تنفيذية
- **الترتيب مقصود**: 0→1 أساس نظيف؛ 2 بنية تحتية تقلّل كود كل صفحة بعدها؛ 3→4 الشكل والكمبوننتات؛ 5 pilot يثبت التكامل؛ 6→7 ترحيل؛ 8 تلميع.
- **لا ترحيل جماعي**: صفحة تلو الأخرى، مع `check` + `build` + فحص بصري + commit بعد كل واحدة.
- **قاعدة الحذف**: أي شك → تُترك وتُوثَّق هنا بدل الحذف.
- **الحفاظ على الـ URLs الحالية**: عند تقسيم صفحة لأقسام، الإبقاء على redirect من الـ route القديم للجديد (المستخدمون/الروابط المحفوظة).
- **Login ممنوع لمسها.**
