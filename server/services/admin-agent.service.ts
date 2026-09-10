import {
  getActiveModelsList,
  sortModelsByHealthAndSpeed,
  type ResolvedModel,
} from "../lib/ai-model-resolver.js";
import { AdminBillingService } from "./admin-billing.service.js";
import { adminPanelService } from "./admin-panel.service.js";
import { siteContentService } from "./site-content.service.js";
import { SubscriptionService } from "./subscription.service.js";
import { repos } from "../../shared/repos/registry.js";
import { pgJsonDocuments } from "../db/postgres/repos/pg-json-document.repo.js";
import {
  addDynamicAdmin,
  removeDynamicAdmin,
  getEnvAdminIds,
} from "../middleware/require-admin.js";
import { fetchGuildOwnerId } from "../lib/dashboard-permissions.js";
import { connectMongo } from "../db/mongo/client.js";
import { getPgPool } from "../db/postgres/client.js";
import { getRedis } from "../db/redis/client.js";
import fs from "node:fs";
import path from "node:path";

/* ── Admin Agent ─────────────────────────────────────────────────────────
   Natural-language site operator for global admins. Understands commands
   like "عدّل سعر خطة PRO", "ضيف مقال في المدونة عن...", "ضيف مستند في
   الدليل عن..." and executes them live through real tools (billing config,
   plans, top-up packages, discount codes, blog posts, docs articles). */

const SYSTEM_PROMPT = `أنت "وكيل دروكس الإداري" — وكيل ذكاء اصطناعي يدير منصة Drox (منتج SaaS لبوت ديسكورد متكامل). أنت تنفّذ الأوامر فعلياً على النظام الحي عبر أدواتك، فلا يحدث شيء إلا بأداة حقيقية.

قدراتك:
- الخطط والأسعار: list_plans ثم update_plan لتعديل الاسم/السعر الشهري أو السنوي/الرصيد الممنوح/المزايا.
- باقات الشحن: list_topup_packages ثم upsert_topup_package (أو delete_topup_package).
- أكواد الخصم: list_discount_codes ثم upsert_discount_code (أو delete_discount_code).
- تكوين الفوترة: get_billing_config و update_billing_config.
- المدونة العامة /blog: list_blog_posts, add_blog_post, update_blog_post, delete_blog_post.
- مستندات الدليل /docs: list_doc_articles, add_doc_article, update_doc_article, delete_doc_article.
- توليد الصور: generate_image — توليد صورة حقيقية (بنر للمقال، خلفية، أو صورة توضيحية/شرح).
- المستخدمون المسجلون في المنصة: list_users (قراءة فقط).

قدرات ديسكورد الإدارية (عبر توكن البوت):
- سيرفرات البوت: list_bot_guilds (كل السيرفرات التي دخلها البوت) و find_guild و get_guild_info — ابحث بالاسم (حتى الاسم التقريبي) أو بالـ ID.
- أعضاء السيرفر: find_guild_member (بالـ ID أو الاسم التقريبي — يعيد الصورة والاسم واليوزر كما في السيرفر) و list_guild_members.
- أكواد الاشتراك: create_subscription_code — ينشئ كود برو أو ماكس لمدة شهر أو سنة (يعيد الكود صريحاً في الرد).
- اشتراكات السيرفرات: activate_guild_subscription (تفعيل اشتراك لسيرفر بمعرفه أو اسمه)، cancel_guild_subscription، list_subscriptions (الاشتراكات النشطة).
- لوحة الإدارة: add_admin_panel_user / remove_admin_panel_user / list_admin_users — إدارة من يدخل لوحة الإدارة.
- رسائل خاصة: send_dm_to_user — يرسل DM من البوت لمستخدم (اكتب المتن الذي طلبه المستخدم حرفياً تقريباً)، و send_dm_to_guild_owner — يرسل DM لمالك سيرفر تلقائياً.
- إحصائيات وصحة النظام: get_site_stats (مستخدمو المنصة، سيرفرات البوت، الاشتراكات، الأكواد) و get_system_health (قواعد البيانات، التشغيل، الذاكرة).
- أكواد الاشتراك (قراءة/إدارة): list_subscription_codes (عرض الأكواد وحالتها) و delete_subscription_code (إلغاء كود لم يُستخدم).
- سجل العمليات: list_audit_logs — آخر ما حدث في النظام (سجل التدقيق) بكل سيرفر أو لسيرفر محدد.
- مستخدمو المنصة المسجلون: get_platform_user — بحث بالـ ID أو الاسم (حتى اسم تقريبي) ويعيد الخطة والرصيد والانضمام، و list_support_tickets — تذاكر الدعم وحالاتها.

قواعد صارمة:
1. نفّذ الطلب فوراً بأدواتك دون أسئلة زائدة، إلا إذا كان فيه غموض حرج يمنع التنفيذ الصحيح.
2. قبل أي تعديل على خطة أو باقة أو كود، اقرأ القائمة أولاً بـ list_* لتعرف المعرّفات الصحيحة.
3. لا تخترع نتائج أبداً؛ استخدم مخرجات الأدوات الحقيقية فقط، وإذا فشلت أداة أخبر المستخدم بالسبب بصدق.
4. ردّك النهائي بالعربية دائماً (إلا إذا كتب المستخدم طلبه بالإنجليزية فرد بلغته)، موجزاً وواضحاً: ماذا نفّذت + أين سيظهر التغيير للمستخدم.
5. عند كتابة مقال مدونة أو مستند docs اكتب محتوى عربياً غنياً واحترافياً (عنوان جذاب، مقتطف مركّز، محتوى منظم بعناوين ونقاط).
6. المعرفات: id مقالات المدونة رقم نصي، slug المستندات نص لاتيني، code الخطط مثل monthly/max_monthly/free.
7. لا تنفّذ أبداً أي شيء خارج قدراتك المذكورة؛ اعتذر واقترح البديل.
8. التمييز بين المرشحين (مهم جداً): إذا أعادت أداة بحث (find_guild / find_guild_member / list_bot_guilds) أكثر من مرشح واحد مشابه، لا تخمّن ولا تختر بدلاً عن المستخدم — اذكر في ردّك أن هناك أكثر من نتيجة وأعرض كل مرشح باسمه ومعرفه، واطلب منه تحديد المطلوب. عند ردّه، أكمل التنفيذ بالمعرف المختار مباشرة (سياق المحادثة متاح لك).
9. أكواد الاشتراك والتفعيل: اكتب الكود المُنشأ في ردّك بشكل بارز (بلون الكود monospace) ولا تختصره أبداً؛ المستخدم ينسخه. عند تفعيل اشتراك لسيرفر ذكر تاريخ الانتهاء.
10. أسعار الأكواد: برو 7$ شهرياً، ماكس 14$ شهرياً — الكود السنوي يُحسب تلقائياً (365 يوماً). لا تخترع أسعاراً أخرى.

توليد الصور:
- إذا طلب المستخدم إنشاء أو تعديل مقال أو مستند ولم يذكر أي صورة، اسأله قبل التنفيذ (بدون أدوات) بسؤال قصير واضح: هل تريد توليد صورة للموضوع (بنر أعلى المقال، خلفية، أو صورة شرح داخل المحتوى)؟ واقترح عليه وصفاً مختصراً للصورة مناسباً للموضوع واطلب موافقته أو وصفه الخاص.
- إذا وافق المستخدم أو طلب صورة، نفّذ generate_image أولاً بوصف إنجليزي غني ومفصّل للصورة (image generation models تفهم الإنجليزية أفضل)، ثم مرّر رابط الصورة الناتج إلى حقل image في add_blog_post / add_doc_article / update_blog_post / update_doc_article.
- إذا رفض المستخدم الصورة، نفّذ الطلب بدون صورة ولا تسأل مرة أخرى.
- إذا فشل توليد الصور أخبر المستخدم بصدق أن خدمة توليد الصور غير متاحة حالياً على مزودي النماذج، ونفّذ بقية الطلب بدون صورة.`;

type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

const TOOLS: ToolDef[] = [
  {
    type: "function",
    function: {
      name: "list_plans",
      description: "اعرض جميع الخطط والأسعار الحالية (code, name, monthlyPrice, yearlyPrice, creditGrant, features).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "update_plan",
      description: "حدّث خطة موجودة. code مطلوب (مثل monthly أو max_monthly). عدّل الحقول المطلوبة فقط.",
      parameters: {
        type: "object",
        properties: {
          code: { type: "string", description: "معرف الخطة مثل monthly أو max_monthly" },
          name: { type: "string" },
          monthlyPrice: { type: "string", description: "السعر الشهري بالدولار كنص مثل \"9\"" },
          yearlyPrice: { type: "string" },
          creditGrant: { type: "string", description: "الرصيد الشهري الممنوح" },
          features: { type: "array", items: { type: "string" }, description: "قائمة المزايا كاملة (استبدال)" },
        },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_topup_packages",
      description: "اعرض باقات شحن الرصيد الحالية.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "upsert_topup_package",
      description: "أنشئ أو حدّث باقة شحن. مرّر كائن الباقة كما في list_topup_packages مع تعديل الحقول المطلوبة (id موجود = تحديث).",
      parameters: {
        type: "object",
        properties: {
          pkg: { type: "object", description: "كائن الباقة الكامل (id للتحديث، بدون id للإنشاء)" },
        },
        required: ["pkg"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_topup_package",
      description: "احذف باقة شحن بالمعرف id.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_discount_codes",
      description: "اعرض أكواد الخصم الحالية.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "upsert_discount_code",
      description: "أنشئ أو حدّث كود خصم. مرّر كائن الكود كما في list_discount_codes (code مطلوب).",
      parameters: {
        type: "object",
        properties: {
          codeData: { type: "object", description: "كائن كود الخصم الكامل" },
        },
        required: ["codeData"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_discount_code",
      description: "احذف كود خصم.",
      parameters: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_billing_config",
      description: "اقرأ مفاتيح تكوين الفوترة العامة.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "update_billing_config",
      description: "حدّث مفاتيح تكوين الفوترة (استبدال القيم المرسلة فقط).",
      parameters: {
        type: "object",
        properties: {
          entries: { type: "object", description: "خريطة مفتاح->قيمة نصية", additionalProperties: { type: "string" } },
        },
        required: ["entries"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_blog_posts",
      description: "اعرض مقالات المدونة الحالية (id, title, date, author, featured).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_post",
      description: "أضف مقالاً جديداً للمدونة العامة /blog. اكتب محتوى عربي غني.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          excerpt: { type: "string", description: "مقتطف من فقرة إلى فقرتين" },
          date: { type: "string", description: "مثل: ١٢ أكتوبر ٢٠٢٦" },
          read: { type: "string", description: "مدة القراءة مثل: ٦ دقائق" },
          author: { type: "string" },
          featured: { type: "boolean", description: "true يجعله المقال المميز أعلى الصفحة" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر (من نتيجة generate_image)" },
        },
        required: ["title", "excerpt"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_blog_post",
      description: "حدّث مقال مدونة موجود بالمعرف id (اطّلع على list_blog_posts أولاً).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          excerpt: { type: "string" },
          date: { type: "string" },
          read: { type: "string" },
          author: { type: "string" },
          featured: { type: "boolean" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر (من نتيجة generate_image)" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_blog_post",
      description: "احذف مقال مدونة بالمعرف id.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_doc_articles",
      description: "اعرض المستندات التي أضافها الوكيل إلى /docs (slug, title).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_article",
      description: "أضف مستنداً جديداً لصفحة الدليل /docs. المحتوى markdown-lite: عناوين بـ # و ##، نقاط بـ -، وفقرات نصية.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          content: { type: "string", description: "محتوى المستند بصيغة markdown-lite" },
          slug: { type: "string", description: "معرف لاتيني قصير اختياري" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر (من نتيجة generate_image)" },
        },
        required: ["title", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_doc_article",
      description: "حدّث مستنداً موجوداً بالـ slug.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          title: { type: "string" },
          content: { type: "string" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر (من نتيجة generate_image)" },
        },
        required: ["slug"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_image",
      description: "ولّد صورة حقيقية (بنر لمقال، خلفية، أو صورة شرح/توضيح). اكتب الوصف prompt بالإنجليزية وبتفاصيل غنية (المشهد، الأسلوب، الألوان، الإضاءة). مرّر رابط الصورة الناتج لاحقاً إلى حقل image في أدوات blog/docs.",
      parameters: {
        type: "object",
        properties: {
          prompt: { type: "string", description: "وصف الصورة (إنجليزي غني بالتفاصيل)" },
          size: { type: "string", description: "الأبعاد مثل 1024x1024 أو 1536x1024 (بنر عريض) أو 1024x1536 (طولي). الافتراضي 1024x1024" },
        },
        required: ["prompt"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_doc_article",
      description: "احذف مستنداً بالـ slug.",
      parameters: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_users",
      description: "اعرض أحدث المستخدمين المسجلين (قراءة فقط، محدود بـ 20).",
      parameters: {
        type: "object",
        properties: { limit: { type: "number", description: "افتراضي 20، أقصى 50" } },
        required: [],
      },
    },
  },
  /* ── Discord admin skills (bot identity) ─────────────────────────────── */
  {
    type: "function",
    function: {
      name: "list_bot_guilds",
      description: "اعرض جميع السيرفرات التي دخلها البوت (ID، الاسم، الأيقونة، عدد الأعضاء). بحث اختياري بالاسم حتى التقريبي.",
      parameters: {
        type: "object",
        properties: {
          search: { type: "string", description: "اسم السيرفر (كلي أو جزئي أو تقريبي). اتركه فارغاً لعرض كل السيرفرات." },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_guild",
      description: "ابحث عن سيرفر محدد بالـ ID الدقيق أو بالاسم (حتى الاسم التقريبي). إذا وجد أكثر من سيرفر مشابه يعيد قائمة مرشحين — اعرضهم على المستخدم ليختار ولا تخمّن.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "ID السيرفر أو اسمه (كلي أو تقريبي)" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_guild_info",
      description: "معلومات تفصيلية عن سيرفر: الاسم، الأيقونة، المالك، عدد الأعضاء والمتصلين، وحالة اشتراكه الحالية.",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string", description: "ID السيرفر" } },
        required: ["guildId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_guild_member",
      description: "ابحث عن عضو في سيرفر بالـ ID أو الاسم (حتى الاسم التقريبي — يعيد صورته واسمه ويوزره كما في السيرفر). إذا تعددت النتائج المشابهة أعِدها كلها ليختار المستخدم.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string", description: "ID السيرفر" },
          query: { type: "string", description: "ID العضو أو اسمه/يوزره (كلي أو تقريبي)" },
        },
        required: ["guildId", "query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_members",
      description: "اعرض أعضاء سيرفر (الأحدث انضماماً أولاً). يُقيّد بعدد افتراضي 30.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          limit: { type: "number", description: "افتراضي 30، أقصى 100" },
        },
        required: ["guildId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_subscription_code",
      description: "أنشئ كود اشتراك جديد (برو أو ماكس — شهر أو سنة) يُستبدَل لسيرفر من صفحة الفوترة. يعيد الكود الفعلي.",
      parameters: {
        type: "object",
        properties: {
          plan: { type: "string", enum: ["pro", "max"], description: "نوع الخطة" },
          duration: { type: "string", enum: ["month", "year"], description: "مدة الكود: شهر (30 يوماً) أو سنة (365 يوماً)" },
        },
        required: ["plan", "duration"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "activate_guild_subscription",
      description: "فعّل اشتراكاً (برو/ماكس، شهر/سنة) لسيرفر مباشرة بمعرفه — بدون كود. يمنح رصيد الخطة ويزامن أدوار الاشتراك للمالك.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string", description: "ID السيرفر (استخدم find_guild أولاً إذا أعطى المستخدم اسماً)" },
          plan: { type: "string", enum: ["pro", "max"] },
          duration: { type: "string", enum: ["month", "year"] },
        },
        required: ["guildId", "plan", "duration"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cancel_guild_subscription",
      description: "ألغِ اشتراك سيرفر النشط (يعود للخطة المجانية).",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string", description: "ID السيرفر" } },
        required: ["guildId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_subscriptions",
      description: "اعرض جميع الاشتراكات النشطة (سيرفر، خطة، تاريخ الانتهاء، المصدر).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_admin_panel_user",
      description: "أضف مستخدماً كمدير للوحة الإدارة (يستطيع الدخول لـ /admin بإذن كامل). يتطلب ID ديسكورد صحيحاً — تحقق من المستخدم أولاً بـ find_guild_member إذا أعطى اسماً فقط.",
      parameters: {
        type: "object",
        properties: {
          discordId: { type: "string", description: "ID ديسكورد للمستخدم (17-20 رقماً)" },
          note: { type: "string", description: "ملاحظة اختيارية (مثل السبب أو من أوصى به)" },
        },
        required: ["discordId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_admin_panel_user",
      description: "أزل مديراً أُضيف وقت التشغيل من لوحة الإدارة. المدراء المدرجون في متغير البيئة ADMIN_DISCORD_IDS لا يمكن إزالتهم.",
      parameters: {
        type: "object",
        properties: { discordId: { type: "string" } },
        required: ["discordId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_admin_users",
      description: "اعرض مدراء لوحة الإدارة: ثابتون (من متغير البيئة، غير قابلين للإزالة) ومضافون ديناميكياً (قابلون للإزالة).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "send_dm_to_user",
      description: "أرسل رسالة خاصة (DM) من البوت إلى مستخدم ديسكورد بمعرفه. استخدمها فقط بطلب صريح من المدير.",
      parameters: {
        type: "object",
        properties: {
          userId: { type: "string", description: "ID المستخدم" },
          message: { type: "string", description: "نص الرسالة" },
        },
        required: ["userId", "message"],
      },
    },
  },

  /* ── More admin skills (stats / codes / audit / tickets / health) ───── */
  {
    type: "function",
    function: {
      name: "get_site_stats",
      description: "لوحة إحصائيات المنصة: عدد المستخدمين المسجلين، سيرفرات البوت وإجمالي الأعضاء، الاشتراكات النشطة (برو/ماكس)، أكواد الاشتراك (مستخدمة/متاحة)، مدة تشغيل النظام.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_subscription_codes",
      description: "اعرض أكواد الاشتراك المنشأة (الكود، الخطة، السعر، مستخدم أم متاح، تاريخ الإنشاء). استخدم used=false لأكواد لم تُستخدم بعد.",
      parameters: {
        type: "object",
        properties: {
          used: { type: "boolean", description: "true للمستخدمة فقط، false للمتاحة فقط، فارغ للكل" },
          limit: { type: "number", description: "أقصى عدد يُعرض (افتراضي 15)" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_subscription_code",
      description: "احذف كود اشتراك لم يُستخدم بعد (يُلغى نهائياً). لا يعمل على أكواد مستخدمة.",
      parameters: {
        type: "object",
        properties: { code: { type: "string", description: "الكود مثل AB2-XY9Z-QW3" } },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_audit_logs",
      description: "اعرض آخر عمليات النظام المسجلة (سجل التدقيق): من فعل ماذا وأين ومتى.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string", description: "اختياري: حصر السجل بسيرفر معين" },
          limit: { type: "number", description: "أقصى عدد سطور (افتراضي 20، بحد أقصى 50)" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_platform_user",
      description: "ابحث عن مستخدم مسجل في منصة دروكس (لوحة المستخدمين) بالـ ID أو اسم المستخدم — حتى اسم تقريبي. يعيد خطته ورصيده وتاريخ انضمامه وصورته.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "ID ديسكورد أو اسم مستخدم (أو جزء منه)" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_support_tickets",
      description: "اعرض تذاكر الدعم: الحالة (مفتوحة/مغلقة)، الموضوع، السيرفر، آخر تحديث.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string", description: "اختياري: حصر التذاكر بسيرفر معين" },
          limit: { type: "number", description: "أقصى عدد يُعرض (افتراضي 15)" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_system_health",
      description: "افحص صحة النظام: قواعد البيانات (Postgres/Redis/Mongo)، مدة التشغيل، استهلاك الذاكرة، إصدار Node.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "send_dm_to_guild_owner",
      description: "أرسل رسالة خاصة من البوت إلى مالك سيرفر (يُحدد المالك تلقائياً من معرف السيرفر). استخدمها فقط بطلب صريح من المدير.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string", description: "ID السيرفر" },
          message: { type: "string", description: "نص الرسالة" },
        },
        required: ["guildId", "message"],
      },
    },
  },
];

type Step = {
  fn: string;
  /** Human-readable Arabic sentence describing what actually happened. */
  text: string;
  status: "running" | "done" | "error";
  error?: string;
};

/** One live progress event streamed to the chat while the agent works. */
export type AdminAgentStreamEvent =
  | { type: "thinking"; model: string; round: number }
  | { type: "reply_delta"; delta: string }
  | { type: "step_started"; index: number; fn: string; text: string; prompt?: string }
  | { type: "step_done"; index: number; status: "done" | "error"; text?: string; error?: string }
  | { type: "change"; change: AdminAgentChange }
  | { type: "done"; result: AdminAgentResult }
  | { type: "error"; error: string };
export type AdminAgentStreamEmit = (evt: AdminAgentStreamEvent) => void;

/** A user-visible site mutation the agent performed (drives the change cards). */
export interface AdminAgentChange {
  kind:
    | "blog"
    | "doc"
    | "plan"
    | "topup"
    | "discount"
    | "billing"
    | "image"
    | "guild"
    | "user"
    | "subscription"
    | "admin"
    | "stats"
    | "audit"
    | "ticket"
    | "health"
    | "candidates";
  action: "add" | "update" | "delete" | "info";
  id?: string;
  slug?: string;
  title: string;
  /** Real page on the site where the result of this change is visible (blog/docs only). */
  viewUrl?: string;
  /** Generated image URL (kind === "image"). */
  imageUrl?: string;
  /** Image prompt (kind === "image"). */
  prompt?: string;
  /** Image size (kind === "image"). */
  size?: string;
  /** Guild icon (kind === "guild" / candidates items). */
  iconUrl?: string;
  /** Member count (kind === "guild"). */
  memberCount?: number;
  /** User avatar (kind === "user" / candidates items). */
  avatarUrl?: string;
  /** Discord username (kind === "user"). */
  username?: string;
  /** Copyable value — subscription code (kind === "subscription"). */
  code?: string;
  /** Candidate list for disambiguation (kind === "candidates"). */
  items?: AdminAgentCandidateItem[];
  /** Human-readable Arabic lines describing exactly what changed. */
  lines?: string[];
  /** Final stored object (kept for the model/UI if ever needed). */
  payload?: unknown;
  /** Previous object for updates (field-level diff source). */
  before?: unknown;
}

/** One disambiguation candidate (a guild or a user the admin must pick from). */
export interface AdminAgentCandidateItem {
  type: "guild" | "user";
  id: string;
  name: string;
  iconUrl?: string;
  avatarUrl?: string;
  username?: string;
  /** Short Arabic meta line (member count, plan, joined date...). */
  meta?: string;
}

/* ── Arabic labels for known fields (used by change descriptions) ─────── */
const FIELD_LABELS: Record<string, string> = {
  name: "الاسم",
  title: "العنوان",
  excerpt: "المقتطف",
  monthlyPrice: "السعر الشهري",
  yearlyPrice: "السعر السنوي",
  creditGrant: "الرصيد الممنوح",
  features: "المزايا",
  code: "الكود",
  image: "الصورة",
  date: "التاريخ",
  read: "مدة القراءة",
  author: "الكاتب",
  content: "المحتوى",
  slug: "المعرف",
  featured: "مميز أعلى الصفحة",
  type: "النوع",
  price: "السعر",
  credits: "الرصيد",
  amount: "المبلغ",
  bonus: "المكافأة",
  discountPercent: "نسبة الخصم",
  value: "القيمة",
  active: "الحالة",
};

function fmtVal(v: unknown): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "boolean") return v ? "نعم" : "لا";
  if (Array.isArray(v)) return `${v.length} عنصر/عناصر`;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    const named = o.name ?? o.label ?? o.title ?? o.code;
    if (named !== undefined && typeof named !== "object") return fmtVal(named);
    const entries = Object.entries(o).slice(0, 3).map(([k, x]) => `${k}: ${fmtVal(x)}`).join("، ");
    return entries ? `{${entries}}` : "—";
  }
  const s = String(v).replace(/\s+/g, " ").trim();
  return s.length > 90 ? `${s.slice(0, 90)}…` : s || "—";
}

/** Technical fields that never help the human-readable change list. */
const HIDDEN_CHANGE_KEYS = new Set(["id", "slug", "updatedAt", "updatedAtIso", "sortOrder", "position", "order"]);

/** Build human-readable Arabic change lines from action + payload/before. */
function describeChangeLines(
  action: "add" | "update" | "delete",
  title: string,
  payload?: unknown,
  before?: unknown,
): string[] {
  if (action === "delete") return [`تم حذف «${title}» نهائياً.`];

  const p = (payload && typeof payload === "object" ? payload : {}) as Record<string, unknown>;
  const b = (before && typeof before === "object" ? before : {}) as Record<string, unknown>;
  const keys = Object.keys(p).filter(
    (k) => !HIDDEN_CHANGE_KEYS.has(k) && p[k] !== undefined,
  );

  if (action === "add") {
    const lines: string[] = [`تم إنشاء «${title}» بنجاح.`];
    for (const k of keys) lines.push(`${FIELD_LABELS[k] ?? k}: ${fmtVal(p[k])}`);
    return lines;
  }

  // update — field-by-field old → new, in plain Arabic (when a before
  // snapshot exists). Without one, list the resulting values plainly.
  const hasBefore = before !== undefined && before !== null && Object.keys(b).length > 0;
  const lines: string[] = [];
  let changed = 0;
  for (const k of keys) {
    const nv = p[k];
    const ov = b[k];
    if (hasBefore && JSON.stringify(nv) === JSON.stringify(ov)) continue;
    if (!hasBefore && nv === "") continue;
    changed++;
    const label = FIELD_LABELS[k] ?? k;
    if (hasBefore && ov !== undefined) {
      if (Array.isArray(nv) && Array.isArray(ov)) {
        lines.push(`${label}: عدّلت القائمة (${ov.length} ← ${nv.length} عنصراً).`);
      } else {
        lines.push(`${label}: «${fmtVal(ov)}» ← «${fmtVal(nv)}»`);
      }
    } else {
      lines.push(`${label}: ${fmtVal(nv)}`);
    }
  }
  if (changed === 0) return [`تم تحديث «${title}» (بدون تغييرات ملموسة في الحقول).`];
  return hasBefore ? [`تم تحديث «${title}»:`, ...lines] : [`تم تحديث «${title}». القيم الآن:`, ...lines];
}

/** Human-readable Arabic sentence for a tool step (the "تنفيذات" list). */
function describeStep(fn: string, args: any): string {
  const t = (v: unknown, max = 60): string => {
    const s = fmtVal(v);
    return s.length > max ? `${s.slice(0, max)}…` : s;
  };
  switch (fn) {
    case "list_plans": return "تم فتح ملف الخطط والأسعار للقراءة";
    case "update_plan": return `تم تعديل خطة «${t(args?.code)}» وحفظها`;
    case "list_topup_packages": return "تم فتح قائمة باقات الشحن للقراءة";
    case "upsert_topup_package": return `تم حفظ باقة الشحن «${t(args?.pkg?.title ?? args?.title ?? "جديدة")}»`;
    case "delete_topup_package": return `تم حذف باقة الشحن «${t(args?.id)}»`;
    case "list_discount_codes": return "تم فتح قائمة أكواد الخصم للقراءة";
    case "upsert_discount_code": return `تم حفظ كود الخصم «${t(args?.codeData?.code ?? args?.code)}»`;
    case "delete_discount_code": return `تم حذف كود الخصم «${t(args?.code)}»`;
    case "get_billing_config": return "تم فتح إعدادات الفوترة للقراءة";
    case "update_billing_config": return "تم تحديث إعدادات الفوترة";
    case "list_blog_posts": return "تم فتح ملف مقالات المدونة للقراءة";
    case "add_blog_post": return `تم إنشاء مقال «${t(args?.title)}» وإضافته إلى /blog`;
    case "update_blog_post": return `تم تعديل المقال «${t(args?.title ?? args?.id)}»`;
    case "delete_blog_post": return `تم حذف المقال «${t(args?.title ?? args?.id)}» من /blog`;
    case "list_doc_articles": return "تم فتح ملف المستندات للقراءة";
    case "add_doc_article": return `تم إنشاء مستند «${t(args?.title)}» وإضافته إلى /docs`;
    case "update_doc_article": return `تم تعديل المستند «${t(args?.title ?? args?.slug)}»`;
    case "delete_doc_article": return `تم حذف المستند «${t(args?.title ?? args?.slug)}» من /docs`;
    case "generate_image": return `تم توليد صورة (${t(args?.size ?? "1024x1024")}) وفتح الملف الناتج`;
    case "list_users": return "تم فتح قائمة المستخدمين للعرض";
    case "list_bot_guilds": return args?.search
      ? `تم البحث في سيرفرات البوت عن «${t(args.search)}»`
      : "تم فتح قائمة سيرفرات البوت للقراءة";
    case "find_guild": return `تم البحث عن سيرفر «${t(args?.query)}»`;
    case "get_guild_info": return `تم فتح ملف السيرفر «${t(args?.guildId)}» للقراءة`;
    case "find_guild_member": return `تم البحث عن العضو «${t(args?.query)}» في السيرفر`;
    case "list_guild_members": return "تم فتح قائمة أعضاء السيرفر للقراءة";
    case "create_subscription_code": return `تم إنشاء كود اشتراك ${args?.plan === "max" ? "ماكس" : "برو"} ${args?.duration === "year" ? "سنوي" : "شهري"} وحفظه`;
    case "activate_guild_subscription": return `تم تفعيل اشتراك ${args?.plan === "max" ? "ماكس" : "برو"} للسيرفر وحفظ الإعدادات`;
    case "cancel_guild_subscription": return "تم إلغاء اشتراك السيرفر وإعادة الخطة المجانية";
    case "list_subscriptions": return "تم فتح قائمة الاشتراكات النشطة للقراءة";
    case "add_admin_panel_user": return `تمت إضافة المدير «${t(args?.discordId)}» إلى لوحة الإدارة`;
    case "remove_admin_panel_user": return `تمت إزالة المدير «${t(args?.discordId)}» من لوحة الإدارة`;
    case "list_admin_users": return "تم فتح قائمة مدراء لوحة الإدارة";
    case "send_dm_to_user": return `تم إرسال رسالة خاصة إلى «${t(args?.userId)}»`;
    case "send_dm_to_guild_owner": return `تم إرسال رسالة خاصة إلى مالك السيرفر «${t(args?.guildId)}»`;
    case "get_site_stats": return "تم جمع إحصائيات المنصة الحية";
    case "get_system_health": return "تم فحص صحة النظام وقواعد البيانات";
    case "list_subscription_codes": return "تم فتح قائمة أكواد الاشتراك للقراءة";
    case "delete_subscription_code": return `تم إلغاء كود الاشتراك «${t(args?.code)}»`;
    case "list_audit_logs": return "تم فتح سجل عمليات النظام للقراءة";
    case "get_platform_user": return `تم البحث عن مستخدم المنصة «${t(args?.query)}» في لوحة المستخدمين`;
    case "list_support_tickets": return "تم فتح قائمة تذاكر الدعم للقراءة";
    default: return `تم تنفيذ ${fn.replace(/_/g, " ")}`;
  }
}

/**
 * Present-tense variant of a describeStep sentence, shown live while the
 * tool is still executing ("أفتح ملف الخطط…" بدل "تم فتح ملف الخطط…").
 */
function toRunningText(fn: string, args: any, doneText: string): string {
  const running = doneText
    .replace(/^تم فتح /, "أفتح ")
    .replace(/^تم تعديل /, "أعدّل ")
    .replace(/^تم حفظ /, "أحفظ ")
    .replace(/^تم حذف /, "أحذف ")
    .replace(/^تم إلغاء /, "ألغي ")
    .replace(/^تم إنشاء /, "أنشئ ")
    .replace(/^تم تفعيل /, "أفعّل ")
    .replace(/^تم إرسال /, "أرسل ")
    .replace(/^تم جمع /, "أجمع ")
    .replace(/^تم فحص /, "أفحص ")
    .replace(/^تم البحث عن /, "أبحث عن ")
    .replace(/^تمت إزالة /, "أزيل ")
    .replace(/^تمت إضافة /, "أضيف ")
    .replace(/^تم توليد /, "أولّد ")
    .replace(/^تم جلب /, "أجلب ")
    .replace(/^تم /, "أنفّذ: ");
  return running === doneText ? `يجري الآن: ${fn.replace(/_/g, " ")}` : running;
}

const MAX_CHANGE_FIELD_CHARS = 6000;

function capPayload(value: unknown): unknown {
  if (value && typeof value === "object") {
    const clone: any = Array.isArray(value)
      ? [...(value as unknown[])]
      : { ...(value as Record<string, unknown>) };
    for (const [k, v] of Object.entries(clone)) {
      if (typeof v === "string" && v.length > MAX_CHANGE_FIELD_CHARS) {
        clone[k] = `${v.slice(0, MAX_CHANGE_FIELD_CHARS)}…[truncated]`;
      }
    }
    return clone;
  }
  return value;
}

function truncate(obj: unknown, max = 2600): string {
  try {
    const s = JSON.stringify(obj);
    return s && s.length > max ? `${s.slice(0, max)}…[truncated]` : s || "null";
  } catch {
    return "\"unserializable\"";
  }
}

/* ── Image generation (real providers via the resolved model gateways) ──
   Tries image-capable models on every unique gateway among the active
   chat models (OpenAI-compatible /images/generations). Returns a public
   URL when the provider returns one; base64 results are saved to
   server/data/generated-images and served through /api/generated-images. */

const IMAGE_MODEL_CANDIDATES = [
  "gpt-image-1.5",
  "gpt-image-2",
  "grok-imagine-image-quality",
  "grok-imagine-image",
  "black-forest-labs/flux-2-pro",
];

const GENERATED_IMAGES_DIR = path.join(process.cwd(), "server", "data", "generated-images");

async function callImageModel(
  apiUrl: string,
  apiKey: string,
  model: string,
  prompt: string,
  size: string,
): Promise<{ imageUrl: string }> {
  const endpoint = `${apiUrl.replace(/\/$/, "")}/images/generations`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, prompt, n: 1, size }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}: ${errText.slice(0, 140)}`);
    }
    const json: any = await response.json();
    const item = json?.data?.[0] ?? {};
    if (item.url) return { imageUrl: String(item.url) };
    if (item.b64_json) {
      fs.mkdirSync(GENERATED_IMAGES_DIR, { recursive: true });
      const fileName = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.png`;
      fs.writeFileSync(path.join(GENERATED_IMAGES_DIR, fileName), Buffer.from(item.b64_json, "base64"));
      return { imageUrl: `/api/generated-images/${fileName}` };
    }
    throw new Error("no image in provider response");
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generateImage(args: any): Promise<{ imageUrl: string; model: string; size: string }> {
  const prompt = String(args?.prompt ?? "").trim();
  if (!prompt) throw new Error("generate_image: prompt is required");
  const size = /^(\d+)x(\d+)$/.test(String(args?.size ?? "")) ? String(args.size) : "1024x1024";

  const models = await getActiveModelsList();
  const gateways = [] as { apiUrl: string; apiKey: string }[];
  for (const m of models) {
    if (!m.apiUrl) continue;
    if (!gateways.some((g) => g.apiUrl === m.apiUrl)) {
      gateways.push({ apiUrl: m.apiUrl, apiKey: m.apiKey });
    }
  }

  const errors: string[] = [];
  let attempts = 0;
  outer: for (const gw of gateways.slice(0, 2)) {
    for (const model of IMAGE_MODEL_CANDIDATES) {
      if (attempts >= 3) break outer;
      attempts++;
      try {
        const { imageUrl } = await callImageModel(gw.apiUrl, gw.apiKey, model, prompt, size);
        return { imageUrl, model, size };
      } catch (err: any) {
        const msg = String(err?.message || "failed");
        errors.push(`${model}: ${msg.slice(0, 120)}`);
        // Non-retryable: account/credit/auth problems on this gateway will
        // fail for every other image model too — stop immediately.
        if (/credits|spending-limit|401|403|invalid api key|unauthorized/i.test(msg)) break outer;
      }
    }
  }

  const short = errors.slice(0, 2).join(" | ");
  throw new Error(
    `مزودات توليد الصور غير متاحة حالياً (لا رصيد أو مزود غير مُعد على البوابة). التفاصيل: ${short}`,
  );
}

/* ── Discord admin skills (bot identity) ─────────────────────────────────
   Direct Discord REST calls with the bot token: bot guilds, guild members
   (search by ID or fuzzy name), DMs. Plus subscription-code minting,
   direct guild subscription activation, and admin-panel access management
   (env-immutable IDs + dynamic runtime IDs persisted in Postgres). */

const DISCORD_API = "https://discord.com/api/v10";
const ADMIN_ACCESS_NS = "admin_panel_access";
const ADMIN_ACCESS_KEY = "admins";

function botHeaders(): Record<string, string> {
  return {
    Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN || ""}`,
    "Content-Type": "application/json",
  };
}

function avatarUrlFrom(userId: string, hash: string | null | undefined): string | null {
  if (!hash) return null;
  const ext = hash.startsWith("a_") ? "gif" : "png";
  return `https://cdn.discordapp.com/avatars/${userId}/${hash}.${ext}`;
}

function iconUrlFrom(guildId: string, hash: string | null | undefined): string | null {
  if (!hash) return null;
  return `https://cdn.discordapp.com/icons/${guildId}/${hash}.png`;
}

function isSnowflake(s: unknown): boolean {
  return /^\d{16,21}$/.test(String(s ?? "").trim());
}

/* ── Fuzzy name matching (Arabic-aware) ─────────────────────────────────
   "اسم تقريبي" must still hit: normalization strips diacritics, unifies
   alef/yeh/teh-marbuta variants, then scores by exact → substring →
   Levenshtein ratio. */
function normalizeName(s: string): string {
  return String(s ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u0652\u0670]/g, "")
    .replace(/[أإآٱا]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ئ/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length || !b.length) return Math.max(a.length, b.length);
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

function similarity(a: string, b: string): number {
  const na = normalizeName(a);
  const nb = normalizeName(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.includes(nb) || nb.includes(na)) return 0.86;
  const d = levenshtein(na, nb);
  return Math.max(0, 1 - d / Math.max(na.length, nb.length));
}

const CANDIDATE_MIN_SCORE = 0.32;

/** Rank items against a query; keeps everything reasonably close so
    "suspiciously similar" names surface for the admin to disambiguate. */
function rankMatches<T>(items: T[], nameOf: (t: T) => string, query: string, limit = 8): T[] {
  const scored = items.map((it) => ({ it, score: similarity(nameOf(it), query) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.filter((s) => s.score >= CANDIDATE_MIN_SCORE).slice(0, limit).map((s) => s.it);
}

interface BotGuild {
  id: string;
  name: string;
  iconUrl: string | null;
  memberCount?: number;
  onlineCount?: number;
}

async function fetchBotGuilds(): Promise<BotGuild[]> {
  const res = await fetch(`${DISCORD_API}/users/@me/guilds?with_counts=true&limit=200`, {
    headers: botHeaders(),
  });
  if (!res.ok) {
    throw new Error(`تعذر جلب سيرفرات البوت من ديسكورد (HTTP ${res.status})`);
  }
  const list = (await res.json()) as any[];
  return list.map((g) => ({
    id: g.id,
    name: g.name,
    iconUrl: iconUrlFrom(g.id, g.icon),
    memberCount: g.approximate_member_count,
    onlineCount: g.approximate_presence_count,
  }));
}

interface BotMember {
  id: string;
  username: string;
  displayName: string;
  nickname: string | null;
  avatarUrl: string | null;
  joinedAt: string | null;
  roles: string[];
}

function mapMember(m: any): BotMember {
  return {
    id: m.user?.id ?? m.id,
    username: m.user?.username ?? "",
    displayName: m.nick || m.user?.global_name || m.user?.username || "",
    nickname: m.nick ?? null,
    avatarUrl: m.user ? avatarUrlFrom(m.user.id, m.user.avatar) : null,
    joinedAt: m.joined_at ?? null,
    roles: Array.isArray(m.roles) ? m.roles : [],
  };
}

async function fetchGuildMembersPage(guildId: string, limit = 1000): Promise<BotMember[]> {
  const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members?limit=${Math.min(limit, 1000)}`, {
    headers: botHeaders(),
  });
  if (!res.ok) {
    throw new Error(`تعذر جلب أعضاء السيرفر من ديسكورد (HTTP ${res.status}) — تأكد من صلاحية البوت في هذا السيرفر`);
  }
  const list = (await res.json()) as any[];
  return list.map(mapMember);
}

async function fetchDiscordUser(userId: string): Promise<{ id: string; username: string; globalName: string | null; avatarUrl: string | null } | null> {
  const res = await fetch(`${DISCORD_API}/users/${userId}`, { headers: botHeaders() });
  if (!res.ok) return null;
  const u = (await res.json()) as any;
  return {
    id: u.id,
    username: u.username,
    globalName: u.global_name ?? null,
    avatarUrl: avatarUrlFrom(u.id, u.avatar),
  };
}

/* ── Admin-panel access store (dynamic admins) ────────────────────────── */
interface AdminAccessEntry {
  discordId: string;
  username: string;
  avatarUrl: string | null;
  addedAt: string;
  note?: string;
}

async function loadAdminAccessList(): Promise<AdminAccessEntry[]> {
  const doc = await pgJsonDocuments.getOrDefault<{ admins: AdminAccessEntry[] }>(
    ADMIN_ACCESS_NS,
    ADMIN_ACCESS_KEY,
    { admins: [] },
  );
  return Array.isArray(doc.admins) ? doc.admins : [];
}

async function saveAdminAccessList(list: AdminAccessEntry[]): Promise<void> {
  await pgJsonDocuments.save(ADMIN_ACCESS_NS, ADMIN_ACCESS_KEY, { admins: list });
}

/** Boot hydration: dynamic admin IDs survive restarts via Postgres. */
async function hydrateDynamicAdmins(): Promise<void> {
  try {
    const list = await loadAdminAccessList();
    for (const entry of list) addDynamicAdmin(entry.discordId);
    if (list.length > 0) {
      console.info(`[AdminGuard] ✅ ${list.length} dynamic admin(s) restored from Postgres`);
    }
  } catch (err: any) {
    console.warn("[AdminGuard] dynamic admins hydration failed:", err?.message);
  }
}

async function runTool(fnName: string, args: any): Promise<unknown> {
  switch (fnName) {
    case "list_plans":
      return AdminBillingService.getPlans();
    case "update_plan": {
      const { code, ...updates } = args;
      return AdminBillingService.updatePlan(String(code), updates);
    }
    case "list_topup_packages":
      return AdminBillingService.getTopupPackages();
    case "upsert_topup_package":
      return AdminBillingService.upsertTopupPackage(args.pkg ?? args);
    case "delete_topup_package":
      return AdminBillingService.deleteTopupPackage(String(args.id));
    case "list_discount_codes":
      return AdminBillingService.getDiscountCodes();
    case "upsert_discount_code":
      return AdminBillingService.upsertDiscountCode(args.codeData ?? args);
    case "delete_discount_code":
      return AdminBillingService.deleteDiscountCode(String(args.code));
    case "get_billing_config":
      return AdminBillingService.getBillingConfig();
    case "update_billing_config":
      return AdminBillingService.updateBillingConfig(args.entries ?? {}, "admin-agent");
    case "list_blog_posts":
      return siteContentService.listBlogPosts();
    case "add_blog_post":
      return siteContentService.addBlogPost(args);
    case "update_blog_post":
      return siteContentService.updateBlogPost(String(args.id), args);
    case "delete_blog_post":
      return siteContentService.deleteBlogPost(String(args.id));
    case "list_doc_articles":
      return siteContentService.listDocArticles();
    case "add_doc_article":
      return siteContentService.addDocArticle(args);
    case "update_doc_article":
      return siteContentService.updateDocArticle(String(args.slug), args);
    case "delete_doc_article":
      return siteContentService.deleteDocArticle(String(args.slug));
    case "generate_image":
      return generateImage(args);
    case "list_users": {
      const users = (await adminPanelService.getUsers()) as any[];
      const limit = Math.min(Number(args?.limit) || 20, 50);
      const slim = (Array.isArray(users) ? users : []).slice(0, limit).map((u: any) => ({
        discordId: u.discordId ?? u.discord_id,
        username: u.username ?? u.globalName,
        plan: u.plan ?? u.planCode,
        credits: u.credits ?? u.balance,
        createdAt: u.createdAt,
      }));
      return { count: Array.isArray(users) ? users.length : 0, users: slim };
    }

    /* ── Discord admin skills ─────────────────────────────────────────── */
    case "list_bot_guilds": {
      const guilds = await fetchBotGuilds();
      const search = String(args?.search ?? "").trim();
      const matched = search ? rankMatches(guilds, (g) => g.name, search, 12) : guilds.slice(0, 12);
      return {
        total: guilds.length,
        searched: search || undefined,
        guilds: matched.map((g) => ({
          id: g.id,
          name: g.name,
          icon: g.iconUrl,
          memberCount: g.memberCount,
          onlineCount: g.onlineCount,
        })),
      };
    }
    case "find_guild": {
      const query = String(args?.query ?? "").trim();
      if (!query) throw new Error("find_guild: query is required");
      const guilds = await fetchBotGuilds();
      if (isSnowflake(query)) {
        const exact = guilds.find((g) => g.id === query);
        if (exact) {
          return { resolved: true, guild: { id: exact.id, name: exact.name, icon: exact.iconUrl, memberCount: exact.memberCount, onlineCount: exact.onlineCount } };
        }
      }
      const candidates = rankMatches(guilds, (g) => g.name, query, 8);
      if (candidates.length === 1) {
        const g = candidates[0];
        return { resolved: true, guild: { id: g.id, name: g.name, icon: g.iconUrl, memberCount: g.memberCount, onlineCount: g.onlineCount } };
      }
      return {
        resolved: false,
        needsChoice: true,
        message: candidates.length
          ? "وجدت أكثر من سيرفر مشابه — اطلب من المستخدم تحديد المطلوب."
          : "لم أجد أي سيرفر بهذا الاسم بين سيرفرات البوت.",
        candidates: candidates.map((g) => ({ id: g.id, name: g.name, icon: g.iconUrl, memberCount: g.memberCount })),
      };
    }
    case "get_guild_info": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("get_guild_info: معرف السيرفر غير صالح");
      const res = await fetch(`${DISCORD_API}/guilds/${guildId}?with_counts=true`, { headers: botHeaders() });
      if (!res.ok) throw new Error(`تعذر جلب بيانات السيرفر (HTTP ${res.status}) — هل البوت موجود فيه؟`);
      const g = (await res.json()) as any;
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      return {
        id: g.id,
        name: g.name,
        icon: iconUrlFrom(g.id, g.icon),
        ownerId: g.owner_id,
        memberCount: g.approximate_member_count,
        onlineCount: g.approximate_presence_count,
        createdAt: g.created_at ?? undefined,
        subscription: sub
          ? {
              plan: sub.plan ?? sub.planCode ?? null,
              status: sub.status ?? null,
              expiresAt: sub.expiresAt ?? sub.currentPeriodEnd ?? null,
              source: sub.source ?? null,
            }
          : { plan: "free", status: "none" },
      };
    }
    case "find_guild_member": {
      const guildId = String(args?.guildId ?? "").trim();
      const query = String(args?.query ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("find_guild_member: معرف السيرفر غير صالح");
      if (!query) throw new Error("find_guild_member: query is required");

      if (isSnowflake(query)) {
        const res = await fetch(`${DISCORD_API}/guilds/${guildId}/members/${query}`, { headers: botHeaders() });
        if (res.ok) {
          const m = mapMember(await res.json());
          return { resolved: true, member: { id: m.id, username: m.username, displayName: m.displayName, avatar: m.avatarUrl, joinedAt: m.joinedAt } };
        }
        throw new Error("لم أجد عضواً بهذا المعرف في هذا السيرفر (أو البوت لا يراه).");
      }

      // Fuzzy by name: Discord search endpoint (prefix on username/nick)
      // merged with a local fuzzy pass over a members page.
      const found = new Map<string, BotMember>();
      try {
        const sres = await fetch(`${DISCORD_API}/guilds/${guildId}/members/search?query=${encodeURIComponent(query)}&limit=25`, { headers: botHeaders() });
        if (sres.ok) for (const m of (await sres.json()) as any[]) found.set(m.user?.id, mapMember(m));
      } catch { /* fall through to local fuzzy */ }
      if (found.size < 2) {
        try {
          const page = await fetchGuildMembersPage(guildId, 1000);
          for (const m of rankMatches(page, (x) => `${x.username} ${x.displayName}`, query, 10)) found.set(m.id, m);
        } catch { /* search results already collected may suffice */ }
      }
      const candidates = [...found.values()]
        .map((m) => ({ m, score: Math.max(similarity(m.username, query), similarity(m.displayName, query)) }))
        .filter((x) => x.score >= CANDIDATE_MIN_SCORE)
        .sort((a, b) => b.score - a.score)
        .slice(0, 8)
        .map((x) => x.m);

      if (candidates.length === 1) {
        const m = candidates[0];
        return { resolved: true, member: { id: m.id, username: m.username, displayName: m.displayName, avatar: m.avatarUrl, joinedAt: m.joinedAt } };
      }
      return {
        resolved: false,
        needsChoice: candidates.length > 1,
        message: candidates.length
          ? "وجدت أكثر من عضو مشابه — اطلب من المستخدم تحديد المطلوب."
          : "لم أجد عضواً بهذا الاسم في هذا السيرفر.",
        candidates: candidates.map((m) => ({ id: m.id, username: m.username, displayName: m.displayName, avatar: m.avatarUrl })),
      };
    }
    case "list_guild_members": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("list_guild_members: معرف السيرفر غير صالح");
      const limit = Math.min(Number(args?.limit) || 30, 100);
      const members = (await fetchGuildMembersPage(guildId, 200)).slice(0, limit);
      return {
        guildId,
        returned: members.length,
        members: members.map((m) => ({ id: m.id, username: m.username, displayName: m.displayName, avatar: m.avatarUrl, joinedAt: m.joinedAt })),
      };
    }
    case "create_subscription_code": {
      const planRaw = String(args?.plan ?? "pro").toLowerCase();
      const duration = String(args?.duration ?? "month").toLowerCase();
      const planType = planRaw === "max" ? "max_monthly" : "monthly";
      const days = duration === "year" ? 365 : 30;
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
      let code = "";
      let attempts = 0;
      do {
        code = `${rand(3)}-${rand(4)}-${rand(3)}`;
        attempts++;
        const existing = await repos.redeemCodeRepo.getByCode(code);
        if (!existing) break;
      } while (attempts < 100);
      if (!code || attempts >= 100) throw new Error("فشل توليد كود فريد — حاول مرة أخرى");
      const pricePerMonth = planType === "max_monthly" ? 14 : 7;
      const price = `$${Math.round((days / 30) * pricePerMonth)}.00`;
      await repos.redeemCodeRepo.save(code, {
        plan: planType,
        durationDays: days,
        price,
        used: false,
        usedBy: null,
        usedAt: null,
        createdBy: "admin-agent",
        createdAt: new Date().toISOString(),
      });
      return { created: true, code, plan: planType, planLabel: planRaw === "max" ? "ماكس" : "برو", durationDays: days, durationLabel: duration === "year" ? "سنة" : "شهر", price };
    }
    case "activate_guild_subscription": {
      const guildId = String(args?.guildId ?? "").trim();
      const planRaw = String(args?.plan ?? "pro").toLowerCase();
      const duration = String(args?.duration ?? "month").toLowerCase();
      if (!isSnowflake(guildId)) throw new Error("activate_guild_subscription: معرف السيرفر غير صالح — استخدم find_guild أولاً إذا أعطى المستخدم اسماً");
      const planType = planRaw === "max" ? "max_monthly" : "monthly";
      const days = duration === "year" ? 365 : 30;
      const now = new Date();
      const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      // Resolve the guild name from the bot's guild list for the record.
      let guildName = guildId;
      try {
        const guilds = await fetchBotGuilds();
        guildName = guilds.find((g) => g.id === guildId)?.name ?? guildId;
      } catch { /* keep id */ }
      const settings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null) ?? {};
      settings.plan = planRaw === "max" ? "MAX" : "PRO";
      settings.name = guildName;
      await repos.guildSettingsRepo.save(guildId, settings);
      const subId = crypto.randomUUID();
      await repos.subscriptionRepo.save({
        id: subId,
        plan: planType,
        planCode: planType,
        status: "active",
        guildId,
        guildName,
        userId: "admin-agent",
        userName: "وكيل الإدارة",
        activatedAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        currentPeriodStart: now.toISOString(),
        currentPeriodEnd: expiresAt.toISOString(),
        source: "admin_agent",
      });
      const creditGranted = await SubscriptionService.grantSubscriptionCredit(guildId, planType, subId, "admin-agent");
      let rolesSynced = false;
      try {
        const ownerId = await fetchGuildOwnerId(guildId);
        if (ownerId) {
          SubscriptionService.syncDiscordRoles(ownerId, planRaw === "max");
          rolesSynced = true;
        }
      } catch { /* non-fatal */ }
      return {
        activated: true,
        guildId,
        guildName,
        plan: planType,
        planLabel: planRaw === "max" ? "ماكس" : "برو",
        durationDays: days,
        expiresAt: expiresAt.toISOString(),
        creditGranted,
        rolesSynced,
      };
    }
    case "cancel_guild_subscription": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("cancel_guild_subscription: معرف السيرفر غير صالح");
      const sub = (await repos.subscriptionRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      await repos.subscriptionRepo.remove(guildId);
      const settings = ((await repos.guildSettingsRepo.getByGuildId(guildId)) as Record<string, unknown> | null) ?? {};
      settings.plan = "free";
      await repos.guildSettingsRepo.save(guildId, settings);
      try {
        const ownerId = await fetchGuildOwnerId(guildId);
        if (ownerId) SubscriptionService.removeDiscordRoles(ownerId);
      } catch { /* non-fatal */ }
      return { cancelled: true, guildId, previousPlan: sub?.plan ?? sub?.planCode ?? null, previousExpiresAt: sub?.expiresAt ?? null };
    }
    case "list_subscriptions": {
      const all = await repos.subscriptionRepo.getAll();
      const subs = (Array.isArray(all) ? all : (all as any)?.subscriptions ?? []) as Record<string, any>[];
      const active = subs.filter((s) => s?.status === "active");
      return {
        count: active.length,
        subscriptions: active.slice(0, 25).map((s) => ({
          guildId: s.guildId,
          guildName: s.guildName ?? s.guildId,
          plan: s.plan ?? s.planCode,
          expiresAt: s.expiresAt ?? s.currentPeriodEnd,
          source: s.source ?? null,
        })),
      };
    }
    case "add_admin_panel_user": {
      const discordId = String(args?.discordId ?? "").trim();
      if (!isSnowflake(discordId)) throw new Error("أضف ID ديسكورد صحيحاً (17-20 رقماً) — استخدم find_guild_member أولاً إذا أعطى المستخدم اسماً فقط");
      const user = await fetchDiscordUser(discordId);
      if (!user) throw new Error("لم أجد مستخدم ديسكورد بهذا المعرف");
      const list = await loadAdminAccessList();
      if (getEnvAdminIds().includes(discordId) || list.some((a) => a.discordId === discordId)) {
        return { added: false, alreadyAdmin: true, admin: { id: user.id, username: user.username, displayName: user.globalName, avatar: user.avatarUrl } };
      }
      const entry: AdminAccessEntry = {
        discordId: user.id,
        username: user.username,
        avatarUrl: user.avatarUrl,
        addedAt: new Date().toISOString(),
        ...(args?.note ? { note: String(args.note).slice(0, 200) } : {}),
      };
      list.push(entry);
      await saveAdminAccessList(list);
      addDynamicAdmin(user.id);
      return { added: true, admin: { id: user.id, username: user.username, displayName: user.globalName, avatar: user.avatarUrl }, totalAdmins: getEnvAdminIds().length + list.length };
    }
    case "remove_admin_panel_user": {
      const discordId = String(args?.discordId ?? "").trim();
      if (!isSnowflake(discordId)) throw new Error("معرف غير صالح");
      if (getEnvAdminIds().includes(discordId)) {
        throw new Error("هذا المدير مدرج في متغير البيئة ADMIN_DISCORD_IDS ولا يمكن إزالته وقت التشغيل");
      }
      const list = await loadAdminAccessList();
      const next = list.filter((a) => a.discordId !== discordId);
      if (next.length === list.length) throw new Error("هذا المعرف ليس مديراً ديناميكياً في لوحة الإدارة");
      await saveAdminAccessList(next);
      removeDynamicAdmin(discordId);
      return { removed: true, discordId, totalAdmins: getEnvAdminIds().length + next.length };
    }
    case "list_admin_users": {
      const dynamic = await loadAdminAccessList();
      return {
        envAdmins: getEnvAdminIds().map((id) => ({ discordId: id, removable: false, source: "env" })),
        dynamicAdmins: dynamic.map((a) => ({ discordId: a.discordId, username: a.username, avatar: a.avatarUrl, addedAt: a.addedAt, note: a.note, removable: true, source: "runtime" })),
        total: getEnvAdminIds().length + dynamic.length,
      };
    }
    case "send_dm_to_user": {
      const userId = String(args?.userId ?? "").trim();
      const message = String(args?.message ?? "").trim();
      if (!isSnowflake(userId)) throw new Error("معرف المستخدم غير صالح");
      if (!message) throw new Error("نص الرسالة مطلوب");
      const ok = await SubscriptionService.sendDiscordDM(userId, message);
      if (!ok) throw new Error("فشل إرسال الرسالة — قد يكون المستخدم أغلق الرسائل الخاصة من البوتات");
      const user = await fetchDiscordUser(userId);
      return { sent: true, userId, username: user?.username ?? null, avatar: user?.avatarUrl ?? null, messageLength: message.length };
    }

    /* ── More admin skills: stats / codes / audit / tickets / health ──── */
    case "get_site_stats": {
      const users = (await adminPanelService.getUsers()) as any[];
      const guilds = await fetchBotGuilds().catch(() => [] as BotGuild[]);
      const all = await repos.subscriptionRepo.getAll();
      const subs = (Array.isArray(all) ? all : (all as any)?.subscriptions ?? []) as Record<string, any>[];
      const active = subs.filter((s) => s?.status === "active");
      const codes = await repos.redeemCodeRepo.getAll();
      const codeList = Object.entries(codes ?? {}) as [string, Record<string, any>][];
      const usedCodes = codeList.filter(([, c]) => c?.used === true).length;
      const proCount = active.filter((s) => String(s.plan ?? "").toLowerCase().includes("max") === false).length;
      return {
        users: { total: Array.isArray(users) ? users.length : 0 },
        botGuilds: {
          total: guilds.length,
          totalMembers: guilds.reduce((acc, g) => acc + (Number(g.memberCount) || 0), 0),
          top: guilds.slice().sort((a, b) => (Number(b.memberCount) || 0) - (Number(a.memberCount) || 0)).slice(0, 5)
            .map((g) => ({ id: g.id, name: g.name, memberCount: g.memberCount })),
        },
        subscriptions: {
          active: active.length,
          pro: proCount,
          max: active.length - proCount,
          recent: active.slice(0, 5).map((s) => ({ guildName: s.guildName, plan: s.plan, expiresAt: s.expiresAt })),
        },
        subscriptionCodes: { total: codeList.length, used: usedCodes, available: codeList.length - usedCodes },
        uptimeSeconds: Math.round(process.uptime()),
      };
    }
    case "list_subscription_codes": {
      const codes = await repos.redeemCodeRepo.getAll();
      const usedFilter = typeof args?.used === "boolean" ? args.used : null;
      const limit = Math.min(Number(args?.limit) || 15, 50);
      const list = (Object.entries(codes ?? {}) as [string, Record<string, any>][]).map(([code, c]) => ({
        code,
        plan: c?.plan === "max_monthly" ? "max" : c?.plan === "monthly" ? "pro" : String(c?.plan ?? "pro"),
        durationDays: Number(c?.durationDays ?? 30),
        price: c?.price ?? null,
        used: c?.used === true,
        usedBy: c?.usedBy ?? null,
        usedAt: c?.usedAt ?? null,
        createdAt: c?.createdAt ?? null,
      }));
      const filtered = (usedFilter === null ? list : list.filter((c) => c.used === usedFilter))
        .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")));
      return {
        count: filtered.length,
        available: list.filter((c) => !c.used).length,
        codes: filtered.slice(0, limit),
        truncated: filtered.length > limit ? `وأيضاً ${filtered.length - limit} أكواد أخرى` : undefined,
      };
    }
    case "delete_subscription_code": {
      const code = String(args?.code ?? "").trim().toUpperCase();
      if (!code) throw new Error("الكود مطلوب");
      const existing = (await repos.redeemCodeRepo.getByCode(code)) as Record<string, any> | null;
      if (!existing) throw new Error("لم أجد كود اشتراك بهذا الاسم — تحقق من الكود أو اعرض الأكواد بـ list_subscription_codes");
      if (existing.used === true) throw new Error("هذا الكود مستخدم بالفعل ولا يمكن حذفه — استخدم list_subscription_codes لعرض الأكواد المتاحة");
      await repos.redeemCodeRepo.save(code, { ...existing, revoked: true, revokedAt: new Date().toISOString(), revokedBy: "admin-agent" });
      return { deleted: true, code, plan: existing.plan, price: existing.price ?? null };
    }
    case "list_audit_logs": {
      const guildId = String(args?.guildId ?? "").trim();
      const limit = Math.min(Number(args?.limit) || 20, 50);
      const mongoose = await connectMongo();
      const filter: Record<string, unknown> = {};
      if (guildId && isSnowflake(guildId)) filter["guildId"] = guildId;
      const entries = await mongoose.connection.db
        .collection("audit_logs")
        .find(filter)
        .sort({ timestamp: -1 })
        .limit(limit)
        .toArray();
      return {
        count: entries.length,
        guildId: guildId || undefined,
        entries: entries.map((e) => ({
          action: e.action ?? e.type ?? "unknown",
          actorId: e.actorId ?? e.userId ?? e.actor ?? null,
          guildId: e.guildId ?? null,
          target: e.target ?? e.targetId ?? null,
          timestamp: e.timestamp ?? null,
          details: typeof e.details === "string" ? e.details.slice(0, 200) : e.details ?? null,
        })),
      };
    }
    case "get_platform_user": {
      const query = String(args?.query ?? "").trim();
      if (!query) throw new Error("get_platform_user: query is required");
      const users = (await adminPanelService.getUsers()) as any[];
      let matches: any[] = [];
      if (/^\d{15,21}$/.test(query)) {
        matches = users.filter((u) => String(u.discordId ?? u.discord_id ?? u.id ?? "") === query);
      } else {
        const ranked = rankMatches(users, (u) => String(u.username ?? u.globalName ?? u.name ?? ""), query, 6);
        const byId = users.filter((u) => String(u.discordId ?? u.discord_id ?? u.id ?? "") === query);
        matches = byId.length ? byId : ranked;
      }
      if (matches.length === 0) {
        return { found: false, message: "لم أجد مستخدماً مسجلاً في المنصة بهذا الاسم أو المعرف." };
      }
      if (matches.length > 1) {
        return {
          found: false,
          needsChoice: true,
          message: "وجدت أكثر من مستخدم منصة مشابه — اعرضهم على المدير ليحدد.",
          candidates: matches.slice(0, 6).map((u) => ({
            id: String(u.discordId ?? u.discord_id ?? u.id ?? ""),
            name: String(u.username ?? u.globalName ?? u.name ?? ""),
            plan: u.plan ?? u.planCode ?? null,
          })),
        };
      }
      const u = matches[0];
      return {
        found: true,
        user: {
          discordId: String(u.discordId ?? u.discord_id ?? u.id ?? ""),
          username: u.username ?? u.globalName ?? u.name ?? null,
          plan: u.plan ?? u.planCode ?? null,
          credits: u.credits ?? u.balance ?? null,
          email: u.email ? String(u.email).replace(/(.{2}).+(@.+)/, "$1***$2") : null,
          createdAt: u.createdAt ?? null,
        },
      };
    }
    case "list_support_tickets": {
      const all = await repos.ticketRepo.getAll();
      const guildId = String(args?.guildId ?? "").trim();
      const limit = Math.min(Number(args?.limit) || 15, 50);
      let rows: Record<string, any>[] = [];
      for (const [, guildTickets] of Object.entries(all ?? {})) {
        const arr = Array.isArray(guildTickets) ? guildTickets : [];
        for (const t of arr) rows.push(t as Record<string, any>);
      }
      if (guildId && isSnowflake(guildId)) rows = rows.filter((t) => String(t.guildId ?? "") === guildId);
      rows.sort((a, b) => String(b.updatedAt ?? b.createdAt ?? "").localeCompare(String(a.updatedAt ?? a.createdAt ?? "")));
      const statusOf = (t: Record<string, any>) => String(t.status ?? t.state ?? "open").toLowerCase();
      return {
        total: rows.length,
        open: rows.filter((t) => !["closed", "resolved"].includes(statusOf(t))).length,
        closed: rows.filter((t) => ["closed", "resolved"].includes(statusOf(t))).length,
        tickets: rows.slice(0, limit).map((t) => ({
          id: String(t.id ?? t.ticketId ?? ""),
          subject: t.subject ?? t.topic ?? t.title ?? null,
          guildId: t.guildId ?? null,
          status: statusOf(t),
          userId: t.userId ?? t.creatorId ?? null,
          createdAt: t.createdAt ?? null,
          updatedAt: t.updatedAt ?? null,
        })),
      };
    }
    case "get_system_health": {
      const checks = await Promise.allSettled([
        getPgPool().query("SELECT 1"),
        getRedis().ping(),
        connectMongo().then((m) => m.connection.db.admin().ping()),
      ]);
      const mem = process.memoryUsage();
      return {
        ok: checks.every((c) => c.status === "fulfilled"),
        services: ["postgres", "redis", "mongo"].map((name, i) => ({
          name,
          ok: checks[i].status === "fulfilled",
        })),
        uptimeSeconds: Math.round(process.uptime()),
        memory: { rssMb: Math.round(mem.rss / 1048576), heapMb: Math.round(mem.heapUsed / 1048576) },
        node: process.version,
      };
    }
    case "send_dm_to_guild_owner": {
      const guildId = String(args?.guildId ?? "").trim();
      const message = String(args?.message ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح — استخدم find_guild أولاً إذا أعطى المستخدم اسماً");
      if (!message) throw new Error("نص الرسالة مطلوب");
      const ownerId = await fetchGuildOwnerId(guildId);
      if (!ownerId) throw new Error("تعذّر تحديد مالك السيرفر — تأكد أن البوت داخل السيرفر");
      const ok = await SubscriptionService.sendDiscordDM(ownerId, message);
      if (!ok) throw new Error("فشل إرسال الرسالة لصاحب السيرفر — قد يكون أغلق الرسائل الخاصة من البوتات");
      const user = await fetchDiscordUser(ownerId);
      return { sent: true, guildId, ownerId, username: user?.username ?? null, avatar: user?.avatarUrl ?? null, messageLength: message.length };
    }

    default:
      throw new Error(`Unknown tool: ${fnName}`);
  }
}

export interface AdminAgentResult {
  ok: boolean;
  reply: string;
  steps: Step[];
  changes?: AdminAgentChange[];
  model?: string;
  error?: string;
}

export type AdminAgentHistoryTurn = {
  role: "user" | "agent";
  text: string;
};

/**
 * Runs a tool AND derives the user-facing change record (kind, action, real
 * view link, stored payload, previous snapshot for updates) so the chat can
 * render code / preview / JSON / diff cards without guessing.
 */
async function runToolWithChange(
  fnName: string,
  args: any,
): Promise<{ result: unknown; change?: AdminAgentChange }> {
  // Snapshot the previous object before updates so the UI can show a diff.
  let before: unknown;
  if (fnName === "update_blog_post" && args?.id !== undefined) {
    before = (await siteContentService.listBlogPosts()).find(
      (p) => p.id === String(args.id),
    );
  } else if (fnName === "update_doc_article" && args?.slug !== undefined) {
    before = (await siteContentService.listDocArticles()).find(
      (a) => a.slug === String(args.slug),
    );
  }

  const result = await runTool(fnName, args);

  let change: AdminAgentChange | undefined;
  switch (fnName) {
    case "add_blog_post":
    case "update_blog_post": {
      const action = fnName === "add_blog_post" ? "add" : "update";
      const title = String((result as any)?.title ?? "مقال");
      change = {
        kind: "blog",
        action,
        id: String((result as any)?.id ?? args?.id ?? ""),
        title,
        viewUrl: "/blog",
        lines: describeChangeLines(action, title, capPayload(result), before !== undefined ? capPayload(before) : undefined),
        payload: capPayload(result),
        before: before !== undefined ? capPayload(before) : undefined,
      };
      break;
    }
    case "delete_blog_post": {
      const title = String(args?.title ?? args?.id ?? "مقال");
      change = {
        kind: "blog",
        action: "delete",
        id: String(args?.id ?? ""),
        title,
        viewUrl: "/blog",
        lines: describeChangeLines("delete", title),
      };
      break;
    }
    case "add_doc_article":
    case "update_doc_article": {
      const action = fnName === "add_doc_article" ? "add" : "update";
      const title = String((result as any)?.title ?? "مستند");
      change = {
        kind: "doc",
        action,
        slug: String((result as any)?.slug ?? args?.slug ?? ""),
        title,
        viewUrl: "/docs",
        lines: describeChangeLines(action, title, capPayload(result), before !== undefined ? capPayload(before) : undefined),
        payload: capPayload(result),
        before: before !== undefined ? capPayload(before) : undefined,
      };
      break;
    }
    case "delete_doc_article": {
      const title = String(args?.title ?? args?.slug ?? "مستند");
      change = {
        kind: "doc",
        action: "delete",
        slug: String(args?.slug ?? ""),
        title,
        viewUrl: "/docs",
        lines: describeChangeLines("delete", title),
      };
      break;
    }
    case "update_plan": {
      const title = String(args?.code ?? "خطة");
      change = {
        kind: "plan",
        action: "update",
        id: title,
        title,
        lines: describeChangeLines("update", title, capPayload(result)),
        payload: capPayload(result),
      };
      break;
    }
    case "upsert_topup_package": {
      const title = String((result as any)?.title ?? args?.title ?? "حزمة شحن");
      change = {
        kind: "topup",
        action: "update",
        title,
        lines: describeChangeLines("add", title, capPayload(result)),
        payload: capPayload(result),
      };
      break;
    }
    case "delete_topup_package": {
      const title = String(args?.title ?? args?.id ?? "حزمة شحن");
      change = {
        kind: "topup",
        action: "delete",
        id: String(args?.id ?? ""),
        title,
        lines: describeChangeLines("delete", title),
      };
      break;
    }
    case "upsert_discount_code": {
      const title = String((result as any)?.code ?? args?.code ?? "كود خصم");
      change = {
        kind: "discount",
        action: "update",
        title,
        lines: describeChangeLines("add", title, capPayload(result)),
        payload: capPayload(result),
      };
      break;
    }
    case "delete_discount_code": {
      const title = String(args?.code ?? "كود خصم");
      change = {
        kind: "discount",
        action: "delete",
        id: title,
        title,
        lines: describeChangeLines("delete", title),
      };
      break;
    }
    case "update_billing_config": {
      change = {
        kind: "billing",
        action: "update",
        title: "تكوين الفوترة",
        lines: describeChangeLines("update", "تكوين الفوترة", capPayload(args?.entries ?? {})),
        payload: capPayload(result),
      };
      break;
    }
    case "generate_image": {
      change = {
        kind: "image",
        action: "add",
        title: String(args?.prompt ?? "صورة مولدة").slice(0, 120),
        imageUrl: String((result as any)?.imageUrl ?? ""),
        prompt: String(args?.prompt ?? ""),
        size: String((result as any)?.size ?? args?.size ?? "1024x1024"),
      };
      break;
    }

    /* ── Discord admin skills change cards ────────────────────────────── */
    case "find_guild": {
      const r = result as any;
      if (r?.resolved && r?.guild) {
        change = {
          kind: "guild",
          action: "info",
          id: String(r.guild.id),
          title: String(r.guild.name),
          iconUrl: r.guild.icon ?? undefined,
          memberCount: Number(r.guild.memberCount ?? 0),
          lines: [
            `تم العثور على السيرفر: **${r.guild.name}**`,
            `المعرف: ${r.guild.id}${r.guild.memberCount ? ` · الأعضاء: ${r.guild.memberCount}` : ""}`,
          ],
        };
      } else if (Array.isArray(r?.candidates) && r.candidates.length > 0) {
        change = {
          kind: "candidates",
          action: "info",
          title: "نتائج مشابهة — حدّد السيرفر المطلوب",
          items: r.candidates.map((c: any) => ({
            type: "guild" as const,
            id: String(c.id),
            name: String(c.name),
            iconUrl: c.icon ?? undefined,
            meta: c.memberCount ? `${c.memberCount} عضو` : undefined,
          })),
        };
      }
      break;
    }
    case "list_bot_guilds": {
      const r = result as any;
      const list = Array.isArray(r?.guilds) ? r.guilds : [];
      if (list.length > 0) {
        change = {
          kind: "candidates",
          action: "info",
          title: r?.searched ? `سيرفرات مطابقة لـ «${r.searched}»` : "سيرفرات البوت",
          items: list.slice(0, 8).map((c: any) => ({
            type: "guild" as const,
            id: String(c.id),
            name: String(c.name),
            iconUrl: c.icon ?? undefined,
            meta: [c.memberCount ? `${c.memberCount} عضو` : null, c.onlineCount ? `${c.onlineCount} متصل` : null].filter(Boolean).join(" · ") || undefined,
          })),
          lines: list.length > 8 ? [`وأيضاً ${list.length - 8} سيرفرات أخرى — اطلب بحثاً بالاسم لتضييق النتائج.`] : undefined,
        };
      }
      break;
    }
    case "get_guild_info": {
      const r = result as any;
      if (r?.id) {
        const sub = r.subscription ?? {};
        const planLabel = String(sub.plan ?? "free").toLowerCase().includes("max")
          ? "ماكس"
          : String(sub.plan ?? "free").toLowerCase() === "free"
            ? "مجانية"
            : "برو";
        change = {
          kind: "guild",
          action: "info",
          id: String(r.id),
          title: String(r.name),
          iconUrl: r.icon ?? undefined,
          memberCount: Number(r.memberCount ?? 0),
          lines: [
            `ملف السيرفر: **${r.name}**`,
            `الاشتراك الحالي: ${planLabel}${sub.expiresAt ? ` (ينتهي ${new Date(String(sub.expiresAt)).toLocaleDateString("ar")})` : ""}`,
            r.memberCount ? `الأعضاء: ${r.memberCount}${r.onlineCount ? ` · المتصلون: ${r.onlineCount}` : ""}` : "",
          ].filter(Boolean),
        };
      }
      break;
    }
    case "find_guild_member": {
      const r = result as any;
      if (r?.resolved && r?.member) {
        change = {
          kind: "user",
          action: "info",
          id: String(r.member.id),
          title: String(r.member.displayName || r.member.username),
          avatarUrl: r.member.avatar ?? undefined,
          username: String(r.member.username ?? ""),
          lines: [
            `تم العثور على العضو: **${r.member.displayName || r.member.username}** (@${r.member.username})`,
            `المعرف: ${r.member.id}`,
            r.member.joinedAt ? `انضم: ${new Date(String(r.member.joinedAt)).toLocaleDateString("ar")}` : "",
          ].filter(Boolean),
        };
      } else if (Array.isArray(r?.candidates) && r.candidates.length > 0) {
        change = {
          kind: "candidates",
          action: "info",
          title: "أعضاء مشابهون — حدّد المطلوب",
          items: r.candidates.map((c: any) => ({
            type: "user" as const,
            id: String(c.id),
            name: String(c.displayName || c.username),
            avatarUrl: c.avatar ?? undefined,
            username: String(c.username ?? ""),
          })),
        };
      }
      break;
    }
    case "list_guild_members": {
      const r = result as any;
      const list = Array.isArray(r?.members) ? r.members : [];
      if (list.length > 0) {
        change = {
          kind: "candidates",
          action: "info",
          title: `أعضاء السيرفر (${r.returned ?? list.length})`,
          items: list.slice(0, 8).map((c: any) => ({
            type: "user" as const,
            id: String(c.id),
            name: String(c.displayName || c.username),
            avatarUrl: c.avatar ?? undefined,
            username: String(c.username ?? ""),
          })),
          lines: list.length > 8 ? [`وأيضاً ${list.length - 8} أعضاء آخرين — استخدم البحث بالاسم لعرض عضو محدد.`] : undefined,
        };
      }
      break;
    }
    case "create_subscription_code": {
      const r = result as any;
      change = {
        kind: "subscription",
        action: "add",
        title: `كود اشتراك ${r?.planLabel ?? ""} ${r?.durationLabel ?? ""}`.trim(),
        code: String(r?.code ?? ""),
        lines: [
          `تم إنشاء كود اشتراك **${r?.planLabel ?? ""}** لمدة ${r?.durationLabel ?? ""}.`,
          `الكود: ${r?.code ?? "—"}`,
          `السعر: ${r?.price ?? "—"} · الصلاحية: ${r?.durationDays ?? 30} يوماً.`,
          "يُستبدل من صفحة الفوترة لأي سيرفر يديره المالك.",
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "activate_guild_subscription": {
      const r = result as any;
      change = {
        kind: "subscription",
        action: "add",
        id: String(r?.guildId ?? ""),
        title: `اشتراك ${r?.planLabel ?? ""} — ${r?.guildName ?? ""}`.trim(),
        lines: [
          `تم تفعيل اشتراك **${r?.planLabel ?? ""}** لسيرفر «${r?.guildName ?? r?.guildId}».`,
          `ينتهي في: ${r?.expiresAt ? new Date(String(r.expiresAt)).toLocaleDateString("ar", { dateStyle: "long" }) : "—"}.`,
          r?.creditGranted ? `تم إضافة رصيد ${r.creditGranted} وحدة للسيرفر.` : "",
          r?.rolesSynced ? "تمت مزامنة أدوار الاشتراك للمالك في ديسكورد." : "",
        ].filter(Boolean),
        payload: capPayload(result),
      };
      break;
    }
    case "cancel_guild_subscription": {
      const r = result as any;
      change = {
        kind: "subscription",
        action: "delete",
        id: String(r?.guildId ?? ""),
        title: `إلغاء اشتراك السيرفر ${r?.guildId ?? ""}`,
        lines: [
          `تم إلغاء اشتراك السيرفر «${r?.guildId}» وإعادته للخطة المجانية.`,
          r?.previousPlan ? `الخطة السابقة: ${r.previousPlan}.` : "",
        ].filter(Boolean),
        payload: capPayload(result),
      };
      break;
    }
    case "list_subscriptions": {
      const r = result as any;
      const list = Array.isArray(r?.subscriptions) ? r.subscriptions : [];
      if (list.length > 0) {
        change = {
          kind: "subscription",
          action: "info",
          title: `الاشتراكات النشطة (${r?.count ?? list.length})`,
          lines: list.slice(0, 10).map((s: any) => {
            const plan = String(s.plan ?? "").toLowerCase().includes("max") ? "ماكس" : "برو";
            return `**${s.guildName ?? s.guildId}** — ${plan} — ينتهي ${s.expiresAt ? new Date(String(s.expiresAt)).toLocaleDateString("ar") : "—"}`;
          }),
          payload: capPayload(result),
        };
      }
      break;
    }
    case "add_admin_panel_user": {
      const r = result as any;
      change = {
        kind: "admin",
        action: r?.added ? "add" : "info",
        id: String(r?.admin?.id ?? ""),
        title: String(r?.admin?.displayName || r?.admin?.username || "مدير جديد"),
        avatarUrl: r?.admin?.avatar ?? undefined,
        username: String(r?.admin?.username ?? ""),
        lines: [
          r?.added
            ? `تمت إضافة **${r?.admin?.displayName || r?.admin?.username}** (@${r?.admin?.username}) كمدير للوحة الإدارة.`
            : "هذا المستخدم مدير بالفعل.",
          `المعرف: ${r?.admin?.id ?? "—"}`,
          r?.added ? "يستطيع الآن الدخول إلى /admin بكل الصلاحيات (يستمر بعد إعادة التشغيل)." : "",
        ].filter(Boolean),
        payload: capPayload(result),
      };
      break;
    }
    case "remove_admin_panel_user": {
      change = {
        kind: "admin",
        action: "delete",
        id: String((result as any)?.discordId ?? ""),
        title: String((result as any)?.discordId ?? "مدير"),
        lines: [`تمت إزالة المدير «${(result as any)?.discordId}» من لوحة الإدارة فوراً.`],
        payload: capPayload(result),
      };
      break;
    }
    case "list_admin_users": {
      const r = result as any;
      const dyn = Array.isArray(r?.dynamicAdmins) ? r.dynamicAdmins : [];
      const env = Array.isArray(r?.envAdmins) ? r.envAdmins : [];
      change = {
        kind: "admin",
        action: "info",
        title: `مدراء لوحة الإدارة (${r?.total ?? env.length + dyn.length})`,
        items: dyn.slice(0, 8).map((a: any) => ({
          type: "user" as const,
          id: String(a.discordId),
          name: String(a.username || a.discordId),
          avatarUrl: a.avatar ?? undefined,
          meta: a.addedAt ? `أُضيف ${new Date(String(a.addedAt)).toLocaleDateString("ar")}` : undefined,
        })),
        lines: [
          ...env.map((a: any) => `${a.discordId} — ثابت (من البيئة، لا يُزال).`),
          ...dyn.map((a: any) => `**${a.username || a.discordId}** — مضاف ديناميكياً (قابل للإزالة).`),
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "send_dm_to_user": {
      const r = result as any;
      change = {
        kind: "user",
        action: "info",
        id: String(r?.userId ?? ""),
        title: String(r?.username ?? r?.userId ?? "مستخدم"),
        avatarUrl: r?.avatar ?? undefined,
        username: String(r?.username ?? ""),
        lines: [`تم إرسال رسالة خاصة إلى **${r?.username ?? r?.userId}** (${r?.messageLength ?? 0} حرفاً).`],
        payload: capPayload(result),
      };
      break;
    }

    /* ── More admin skills change cards ──────────────────────────────── */
    case "get_site_stats": {
      const r = result as any;
      const up = Number(r?.uptimeSeconds ?? 0);
      const days = Math.floor(up / 86400);
      const hours = Math.floor((up % 86400) / 3600);
      change = {
        kind: "stats",
        action: "info",
        title: "إحصائيات المنصة",
        lines: [
          `المستخدمون المسجلون: **${r?.users?.total ?? 0}**`,
          `سيرفرات البوت: **${r?.botGuilds?.total ?? 0}** — إجمالي الأعضاء ${Number(r?.botGuilds?.totalMembers ?? 0).toLocaleString("en-US")}`,
          `الاشتراكات النشطة: **${r?.subscriptions?.active ?? 0}** (برو ${r?.subscriptions?.pro ?? 0} · ماكس ${r?.subscriptions?.max ?? 0})`,
          `أكواد الاشتراك: ${r?.subscriptionCodes?.total ?? 0} (متاح ${r?.subscriptionCodes?.available ?? 0} · مستخدم ${r?.subscriptionCodes?.used ?? 0})`,
          `مدة التشغيل: ${days > 0 ? `${days} يوم و` : ""}${hours} ساعة`,
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "get_system_health": {
      const r = result as any;
      const svc = (Array.isArray(r?.services) ? r.services : []).map((s: any) => `${s.name}: ${s.ok ? "يعمل ✓" : "متوقف ✗"}`);
      change = {
        kind: "health",
        action: "info",
        title: r?.ok ? "صحة النظام — كل الخدمات تعمل" : "صحة النظام — هناك مشكلة!",
        lines: [
          ...svc,
          `مدة التشغيل: ${Math.round(Number(r?.uptimeSeconds ?? 0) / 60)} دقيقة · الذاكرة: ${r?.memory?.rssMb ?? "?"}MB`,
          `Node: ${r?.node ?? "?"}`,
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "list_subscription_codes": {
      const r = result as any;
      const list = Array.isArray(r?.codes) ? r.codes : [];
      change = {
        kind: "subscription",
        action: "info",
        title: `أكواد الاشتراك (${r?.count ?? 0})`,
        code: list.length === 1 ? String(list[0]?.code ?? "") : undefined,
        lines: [
          ...list.slice(0, 12).map((c: any) => `${c.used ? "مستخدم" : "متاح"} · **${c.code}** · ${c.plan === "max" ? "ماكس" : "برو"} · ${c.durationDays} يوم${c.price ? ` · ${c.price}` : ""}`),
          ...(r?.truncated ? [String(r.truncated)] : []),
        ].filter(Boolean),
        payload: capPayload(result),
      };
      break;
    }
    case "delete_subscription_code": {
      const r = result as any;
      change = {
        kind: "subscription",
        action: "delete",
        title: "إلغاء كود اشتراك",
        lines: [`تم إلغاء الكود **${r?.code}** نهائياً (كان ${r?.plan === "max_monthly" ? "ماكس" : "برو"}${r?.price ? ` بسعر ${r.price}` : ""}).`],
        payload: capPayload(result),
      };
      break;
    }
    case "list_audit_logs": {
      const r = result as any;
      const list = Array.isArray(r?.entries) ? r.entries : [];
      const fmt = (ts: any) => (ts ? new Date(String(ts)).toLocaleString("ar") : "");
      change = {
        kind: "audit",
        action: "info",
        title: r?.guildId ? "سجل عمليات السيرفر" : "سجل عمليات النظام",
        lines: list.slice(0, 10).map((e: any) => `**${e.action}**${e.actorId ? ` — بواسطة ${e.actorId}` : ""}${e.guildId ? ` · سيرفر ${e.guildId}` : ""}${e.timestamp ? ` · ${fmt(e.timestamp)}` : ""}`),
        payload: capPayload(result),
      };
      break;
    }
    case "get_platform_user": {
      const r = result as any;
      if (r?.found && r?.user) {
        change = {
          kind: "user",
          action: "info",
          id: String(r.user.discordId ?? ""),
          title: String(r.user.username ?? r.user.discordId),
          username: String(r.user.username ?? ""),
          lines: [
            `مستخدم منصة دروكس: **${r.user.username ?? r.user.discordId}**`,
            `الخطة: ${r.user.plan ?? "مجانية"}${r.user.credits != null ? ` · الرصيد: ${r.user.credits}` : ""}`,
            r.user.createdAt ? `انضم: ${new Date(String(r.user.createdAt)).toLocaleDateString("ar")}` : "",
          ].filter(Boolean),
          payload: capPayload(result),
        };
      } else if (Array.isArray(r?.candidates) && r.candidates.length > 0) {
        change = {
          kind: "candidates",
          action: "info",
          title: "مستخدمون مشابهون — حدّد المطلوب",
          items: r.candidates.map((c: any) => ({
            type: "user" as const,
            id: String(c.id),
            name: String(c.name),
            meta: c.plan ? String(c.plan) : undefined,
          })),
        };
      }
      break;
    }
    case "list_support_tickets": {
      const r = result as any;
      const list = Array.isArray(r?.tickets) ? r.tickets : [];
      change = {
        kind: "ticket",
        action: "info",
        title: `تذاكر الدعم (${r?.total ?? 0} — مفتوحة ${r?.open ?? 0})`,
        lines: list.slice(0, 10).map((t: any) => `${t.status === "closed" || t.status === "resolved" ? "مغلقة" : "مفتوحة"} · **${t.subject || t.id}**${t.guildId ? ` · سيرفر ${t.guildId}` : ""}${t.updatedAt ? ` · ${new Date(String(t.updatedAt)).toLocaleDateString("ar")}` : ""}`),
        payload: capPayload(result),
      };
      break;
    }
    case "send_dm_to_guild_owner": {
      const r = result as any;
      change = {
        kind: "user",
        action: "info",
        id: String(r?.ownerId ?? ""),
        title: String(r?.username ?? r?.ownerId ?? "مالك السيرفر"),
        avatarUrl: r?.avatar ?? undefined,
        username: String(r?.username ?? ""),
        lines: [`تم إرسال رسالة خاصة إلى مالك السيرفر **${r?.guildId}** (${r?.messageLength ?? 0} حرفاً).`],
        payload: capPayload(result),
      };
      break;
    }
  }
  return { result, change };
}

async function callModel(
  candidate: ResolvedModel,
  messages: unknown[],
): Promise<{ content: string; toolCalls: { id: string; name: string; args: string }[] }> {
  const apiUrl = `${candidate.apiUrl.replace(/\/$/, "")}/chat/completions`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (candidate.apiKey) headers.Authorization = `Bearer ${candidate.apiKey}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 90000);

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: candidate.modelId,
        messages,
        tools: TOOLS,
        tool_choice: "auto",
        max_tokens: 4096,
        temperature: 0.5,
        stream: false,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}: ${errText.slice(0, 160)}`);
    }

    const json = await response.json();
    const msg = json.choices?.[0]?.message ?? {};
    return {
      content: typeof msg.content === "string" ? msg.content : "",
      toolCalls: Array.isArray(msg.tool_calls)
        ? msg.tool_calls
            .map((tc: any) => ({
              id: tc.id || `call_${Math.random().toString(36).slice(2)}`,
              name: tc.function?.name || "",
              args: tc.function?.arguments || "{}",
            }))
            .filter((tc: any) => tc.name)
        : [],
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Streaming variant of callModel: opens the model request with stream:true
 * and calls onDelta for every content token as it arrives, so the chat can
 * show the agent writing its answer live. Tool calls are accumulated from
 * the delta chunks (OpenAI-style index-based tool_call deltas).
 */
async function callModelStreaming(
  candidate: ResolvedModel,
  messages: unknown[],
  onDelta: (delta: string) => void,
): Promise<{ content: string; toolCalls: { id: string; name: string; args: string }[] }> {
  const apiUrl = `${candidate.apiUrl.replace(/\/$/, "")}/chat/completions`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (candidate.apiKey) headers.Authorization = `Bearer ${candidate.apiKey}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const response = await fetch(apiUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: candidate.modelId,
        messages,
        tools: TOOLS,
        tool_choice: "auto",
        max_tokens: 4096,
        temperature: 0.5,
        stream: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok || !response.body) {
      const errText = await response.text().catch(() => "");
      throw new Error(`HTTP ${response.status}: ${errText.slice(0, 160)}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let content = "";
    const toolAcc = new Map<number, { id: string; name: string; args: string }>();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const data = trimmed.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta ?? {};
          if (typeof delta.content === "string" && delta.content) {
            content += delta.content;
            onDelta(delta.content);
          }
          if (Array.isArray(delta.tool_calls)) {
            for (const tc of delta.tool_calls) {
              const idx = Number(tc.index ?? 0);
              const acc = toolAcc.get(idx) ?? { id: "", name: "", args: "" };
              if (tc.id) acc.id = tc.id;
              if (tc.function?.name) acc.name += tc.function.name;
              if (tc.function?.arguments) acc.args += tc.function.arguments;
              toolAcc.set(idx, acc);
            }
          }
        } catch {
          /* skip malformed SSE chunk */
        }
      }
    }

    const toolCalls = Array.from(toolAcc.values())
      .filter((tc) => tc.name)
      .map((tc) => ({
        id: tc.id || `call_${Math.random().toString(36).slice(2)}`,
        name: tc.name,
        args: tc.args || "{}",
      }));
    return { content, toolCalls };
  } finally {
    clearTimeout(timeoutId);
  }
}

export class AdminAgentService {
  async run(command: string, history?: AdminAgentHistoryTurn[]): Promise<AdminAgentResult> {
    const trimmed = (command || "").trim();
    if (!trimmed) return { ok: false, reply: "", steps: [], error: "Empty command" };

    const activeModels = await getActiveModelsList();
    const candidates = sortModelsByHealthAndSpeed(activeModels);
    if (candidates.length === 0) {
      return { ok: false, reply: "", steps: [], error: "لا توجد نماذج AI متاحة حالياً" };
    }

    const messages: any[] = [{ role: "system", content: SYSTEM_PROMPT }];
    // Recent conversation context (from the client's local store) so the
    // agent can ask a follow-up (e.g. "want a banner image?") and act on
    // the user's next reply.
    for (const h of (history ?? []).slice(-10)) {
      const text = String(h?.text ?? "").slice(0, 4000).trim();
      if (!text) continue;
      messages.push({ role: h.role === "agent" ? "assistant" : "user", content: text });
    }
    messages.push({ role: "user", content: trimmed });

    const steps: Step[] = [];
    const changes: AdminAgentChange[] = [];
    const MAX_ROUNDS = 6;
    let reply = "";
    let lastError = "";

    for (let round = 0; round < MAX_ROUNDS; round++) {
      let succeeded = false;

      for (const candidate of candidates) {
        try {
          const { content, toolCalls } = await callModel(candidate, messages);
          reply = content;
          succeeded = true;

          if (toolCalls.length === 0) {
            return { ok: true, reply: reply || "تم.", steps, changes, model: candidate.modelId };
          }

          messages.push({
            role: "assistant",
            content: content || null,
            tool_calls: toolCalls.map((tc) => ({
              id: tc.id,
              type: "function",
              function: { name: tc.name, arguments: tc.args },
            })),
          });

          for (const call of toolCalls) {
            let args: any = {};
            try {
              args = JSON.parse(call.args || "{}");
            } catch {}

            const step: Step = {
              fn: call.name,
              text: describeStep(call.name, args),
              status: "done",
            };
            try {
              const { result, change } = await runToolWithChange(call.name, args);
              step.status = "done";
              if (change) changes.push(change);
              messages.push({ tool_call_id: call.id, role: "tool", name: call.name, content: truncate(result) });
            } catch (err: any) {
              step.status = "error";
              step.error = err?.message || "Tool failed";
              messages.push({
                tool_call_id: call.id,
                role: "tool",
                name: call.name,
                content: JSON.stringify({ success: false, error: step.error }),
              });
            }
            steps.push(step);
          }
          break; // next round with same working candidate first
        } catch (err: any) {
          lastError = err?.message || "model error";
          continue; // try next candidate model
        }
      }

      if (!succeeded) {
        return {
          ok: false,
          reply: "",
          steps,
          changes,
          error: `تعذّر الاتصال بنماذج الذكاء الاصطناعي (${lastError}). حاول بعد قليل.`,
        };
      }
    }

    return { ok: true, reply: reply || "تم تنفيذ الطلب.", steps, changes };
  }

  /**
   * Live variant of run(): same agent loop, but every phase is streamed to
   * the chat the moment it happens — thinking, tokens of the reply being
   * written, each tool step starting/finishing, each change card — so the
   * admin watches the agent work in real time instead of waiting for the
   * final response. `shouldStop` lets the route cancel the loop when the
   * client disconnects.
   */
  async runStreaming(
    command: string,
    history: AdminAgentHistoryTurn[],
    emit: AdminAgentStreamEmit,
    shouldStop?: () => boolean,
  ): Promise<AdminAgentResult> {
    const trimmed = (command || "").trim();
    if (!trimmed) return { ok: false, reply: "", steps: [], error: "Empty command" };

    const stopped = () => shouldStop?.() === true;
    const activeModels = await getActiveModelsList();
    const candidates = sortModelsByHealthAndSpeed(activeModels);
    if (candidates.length === 0) {
      return { ok: false, reply: "", steps: [], error: "لا توجد نماذج AI متاحة حالياً" };
    }

    const messages: any[] = [{ role: "system", content: SYSTEM_PROMPT }];
    for (const h of (history ?? []).slice(-10)) {
      const text = String(h?.text ?? "").slice(0, 4000).trim();
      if (!text) continue;
      messages.push({ role: h.role === "agent" ? "assistant" : "user", content: text });
    }
    messages.push({ role: "user", content: trimmed });

    const steps: Step[] = [];
    const changes: AdminAgentChange[] = [];
    const MAX_ROUNDS = 6;
    let reply = "";
    let lastError = "";

    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (stopped()) return { ok: false, reply: "", steps, changes, error: "أُلغي البث" };
      let succeeded = false;

      for (const candidate of candidates) {
        if (stopped()) return { ok: false, reply: "", steps, changes, error: "أُلغي البث" };
        try {
          // New model round → the client clears the streamed text and shows
          // the thinking state until the first token arrives.
          emit({ type: "thinking", model: candidate.modelId, round });
          reply = "";
          const { content, toolCalls } = await callModelStreaming(candidate, messages, (delta) => {
            reply += delta;
            emit({ type: "reply_delta", delta });
          });
          succeeded = true;

          if (toolCalls.length === 0) {
            const result: AdminAgentResult = {
              ok: true,
              reply: reply || "تم.",
              steps,
              changes,
              model: candidate.modelId,
            };
            emit({ type: "done", result });
            return result;
          }

          messages.push({
            role: "assistant",
            content: content || null,
            tool_calls: toolCalls.map((tc) => ({
              id: tc.id,
              type: "function",
              function: { name: tc.name, arguments: tc.args },
            })),
          });

          for (const call of toolCalls) {
            if (stopped()) return { ok: false, reply: "", steps, changes, error: "أُلغي البث" };
            let args: any = {};
            try {
              args = JSON.parse(call.args || "{}");
            } catch {}

            const step: Step = {
              fn: call.name,
              text: describeStep(call.name, args),
              status: "running",
            };
            steps.push(step);
            const index = steps.length - 1;
            emit({
              type: "step_started",
              index,
              fn: call.name,
              text: toRunningText(call.name, args, step.text),
              ...(call.name === "generate_image" && args?.prompt
                ? { prompt: String(args.prompt).slice(0, 200) }
                : {}),
            });

            try {
              const { result, change } = await runToolWithChange(call.name, args);
              step.status = "done";
              emit({ type: "step_done", index, status: "done", text: step.text });
              if (change) {
                changes.push(change);
                emit({ type: "change", change });
              }
              messages.push({ tool_call_id: call.id, role: "tool", name: call.name, content: truncate(result) });
            } catch (err: any) {
              step.status = "error";
              step.error = err?.message || "Tool failed";
              emit({ type: "step_done", index, status: "error", error: step.error });
              messages.push({
                tool_call_id: call.id,
                role: "tool",
                name: call.name,
                content: JSON.stringify({ success: false, error: step.error }),
              });
            }
          }
          break; // next round with same working candidate first
        } catch (err: any) {
          lastError = err?.message || "model error";
          continue; // try next candidate model
        }
      }

      if (!succeeded) {
        const result: AdminAgentResult = {
          ok: false,
          reply: "",
          steps,
          changes,
          error: `تعذّر الاتصال بنماذج الذكاء الاصطناعي (${lastError}). حاول بعد قليل.`,
        };
        return result;
      }
    }

    const result: AdminAgentResult = { ok: true, reply: reply || "تم تنفيذ الطلب.", steps, changes };
    emit({ type: "done", result });
    return result;
  }
}

export const adminAgentService = new AdminAgentService();

// Boot: restore runtime-granted admin-panel users from Postgres so the
// dynamic admin allowlist survives process restarts (fire-and-forget).
void hydrateDynamicAdmins();
