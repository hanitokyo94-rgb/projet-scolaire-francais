/* Bilingual marketing copy for bot-rendered home & pricing pages.
   Every claim here is derived from repository documentation
   (README.md, ALL_FEATURES.md, docs sections) — no invented metrics. */

export interface LocalizedPage {
  title: string;
  description: string;
  heading: string;
  tagline: string;
  bodyHtml: string;
}

export const HOME_EN: LocalizedPage = {
  title: "Drox — AI Agent for Discord Server Management & Protection",
  description:
    "Drox is an AI-powered Discord bot that manages, moderates and protects your server: smart welcome, tickets, auto-roles, levels, AI features, temp voice, protection systems and a full dashboard.",
  heading: "Drox: the AI agent that runs your Discord server",
  tagline:
    "Automation, moderation and AI — one bot with a full control dashboard.",
  bodyHtml: `
  <h2>What is Drox?</h2>
  <p>Drox is an advanced AI agent for Discord servers. It combines server
  management, automated moderation, anti-raid protection and on-server AI
  features in a single bot, configured through a web dashboard.</p>
  <h2>Highlights</h2>
  <ul>
    <li><strong>Server management</strong> — welcome messages, auto-roles, levels &amp; streaks, temp voice, giveaways, suggestions, applications and tickets.</li>
    <li><strong>Protection</strong> — anti-raid, anti-spam, anti-nuke and rollback systems to keep your community safe.</li>
    <li><strong>AI features</strong> — an on-server AI agent with server memory, character AI, AI credits and model tiers.</li>
    <li><strong>Integrations</strong> — YouTube, Twitch, TikTok, Bluesky, Steam, Telegram and podcast notifications, plus music playback.</li>
    <li><strong>Dashboard</strong> — full web control panel for every system, per server.</li>
    <li><strong>Islamic features</strong> — prayer times (Adan), Adkar and Quran tools.</li>
  </ul>
  <h2>Get started</h2>
  <p>Add Drox to your server, run first setup from the dashboard, and enable
  the systems you need. See the <a href="/docs">documentation</a> for
  step-by-step guides and the <a href="/pricing">pricing page</a> for plan
  limits and AI credits.</p>`,
};

export const HOME_AR: LocalizedPage = {
  title: "دروكس — وكيل ذكي لإدارة وحماية سيرفرات ديسكورد",
  description:
    "دروكس بوت ديسكورد مدعوم بالذكاء الاصطناعي لإدارة سيرفرك وحمايته: ترحيب ذكي، تذاكر، رتب تلقائية، مستويات، مزايا AI، رومات صوتية مؤقتة، أنظمة حماية، ولوحة تحكم كاملة.",
  heading: "دروكس: الوكيل الذكي الذي يدير سيرفر ديسكورد الخاص بك",
  tagline: "أتمتة وحماية وذكاء اصطناعي — بوت واحد مع لوحة تحكم كاملة.",
  bodyHtml: `
  <h2>ما هو دروكس؟</h2>
  <p>دروكس (Drox) وكيل ذكي متقدم لسيرفرات ديسكورد، يجمع إدارة السيرفر
  والإشراف الآلي وأنظمة الحماية من الغزوات ومزايا الذكاء الاصطناعي داخل
  السيرفر في بوت واحد، يتم ضبطه بالكامل من خلال لوحة تحكم على الويب.</p>
  <h2>أهم المزايا</h2>
  <ul>
    <li><strong>إدارة السيرفر</strong> — رسائل الترحيب، الرتب التلقائية، المستويات والسلاسل، الرومات الصوتية المؤقتة، السحوبات، الاقتراحات، طلبات الانضمام ونظام التذاكر.</li>
    <li><strong>الحماية</strong> — مضاد الغزوات (Anti-Raid)، مضاد السبام، مضاد التدمير (Anti-Nuke) ونظام التراجع (Rollback) للحفاظ على أمان مجتمعك.</li>
    <li><strong>مزايا الذكاء الاصطناعي</strong> — وكيل AI داخل السيرفر بذاكرة خاصة، شخصيات ذكية، أرصدة AI ومستويات موديلات.</li>
    <li><strong>التكاملات</strong> — إشعارات يوتيوب وتويتش وتيك توك وبلوسكاي وستيم وتيليجرام والبودكاست، بالإضافة إلى تشغيل الموسيقى.</li>
    <li><strong>لوحة التحكم</strong> — لوحة تحكم ويب كاملة لكل الأنظمة ولكل سيرفر.</li>
    <li><strong>مزايا إسلامية</strong> — مواقيت الصلاة (أذان)، الأذكار وأدوات القرآن.</li>
  </ul>
  <h2>ابدأ الآن</h2>
  <p>أضف دروكس إلى سيرفرك، أكمل الإعداد الأول من لوحة التحكم، ثم فعّل الأنظمة
  التي تحتاجها. راجع <a href="/docs">دليل الاستخدام</a> لخطوات مفصلة وصفحة
  <a href="/pricing">الأسعار</a> لمعرفة حدود الباقات وأرصدة الذكاء الاصطناعي.</p>`,
};

export const PRICING_EN: LocalizedPage = {
  title: "Drox Pricing — Plans, AI Credits & Limits",
  description:
    "Drox plans: a free tier with core server systems, paid plans with higher limits, and AI credits via Top-Up. Credits never expire while the subscription is active.",
  heading: "Drox pricing and AI credits",
  tagline: "Core systems for free — scale limits and AI as your server grows.",
  bodyHtml: `
  <h2>How pricing works</h2>
  <p>Drox uses a subscription plus AI-credits model. Core server systems are
  available on the Free plan with limited quotas, paid plans raise the
  limits, and AI usage consumes credits that you top up separately.</p>
  <h2>Key points</h2>
  <ul>
    <li><strong>Free plan</strong> — core server management and protection systems with limited quotas.</li>
    <li><strong>Paid plans</strong> — higher limits for management, protection and AI features.</li>
    <li><strong>AI credits</strong> — charged via Top-Up; the balance stays yours and is not touched at renewal while your subscription is active.</li>
    <li><strong>Monthly AI allowance</strong> — granted in full on every renewal; unused allowance does not roll over.</li>
    <li><strong>Refunds</strong> — digital products are generally non-refundable; ops-cost deductions are excluded from refunds.</li>
    <li><strong>Grace period</strong> — a short grace window before expiry; after grace, the server falls back to Free plan limits.</li>
  </ul>
  <p>See the live plans, current limits and credit costs on the
  <a href="/pricing">interactive pricing page</a> and in the
  <a href="/docs">documentation</a>.</p>`,
};

export const PRICING_AR: LocalizedPage = {
  title: "أسعار دروكس — الباقات وأرصدة الذكاء الاصطناعي والحدود",
  description:
    "باقات دروكس: باقة مجانية بالأنظمة الأساسية، باقات مدفوعة بحدود أعلى، وأرصدة ذكاء اصطناعي عبر Top-Up. الرصيد يبقى ملكك ولا يمس ما دام الاشتراك فعّالاً.",
  heading: "أسعار دروكس وأرصدة الذكاء الاصطناعي",
  tagline: "الأنظمة الأساسية مجاناً — ووسّع الحدود والذكاء الاصطناعي مع نمو سيرفرك.",
  bodyHtml: `
  <h2>كيف تعمل الأسعار؟</h2>
  <p>يعتمد دروكس على نظام اشتراك مع أرصدة للذكاء الاصطناعي. الأنظمة الأساسية
  متاحة في الباقة المجانية بحصص محدودة، والباقات المدفوعة ترفع الحدود، بينما
  يستهلك استخدام الـ AI رصيداً يتم شحنه بشكل منفصل عبر Top-Up.</p>
  <h2>أهم النقاط</h2>
  <ul>
    <li><strong>الباقة المجانية</strong> — أنظمة الإدارة والحماية الأساسية بحصص محدودة.</li>
    <li><strong>الباقات المدفوعة</strong> — حدود أعلى لمزايا الإدارة والحماية والذكاء الاصطناعي.</li>
    <li><strong>أرصدة AI</strong> — تُشحن عبر Top-Up؛ والرصيد يبقى ملكك ولا يُمس عند التجديد ما دام الاشتراك فعّالاً.</li>
    <li><strong>المنحة الشهرية للـ AI</strong> — تُمنح كاملة عند كل تجديد، وغير المستخدم لا يتراكم للشهر التالي.</li>
    <li><strong>الاسترجاع</strong> — المنتجات الرقمية غير قابلة للاسترجاع كقاعدة، مع استثناء خصومات تكاليف التشغيل.</li>
    <li><strong>فترة السماح</strong> — مهلة قصيرة قبل الانتهاء؛ بعدها يعود السيرفر لحدود الباقة المجانية.</li>
  </ul>
  <p>اطّلع على الباقات والحدود الحالية وتكاليف الأرصدة من صفحة
  <a href="/pricing">الأسعار التفاعلية</a> ومن
  <a href="/docs">دليل الاستخدام</a>.</p>`,
};

export const BLOG_LIST_EN = {
  title: "Drox Blog — News, Updates & Guides",
  description:
    "Official Drox blog: product updates, new features, protection guides and best practices for Discord server owners.",
  heading: "Drox blog",
};

export const BLOG_LIST_AR = {
  title: "مدونة دروكس — أخبار وتحديثات وأدلة",
  description:
    "المدونة الرسمية لـ دروكس: تحديثات المنتج، المزايا الجديدة، أدلة الحماية، وأفضل الممارسات لأصحاب سيرفرات ديسكورد.",
  heading: "مدونة دروكس",
};

export const DOCS_LIST_EN = {
  title: "Drox Documentation — Setup, Systems & AI Features",
  description:
    "Complete Drox documentation: adding the bot, first setup, server management, protection systems, AI features, plans and limits.",
  heading: "Drox documentation",
};

export const DOCS_LIST_AR = {
  title: "دليل دروكس — الإعداد والأنظمة ومزايا الذكاء الاصطناعي",
  description:
    "دليل دروكس الكامل: إضافة البوت، الإعداد الأول، إدارة السيرفر، أنظمة الحماية، مزايا الذكاء الاصطناعي، الباقات والحدود.",
  heading: "دليل استخدام دروكس",
};

/** Feature list used in SoftwareApplication JSON-LD (derived from docs). */
export const FEATURE_LIST = [
  "Server management dashboard",
  "Welcome messages and auto-roles",
  "Ticket system and applications",
  "Levels, streaks and giveaways",
  "Temporary voice channels",
  "Anti-raid, anti-spam, anti-nuke protection and rollback",
  "On-server AI agent with server memory",
  "AI credits and model tiers",
  "YouTube, Twitch, TikTok, Bluesky, Steam and Telegram feeds",
  "Music playback",
  "Prayer times (Adan), Adkar and Quran features",
];
