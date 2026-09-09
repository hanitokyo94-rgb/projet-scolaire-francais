import { DARK, ORANGE, BG, GRAY_CARD, DARK_CARD } from "../constants";
import {
  Para,
  SectionTitle,
  InfoBox,
  ActionCard,
  GridCards,
} from "../components/UI";
export const PlansContent = () => (
  <div>
    {" "}
    <Para>Drox يقدم خطتين — مجانية للبدء وPRO للاستخدام الكامل.</Para>{" "}
    <SectionTitle>المقارنة</SectionTitle>{" "}
    <div
      className="rounded-2xl overflow-hidden my-5"
      style={{ border: `1px solid ${GRAY_CARD}` }}
    >
      {" "}
      <div
        className="grid grid-cols-3 text-sm font-semibold p-4"
        style={{ background: GRAY_CARD }}
      >
        {" "}
        <span style={{ color: DARK }}>الميزة</span>{" "}
        <span className="text-center" style={{ color: DARK }}>
          مجاني
        </span>{" "}
        <span className="text-center" style={{ color: ORANGE }}>
          PRO ⭐
        </span>{" "}
      </div>{" "}
      {[
        ["المحادثة العامة", "✅", "✅"],
        ["تحليل الصور", "✅", "✅"],
        ["الأوامر الإدارية", "❌", "✅"],
        ["إنشاء القنوات والأدوار", "❌", "✅"],
        ["إدارة الأعضاء", "❌", "✅"],
        ["الموسيقى", "❌", "✅"],
        ["إرسال الإيمبدات", "❌", "✅"],
        ["نظام المستويات", "❌", "✅"],
        ["استرجاع السيرفر", "❌", "✅"],
        ["عدد الطلبات اليومية", "10", "∞ غير محدود"],
      ].map(([feat, free, pro], i) => (
        <div
          key={i}
          className="grid grid-cols-3 px-4 py-3 text-sm"
          style={{
            borderTop: `1px solid ${GRAY_CARD}`,
            background: i % 2 === 0 ? "var(--docs-card)" : `${BG}`,
          }}
        >
          {" "}
          <span style={{ color: DARK }}>{feat}</span>{" "}
          <span
            className="text-center"
            style={{
              color:
                free === "✅" ? "#10B981" : free === "❌" ? "#9CA3AF" : DARK,
            }}
          >
            {free}
          </span>{" "}
          <span
            className="text-center font-semibold"
            style={{
              color:
                pro === "✅" ? "#10B981" : pro === "❌" ? "#9CA3AF" : ORANGE,
            }}
          >
            {pro}
          </span>{" "}
        </div>
      ))}{" "}
    </div>{" "}
  </div>
);
export const PrivacyContent = () => (
  <div>
    {" "}
    <Para>آخر تحديث: مارس 2026</Para>{" "}
    <Para>
      نحن في Drox AI نحترم خصوصيتك ونلتزم بحمايتها. توضّح هذه السياسة كيفية جمع
      معلوماتك واستخدامها وحمايتها عند استخدامك لخدمات Drox.
    </Para>{" "}
    <SectionTitle>المعلومات التي نجمعها</SectionTitle>{" "}
    <GridCards
      items={[
        {
          icon: "👤",
          title: "معلومات الحساب",
          desc: "معرّف Discord الخاص بك، اسمك، وصورة ملفك الشخصي عند تسجيل الدخول.",
        },
        {
          icon: "🖥️",
          title: "بيانات السيرفر",
          desc: "معرّفات السيرفرات التي تضيف إليها Drox وإعداداتها.",
        },
        {
          icon: "💬",
          title: "محتوى المحادثات",
          desc: "الرسائل المرسلة إلى Drox Agent لمعالجة الطلبات وتنفيذها.",
        },
        {
          icon: "📊",
          title: "بيانات الاستخدام",
          desc: "إحصائيات الاستخدام العامة لتحسين الخدمة.",
        },
      ]}
    />{" "}
    <SectionTitle>كيف نستخدم معلوماتك</SectionTitle>{" "}
    <ActionCard
      icon="⚡"
      title="تقديم الخدمة"
      desc="نستخدم بياناتك لتشغيل Drox Agent وتنفيذ الأوامر داخل سيرفراتك."
    />{" "}
    <ActionCard
      icon="🔧"
      title="تحسين الخدمة"
      desc="نحلل أنماط الاستخدام المجهولة لتحسين جودة وأداء Drox."
    />{" "}
    <ActionCard
      icon="🔐"
      title="الأمان"
      desc="نستخدم البيانات للكشف عن أي استخدام مخالف أو محاولات اختراق."
    />{" "}
    <SectionTitle>مشاركة المعلومات</SectionTitle>{" "}
    <Para>
      لا نبيع معلوماتك الشخصية لأي طرف ثالث. قد نشارك بيانات مجهولة مجمّعة
      لأغراض تحليلية فقط. نستخدم خدمة Discord API وفق شروطها، وخدمات معالجة
      الدفع المؤمّنة.
    </Para>{" "}
    <SectionTitle>حذف البيانات</SectionTitle>{" "}
    <Para>
      يمكنك طلب حذف جميع بياناتك في أي وقت بالتواصل معنا عبر سيرفر الدعم. سيتم
      حذف البيانات خلال 30 يوماً من الطلب.
    </Para>{" "}
    <SectionTitle>التواصل</SectionTitle>{" "}
    <Para>
      لأي استفسارات حول سياسة الخصوصية، تواصل معنا عبر سيرفر الدعم على Discord
      أو عبر البريد الإلكتروني المُدرج في ملف التطبيق على Discord Developer
      Portal.
    </Para>{" "}
    <InfoBox type="info">
      بإضافة Drox إلى سيرفرك أو استخدامه، فأنت توافق على هذه السياسة.
    </InfoBox>{" "}
  </div>
);
export const TermsContent = () => (
  <div>
    {" "}
    <Para>آخر تحديث: مارس 2026</Para>{" "}
    <Para>
      باستخدامك لخدمات Drox AI، فأنت توافق على الالتزام بهذه الشروط. يُرجى
      قراءتها بعناية قبل البدء.
    </Para>{" "}
    <SectionTitle>قبول الشروط</SectionTitle>{" "}
    <Para>
      تنطبق هذه الشروط على جميع مستخدمي Drox — سواء كنت تستخدم الخطة المجانية أو
      خطة PRO. الاستمرار في استخدام الخدمة يعني قبولك لهذه الشروط.
    </Para>{" "}
    <SectionTitle>الاستخدام المسموح به</SectionTitle>{" "}
    <ActionCard
      icon="✅"
      title="الإدارة المشروعة"
      desc="استخدام Drox لإدارة سيرفرات Discord التي تملكها أو تديرها بإذن من مالكها."
    />{" "}
    <ActionCard
      icon="✅"
      title="بناء المشاريع"
      desc="استخدام Drox Codex لبناء مشاريع ومواقع وبوتات لأغراض مشروعة."
    />{" "}
    <ActionCard
      icon="✅"
      title="الاشتراكات"
      desc="الاشتراك في الخطط المدفوعة واستخدام جميع الميزات المتاحة فيها."
    />{" "}
    <SectionTitle>الاستخدام المحظور</SectionTitle>{" "}
    <GridCards
      items={[
        {
          icon: "🚫",
          title: "الإضرار بالآخرين",
          desc: "استخدام Drox لمضايقة، التنمر، أو إيذاء المستخدمين الآخرين.",
        },
        {
          icon: "🚫",
          title: "انتهاك شروط Discord",
          desc: "أي استخدام يخالف شروط خدمة Discord.",
        },
        {
          icon: "🚫",
          title: "النشاط الاحتيالي",
          desc: "التلاعب في نظام الاشتراكات أو محاولة الوصول غير المصرح به.",
        },
        {
          icon: "🚫",
          title: "المحتوى الضار",
          desc: "إرسال محتوى غير قانوني أو ضار أو مسيء عبر Drox.",
        },
      ]}
    />{" "}
    <SectionTitle>الاشتراكات والمدفوعات</SectionTitle>{" "}
    <Para>
      اشتراكات PRO تُجدَّد تلقائياً. يمكن الإلغاء في أي وقت، ويستمر الاشتراك حتى
      نهاية الفترة المدفوعة. لا نقدم استرداداً للأشهر الجزئية إلا في حالات
      استثنائية.
    </Para>{" "}
    <SectionTitle>إيقاف الخدمة</SectionTitle>{" "}
    <Para>
      نحتفظ بالحق في إيقاف أو تقييد وصول أي مستخدم ينتهك هذه الشروط دون إشعار
      مسبق. في حالة الإيقاف، لن يتم استرداد رسوم الاشتراك.
    </Para>{" "}
    <SectionTitle>تحديث الشروط</SectionTitle>{" "}
    <Para>
      قد نُحدّث هذه الشروط من وقت لآخر. سيتم إشعارك بأي تغييرات جوهرية عبر سيرفر
      الدعم أو داخل لوحة التحكم.
    </Para>{" "}
    <InfoBox type="tip">
      للتواصل بخصوص أي مسألة قانونية أو شكاوى، انضم لسيرفر دعم Drox على Discord.
    </InfoBox>{" "}
  </div>
);
export const ActivateProContent = () => (
  <div>
    {" "}
    <Para>
      تفعيل خطة PRO يمنح سيرفرك صلاحيات كاملة لجميع الأوامر الإدارية.
    </Para>{" "}
    <SectionTitle>خطوات التفعيل</SectionTitle>{" "}
    <div className="space-y-3 my-5">
      {" "}
      {[
        {
          n: "1",
          title: "افتح لوحة التحكم",
          desc: "سجّل الدخول وادخل على لوحة تحكم السيرفر الذي تريد ترقيته.",
        },
        {
          n: "2",
          title: "انتقل لإعدادات السيرفر",
          desc: "من القائمة الجانبية، اختر 'الإعدادات' أو ServerSetup.",
        },
        {
          n: "3",
          title: "اضغط 'الترقية إلى PRO'",
          desc: "ستظهر نافذة تفاصيل الخطط والأسعار.",
        },
        {
          n: "4",
          title: "أكمل عملية الدفع",
          desc: "اختر الخطة المناسبة وأكمل عملية الدفع الآمنة.",
        },
        {
          n: "5",
          title: "تفعيل فوري",
          desc: "الخطة تُفعّل فوراً وجميع الأوامر تصبح متاحة.",
        },
      ].map((step) => (
        <div
          key={step.n}
          className="flex gap-4 p-4 rounded-2xl"
          style={{ background: GRAY_CARD }}
        >
          {" "}
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 font-bold text-sm"
            style={{ background: ORANGE, color: "white" }}
          >
            {" "}
            {step.n}{" "}
          </div>{" "}
          <div>
            {" "}
            <p className="font-bold text-sm mb-0.5" style={{ color: DARK }}>
              {step.title}
            </p>{" "}
            <p className="text-xs" style={{ color: "var(--docs-sub)" }}>
              {step.desc}
            </p>{" "}
          </div>{" "}
        </div>
      ))}{" "}
    </div>{" "}
    <InfoBox type="tip">
      الاشتراك مرتبط بالسيرفر وليس بحسابك الشخصي. يمكنك ترقية أكثر من سيرفر
      بحسابات منفصلة.
    </InfoBox>{" "}
    <SectionTitle>إلغاء الاشتراك</SectionTitle>{" "}
    <Para>
      يمكن إلغاء الاشتراك في أي وقت من نفس الصفحة. سيستمر الاشتراك حتى نهاية
      الفترة المدفوعة.
    </Para>{" "}
  </div>
);
