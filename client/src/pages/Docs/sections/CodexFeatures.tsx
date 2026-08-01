import {
  Para,
  SectionTitle,
  InfoBox,
  GridCards,
  CodeBlock,
} from "../components/UI";
export const CodexOverviewContent = () => (
  <div>
    {" "}
    <Para>
      Drox Codex هو صانع مشاريع بالذكاء الاصطناعي — صف مشروعك ويكتب لك الكود
      كاملاً.
    </Para>{" "}
    <SectionTitle>ما يمكن بناؤه</SectionTitle>{" "}
    <GridCards
      items={[
        {
          icon: "🌐",
          title: "مواقع ويب",
          desc: "React + Vite + Tailwind — جاهزة للنشر فوراً.",
        },
        {
          icon: "🤖",
          title: "بوتات Discord",
          desc: "بوت بأوامر مخصصة ومعالجة أحداث.",
        },
        {
          icon: "⚙️",
          title: "أدوات Node.js",
          desc: "سكريبتات وأدوات أتمتة قوية.",
        },
        {
          icon: "🎨",
          title: "واجهات تطبيقات",
          desc: "واجهات مستخدم احترافية بأي تصميم.",
        },
      ]}
    />{" "}
    <SectionTitle>كيف يعمل؟</SectionTitle>{" "}
    <Para>
      افتح Drox Codex، صف مشروعك بكلماتك، والذكاء الاصطناعي يكتب الكود ويثبّت
      الحزم ويشغّل المشروع أمام عينيك في الوقت الفعلي.
    </Para>{" "}
    <InfoBox type="tip">
      يمكنك أيضاً إرسال صورة لتصميم وسيقوم Drox Codex بتحويلها إلى كود فعلي.
    </InfoBox>{" "}
  </div>
);
export const CodexBuildContent = () => (
  <div>
    {" "}
    <Para>إليك كيفية استخدام Drox Codex لبناء مشاريعك خطوة بخطوة.</Para>{" "}
    <SectionTitle>بدء مشروع جديد</SectionTitle>{" "}
    <CodeBlock
      code={`ابنِ لي موقع portfolio احترافي باللغة العربية
اعمل بوت Discord يرسل رسالة مرحبا لكل عضو جديد
ابني أداة تحويل العملات بـ Node.js`}
    />{" "}
    <SectionTitle>إدارة الملفات</SectionTitle>{" "}
    <Para>
      يمكنك رؤية جميع ملفات المشروع في الشريط الجانبي، تعديلها، وتشغيل الكود
      مباشرة.
    </Para>{" "}
    <GridCards
      items={[
        {
          icon: "📁",
          title: "مستعرض الملفات",
          desc: "تصفح وعدّل أي ملف في مشروعك.",
        },
        {
          icon: "▶️",
          title: "تشغيل مباشر",
          desc: "شغّل المشروع وشاهد النتيجة فوراً.",
        },
        {
          icon: "🔄",
          title: "تحديث تلقائي",
          desc: "التغييرات تظهر مباشرة بدون إعادة تشغيل.",
        },
        { icon: "💾", title: "حفظ تلقائي", desc: "كل ملفاتك محفوظة وآمنة." },
      ]}
    />{" "}
  </div>
);
