import { BotPreviewPlaceholder } from "./BotPreviewPlaceholder";
export const FEATURES = [
  {
    id: "agent",
    label: "الوكيل الذكي",
    heading: "بوت يسمع ويُنفّذ.",
    sub: "اكتب طلبك بالعربي أو الإنجليزي — الوكيل يفهم السياق ويُنفّذ الإجراء الإداري مباشرةً داخل السيرفر.",
    preview: <BotPreviewPlaceholder label="Bot Preview — AI Agent" />,
    tag: "AI Agent",
  },
  {
    id: "protection",
    label: "الحماية",
    heading: "حماية تعمل وحدها.",
    sub: "حجب السبام، الروابط المشبوهة، ورفع الرواتب المفاجئ — حماية ذكية تحرس سيرفرك على مدار الساعة.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Protection System" />,
    tag: "Protection",
  },
  {
    id: "tickets",
    label: "التذاكر",
    heading: "دعم منظّم لأعضائك.",
    sub: "تذاكر بضغطة زر، استلام وإغلاق وأرشفة، وحفظ تلقائي لنسخة كل محادثة. دعم احترافي بلا فوضى.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Ticket System" />,
    tag: "Tickets",
  },
  {
    id: "levels",
    label: "المستويات",
    heading: "تفاعل يكافئ أعضاءك.",
    sub: "نقاط خبرة، مستويات، ولوحة متصدرين تشجّع النشاط — مع أدوار تلقائية لكل مستوى يصله العضو.",
    preview: <BotPreviewPlaceholder label="Bot Preview — Levels System" />,
    tag: "Levels",
  },
];
export const SYSTEMS_CARDS = [
  {
    badge: "✦ لوحة التحكم الكاملة",
    heading: "نظرة عامة\nتبيع نفسها.",
    desc: "لوحة تحكم كاملة تعرض نشاط السيرفر، سجلات الاستخدام، والإحصائيات في واجهة واحدة نظيفة.",
    bullets: ["نظرة عامة بالأرقام", "إعدادات سريعة", "سجلات مباشرة"],
    previewSrc: "/bot-overview-image.png",
  },
  {
    badge: "✦ درع الحماية المتطور",
    heading: "حماية ذكية\nعلى مدار الساعة.",
    desc: "حجب السبام، حظر الحسابات الوهمية، ومنع الاختراقات والتخريب تلقائياً لتأمين خادمك بالكامل.",
    bullets: ["درع حماية فعال", "سجلات فورية", "حظر تلقائي للتهديدات"],
    previewSrc: "/bot-protection-image.png",
  },
  {
    badge: "✦ الوكيل الذكي",
    heading: "خصائص الوكيل\nتحت يدك.",
    desc: "لوحة متكاملة لتهيئة شخصية الذكاء الاصطناعي، تحديد صلاحياته، وضبط قنوات وأسلوب استجابته.",
    bullets: [
      "تهيئة شخصية مخصصة",
      "تحديد القنوات المسموحة",
      "تحكم بالصلاحيات الكترونياً",
    ],
    previewSrc: "/bot-ai-char-image.png",
  },
];
