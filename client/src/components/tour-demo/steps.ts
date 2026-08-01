export interface TourStep {
  id: string;
  icon: string;
  title: { ar: string; en: string };
  desc: { ar: string; en: string };
  cx: number;
  cy: number;
  side: "center" | "right" | "left";
  action?: "open-sidebar" | "close-sidebar" | null;
  click?: boolean;
}

export const STEPS: TourStep[] = [
  {
    id: "welcome",
    icon: "👋",
    title: { ar: "مرحباً بك في Flyt!", en: "Welcome to Flyt!" },
    desc: {
      ar: "سنأخذك في جولة سريعة لتتعرف على جميع ميزات لوحة التحكم خطوة بخطوة.",
      en: "Let's take a quick step-by-step tour to discover all dashboard features.",
    },
    cx: 50, cy: 44, side: "center", action: null, click: false,
  },
  {
    id: "hamburger",
    icon: "☰",
    title: { ar: "زر فتح القائمة", en: "Sidebar Toggle Button" },
    desc: {
      ar: "اضغط على هذا الزر في أعلى اليسار لفتح القائمة الجانبية التي تحتوي على جميع أقسام التحكم.",
      en: "Click this button at the top-left to open the sidebar containing all control sections.",
    },
    cx: 2.5, cy: 3.8, side: "right", action: "open-sidebar", click: true,
  },
  {
    id: "server-selector",
    icon: "🔀",
    title: { ar: "اختيار السيرفر أو الحساب", en: "Server / Account Selector" },
    desc: {
      ar: "من هنا تنتقل بين حسابك الشخصي وسيرفرات Discord التي تديرها. كل سيرفر له لوحة تحكم مستقلة.",
      en: "Switch between your personal account and Discord servers you manage. Each server has its own dashboard.",
    },
    cx: 8, cy: 30, side: "right", action: null, click: false,
  },
  {
    id: "add-bot",
    icon: "🤖",
    title: { ar: "كيف تضيف البوت؟", en: "How to Add the Bot?" },
    desc: {
      ar: "عند اختيار سيرفر بدون بوت، اضغط 'أضف البوت' ليتم توجيهك لصفحة الدعوة وإضافة Flyt لسيرفرك تلقائياً.",
      en: "When selecting a server without the bot, click 'Add Bot' to be redirected to the invite page and add Flyt automatically.",
    },
    cx: 8, cy: 55, side: "right", action: null, click: true,
  },
  {
    id: "nav-general",
    icon: "📊",
    title: { ar: "قسم عام — GENERAL", en: "General Section" },
    desc: {
      ar: "• نظرة عامة على السيرفر\n• إعداد السيرفر\n• ملف البوت\n• شخصية الذكاء الاصطناعي\n• إحصائيات الاستخدام",
      en: "• Server Overview\n• Server Setup\n• Bot Profile\n• AI Character\n• Usage Statistics",
    },
    cx: 8, cy: 43, side: "right", action: null, click: false,
  },
  {
    id: "nav-moderation",
    icon: "🛡️",
    title: { ar: "قسم الإدارة — MODERATION", en: "Moderation Section" },
    desc: {
      ar: "• الحماية من الإشعالات والسبام\n• نسخ احتياطي للسيرفر\n• نظام التذاكر\n• نظام المستويات\n• إعدادات الترحيب\n• الرتب التلقائية",
      en: "• Anti-Raid & Spam Protection\n• Server Rollback\n• Ticket System\n• Leveling System\n• Welcome Settings\n• Auto-Role",
    },
    cx: 8, cy: 64, side: "right", action: null, click: false,
  },
  {
    id: "settings-gear",
    icon: "⚙️",
    title: { ar: "الإعدادات", en: "Settings" },
    desc: {
      ar: "اضغط على هذا الزر ⚙️ في أعلى الشريط الجانبي لضبط اللغة، تغيير المظهر (داكن/فاتح)، وإدارة الإشعارات.",
      en: "Click ⚙️ at the top of the sidebar to change language, switch dark/light theme, and manage notifications.",
    },
    cx: 15, cy: 3.8, side: "right", action: null, click: true,
  },
  {
    id: "main-content",
    icon: "🖥️",
    title: { ar: "منطقة المحتوى الرئيسي", en: "Main Content Area" },
    desc: {
      ar: "هنا يظهر محتوى كل قسم تختاره — الإعدادات، التقارير، الإحصائيات، وجميع أدوات الإدارة.",
      en: "This area shows each section's content — settings, reports, stats, and all management tools.",
    },
    cx: 57, cy: 38, side: "left", action: "close-sidebar", click: false,
  },
  {
    id: "protection",
    icon: "🔒",
    title: { ar: "نظام الحماية", en: "Protection System" },
    desc: {
      ar: "فعّل الحماية التلقائية ضد الإشعالات (Raids)، السبام، الروابط الضارة، والأعضاء المشبوهين بضغطة واحدة.",
      en: "Enable automatic protection against raids, spam, malicious links, and suspicious members with one click.",
    },
    cx: 62, cy: 45, side: "left", action: null, click: false,
  },
  {
    id: "tickets-levels",
    icon: "🎫",
    title: { ar: "التذاكر والمستويات", en: "Tickets & Levels" },
    desc: {
      ar: "• نظام التذاكر: دعم احترافي بكانالات مخصصة وردود تلقائية\n• نظام المستويات: XP ورتب تلقائية لمكافأة الأعضاء النشطين",
      en: "• Ticket System: Professional support with custom channels & auto-replies\n• Levels: XP system with auto-roles to reward active members",
    },
    cx: 45, cy: 52, side: "center", action: null, click: false,
  },
  {
    id: "ai-features",
    icon: "🧠",
    title: { ar: "ميزات الذكاء الاصطناعي", en: "AI Features" },
    desc: {
      ar: "• ملف البوت: خصص اسم البوت وصورته\n• شخصية الذكاء الاصطناعي: أنشئ كاراكتر AI فريد لسيرفرك مع محادثات ذكية وتلقائية",
      en: "• Bot Profile: Customize bot name and avatar\n• AI Character: Create a unique AI persona for your server with smart conversations",
    },
    cx: 55, cy: 42, side: "center", action: null, click: false,
  },
  {
    id: "membership",
    icon: "💎",
    title: { ar: "العضوية والاشتراك", en: "Membership & Subscription" },
    desc: {
      ar: "ارقَ لـ PRO أو MAX للحصول على:\n• سياق AI أكبر وأذكى\n• إعدادات متقدمة وحصرية\n• أولوية في الدعم الفني",
      en: "Upgrade to PRO or MAX for:\n• Larger & smarter AI context\n• Advanced exclusive settings\n• Priority technical support",
    },
    cx: 50, cy: 45, side: "center", action: null, click: false,
  },
  {
    id: "done",
    icon: "🚀",
    title: { ar: "أنت جاهز الآن! 🎊", en: "You're All Set! 🎊" },
    desc: {
      ar: "ممتاز! أنت الآن تعرف كيف تستخدم Flyt بكفاءة.\nأضف بوتك لسيرفرك وابدأ الإدارة الذكية الآن.",
      en: "Excellent! You now know how to use Flyt efficiently.\nAdd your bot to your server and start smart management now.",
    },
    cx: 50, cy: 44, side: "center", action: "close-sidebar", click: false,
  },
];
