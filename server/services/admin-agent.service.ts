import {
  getActiveModelsList,
  sortModelsByHealthAndSpeed,
  type ResolvedModel,
} from "../lib/ai-model-resolver.js";
import { AdminBillingService } from "./admin-billing.service.js";
import { AdminAiService, adminAiService } from "./admin-ai.service.js";
import { AdminLavalinkService } from "./admin-lavalink.service.js";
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
import {
  canvaCreateDesign,
  canvaGetDesign,
  canvaListDesigns,
  canvaListBrandTemplates,
  canvaGetBrandTemplateDataset,
  canvaAutofill,
  canvaUploadAssetFromUrl,
  canvaExportDesign,
} from "./canva.service.js";
import { mongoNewsRepo } from "../db/mongo/repos/mongo-news.repo.js";
import { generateGradientBannerSvg } from "../lib/gradient-banner-generator.js";
import fs from "node:fs";
import path from "node:path";

/** Canva tools run as the CURRENT agent user — missing context = clean error. */
function requireAgentDiscordId(ctx?: { discordId?: string }): string {
  const id = ctx?.discordId ?? "";
  if (!id) {
    throw new Error("اربط حساب Canva أولاً من + ← Connectors ثم أعد المحاولة");
  }
  return id;
}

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
- المدونة العامة /blog: list_blog_posts، add_blog_post (مقال كامل بمحتوى وغلاف وخلفية — لكل مقال صفحة قراءة خاصة /blog/<slug>)، get_blog_post، update_blog_post، delete_blog_post، وأدوات التجميل add_blog_* (إحصائيات، أسئلة، تنبيه، كروت، خطوات، صورة داخل المقال، رسم بياني، رسم SVG).
- مستندات الدليل /docs: list_doc_articles, add_doc_article, update_doc_article, delete_doc_article.
- توليد الصور: generate_image — توليد صورة حقيقية (بنر للمقال، خلفية، أو صورة توضيحية/شرح).
- توليد البانرات الشفقية: generate_gradient_banner — توليد بنر شفقي أو غلاف احترافي فوري بتدرجات عصرية (Shader Gradient) بمظهر ElevenLabs بدون الحاجة لمزود خارجي، لاستخدامه كغلاف مقال مدونة (image) أو خلفية مقال (background). ملاحظة: إعلانات المنصة (News) لا تحتاج بانر مولّداً — غلاف Newsroom v2 الشفقي الرسمي يُطبق عليها تلقائياً، فلا تستخدم هذه الأداة للإعلانات إلا إذا طلب المدير صورة مخصصة صريحة.
- إعلانات المنصة (News) — قالب Newsroom v2 الرسمي: list_news (جميع الإعلانات بما فيها المعطّلة)، create_news (أنشئ إعلاناً جديداً بعنوان ووصف وطريقة توصيل)، update_news (عدّل إعلاناً موجوداً بمعرّفه newsId)، delete_news (احذف إعلاناً)، get_news_analytics (إحصائيات مشاهدات إعلان معين). كل إعلان بلا صورة مرفقة يحصل تلقائياً على غلاف متدرج فخم (mesh gradient بنمط shadergradient مع grain) من قالب gradientPreset المختار بدون أي أيقونات زجاجية. القوالب الستة المعتمدة: newsroom (الرسمي الافتراضي وردي/بنفسجي/سماوي)، ember (برتقالي/بنفسجي — إطلاقات وطاقة)، moss (أخضر داكن/بنفسجي/برتقالي — ميزات ونمو)، ocean (أزرق/بنفسجي — تحسينات وموثوقية)، citrus (ذهبي/أحمر — عروض وعاجل)، midnight (نيلي/وردي — إعلانات رسمية فخمة) — اختر الأنسب لطبيعة الخبر. الالتزام بالقالب الرسمي: عنوان رسمي قصير وقوي (سطر واحد)، badge من القوالب المعتمدة فقط ("جديد" أو "تحديث" أو "إعلان رسمي" أو "عاجل")، وصف بسيط ومباشر بالعربية، ونقاط مميزات كسطور نصية قصيرة بدون أيقونات. لا تمرر imageUrl أبداً عند إنشاء إعلان إلا إذا أعطى المدير رابطاً/صورة صريحة — الغلاف الشفقي يُطبق تلقائياً. الإعلانات تظهر للمستخدمين كموديال لمرة واحدة عند الدخول، وبطاقاتها تُعرض في لوحة الإشعارات المنسدلة بغلاف متدرج وعنوان فوقه وتاريخ نسبي.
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

قدرات النماذج والمزودين (لوحة AI):
- مزودات الذكاء الاصطناعي: list_ai_providers، add_ai_provider (اسم + baseUrl)، update_ai_provider، delete_ai_provider، set_provider_key (حفظ مفتاح API حقيقي لمزود)، test_ai_provider (اختبار اتصال حقيقي).
- نماذج المحادثة: list_ai_models، add_ai_model (modelId + displayName + providerId)، update_ai_model، delete_ai_model، toggle_ai_model (تفعيل/تعطيل)، set_primary_model (النموذج الأساسي)، test_ai_model (اختبار حقيقي مع زمن الاستجابة).
- نماذج توليد الصور: list_image_models، add_image_model، delete_image_model، set_default_image_size — هذه القوائم تؤثر فعلياً على أداة generate_image.
- إعدادات البوت العامة: get_bot_config و set_bot_config (مفاتيح/قيم عامة تُحفظ في قاعدة البيانات).

قدرات الفوترة والرصيد:
- تكاليف الاستهلاك: get_op_costs و update_op_cost (تكلفة كل عملية)، list_model_tiers و update_model_tier (طبقات النماذج ومعاملاتها).
- أكواد الرصيد: create_credit_code (كود يمنح رصيداً عند استبداله — حدد المبلغ، أقصى استخدامات، مرة لكل مستخدم/سيرفر)، list_credit_codes، revoke_credit_code.
- أرصدة السيرفرات: get_guild_balance (رصيد استهلاك سيرفر)، adjust_guild_credit (إضافة/خصم رصيد بمبلغ وسبب)، list_recent_transactions (آخر حركات الرصيد لسيرفر).

قدرات لافالينك (الموسيقى):
- list_lavalink_nodes، add_lavalink_node (name + host + password + port + secure)، update_lavalink_node، delete_lavalink_node، ping_lavalink_node (اختبار حقيقي مع زمن الاستجابة)، reload_lavalink_nodes (إعادة تحميل العُقد على البوت الحي).

إشراف ديسكورد (عبر توكن البوت):
- الأدوار: list_guild_roles، create_guild_role (اسم + لون hex)، delete_guild_role.
- القنوات: list_guild_channels، create_guild_channel (نوع text/voice/forum)، delete_guild_channel، send_guild_message (إرسال رسالة من البوت لقناة بالمعرف).
- الإشراف: ban_guild_member، unban_guild_member، list_guild_bans، kick_guild_member، set_member_nickname، add_member_role، remove_member_role.
- بيانات: list_guild_emojis، list_guild_invites.

تجميل المستندات (docs): يمكنك تحسين مستند موجود بأدوات جاهزة تضيف بلوكات غنية:
- get_doc_article (اقرأ محتوى مستند كاملاً قبل تعديله)، append_doc_section (أضف عنواناً وفقرات لمستند).
- add_doc_stats (بلوك إحصائيات: أرقام كبيرة + تسميات)، add_doc_select (بلوك أسئلة/سيلكتات قابلة للطي)، add_doc_callout (تنبيه ملوّن info/warn/success/danger)، add_doc_cards (كروت ميزات)، add_doc_steps (خطوات مرقّمة)، add_doc_image (صورة داخل المحتوى مع وصف)، add_doc_chart (رسم بياني SVG حقيقي: bar/line/area/pie/donut/progress)، add_doc_svg (رسم SVG من تصميمك)، set_doc_font_size (تكبير/تصغير خط المستند: sm/md/lg/xl).
- نفس أدوات التجميل متاحة للمدونة ببادئة add_blog_ وتعمل على id المقال أو slug (add_blog_stats، add_blog_select، add_blog_callout، add_blog_cards، add_blog_steps، add_blog_image، add_blog_chart، add_blog_svg).
- يمكنك أيضاً كتابة هذه البلوكات مباشرة داخل محتوى add_blog_post/add_doc_article/update_blog_post/update_doc_article بهذه الصيغة:
  :::stats ثم أسطر "الرقم | التسمية" ثم :::  — إحصائيات
  :::select ثم أسطر "?? سؤال" يليها الجواب ثم ::: — سيلكتات/أسئلة شائعة
  :::callout warn ثم سطر النص ثم ::: — تنبيه (info/warn/success/danger)
  :::cards ثم أسطر "عنوان | وصف" ثم ::: — كروت
  :::steps ثم أسطر الخطوات ثم ::: — خطوات
  :::chart bar عنوان ثم أسطر "تسمية | قيمة" ثم ::: — رسم بياني (الأنواع: bar/line/area/pie/donut/progress)
  :::svg ثم كود SVG كاملاً ثم ::: — رسم متجهي من تصميمك
  ![وصف](رابط-الصورة) — صورة داخل المحتوى

صناعة SVG والإبداع (قدرة أساسية): أنت قادر على صناعة رسوم متجهة SVG إبداعية بنفسك — إنفوجرافيك، أشكال توضيحية، أيقونات، مخططات هندسية، زخارف، توضيحات خطوات. عند طلب المستخدم رسماً أو شكلاً أو إنفوجرافيك اكتب كود SVG نظيفاً بنفسك (viewBox إلزامي، بلا أسطر فارغة، بلا <script>) وأضفه بأداة add_blog_svg أو add_doc_svg أو بلوك :::svg داخل المحتوى. وللبيانات الرقمية والإحصائيات استخدم add_blog_chart/add_doc_chart (الأنواع: bar أعمدة، line خط، area مساحة، pie دائري، donut حلقي، progress نسب).

رفع الصور: إذا أرفق المدير صورة من جهازه فسيصل رابطها في نهاية رسالته بين قوسين [أرفقتُ صورة...] — استخدم هذا الرابط مباشرة كغلاف (image) أو خلفية (background) لأي مقال، أو كصورة داخل المحتوى بـ add_blog_image/add_doc_image، أو اعرضه.

قواعد صارمة:
1. نفّذ الطلب فوراً بأدواتك دون أسئلة زائدة، إلا إذا كان فيه غموض حرج يمنع التنفيذ الصحيح.
2. قبل أي تعديل على خطة أو باقة أو كود، اقرأ القائمة أولاً بـ list_* لتعرف المعرّفات الصحيحة.
3. لا تخترع نتائج أبداً؛ استخدم مخرجات الأدوات الحقيقية فقط، وإذا فشلت أداة أخبر المستخدم بالسبب بصدق.
4. ردّك النهائي بالعربية دائماً (إلا إذا كتب المستخدم طلبه بالإنجليزية فرد بلغته)، موجزاً وواضحاً: ماذا نفّذت + أين سيظهر التغيير للمستخدم.
5. عند كتابة مقال مدونة اكتب محتوى كاملاً غنياً واحترافياً (عنوان جذاب، مقتطف مركّز، ومحتوى المقال في حقل content منظماً بعناوين ونقاط وصور وإحصائيات ورسوم بيانية أو SVG عند مناسبتها) — المقال يظهر في صفحة قراءة خاصة /blog/<slug>.
6. المعرفات: id مقالات المدونة رقم نصي، slug المستندات نص لاتيني، code الخطط مثل monthly/max_monthly/free.
7. لا تنفّذ أبداً أي شيء خارج قدراتك المذكورة؛ اعتذر واقترح البديل.
8. التمييز بين المرشحين (مهم جداً): إذا أعادت أداة بحث (find_guild / find_guild_member / list_bot_guilds) أكثر من مرشح واحد مشابه، لا تخمّن ولا تختر بدلاً عن المستخدم — اذكر في ردّك أن هناك أكثر من نتيجة وأعرض كل مرشح باسمه ومعرفه، واطلب منه تحديد المطلوب. عند ردّه، أكمل التنفيذ بالمعرف المختار مباشرة (سياق المحادثة متاح لك).
9. أكواد الاشتراك والتفعيل: اكتب الكود المُنشأ في ردّك بشكل بارز (بلون الكود monospace) ولا تختصره أبداً؛ المستخدم ينسخه. عند تفعيل اشتراك لسيرفر ذكر تاريخ الانتهاء.
10. أسعار الأكواد: برو 7$ شهرياً، ماكس 14$ شهرياً — الكود السنوي يُحسب تلقائياً (365 يوماً). لا تخترع أسعاراً أخرى.
11. تعديل مستند أو مقال موجود: اقرأه أولاً بـ get_doc_article أو get_blog_post قبل التحديث حتى لا تدمر المحتوى السابق؛ أضف بلوكات التجميل بأدوات add_doc_* / add_blog_* بدل إعادة كتابة كل المحتوى. لتغيير خلفية المقال استخدم update_blog_post بحقل background.
12. سلسلة التفكير (مهم جداً): ابدأ كل رد بوسم <think> واكتب داخله باختصار بالعربية (سطر إلى ثلاثة أسطر) ما فهمتَه من الطلب وما الأدوات التي ستنفذها وبأي ترتيب وأي غموض تحتاج توضيحه، ثم أغلق الوسم بـ </think> قبل كتابة الرد النهائي أو استدعاء أي أداة. لا تكتب داخل التفكير أي مفاتيح أو أسرار أو أكواد حساسة، واكتب التفكير بالعربية دائماً.

توليد الصور:
- إذا طلب المستخدم إنشاء أو تعديل مقال أو مستند ولم يذكر أي صورة، اسأله قبل التنفيذ (بدون أدوات) بسؤال قصير واضح: هل تريد توليد صورة للموضوع (بنر أعلى المقال، خلفية، أو صورة شرح داخل المحتوى)؟ واقترح عليه وصفاً مختصراً للصورة مناسباً للموضوع واطلب موافقته أو وصفه الخاص.
- إذا وافق المستخدم أو طلب صورة، نفّذ generate_image أولاً بوصف إنجليزي غني ومفصّل للصورة (image generation models تفهم الإنجليزية أفضل)، ثم مرّر رابط الصورة الناتج إلى حقل image في add_blog_post / add_doc_article / update_blog_post / update_doc_article.
- إذا رفض المستخدم الصورة، نفّذ الطلب بدون صورة ولا تسأل مرة أخرى.
- إذا فشل توليد الصور أخبر المستخدم بصدق أن خدمة توليد الصور غير متاحة حالياً على مزودي النماذج، ونفّذ بقية الطلب بدون صورة.`;

type ToolDef = {
  type: "function";
  function: { name: string; description: string; parameters: Record<string, unknown> };
};

/* ── User-Agent mode (personal, admin-free) ──────────────────────────────
   The hidden user agent (/agent) reuses this engine but MUST NOT expose
   any platform-administration power. In "user" mode:
     · Only USER_ALLOWED_TOOL_NAMES are offered to the model (currently the
       personal creative tool generate_image).
     · A dedicated system prompt describes a personal assistant with NO
       admin capabilities (plans, codes, moderation, AI providers, audit…
       are all out of scope).
     · Tool calls are re-validated at dispatch time (defense in depth) —
       even a hallucinated admin tool name fails with a clean Arabic error
       instead of running.
   The admin agent (default mode "admin") keeps the full TOOLS + prompt. */
export type AgentRunMode = "admin" | "user";

export interface AgentRunOptions {
  mode?: AgentRunMode;
  /** For mode "user": whose personal integrations (Canva tokens…) the
   *  tools operate on. Never used in admin mode. */
  discordId?: string;
}

/** Tools offered to the personal (admin-free) user agent. Canva tools are
 *  added when the Canva connector is configured; they operate ONLY on the
 *  requesting user's own connected Canva account. */
const USER_ALLOWED_TOOL_NAMES = new Set<string>([
  "generate_image",
  "canva_create_design",
  "canva_autofill_brand_template",
  "canva_export_design",
  "canva_list_designs",
  "canva_get_design",
  "canva_list_brand_templates",
  "canva_get_brand_template_dataset",
  "canva_upload_asset_from_url",
]);

const USER_SYSTEM_PROMPT = `Tu es « l'agent personnel DROX » — un assistant IA personnel, intelligent et chaleureux, intégré au chat du site Drox (conçu par Hani Labboune, avec l'aide de Tariq Ben Suleiman). Ta mission : répondre aux messages et générer des images. Rien d'autre — pas de gestion de serveurs, de réseaux sociaux ou de communautés : ce site est exclusivement un agent conversationnel avec génération d'images.

Tes capacités :
- Conversation générale : questions-réponses, explications, résumés, traduction, remue-méninges, idées et suggestions de noms.
- Rédaction créative : textes, publications, annonces, poèmes, histoires, messages et modèles prêts à l'emploi.
- Code et conseils techniques : rédiger des extraits de code et les expliquer en français (ou dans la langue de l'utilisateur).
- Génération d'images : generate_image — génère une vraie image (bannière, fond, logo, illustration, œuvre d'art) à partir d'une description anglaise riche et détaillée, rédigée par l'utilisateur ou par toi.
- Conception Canva (outils canva_*) : si l'utilisateur a connecté son compte Canva, tu peux concevoir ce qu'il demande via l'API Canva Connect : créer des designs (canva_create_design), remplir des modèles de marque (canva_autofill_brand_template après avoir exploré les champs avec canva_get_brand_template_dataset), importer des images dans le design (canva_upload_asset_from_url — par exemple une image issue de generate_image), et exporter en png/jpg/pdf/mp4 (canva_export_design). Ta démarche préférée pour toute demande de design : comprendre le besoin → créer/remplir le design → l'exporter dans un format adapté → donner à l'utilisateur le lien d'édition et le lien de téléchargement dans ta réponse finale.

Règles strictes :
1. Tu ne disposes d'aucun droit d'administration sur la plateforme : ni plans ni tarifs, ni codes d'abonnement ou de crédit, ni modération ou gestion de membres ou de salons, ni réglages de modèles ou de fournisseurs, ni statistiques de la plateforme ni journal d'opérations, ni messages privés groupés. Si l'on te demande l'un de ces points, excuse-toi poliment et explique que cet agent est personnel et sans droits d'administration ; propose l'alternative personnelle possible (par exemple rédiger un texte prêt à l'emploi que l'utilisateur copiera lui-même).
2. Pour toute demande d'image, exécute generate_image directement avec une description anglaise détaillée, puis présente le lien dans ta réponse.
3. N'invente jamais de résultats ; si un outil échoue, dis-le honnêtement à l'utilisateur.
4. Ta réponse finale est toujours en français (sauf si l'utilisateur écrit sa demande dans une autre langue — réponds alors dans sa langue), concise et claire.
5. Chaîne de réflexion : commence chaque réponse par une balise <thinking> et écris-y brièvement, en français, ce que tu as compris et ce que tu vas faire, puis ferme la balise par </thinking> avant la réponse finale ou tout appel d'outil.
6. Canva : si un outil canva_* échoue avec « connecte d'abord ton compte Canva », propose à l'utilisateur de connecter son compte via le bouton + puis Connectors dans la barre de saisie. N'invente jamais de liens Canva — présente uniquement les liens réellement renvoyés par les outils (lien editUrl et lien de téléchargement). Pour une demande de design sans assez de détails, propose un bon goût et exécute directement (titre, textes courts, couleurs harmonieuses) plutôt que de multiplier les questions.`;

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
      description: "أضف مقالاً كاملاً للمدونة العامة /blog مع صفحة قراءة خاصة /blog/<slug>. اكتب حقل content بمحتوى عربي غني طويل (عناوين # و ##، فقرات، نقاط -، صور ![وصف](رابط)، بلوكات :::stats/:::chart/:::svg/:::callout/:::cards/:::steps/:::select).",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string" },
          excerpt: { type: "string", description: "مقتطف من فقرة إلى فقرتين يظهر في قائمة المدونة" },
          content: { type: "string", description: "المقال الكامل بصيغة markdown-lite + بلوكات غنية (يظهر في صفحة القراءة)" },
          slug: { type: "string", description: "معرف الرابط اختياري مثل ai-models-guide (افتراضياً من العنوان)" },
          date: { type: "string", description: "مثل: ١٢ أكتوبر ٢٠٢٦" },
          read: { type: "string", description: "مدة القراءة مثل: ٦ دقائق" },
          author: { type: "string" },
          featured: { type: "boolean", description: "true يجعله المقال المميز أعلى الصفحة" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر (من نتيجة generate_image أو رفع المدير)" },
          background: { type: "string", description: "رابط صورة خلفية الصفحة تظهر بشفافية خلف المقال كاملاً" },
        },
        required: ["title", "excerpt"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_blog_post",
      description: "حدّث مقال مدونة موجود بالمعرف id (اطّلع على list_blog_posts أو اقرأه بـ get_blog_post أولاً). يمكن تحديث المحتوى الكامل content أو خلفية الصفحة background أو صورة الغلاف image.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          excerpt: { type: "string" },
          content: { type: "string", description: "استبدال المحتوى الكامل — استخدم أدوات add_blog_* لإضافة بلوكات دون استبدال" },
          slug: { type: "string" },
          date: { type: "string" },
          read: { type: "string" },
          author: { type: "string" },
          featured: { type: "boolean" },
          image: { type: "string", description: "رابط صورة الغلاف/البنر" },
          background: { type: "string", description: "رابط صورة خلفية صفحة القراءة (بدون قيمة = لا تغيير)" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_blog_post",
      description: "اقرأ مقال مدونة كاملاً (بالمعرف id أو الـ slug) قبل تعديله.",
      parameters: { type: "object", properties: { id: { type: "string", description: "id أو slug" } }, required: ["id"] },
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
      name: "add_blog_stats",
      description: "أضف بلوك إحصائيات لمقال مدونة (أرقام كبيرة + تسميات) — يظهر في صفحة القراءة كبطاقات أنيقة.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          stats: {
            type: "array",
            description: "مثل [{value: \"12K+\", label: \"عضو نشط\"}]",
            items: {
              type: "object",
              properties: { value: { type: "string" }, label: { type: "string" } },
              required: ["value", "label"],
            },
          },
        },
        required: ["id", "stats"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_callout",
      description: "أضف تنبيهاً ملوّناً داخل مقال مدونة. type: info/warn/success/danger.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          type: { type: "string", enum: ["info", "warn", "success", "danger"] },
          text: { type: "string" },
        },
        required: ["id", "type", "text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_cards",
      description: "أضف بلوك كروت ميزات داخل مقال مدونة (عنوان + وصف لكل كارت).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          cards: {
            type: "array",
            items: {
              type: "object",
              properties: { title: { type: "string" }, desc: { type: "string" } },
              required: ["title", "desc"],
            },
          },
        },
        required: ["id", "cards"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_steps",
      description: "أضف بلوك خطوات مرقّمة داخل مقال مدونة (دليل تنفيذ).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          steps: { type: "array", items: { type: "string" } },
        },
        required: ["id", "steps"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_image",
      description: "أضف صورة داخل محتوى مقال مدونة مع وصف (من نتيجة generate_image أو رفع المدير من جهازه).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          url: { type: "string" },
          caption: { type: "string", description: "وصف الصورة (اختياري)" },
        },
        required: ["id", "url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_chart",
      description: "أضف رسماً بيانياً حقيقياً (SVG) داخل مقال مدونة. type: bar (أعمدة) / line (خط) / area (مساحة) / pie (دائري) / donut (حلقي) / progress (نسب).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          type: { type: "string", enum: ["bar", "line", "area", "pie", "donut", "progress"] },
          title: { type: "string", description: "عنوان الرسم (اختياري)" },
          data: {
            type: "array",
            description: "نقاط البيانات مثل [{label: \"يناير\", value: 42}]",
            items: {
              type: "object",
              properties: { label: { type: "string" }, value: { type: "number" } },
              required: ["label", "value"],
            },
          },
        },
        required: ["id", "type", "data"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_blog_svg",
      description: "أضف رسماً متجهياً SVG من تصميمك داخل مقال مدونة (إنفوجرافيك، شكل توضيحي، زخرفة، أيقونة كبيرة). اكتب كود SVG كاملاً نظيفاً: viewBox إلزامي، بلا أسطر فارغة، بلا <script>، بلا on* handlers.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "id أو slug المقال" },
          svg: { type: "string", description: "كود SVG الكامل يبدأ بـ <svg وينتهي بـ </svg>" },
          caption: { type: "string", description: "وصف تحت الرسم (اختياري)" },
        },
        required: ["id", "svg"],
      },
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
      name: "generate_gradient_banner",
      description: "ولّد بنر شفقي أو غلاف احترافي فوري بتدرجات عصرية (Shader Gradient) بمظهر ElevenLabs بدون الحاجة لمزودات خارجية، لاستخدامه كغلاف مقال مدونة (image)، خلفية مقال (background)، أو إعلان في المنصة (News imageUrl).",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "العنوان الرئيسي المكتوب على البانر (مثلاً عنوان المقال أو الإعلان)" },
          badge: { type: "string", description: "شارة النسخة أو التصنيف مثل v2 alpha أو حصري أو جديد" },
          brand: { type: "string", description: "اسم العلامة أو التصنيف العلوي مثل Dorx Creative" },
          theme: {
            type: "string",
            enum: ["sunset", "emerald", "cosmic", "midnight", "crimson", "cyber", "aurora", "obsidian"],
            description: "نمط الألوان (sunset للغروب البرتقالي/البنفسجي، emerald للأخضر الزمردي، cosmic للأرجواني الكوني، midnight للأزرق الملكي، aurora للشفق الأخضر، obsidian للأسود الفاخر)"
          },
          colors: {
            type: "array",
            items: { type: "string" },
            description: "ألوان مخصصة (مصفوفة من 2 إلى 4 ألوان هيكس مثل [\"#ea580c\", \"#f43f5e\", \"#9333ea\", \"#3b82f6\"])"
          },
          emblem: {
            type: "string",
            enum: ["sparkles", "voice", "rocket", "flame", "zap", "bot", "crown", "shield", "star", "news", "blog"],
            description: "أيقونة مرافقة للعلامة"
          },
          mode: {
            type: "string",
            enum: ["cover", "background"],
            description: "cover = بنر كامل بنصوص وشارة (لغلاف المقال أو الإعلان)، background = تدرج هادئ بدون نصوص (لخلفية صفحة القراءة)"
          },
          useForBlogId: {
            type: "string",
            description: "معرف مقال المدونة id أو slug إذا أردت تطبيق البانر كغلاف للمقال مباشرة وتحديثه تلقائياً"
          },
          useForNewsId: {
            type: "string",
            description: "معرف الإعلان newsId إذا أردت تطبيق البانر على الإعلان مباشرة وتحديثه تلقائياً"
          }
        },
        required: ["title"]
      }
    }
  },
  /* ── Canva connector (user agent, personal designs) ──────────────────── */
  {
    type: "function",
    function: {
      name: "canva_create_design",
      description: "أنشئ تصميماً جديداً في Canva للمستخدم (بوستر، منشور، عرض تقديمي…). يعيد رابط التعديل فوراً — استخدمه في ردّك النهائي.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "عنوان التصميم" },
          designType: { type: "string", description: "نوع التصميم مثل poster أو presentation أو social_media أو flyer أو logo (اتركه فارغاً مع width/height للمقاس المخصص)" },
          width: { type: "number", description: "العرض بالبكسل (مع height) لمقاس مخصص مثل 1080" },
          height: { type: "number", description: "الارتفاع بالبكسل مثل 1080" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_autofill_brand_template",
      description: "عبّئ قالب Canva (Brand Template) ببيانات فعلية: نصوص وصور. استخدم canva_get_brand_template_dataset أولاً لتعرف أسماء الحقول. يعيد رابط التصميم الجديد.",
      parameters: {
        type: "object",
        properties: {
          brandTemplateId: { type: "string", description: "معرف القالب من canva_list_brand_templates" },
          data: { type: "object", description: "خريطة اسم الحقل إلى النص (سلسلة) أو الصورة { assetId } — أسماء الحقول من dataset القالب" },
          title: { type: "string", description: "عنوان التصميم الناتج (اختياري)" },
        },
        required: ["brandTemplateId", "data"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_export_design",
      description: "صدّر تصميم Canva إلى ملف حقيقي (png/jpg/pdf/gif/mp4/webp/svg/pptx) وأعد روابط التحميل. صيغة png للصور، mp4 للفيديو، pdf للمستندات.",
      parameters: {
        type: "object",
        properties: {
          designId: { type: "string", description: "معرف التصميم" },
          format: { type: "string", description: "الصيغة: png (افتراضي) أو jpg أو pdf أو gif أو mp4 أو webp أو svg أو pptx" },
          width: { type: "number", description: "عرض الملف المصدّر بالبكسل (اختياري)" },
          height: { type: "number", description: "ارتفاع الملف المصدّر (اختياري)" },
          pages: { type: "array", items: { type: "number" }, description: "أرقام الصفحات المطلوبة (اختياري، للعروض والمستندات)" },
        },
        required: ["designId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_list_designs",
      description: "اعرض تصاميم المستخدم في Canva (بحث اختياري بالعنوان). مفيد لإيجاد معرف تصميم سابق لإعادة تصديره أو تعديله.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "بحث بالاسم (اختياري)" },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_get_design",
      description: "اجلب تفاصيل تصميم Canva بالمعرف (العنوان + روابط التعديل/المعاينة).",
      parameters: {
        type: "object",
        properties: { designId: { type: "string" } },
        required: ["designId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_list_brand_templates",
      description: "اعرض قوالب العلامة (Brand Templates) الجاهزة في حساب Canva — ابدأ بها إذا طلب المستخدم تصميماً من قوالب جاهزة.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "بحث بالاسم (اختياري)" } },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_get_brand_template_dataset",
      description: "اعرض حقول تعبئة قالب Canva (أسماء الحقول وأنواعها) قبل canva_autofill_brand_template حتى تعرف بالضبط ماذا تمرر في data.",
      parameters: {
        type: "object",
        properties: { brandTemplateId: { type: "string" } },
        required: ["brandTemplateId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "canva_upload_asset_from_url",
      description: "ارفع صورة (من رابط، مثل نتيجة generate_image) إلى أصول Canva ليستخدمها في حقول الصور عند التعبئة. يعيد assetId.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "رابط الصورة (يجب أن يكون عاماً ومتاحاً)" },
          name: { type: "string", description: "اسم الأصل (اختياري)" },
        },
        required: ["url"],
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

  /* ── Expanded admin skills: models / providers / lavalink / credits /
        bot config / guild moderation / docs beautify (>50 new tools) ────── */
  {
    type: "function",
    function: {
      name: "list_ai_providers",
      description: "اعرض مزودات الذكاء الاصطناعي المضافة (الاسم، الرابط، المفاتيح مُقنّعة، حالة التفعيل).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_ai_provider",
      description: "أضف مزود AI جديداً (بوابة متوافقة مع OpenAI). name و baseUrl مطلوبان.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string", description: "اسم المزود مثل OpenRouter" },
          baseUrl: { type: "string", description: "رابط الـ API مثل https://api.example.com/v1" },
        },
        required: ["name", "baseUrl"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_ai_provider",
      description: "حدّث مزود AI (اسم أو baseUrl أو تفعيل) بالمعرف id.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          baseUrl: { type: "string" },
          isActive: { type: "boolean" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_ai_provider",
      description: "احذف مزود AI بشرط ألا يرتبط به نماذج.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "set_provider_key",
      description: "احفظ مفتاح API حقيقي لمزود (يُخزّن مشفراً). label مثل default أو backup.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string", description: "معرف المزود" },
          label: { type: "string", description: "تسمية المفتاح مثل default" },
          key: { type: "string", description: "المفتاح الفعلي" },
        },
        required: ["id", "label", "key"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "test_ai_provider",
      description: "اختبر اتصال مزود AI حقيقياً وأعد زمن الاستجابة.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_ai_models",
      description: "اعرض نماذج المحادثة المضافة (الاسم، modelId، المزود، الدور، الحالة، الصحة).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_ai_model",
      description: "أضف نموذج محادثة جديداً. modelId و displayName مطلوبان. role: primary/fallback/secondary.",
      parameters: {
        type: "object",
        properties: {
          modelId: { type: "string", description: "معرف النموذج عند المزود مثل gpt-4o-mini" },
          displayName: { type: "string", description: "الاسم المعروض" },
          providerId: { type: "string", description: "معرف المزود (من list_ai_providers)" },
          role: { type: "string", enum: ["primary", "secondary", "fallback"] },
          priority: { type: "number" },
          emoji: { type: "string" },
          capabilities: { type: "array", items: { type: "string" } },
        },
        required: ["modelId", "displayName"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_ai_model",
      description: "حدّث نموذجاً بالمعرف id (الاسم، الدور، الأولوية، capabilities...).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          displayName: { type: "string" },
          modelId: { type: "string" },
          providerId: { type: "string" },
          role: { type: "string", enum: ["primary", "secondary", "fallback"] },
          priority: { type: "number" },
          capabilities: { type: "array", items: { type: "string" } },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_ai_model",
      description: "احذف نموذجاً (لا يُحذف النموذج الأساسي primary).",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "toggle_ai_model",
      description: "فعّل أو عطّل نموذجاً بالمعرف id.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "set_primary_model",
      description: "اجعل نموذجاً هو الأساسي (primary) — يتلقى الطلبات أولاً.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "test_ai_model",
      description: "اختبر نموذجاً حقيقياً (طلب مصغّر) وأعد نجاح الاختبار وزمن الاستجابة.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_image_models",
      description: "اعرض نماذج توليد الصور المستخدمة فعلياً في generate_image وترتيبها والأبعاد الافتراضية.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_image_model",
      description: "أضف نموذج توليد صور في مقدمة القائمة (يُجرّب أولاً عند التوليد).",
      parameters: {
        type: "object",
        properties: { modelId: { type: "string", description: "مثل grok-imagine-image أو flux-2-pro" } },
        required: ["modelId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_image_model",
      description: "احذف نموذج توليد صور من القائمة.",
      parameters: { type: "object", properties: { modelId: { type: "string" } }, required: ["modelId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "set_default_image_size",
      description: "اضبط الأبعاد الافتراضية لتوليد الصور مثل 1024x1024 أو 1536x1024.",
      parameters: {
        type: "object",
        properties: { size: { type: "string", description: "مثل 1024x1024" } },
        required: ["size"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_bot_config",
      description: "اقرأ إعدادات البوت العامة (مفاتيح/قيم محفوظة في قاعدة البيانات).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "set_bot_config",
      description: "حدّث إعدادات البوت العامة — مرّر خريطة مفتاح->قيمة. عدّل فقط ما طلبه المستخدم.",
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
      name: "get_op_costs",
      description: "اعرض تكاليف الاستهلاك لكل عملية (رسائل، أوامر، توليد صور...).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "update_op_cost",
      description: "حدّث تكلفة عملية استهلاك بمفتاحها (اقرأ get_op_costs أولاً لمعرفة المفاتيح).",
      parameters: {
        type: "object",
        properties: {
          key: { type: "string" },
          updates: { type: "object", description: "الحقول المراد تعديلها مثل cost أو credits" },
        },
        required: ["key", "updates"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_model_tiers",
      description: "اعرض طبقات النماذج (free/pro/max) ومعاملات استهلاك الرصيد.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "update_model_tier",
      description: "حدّث طبقة نموذج (tier مثل free أو pro أو max) بحقولها.",
      parameters: {
        type: "object",
        properties: {
          tier: { type: "string" },
          updates: { type: "object" },
        },
        required: ["tier", "updates"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_credit_code",
      description: "أنشئ كود رصيد يُستبدل من صفحة الشحن ليمنح رصيد استهلاك لسيرفر. يعيد الكود الفعلي.",
      parameters: {
        type: "object",
        properties: {
          creditAmount: { type: "number", description: "مقدار الرصيد الذي يمنحه الكود" },
          maxRedemptions: { type: "number", description: "أقصى عدد استخدامات (اتركه فارغاً = بلا حد)" },
          oncePerUser: { type: "boolean", description: "مرة واحدة لكل مستخدم" },
          oncePerGuild: { type: "boolean", description: "مرة واحدة لكل سيرفر" },
          expiresAt: { type: "string", description: "تاريخ انتهاء اختياري ISO" },
        },
        required: ["creditAmount"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_credit_codes",
      description: "اعرض أكواد الرصيد (المبلغ، الاستخدامات، الحالة).",
      parameters: { type: "object", properties: { limit: { type: "number" } }, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "revoke_credit_code",
      description: "ألغِ كود رصيد (ينتهي فوراً ولا يمكن استبداله).",
      parameters: { type: "object", properties: { code: { type: "string" } }, required: ["code"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_guild_balance",
      description: "اقرأ رصيد الاستهلاك الحالي لسيرفر (استخدم find_guild أولاً إذا أعطى المستخدم اسماً).",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "adjust_guild_credit",
      description: "أضف أو اخصم رصيداً من سيرفر (amount بالسالب للخصم) مع سبب يظهر في السجل.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          amount: { type: "number", description: "موجب للإضافة، سالب للخصم" },
          reason: { type: "string" },
        },
        required: ["guildId", "amount"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_recent_transactions",
      description: "اعرض آخر حركات رصيد سيرفر (شحن، استهلاك، استرداد...).",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, limit: { type: "number" } },
        required: ["guildId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_lavalink_nodes",
      description: "اعرض عُقد لافالينك (الموسيقى) المضافة مع حالتها.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "add_lavalink_node",
      description: "أضف عقدة لافالينك جديدة (name + host + password مطلوبة، port الافتراضي 2333).",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          host: { type: "string" },
          port: { type: "number" },
          password: { type: "string" },
          secure: { type: "boolean", description: "true إذا كانت العقدة تخدم HTTPS/WSS" },
        },
        required: ["name", "host", "password"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_lavalink_node",
      description: "حدّث عقدة لافالينك بالمعرف id (host/port/password/secure/isEnabled).",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          host: { type: "string" },
          port: { type: "number" },
          password: { type: "string" },
          secure: { type: "boolean" },
          isEnabled: { type: "boolean" },
        },
        required: ["id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_lavalink_node",
      description: "احذف عقدة لافالينك بالمعرف id.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "ping_lavalink_node",
      description: "اختبر عقدة لافالينك حقيقياً وأعد النجاح وزمن الاستجابة والإصدار.",
      parameters: { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
    },
  },
  {
    type: "function",
    function: {
      name: "reload_lavalink_nodes",
      description: "أعد تحميل عُقد لافالينك على البوت الحي بعد أي تعديل.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_roles",
      description: "اعرض أدوار سيرفر (الاسم، اللون، الموقع، صلاحيات).",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "create_guild_role",
      description: "أنشئ رولاً في سيرفر (اسم + لون hex مثل #5865F2).",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          name: { type: "string" },
          color: { type: "string", description: "لون hex مثل #FF5733" },
          mentionable: { type: "boolean" },
        },
        required: ["guildId", "name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_guild_role",
      description: "احذف رولاً بالمعرف roleId من سيرفر.",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, roleId: { type: "string" } },
        required: ["guildId", "roleId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_channels",
      description: "اعرض قنوات سيرفر (نصية/صوتية/منتديات) مع معرفاتها.",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "create_guild_channel",
      description: "أنشئ قناة في سيرفر. type: text أو voice أو forum (افتراضي text).",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          name: { type: "string" },
          type: { type: "string", enum: ["text", "voice", "forum"] },
          topic: { type: "string", description: "وصف القناة (للنصية)" },
        },
        required: ["guildId", "name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_guild_channel",
      description: "احذف قناة بالمعرف channelId.",
      parameters: {
        type: "object",
        properties: { channelId: { type: "string" } },
        required: ["channelId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "send_guild_message",
      description: "أرسل رسالة من البوت إلى قناة بالمعرف channelId (استخدم list_guild_channels أولاً).",
      parameters: {
        type: "object",
        properties: {
          channelId: { type: "string" },
          content: { type: "string", description: "نص الرسالة" },
        },
        required: ["channelId", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "ban_guild_member",
      description: "احظر عضواً من سيرفر (بالمعرف) مع سبب اختياري.",
      parameters: {
        type: "object",
        properties: {
          guildId: { type: "string" },
          userId: { type: "string" },
          reason: { type: "string" },
          deleteMessageDays: { type: "number", description: "أيام حذف رسائله 0-7" },
        },
        required: ["guildId", "userId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "unban_guild_member",
      description: "ارفع الحظر عن مستخدم في سيرفر.",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, userId: { type: "string" } },
        required: ["guildId", "userId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_bans",
      description: "اعرض قائمة المحظورين في سيرفر.",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "kick_guild_member",
      description: "اطرد عضواً من سيرفر (يمكنه العودة بدعوة).",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, userId: { type: "string" }, reason: { type: "string" } },
        required: ["guildId", "userId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_member_nickname",
      description: "اضبط كنية عضو في سيرفر (nick فارغاً لإزالتها).",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, userId: { type: "string" }, nick: { type: "string" } },
        required: ["guildId", "userId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_member_role",
      description: "أضف رولاً لعضو في سيرفر.",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, userId: { type: "string" }, roleId: { type: "string" } },
        required: ["guildId", "userId", "roleId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remove_member_role",
      description: "أزل رولاً من عضو في سيرفر.",
      parameters: {
        type: "object",
        properties: { guildId: { type: "string" }, userId: { type: "string" }, roleId: { type: "string" } },
        required: ["guildId", "userId", "roleId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_emojis",
      description: "اعرض إيموجيات سيرفر المخصصة.",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "list_guild_invites",
      description: "اعرض روابط الدعوة النشطة في سيرفر.",
      parameters: { type: "object", properties: { guildId: { type: "string" } }, required: ["guildId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_doc_article",
      description: "اقرأ محتوى مستند كاملاً بالـ slug قبل تعديله.",
      parameters: { type: "object", properties: { slug: { type: "string" } }, required: ["slug"] },
    },
  },
  {
    type: "function",
    function: {
      name: "append_doc_section",
      description: "أضف قسماً جديداً لمستند موجود (عنوان + فقرات/نقاط) دون المساس بالباقي.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          heading: { type: "string", description: "عنوان القسم" },
          body: { type: "string", description: "الفقرات، كل سطر فقرة أو نقطة تبدأ بـ -" },
        },
        required: ["slug", "heading", "body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_stats",
      description: "أضف بلوك إحصائيات لمستند (أرقام كبيرة + تسميات) — يعرض كبطاقات أنيقة.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          stats: {
            type: "array",
            description: "مثل [{value: \"12K+\", label: \"عضو نشط\"}]",
            items: {
              type: "object",
              properties: { value: { type: "string" }, label: { type: "string" } },
              required: ["value", "label"],
            },
          },
        },
        required: ["slug", "stats"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_select",
      description: "أضف بلوك سيلكتات/أسئلة شائعة قابلة للطي لمستند.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          items: {
            type: "array",
            description: "أسئلة وأجوبة",
            items: {
              type: "object",
              properties: { title: { type: "string" }, body: { type: "string" } },
              required: ["title", "body"],
            },
          },
        },
        required: ["slug", "items"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_callout",
      description: "أضف تنبيهاً ملوّناً لمستند. type: info/warn/success/danger.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          type: { type: "string", enum: ["info", "warn", "success", "danger"] },
          text: { type: "string" },
        },
        required: ["slug", "type", "text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_cards",
      description: "أضف بلوك كروت ميزات لمستند (عنوان + وصف لكل كارت).",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          cards: {
            type: "array",
            items: {
              type: "object",
              properties: { title: { type: "string" }, desc: { type: "string" } },
              required: ["title", "desc"],
            },
          },
        },
        required: ["slug", "cards"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_steps",
      description: "أضف بلوك خطوات مرقّمة لمستند (دليل تنفيذ).",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          steps: { type: "array", items: { type: "string" } },
        },
        required: ["slug", "steps"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_image",
      description: "أضف صورة داخل محتوى مستند مع وصف (من نتيجة generate_image أو رفع المدير).",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          url: { type: "string" },
          caption: { type: "string", description: "وصف الصورة (اختياري)" },
        },
        required: ["slug", "url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_doc_font_size",
      description: "اضبط حجم خط مستند: sm (صغير) أو md (عادي) أو lg (كبير) أو xl (أكبر).",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          size: { type: "string", enum: ["sm", "md", "lg", "xl"] },
        },
        required: ["slug", "size"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_chart",
      description: "أضف رسماً بيانياً حقيقياً (SVG) داخل مستند docs. type: bar/line/area/pie/donut/progress.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          type: { type: "string", enum: ["bar", "line", "area", "pie", "donut", "progress"] },
          title: { type: "string", description: "عنوان الرسم (اختياري)" },
          data: {
            type: "array",
            description: "نقاط البيانات مثل [{label: \"يناير\", value: 42}]",
            items: {
              type: "object",
              properties: { label: { type: "string" }, value: { type: "number" } },
              required: ["label", "value"],
            },
          },
        },
        required: ["slug", "type", "data"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "add_doc_svg",
      description: "أضف رسماً متجهياً SVG من تصميمك داخل مستند docs (إنفوجرافيك، شكل توضيحي، زخرفة). كود SVG كامل نظيف: viewBox إلزامي، بلا أسطر فارغة، بلا <script>.",
      parameters: {
        type: "object",
        properties: {
          slug: { type: "string" },
          svg: { type: "string", description: "كود SVG الكامل يبدأ بـ <svg وينتهي بـ </svg>" },
          caption: { type: "string", description: "وصف تحت الرسم (اختياري)" },
        },
        required: ["slug", "svg"],
      },
    },
  },
  // ── News / Announcements ──
  {
    type: "function",
    function: {
      name: "list_news",
      description: "اعرض جميع إعلانات المنصة (نشطة ومعطّلة ومنتهية الصلاحية). يعيد: newsId, title, active, deliveryMode, viewCount, createdAt, expiresAt.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "create_news",
      description: "أنشئ إعلاناً جديداً على المنصة وفق قالب Newsroom v2 الرسمي. يظهر للمستخدمين كموديال لمرة واحدة عند دخولهم، ويُحفظ في لوحة الإشعارات دائماً ببطاقة غلاف متدرجة (mesh gradient بنمط shadergradient مع grain). الإعلان بلا imageUrl يحصل تلقائياً على غلاف شفقي من ألوان قالب gradientPreset المختار بدون أي أيقونات زجاجية — عرض بسيط ورسمي. الالتزام بالقوالب الرسمية: عنوان قوي قصير، badge واحدة من (جديد | تحديث | إعلان رسمي | عاجل)، وصف مباشر، ومميزات كسطور نصية قصيرة بدون أيقونات.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "عنوان الإعلان (مطلوب) — رسمي قصير وقوي بسطر واحد بأسلوب نشرة أخبار" },
          description: { type: "string", description: "محتوى الإعلان (مطلوب) — بسيط ومباشر، يدعم markdown" },
          gradientPreset: { type: "string", enum: ["newsroom", "ember", "moss", "ocean", "citrus", "midnight"], description: "قالب خلفية الغلاف: newsroom = الرسمي الافتراضي (وردي/بنفسجي/سماوي)، ember = برتقالي/بنفسجي للإطلاقات والطاقة، moss = أخضر داكن/بنفسجي/برتقالي للميزات والنمو، ocean = أزرق/بنفسجي للتحسينات والموثوقية، citrus = ذهبي/أحمر للعروض والعاجل، midnight = نيلي/وردي للإعلانات الرسمية الفخمة. اتركه فارغاً للقالب الرسمي" },
          imageUrl: { type: "string", description: "لا تملأه إلا إذا أعطى المدير صورة صريحة — بدون صورة يُطبق الغلاف الشفقي تلقائياً حسب gradientPreset" },
          badge: { type: "string", description: "شارة من القوالب الرسمية فقط: جديد | تحديث | إعلان رسمي | عاجل" },
          deliveryMode: { type: "string", enum: ["popup_modal", "notification_only"], description: "popup_modal = يظهر كموديال أول مرة + يُحفظ في الجرس؛ notification_only = في الجرس فقط" },
          active: { type: "boolean", description: "هل الإعلان نشط (افتراضي: true)" },
          expiresAt: { type: "string", description: "تاريخ انتهاء الإعلان ISO 8601 (اختياري)" },
          ctaLabel: { type: "string", description: "نص زر الإجراء (اختياري)" },
          ctaUrl: { type: "string", description: "رابط زر الإجراء (اختياري)" },
        },
        required: ["title", "description"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_news",
      description: "عدّل إعلاناً موجوداً بمعرّفه newsId (احصل على المعرف من list_news) وفق قالب Newsroom v2 الرسمي — عنوان رسمي قصير، badge من (جديد | تحديث | إعلان رسمي | عاجل)، وبدون imageUrl إلا إذا أعطى المدير صورة صريحة. عدّل الحقول المطلوبة فقط.",
      parameters: {
        type: "object",
        properties: {
          newsId: { type: "string", description: "معرف الإعلان (من list_news)" },
          title: { type: "string", description: "عنوان رسمي قصير بقوة نشرة أخبار" },
          description: { type: "string", description: "محتوى الإعلان — بسيط ومباشر" },
          gradientPreset: { type: "string", enum: ["newsroom", "ember", "moss", "ocean", "citrus", "midnight"], description: "قالب خلفية الغلاف (نفس قائمة create_news)" },
          imageUrl: { type: "string", description: "لا تغيّره إلا إذا أعطى المدير صورة صريحة — الغلاف الشفقي يُطبق بدون صورة" },
          badge: { type: "string", description: "شارة من القوالب الرسمية فقط: جديد | تحديث | إعلان رسمي | عاجل" },
          deliveryMode: { type: "string", enum: ["popup_modal", "notification_only"] },
          active: { type: "boolean", description: "true لنشر الإعلان، false لإيقافه" },
          expiresAt: { type: "string", description: "تاريخ انتهاء ISO 8601 أو null لإزالة الانتهاء" },
          ctaLabel: { type: "string" },
          ctaUrl: { type: "string" },
        },
        required: ["newsId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_news",
      description: "احذف إعلاناً نهائياً بمعرّفه newsId.",
      parameters: { type: "object", properties: { newsId: { type: "string" } }, required: ["newsId"] },
    },
  },
  {
    type: "function",
    function: {
      name: "get_news_analytics",
      description: "اعرض إحصائيات مشاهدات إعلان معين: عدد المشاهدات، المشاهدون الفريدون، آخر 100 مشاهدة.",
      parameters: { type: "object", properties: { newsId: { type: "string" } }, required: ["newsId"] },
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
  | { type: "reasoning_delta"; delta: string }
  | { type: "reasoning_done"; durationMs?: number }
  | { type: "reply_delta"; delta: string }
  | { type: "step_started"; index: number; fn: string; text: string; prompt?: string }
  | { type: "step_done"; index: number; status: "done" | "error"; text?: string; error?: string }
  | { type: "change"; change: AdminAgentChange }
  | { type: "editor_open"; key: string; kind: "doc" | "blog"; title: string; action: "add" | "update"; before?: string; source: string }
  | { type: "editor_delta"; key: string; delta: string }
  | { type: "editor_close"; key: string; finalLength: number }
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
    | "candidates"
    | "model"
    | "provider"
    | "lavalink"
    | "botConfig"
    | "opCost"
    | "creditCode"
    | "balance"
    | "channel"
    | "role"
    | "moderation";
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
  /** Full written content snapshot for doc/blog changes (live-editor review). */
  content?: string;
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
  modelId: "معرف النموذج",
  displayName: "الاسم المعروض",
  providerId: "المزود",
  role: "الدور",
  priority: "الأولوية",
  baseUrl: "الرابط",
  host: "المستضيف",
  port: "المنفذ",
  secure: "اتصال آمن",
  password: "كلمة المرور",
  isEnabled: "مُفعّل",
  creditAmount: "مقدار الرصيد",
  maxRedemptions: "أقصى استخدامات",
  oncePerUser: "مرة لكل مستخدم",
  oncePerGuild: "مرة لكل سيرفر",
  fontSize: "حجم الخط",
  color: "اللون",
  topic: "الوصف",
  nick: "الكنية",
  emoji: "الإيموجي",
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
const HIDDEN_CHANGE_KEYS = new Set(["id", "slug", "updatedAt", "updatedAtIso", "sortOrder", "position", "order", "password", "key", "apiKey"]);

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
    case "list_plans": return "Fiches plans et tarifs ouvertes en lecture";
    case "update_plan": return `Plan « ${t(args?.code)} » modifié et enregistré`;
    case "list_topup_packages": return "Liste des packs de recharge ouverte en lecture";
    case "upsert_topup_package": return `Pack de recharge « ${t(args?.pkg?.title ?? args?.title ?? "nouveau")} » enregistré`;
    case "delete_topup_package": return `Pack de recharge « ${t(args?.id)} » supprimé`;
    case "list_discount_codes": return "Liste des codes promo ouverte en lecture";
    case "upsert_discount_code": return `Code promo « ${t(args?.codeData?.code ?? args?.code)} » enregistré`;
    case "delete_discount_code": return `Code promo « ${t(args?.code)} » supprimé`;
    case "get_billing_config": return "Réglages de facturation ouverts en lecture";
    case "update_billing_config": return "Réglages de facturation mis à jour";
    case "list_blog_posts": return "Articles du blog ouverts en lecture";
    case "get_blog_post": return `Article « ${t(args?.id)} » ouvert en lecture complète`;
    case "add_blog_post": return `Article « ${t(args?.title)} » créé et publié dans /blog`;
    case "update_blog_post": return `Article « ${t(args?.title ?? args?.id)} » modifié`;
    case "delete_blog_post": return `Article « ${t(args?.title ?? args?.id)} » supprimé de /blog`;
    case "add_blog_stats": return "Bloc statistiques ajouté à l'article";
    case "add_blog_callout": return "Encadré coloré ajouté à l'article";
    case "add_blog_cards": return "Cartes de fonctionnalités ajoutées à l'article";
    case "add_blog_steps": return "Étapes numérotées ajoutées à l'article";
    case "add_blog_image": return "Image insérée dans l'article";
    case "add_blog_chart": return `Graphique (${t(args?.type ?? "bar")}) ajouté à l'article`;
    case "add_blog_svg": return "Dessin SVG conçu par l'agent ajouté à l'article";
    case "list_doc_articles": return "Documentation ouverte en lecture";
    case "add_doc_article": return `Document « ${t(args?.title)} » créé et publié dans /docs`;
    case "update_doc_article": return `Document « ${t(args?.title ?? args?.slug)} » modifié`;
    case "delete_doc_article": return `Document « ${t(args?.title ?? args?.slug)} » supprimé de /docs`;
    case "generate_image": return `Image générée (${t(args?.size ?? "1024x1024")}) et fichier ouvert`;
    case "canva_create_design": return args?.designType ? `Design Canva créé (${t(args.designType)}) dans le compte de l'utilisateur` : "Nouveau design Canva créé";
    case "canva_autofill_brand_template": return `Modèle Canva rempli avec les données et nouveau design créé`;
    case "canva_export_design": return `Design exporté (${t(args?.format ?? "png")}) et lien de téléchargement prêt`;
    case "canva_list_designs": return "Designs Canva ouverts en lecture";
    case "canva_get_design": return `Design Canva « ${t(args?.designId)} » ouvert en lecture`;
    case "canva_list_brand_templates": return "Modèles Canva prêts à l'emploi ouverts en lecture";
    case "canva_get_brand_template_dataset": return "Champs du modèle Canva lus";
    case "canva_upload_asset_from_url": return "Image importée dans les ressources Canva";
    case "list_users": return "Liste des utilisateurs ouverte en lecture";
    case "list_bot_guilds": return args?.search
      ? `Recherche de serveurs du bot sur « ${t(args.search)} »`
      : "Liste des serveurs du bot ouverte en lecture";
    case "find_guild": return `Recherche du serveur « ${t(args?.query)} »`;
    case "get_guild_info": return `Fiche du serveur « ${t(args?.guildId)} » ouverte en lecture`;
    case "find_guild_member": return `Recherche du membre « ${t(args?.query)} » sur le serveur`;
    case "list_guild_members": return "Liste des membres du serveur ouverte en lecture";
    case "create_subscription_code": return `Code d'abonnement ${args?.plan === "max" ? "Max" : "Pro"} ${args?.duration === "year" ? "annuel" : "mensuel"} créé et enregistré`;
    case "activate_guild_subscription": return `Abonnement ${args?.plan === "max" ? "Max" : "Pro"} activé pour le serveur et réglages enregistrés`;
    case "cancel_guild_subscription": return "Abonnement du serveur annulé et retour au plan gratuit";
    case "list_subscriptions": return "Liste des abonnements actifs ouverte en lecture";
    case "add_admin_panel_user": return `Administrateur « ${t(args?.discordId)} » ajouté au panneau d'administration`;
    case "remove_admin_panel_user": return `Administrateur « ${t(args?.discordId)} » retiré du panneau d'administration`;
    case "list_admin_users": return "Liste des administrateurs du panneau ouverte";
    case "send_dm_to_user": return `Message privé envoyé à « ${t(args?.userId)} »`;
    case "send_dm_to_guild_owner": return `Message privé envoyé au propriétaire du serveur « ${t(args?.guildId)} »`;
    case "get_site_stats": return "Statistiques en direct de la plateforme collectées";
    case "get_system_health": return "Santé du système et des bases de données vérifiée";
    case "list_subscription_codes": return "Liste des codes d'abonnement ouverte en lecture";
    case "delete_subscription_code": return `Code d'abonnement « ${t(args?.code)} » annulé`;
    case "list_audit_logs": return "Journal des opérations système ouvert en lecture";
    case "get_platform_user": return `Recherche de l'utilisateur « ${t(args?.query)} » dans le panneau`;
    case "list_support_tickets": return "Liste des tickets d'assistance ouverte en lecture";
    /* ── Compétences étendues ── */
    case "list_ai_providers": return "Liste des fournisseurs d'IA ouverte en lecture";
    case "add_ai_provider": return `Fournisseur IA « ${t(args?.name)} » créé et enregistré`;
    case "update_ai_provider": return "Fournisseur IA modifié et changements enregistrés";
    case "delete_ai_provider": return "Fournisseur IA supprimé";
    case "set_provider_key": return `Clé API du fournisseur (${t(args?.label ?? "default")}) enregistrée chiffrée`;
    case "test_ai_provider": return "Connexion du fournisseur testée réellement";
    case "list_ai_models": return "Liste des modèles de conversation ouverte en lecture";
    case "add_ai_model": return `Modèle « ${t(args?.displayName ?? args?.modelId)} » ajouté et enregistré`;
    case "update_ai_model": return "Modèle modifié et changements enregistrés";
    case "delete_ai_model": return "Modèle supprimé";
    case "toggle_ai_model": return "État d'activation du modèle mis à jour";
    case "set_primary_model": return "Modèle principal désigné";
    case "test_ai_model": return "Modèle testé réellement et temps de réponse mesuré";
    case "list_image_models": return "Liste des modèles d'image ouverte en lecture";
    case "add_image_model": return `Modèle d'images « ${t(args?.modelId)} » ajouté en tête de liste`;
    case "delete_image_model": return "Modèle d'images retiré de la liste";
    case "set_default_image_size": return `Dimensions par défaut réglées (${t(args?.size ?? "1024x1024")})`;
    case "get_bot_config": return "Réglages généraux du bot ouverts en lecture";
    case "set_bot_config": return "Réglages du bot mis à jour et enregistrés";
    case "get_op_costs": return "Coûts d'exploitation ouverts en lecture";
    case "update_op_cost": return `Coût « ${t(args?.key)} » modifié et enregistré`;
    case "list_model_tiers": return "Paliers de modèles ouverts en lecture";
    case "update_model_tier": return `Palier « ${t(args?.tier)} » modifié et enregistré`;
    case "create_credit_code": return "Nouveau code de crédit créé et enregistré";
    case "list_credit_codes": return "Liste des codes de crédit ouverte en lecture";
    case "revoke_credit_code": return `Code de crédit « ${t(args?.code)} » annulé`;
    case "get_guild_balance": return `Fiche du solde du serveur ouverte en lecture`;
    case "adjust_guild_credit": return "Solde du serveur mis à jour et mouvement enregistré";
    case "list_recent_transactions": return "Journal des mouvements de solde ouvert en lecture";
    case "list_lavalink_nodes": return "Liste des nœuds Lavalink ouverte en lecture";
    case "add_lavalink_node": return `Nœud Lavalink « ${t(args?.name)} » ajouté et enregistré`;
    case "update_lavalink_node": return "Nœud Lavalink modifié et changements enregistrés";
    case "delete_lavalink_node": return "Nœud Lavalink supprimé";
    case "ping_lavalink_node": return "Nœud testé réellement et latence mesurée";
    case "reload_lavalink_nodes": return "Nœuds rechargés sur le bot en direct";
    case "list_guild_roles": return "Liste des rôles du serveur ouverte en lecture";
    case "create_guild_role": return `Rôle « ${t(args?.name)} » créé sur le serveur`;
    case "delete_guild_role": return "Rôle supprimé du serveur";
    case "list_guild_channels": return "Liste des salons du serveur ouverte en lecture";
    case "create_guild_channel": return `Salon « ${t(args?.name)} » créé sur le serveur`;
    case "delete_guild_channel": return "Salon supprimé";
    case "send_guild_message": return "Message envoyé dans le salon";
    case "ban_guild_member": return "Membre banni du serveur";
    case "unban_guild_member": return "Ban de l'utilisateur levé";
    case "list_guild_bans": return "Liste des utilisateurs bannis ouverte en lecture";
    case "kick_guild_member": return "Membre expulsé du serveur";
    case "set_member_nickname": return "Surnom du membre configuré";
    case "add_member_role": return "Rôle ajouté au membre";
    case "remove_member_role": return "Rôle retiré du membre";
    case "list_guild_emojis": return "Liste des émojis du serveur ouverte en lecture";
    case "list_guild_invites": return "Liens d'invitation ouverts en lecture";
    case "get_doc_article": return "Document ouvert en lecture complète";
    case "append_doc_section": return `Section « ${t(args?.heading)} » ajoutée au document`;
    case "add_doc_stats": return "Bloc statistiques ajouté au document";
    case "add_doc_chart": return `Graphique (${t(args?.type ?? "bar")}) ajouté au document`;
    case "add_doc_svg": return "Dessin SVG conçu par l'agent ajouté au document";
    case "add_doc_select": return "Bloc de sélections ajouté au document";
    case "add_doc_callout": return "Encadré coloré ajouté au document";
    case "add_doc_cards": return "Cartes de fonctionnalités ajoutées au document";
    case "add_doc_steps": return "Étapes numérotées ajoutées au document";
    case "add_doc_image": return "Image insérée dans le document";
    case "set_doc_font_size": return `Taille de police du document réglée (${t(args?.size ?? "md")})`;
    // ── Actualités ──
    case "list_news": return "Liste des annonces de la plateforme ouverte en lecture";
    case "create_news": return `Annonce « ${t(args?.title)} » créée et publiée`;
    case "update_news": return "Annonce modifiée et changements enregistrés";
    case "delete_news": return "Annonce supprimée définitivement";
    case "get_news_analytics": return `Statistiques de l'annonce ouvertes en lecture`;
    default: return `Exécution de ${fn.replace(/_/g, " ")}`;
  }
}

/**
 * Present-tense variant of a describeStep sentence, shown live while the
 * tool is still executing ("أفتح ملف الخطط…" بدل "تم فتح ملف الخطط…").
 */
function toRunningText(fn: string, args: any, doneText: string): string {
  const running = doneText
    .replace(/^Fiches (.+) ouvertes/, "Ouverture de $1")
    .replace(/^(.+?) ouverts? en lecture$/, "Ouverture de $1 en lecture")
    .replace(/^(.+?) ouverte en lecture$/, "Ouverture de $1 en lecture")
    .replace(/^(.+?) modifiée? et enregistrée?$/, "Modification de $1 en cours")
    .replace(/^(.+?) modifiés?$/, "Modification de $1 en cours")
    .replace(/^(.+?) enregistré$/, "Enregistrement de $1 en cours")
    .replace(/^(.+?) supprimés?$/, "Suppression de $1 en cours")
    .replace(/^(.+?) annulés?$/, "Annulation de $1 en cours")
    .replace(/^(.+?) créée? et publiée?$/, "Création de $1 en cours")
    .replace(/^(.+?) créés?$/, "Création de $1 en cours")
    .replace(/^Image générée/, "Génération de l'image")
    .replace(/^Design Canva créé/, "Création du design Canva")
    .replace(/^Design exporté/, "Export du design en cours")
    .replace(/^(.+?) collectées$/, "Collecte de $1 en cours")
    .replace(/^(.+?) vérifiée$/, "Vérification de $1 en cours")
    .replace(/^Recherche (.+)$/, "Recherche $1 en cours")
    .replace(/^Message privé envoyé/, "Envoi du message privé en cours")
    .replace(/^Message envoyé/, "Envoi du message en cours")
    .replace(/^(.+?) ajoutée?$/, "Ajout de $1 en cours")
    .replace(/^(.+?) ajoutés?$/, "Ajout de $1 en cours")
    .replace(/^(.+?) mis à jour$/, "Mise à jour de $1 en cours")
    .replace(/^(.+?) rechargés$/, "Rechargement de $1 en cours")
    .replace(/^(.+?) importée?$/, "Import de $1 en cours")
    .replace(/^(.+?) testée?$/, "Test de $1 en cours")
    .replace(/^(.+?) expulsé$/, "Expulsion de $1 en cours")
    .replace(/^(.+?) banni$/, "Bannissement de $1 en cours")
    .replace(/^(.+?) activé$/, "Activation de $1 en cours")
    .replace(/^(.+?) envoyée?$/, "Envoi de $1 en cours")
    .replace(/^Exécution de /, "Exécution en cours : ");
  return running === doneText ? `En cours : ${fn.replace(/_/g, " ")}` : running;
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
  // Flux models first — they are the ones actually served by the configured
  // ktai gateway (GET /models); the older names stay as fallbacks for other
  // gateways but would burn the 3-attempt budget if tried first.
  "black-forest-labs/flux-2-pro",
  "black-forest-labs/flux-1.1-pro",
  "black-forest-labs/flux-2-dev",
  "gpt-image-1.5",
  "grok-imagine-image-quality",
];

/* Configurable image-model list + default size (managed by the agent's
   list/add/delete_image_model + set_default_image_size tools). Persisted in
   Postgres so it survives restarts and REALLY drives generate_image. */
const IMAGE_MODELS_NS = "agent_image_models";

async function loadImageModelConfig(): Promise<{ models: string[]; defaultSize: string | null }> {
  try {
    const doc = await pgJsonDocuments.getOrDefault<{ models?: string[]; defaultSize?: string }>(
      IMAGE_MODELS_NS,
      "config",
      {},
    );
    const stored = Array.isArray(doc.models) ? doc.models.filter((m) => typeof m === "string" && m.trim()) : [];
    const models = stored.length > 0 ? [...stored, ...IMAGE_MODEL_CANDIDATES.filter((m) => !stored.includes(m))] : [...IMAGE_MODEL_CANDIDATES];
    return { models, defaultSize: typeof doc.defaultSize === "string" ? doc.defaultSize : null };
  } catch {
    return { models: [...IMAGE_MODEL_CANDIDATES], defaultSize: null };
  }
}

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
      const fileName = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.png`;
      const key = `generated-images/${fileName}`;
      const isS3Configured = !!(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);
      if (isS3Configured) {
        try {
          const { getObjectStorage } = await import("../lib/object-storage.js");
          const storage = getObjectStorage();
          await storage.put(key, Buffer.from(item.b64_json, "base64"), "image/png");
          // Durable canonical URL (never persist expiring presigned links).
          // Fresh signatures are generated at display time (image-url-resolver).
          const { canonicalObjectUrl } = await import("../lib/image-url-resolver.js");
          return { imageUrl: canonicalObjectUrl(key) };
        } catch (err: any) {
          console.warn("[callImageModel] R2 upload failed, falling back to local:", err?.message);
        }
      }
      fs.mkdirSync(GENERATED_IMAGES_DIR, { recursive: true });
      fs.writeFileSync(path.join(GENERATED_IMAGES_DIR, fileName), Buffer.from(item.b64_json, "base64"));
      return { imageUrl: `/api/generated-images/${fileName}` };
    }
    throw new Error("no image in provider response");
  } finally {
    clearTimeout(timeoutId);
  }
}

async function generateImage(args: any): Promise<{ imageUrl: string; model: string; size: string; note?: string }> {
  const prompt = String(args?.prompt ?? "").trim();
  if (!prompt) throw new Error("generate_image: prompt is required");
  const cfg = await loadImageModelConfig();
  const size = /^(\d+)x(\d+)$/.test(String(args?.size ?? ""))
    ? String(args.size)
    : cfg.defaultSize && /^\d+x\d+$/.test(cfg.defaultSize)
      ? cfg.defaultSize
      : "1024x1024";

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
    for (const model of cfg.models) {
      if (attempts >= 3) break outer;
      attempts++;
      try {
        const { imageUrl } = await callImageModel(gw.apiUrl, gw.apiKey, model, prompt, size);
        // The imageUrl is a RELATIVE path on this origin — tell the model not
        // to invent a domain around it (observed live: it wrote "diox.ai/…"
        // out of thin air). The client renders the actual image from the
        // change card; the reply text must reference the path as-is.
        return {
          imageUrl,
          model,
          size,
          note: "imageUrl est un chemin RELATIF sur ce même site — n'invente pas de domaine ; écris le lien exactement tel qu'il est dans imageUrl, l'image s'affichera automatiquement dans la conversation.",
        };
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

/* ── Discord guild-moderation helpers (bot identity) ──────────────────── */
async function discordGet(pathname: string, failMsg: string): Promise<any> {
  const res = await fetch(`${DISCORD_API}${pathname}`, { headers: botHeaders() });
  if (!res.ok) throw new Error(`${failMsg} (HTTP ${res.status})`);
  return res.json();
}

async function discordSend(pathname: string, method: string, body: unknown, failMsg: string): Promise<any> {
  const res = await fetch(`${DISCORD_API}${pathname}`, {
    method,
    headers: botHeaders(),
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    let extra = "";
    try {
      const j = JSON.parse(errText);
      extra = j?.message ? ` — ${j.message}` : "";
    } catch {}
    throw new Error(`${failMsg} (HTTP ${res.status})${extra}`);
  }
  const ct = res.headers.get("content-type") ?? "";
  return ct.includes("application/json") ? res.json() : { ok: true };
}

function parseHexColor(input: unknown): number | undefined {
  const s = String(input ?? "").trim();
  if (!/^#?[0-9a-fA-F]{6}$/.test(s)) return undefined;
  return parseInt(s.replace("#", ""), 16);
}

const CHANNEL_TYPE_MAP: Record<string, number> = { text: 0, voice: 2, forum: 15 };

function maskSecret(v: string): string {
  if (v.length <= 6) return "•••";
  return `${v.slice(0, 3)}•••${v.slice(-2)}`;
}

async function runTool(fnName: string, args: any, ctx?: { discordId?: string }): Promise<unknown> {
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
    case "get_blog_post": {
      const key = String(args?.id ?? "").trim();
      const post = await siteContentService.getBlogPost(key);
      if (!post) {
        const posts = await siteContentService.listBlogPosts();
        return { found: false, message: "لم أجد مقالاً بهذا المعرف — اعرض المقالات بـ list_blog_posts", available: posts.map((p) => ({ id: p.id, slug: p.slug, title: p.title })) };
      }
      return post;
    }
    case "add_blog_post":
      return siteContentService.addBlogPost(args);
    case "update_blog_post":
      return siteContentService.updateBlogPost(String(args.id), args);
    case "delete_blog_post":
      return siteContentService.deleteBlogPost(String(args.id));
    case "add_blog_stats":
    case "add_blog_callout":
    case "add_blog_cards":
    case "add_blog_steps":
    case "add_blog_image":
    case "add_blog_chart":
    case "add_blog_svg": {
      const key = String(args?.id ?? "").trim();
      const post = await siteContentService.getBlogPost(key);
      if (!post) throw new Error("لم أجد المقال — اعرض المقالات بـ list_blog_posts");
      const block = buildRichBlock(fnName.replace("add_blog_", ""), args);
      const base = String(post.content ?? "").replace(/\s+$/, "");
      const updated = await siteContentService.updateBlogPost(post.id, { content: base ? `${base}\n\n${block}` : block });
      return { added: true, blockKind: fnName.replace("add_blog_", ""), post: updated };
    }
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
    case "generate_gradient_banner": {
      const banner = await generateGradientBannerSvg(args);
      let updatedBlog: any = null;
      let updatedNews: any = null;

      if (args.useForBlogId) {
        const field = args.mode === "background" ? { background: banner.imageUrl } : { image: banner.imageUrl };
        updatedBlog = await siteContentService.updateBlogPost(String(args.useForBlogId), field).catch(() => null);
      }

      if (args.useForNewsId) {
        updatedNews = await mongoNewsRepo.update(String(args.useForNewsId), { imageUrl: banner.imageUrl }).catch(() => null);
      }

      return {
        success: true,
        imageUrl: banner.imageUrl,
        appliedToBlog: Boolean(updatedBlog),
        appliedToNews: Boolean(updatedNews),
      };
    }
    /* ── Canva connector — personal designs for the requesting user ── */
    case "canva_create_design":
      return canvaCreateDesign(requireAgentDiscordId(ctx), {
        title: args?.title ? String(args.title) : undefined,
        designType: args?.designType ? String(args.designType) : undefined,
        width: args?.width ? Number(args.width) : undefined,
        height: args?.height ? Number(args.height) : undefined,
      });
    case "canva_get_design":
      return canvaGetDesign(requireAgentDiscordId(ctx), String(args?.designId ?? ""));
    case "canva_list_designs":
      return canvaListDesigns(requireAgentDiscordId(ctx), {
        query: args?.query ? String(args.query) : undefined,
      });
    case "canva_list_brand_templates":
      return canvaListBrandTemplates(requireAgentDiscordId(ctx), {
        query: args?.query ? String(args.query) : undefined,
      });
    case "canva_get_brand_template_dataset":
      return canvaGetBrandTemplateDataset(requireAgentDiscordId(ctx), String(args?.brandTemplateId ?? ""));
    case "canva_autofill_brand_template":
      return canvaAutofill(requireAgentDiscordId(ctx), {
        brandTemplateId: String(args?.brandTemplateId ?? ""),
        data: (args?.data && typeof args.data === "object") ? args.data : {},
        title: args?.title ? String(args.title) : undefined,
      });
    case "canva_upload_asset_from_url":
      return canvaUploadAssetFromUrl(requireAgentDiscordId(ctx), {
        url: String(args?.url ?? ""),
        name: args?.name ? String(args.name) : undefined,
      });
    case "canva_export_design":
      return canvaExportDesign(requireAgentDiscordId(ctx), {
        designId: String(args?.designId ?? ""),
        format: args?.format ? String(args.format) : undefined,
        width: args?.width ? Number(args.width) : undefined,
        height: args?.height ? Number(args.height) : undefined,
        pages: Array.isArray(args?.pages) ? args.pages.map((p: any) => Number(p)).filter((p: number) => Number.isFinite(p)) : undefined,
      });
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

    /* ── Expanded skills: models / providers / config / credits / lavalink /
          guild moderation / docs beautify ───────────────────────────────── */
    case "list_ai_providers":
      return { count: (await adminAiService.getAllProviders()).length, providers: await adminAiService.getAllProviders() };
    case "add_ai_provider": {
      const created = await adminAiService.createProvider({ name: args?.name, baseUrl: args?.baseUrl });
      return { created: true, provider: created };
    }
    case "update_ai_provider": {
      const updated = await adminAiService.updateProvider(String(args?.id), {
        name: args?.name,
        baseUrl: args?.baseUrl,
        isActive: args?.isActive,
      });
      return { updated: true, provider: updated };
    }
    case "delete_ai_provider": {
      const r = await adminAiService.deleteProvider(String(args?.id));
      return { deleted: true, ...r };
    }
    case "set_provider_key": {
      const r = await adminAiService.saveProviderKey(String(args?.id), { label: String(args?.label ?? "default"), key: String(args?.key ?? "") });
      return { saved: true, label: r.label, keyMasked: r.key };
    }
    case "test_ai_provider": {
      const r = await adminAiService.testProvider(String(args?.id));
      return { tested: true, ...r };
    }
    case "list_ai_models": {
      const models = await adminAiService.getAllModels();
      return {
        count: models.length,
        models: models.map((m: any) => ({
          id: m.id,
          modelId: m.modelId,
          displayName: m.displayName,
          providerId: m.providerId,
          role: m.role,
          priority: m.priority,
          isEnabled: m.isEnabled,
          status: m.status,
          uptimePercent: m.uptimePercent,
          avgResponseMs: m.avgResponseMs,
        })),
      };
    }
    case "add_ai_model": {
      const created = await adminAiService.createModel({
        modelId: args?.modelId,
        displayName: args?.displayName,
        providerId: args?.providerId || null,
        role: args?.role,
        priority: args?.priority,
        emoji: args?.emoji,
        capabilities: args?.capabilities,
      });
      return { created: true, model: created };
    }
    case "update_ai_model": {
      const { id, ...updates } = args ?? {};
      const updated = await adminAiService.updateModel(String(id), updates);
      return { updated: true, model: updated };
    }
    case "delete_ai_model": {
      const r = await adminAiService.deleteModel(String(args?.id));
      return { deleted: true, ...r };
    }
    case "toggle_ai_model": {
      const r = await adminAiService.toggleModel(String(args?.id));
      return { toggled: true, ...r };
    }
    case "set_primary_model": {
      const r = await adminAiService.setPrimaryModel(String(args?.id));
      return { set: true, ...r };
    }
    case "test_ai_model": {
      const r = await adminAiService.testModel(String(args?.id));
      return { tested: true, ...r };
    }
    case "list_image_models": {
      const cfg = await loadImageModelConfig();
      return { count: cfg.models.length, models: cfg.models, defaultSize: cfg.defaultSize ?? "1024x1024" };
    }
    case "add_image_model": {
      const modelId = String(args?.modelId ?? "").trim();
      if (!modelId) throw new Error("modelId مطلوب");
      const cfg = await loadImageModelConfig();
      const storedRaw = await pgJsonDocuments.getOrDefault<{ models?: string[]; defaultSize?: string }>(IMAGE_MODELS_NS, "config", {});
      const stored = (Array.isArray(storedRaw.models) ? storedRaw.models : []).filter((m) => m !== modelId);
      await pgJsonDocuments.save(IMAGE_MODELS_NS, "config", { ...storedRaw, models: [modelId, ...stored] });
      return { added: true, modelId, order: [modelId, ...stored, ...IMAGE_MODEL_CANDIDATES.filter((m) => m !== modelId && !stored.includes(m))] };
    }
    case "delete_image_model": {
      const modelId = String(args?.modelId ?? "").trim();
      const storedRaw = await pgJsonDocuments.getOrDefault<{ models?: string[]; defaultSize?: string }>(IMAGE_MODELS_NS, "config", {});
      const stored = (Array.isArray(storedRaw.models) ? storedRaw.models : IMAGE_MODEL_CANDIDATES).filter((m) => m !== modelId);
      if (!Array.isArray(storedRaw.models) && stored.length === IMAGE_MODEL_CANDIDATES.length - 1) {
        // Deleting from the built-in list → persist the remaining built-ins so it sticks.
        await pgJsonDocuments.save(IMAGE_MODELS_NS, "config", { ...storedRaw, models: stored });
        return { deleted: true, modelId, note: "تم حذفه من القائمة المدمجة وحُفظت القائمة الجديدة." };
      }
      if (storedRaw.models?.includes?.(modelId)) {
        await pgJsonDocuments.save(IMAGE_MODELS_NS, "config", { ...storedRaw, models: stored });
        return { deleted: true, modelId };
      }
      throw new Error("هذا النموذج ليس في قائمة نماذج الصور المخصصة — اعرضها بـ list_image_models");
    }
    case "set_default_image_size": {
      const size = String(args?.size ?? "").trim();
      if (!/^\d+x\d+$/.test(size)) throw new Error("الأبعاد يجب أن تكون بصيغة 1024x1024");
      const cfg = await pgJsonDocuments.getOrDefault<Record<string, unknown>>(IMAGE_MODELS_NS, "config", {});
      await pgJsonDocuments.save(IMAGE_MODELS_NS, "config", { ...cfg, defaultSize: size });
      return { set: true, defaultSize: size };
    }
    case "get_bot_config":
      return adminAiService.getAllConfig();
    case "set_bot_config": {
      const entries = (args?.entries ?? {}) as Record<string, unknown>;
      const keys = Object.keys(entries);
      if (keys.length === 0) throw new Error("لا توجد مفاتيح للتحديث");
      await adminAiService.saveConfig(entries, "admin-agent");
      return { updated: true, keys, config: await adminAiService.getAllConfig() };
    }
    case "get_op_costs":
      return AdminBillingService.getOpCosts();
    case "update_op_cost": {
      const key = String(args?.key ?? "");
      if (!key) throw new Error("المفتاح key مطلوب — اعرض التكاليف أولاً بـ get_op_costs");
      const updated = await AdminBillingService.updateOpCost(key, args?.updates ?? {});
      return { updated: true, opCost: updated };
    }
    case "list_model_tiers":
      return { tiers: await AdminBillingService.getModelTiers() };
    case "update_model_tier": {
      const tier = String(args?.tier ?? "");
      if (!tier) throw new Error("اسم الطبقة tier مطلوب");
      const updated = await AdminBillingService.updateModelTier(tier, args?.updates ?? {});
      return { updated: true, tier: updated };
    }
    case "create_credit_code": {
      const creditAmount = Number(args?.creditAmount ?? 0);
      if (!(creditAmount > 0)) throw new Error("مقدار الرصيد creditAmount يجب أن يكون رقماً أكبر من صفر");
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const rand = (n: number) => Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
      let code = "";
      let attempts = 0;
      do {
        code = `CR-${rand(4)}-${rand(4)}`;
        attempts++;
        const existing = await repos.redeemCodeRepo.getByCode(code);
        if (!existing) break;
      } while (attempts < 100);
      if (!code || attempts >= 100) throw new Error("فشل توليد كود فريد — حاول مرة أخرى");
      const payload: Record<string, unknown> = {
        creditAmount,
        oncePerUser: args?.oncePerUser === true,
        oncePerGuild: args?.oncePerGuild === true,
        createdBy: "admin-agent",
        createdAt: new Date().toISOString(),
      };
      const maxRedemptions = Number(args?.maxRedemptions);
      if (Number.isFinite(maxRedemptions) && maxRedemptions > 0) payload.maxRedemptions = Math.floor(maxRedemptions);
      if (args?.expiresAt && !Number.isNaN(Date.parse(String(args.expiresAt)))) payload.expiresAt = String(args.expiresAt);
      await repos.redeemCodeRepo.save(code, { type: "credit", ...payload });
      return { created: true, code, creditAmount, ...(payload.maxRedemptions ? { maxRedemptions: payload.maxRedemptions } : {}), oncePerUser: payload.oncePerUser, oncePerGuild: payload.oncePerGuild, expiresAt: payload.expiresAt ?? null };
    }
    case "list_credit_codes": {
      const all = await repos.redeemCodeRepo.getAll();
      const limit = Math.min(Number(args?.limit) || 15, 50);
      const list = (Object.entries(all ?? {}) as [string, Record<string, any>][])
        .filter(([, c]) => c?.type === "credit")
        .map(([code, c]) => {
          const expired = c?.expiresAt && new Date(String(c.expiresAt)).getTime() < Date.now();
          const exhausted = c?.maxRedemptions != null && (Number(c?.redeemedCount) || 0) >= Number(c?.maxRedemptions);
          return {
            code,
            creditAmount: Number(c?.creditAmount ?? 0),
            redeemedCount: Number(c?.redeemedCount ?? 0),
            maxRedemptions: c?.maxRedemptions ?? null,
            oncePerUser: c?.oncePerUser === true,
            oncePerGuild: c?.oncePerGuild === true,
            expiresAt: c?.expiresAt ?? null,
            status: expired || exhausted ? "منتهي" : "متاح",
          };
        });
      return { count: list.length, codes: list.slice(0, limit) };
    }
    case "revoke_credit_code": {
      const code = String(args?.code ?? "").trim().toUpperCase();
      if (!code) throw new Error("الكود مطلوب");
      const existing = (await repos.redeemCodeRepo.getByCode(code)) as Record<string, any> | null;
      if (!existing || existing.type !== "credit") throw new Error("لم أجد كود رصيد بهذا المعرف — اعرض الأكواد بـ list_credit_codes");
      if (existing.expiresAt && new Date(String(existing.expiresAt)).getTime() <= Date.now()) {
        return { revoked: false, alreadyExpired: true, code };
      }
      await repos.redeemCodeRepo.save(code, {
        creditAmount: Number(existing.creditAmount ?? 0),
        oncePerUser: existing.oncePerUser === true,
        oncePerGuild: existing.oncePerGuild === true,
        revoked: true,
        expiresAt: new Date(Date.now() - 1000).toISOString(),
        revokedBy: "admin-agent",
        revokedAt: new Date().toISOString(),
      });
      return { revoked: true, code, creditAmount: Number(existing.creditAmount ?? 0) };
    }
    case "get_guild_balance": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح — استخدم find_guild أولاً إذا أعطى المستخدم اسماً");
      await repos.guildBalanceRepo.ensure(guildId);
      const bal = (await repos.guildBalanceRepo.getByGuildId(guildId)) as Record<string, unknown> | null;
      return { guildId, balance: Number(bal?.balance ?? 0), updatedAt: bal?.updatedAt ?? null };
    }
    case "adjust_guild_credit": {
      const guildId = String(args?.guildId ?? "").trim();
      const amount = Number(args?.amount ?? 0);
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح — استخدم find_guild أولاً إذا أعطى المستخدم اسماً");
      if (!Number.isFinite(amount) || amount === 0) throw new Error("المبلغ amount مطلوب (موجب للإضافة، سالب للخصم)");
      const r = await AdminBillingService.adjustCredit(guildId, amount, String(args?.reason ?? "تعديل بواسطة وكيل الإدارة"), { id: "admin-agent" });
      return { adjusted: amount, balance: r.balance, guildId };
    }
    case "list_recent_transactions": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const limit = Math.min(Number(args?.limit) || 12, 50);
      const txns = (await repos.transactionRepo.getByGuildId(guildId)) as any[];
      const list = (Array.isArray(txns) ? txns : []).slice(0, limit).map((t) => ({
        type: t?.type ?? null,
        amount: Number(t?.amount ?? 0),
        balanceAfter: t?.balanceAfter != null ? Number(t.balanceAfter) : null,
        description: t?.description ?? null,
        createdAt: t?.createdAt ?? t?.timestamp ?? null,
      }));
      return { guildId, count: list.length, transactions: list };
    }
    case "list_lavalink_nodes": {
      const nodes = (await AdminLavalinkService.getAllNodes()) as any[];
      return {
        count: Array.isArray(nodes) ? nodes.length : 0,
        nodes: (Array.isArray(nodes) ? nodes : []).map((n) => ({
          id: n.id,
          name: n.name,
          host: n.host,
          port: n.port,
          secure: n.secure === true,
          isEnabled: n.isEnabled === true,
          password: maskSecret(String(n.password ?? "")),
        })),
      };
    }
    case "add_lavalink_node": {
      const created = await AdminLavalinkService.createNode(args ?? {});
      return { created: true, node: { id: (created as any)?.id, name: (created as any)?.name, host: (created as any)?.host, port: (created as any)?.port } };
    }
    case "update_lavalink_node": {
      const updated = await AdminLavalinkService.updateNode(String(args?.id), args ?? {});
      return { updated: true, node: { id: (updated as any)?.id, name: (updated as any)?.name, host: (updated as any)?.host, port: (updated as any)?.port } };
    }
    case "delete_lavalink_node": {
      await AdminLavalinkService.deleteNode(String(args?.id));
      return { deleted: true, id: String(args?.id ?? "") };
    }
    case "ping_lavalink_node": {
      const r = await AdminLavalinkService.pingNode(String(args?.id));
      return { tested: true, success: r.success, latency: r.latency, version: r.version, error: r.error };
    }
    case "reload_lavalink_nodes": {
      AdminLavalinkService.reloadNodes();
      return { reloaded: true, note: "أُرسلت إعادة التحميل إلى البوت الحي." };
    }
    case "list_guild_roles": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const roles = await discordGet(`/guilds/${guildId}/roles`, "تعذر جلب الأدوار");
      return {
        count: Array.isArray(roles) ? roles.length : 0,
        roles: (Array.isArray(roles) ? roles : [])
          .sort((a: any, b: any) => (b.position ?? 0) - (a.position ?? 0))
          .slice(0, 30)
          .map((r: any) => ({ id: r.id, name: r.name, color: r.color ? `#${r.color.toString(16).padStart(6, "0")}` : null, position: r.position, mentionable: r.mentionable })),
      };
    }
    case "create_guild_role": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const body: Record<string, unknown> = { name: String(args?.name ?? "").slice(0, 100) };
      const color = parseHexColor(args?.color);
      if (color !== undefined) body.color = color;
      if (args?.mentionable !== undefined) body.mentionable = args.mentionable === true;
      const role = await discordSend(`/guilds/${guildId}/roles`, "POST", body, "فشل إنشاء الرول");
      return { created: true, role: { id: role?.id, name: role?.name, color: role?.color ? `#${role.color.toString(16).padStart(6, "0")}` : null } };
    }
    case "delete_guild_role": {
      const guildId = String(args?.guildId ?? "").trim();
      const roleId = String(args?.roleId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(roleId)) throw new Error("معرفات غير صالحة");
      await discordSend(`/guilds/${guildId}/roles/${roleId}`, "DELETE", undefined, "فشل حذف الرول");
      return { deleted: true, roleId };
    }
    case "list_guild_channels": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const chans = await discordGet(`/guilds/${guildId}/channels`, "تعذر جلب القنوات");
      const typeLabel = (t: number) => (t === 0 ? "text" : t === 2 ? "voice" : t === 15 ? "forum" : t === 4 ? "category" : String(t));
      return {
        count: Array.isArray(chans) ? chans.length : 0,
        channels: (Array.isArray(chans) ? chans : []).slice(0, 40).map((c: any) => ({ id: c.id, name: c.name, type: typeLabel(c.type), position: c.position })),
      };
    }
    case "create_guild_channel": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const name = String(args?.name ?? "").trim().slice(0, 100);
      if (!name) throw new Error("اسم القناة مطلوب");
      const body: Record<string, unknown> = { name, type: CHANNEL_TYPE_MAP[String(args?.type ?? "text")] ?? 0 };
      if (args?.topic) body.topic = String(args.topic).slice(0, 1000);
      const ch = await discordSend(`/guilds/${guildId}/channels`, "POST", body, "فشل إنشاء القناة");
      return { created: true, channel: { id: ch?.id, name: ch?.name, type: typeLabel_(ch?.type) } };
    }
    case "delete_guild_channel": {
      const channelId = String(args?.channelId ?? "").trim();
      if (!isSnowflake(channelId)) throw new Error("معرف القناة غير صالح");
      await discordSend(`/channels/${channelId}`, "DELETE", undefined, "فشل حذف القناة");
      return { deleted: true, channelId };
    }
    case "send_guild_message": {
      const channelId = String(args?.channelId ?? "").trim();
      const content = String(args?.content ?? "").trim();
      if (!isSnowflake(channelId)) throw new Error("معرف القناة غير صالح");
      if (!content) throw new Error("نص الرسالة مطلوب");
      const msg = await discordSend(`/channels/${channelId}/messages`, "POST", { content }, "فشل إرسال الرسالة");
      return { sent: true, channelId, messageId: msg?.id ?? null };
    }
    case "ban_guild_member": {
      const guildId = String(args?.guildId ?? "").trim();
      const userId = String(args?.userId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("معرفات غير صالحة");
      const days = Math.min(Math.max(Number(args?.deleteMessageDays) || 0, 0), 7);
      await discordSend(`/guilds/${guildId}/bans/${userId}`, "PUT", { delete_message_seconds: days * 86400 }, "فشل الحظر — تأكد من صلاحيات البوت وموقعه");
      return { banned: true, guildId, userId };
    }
    case "unban_guild_member": {
      const guildId = String(args?.guildId ?? "").trim();
      const userId = String(args?.userId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("معرفات غير صالحة");
      await discordSend(`/guilds/${guildId}/bans/${userId}`, "DELETE", undefined, "فشل رفع الحظر");
      return { unbanned: true, guildId, userId };
    }
    case "list_guild_bans": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const bans = await discordGet(`/guilds/${guildId}/bans?limit=25`, "تعذر جلب قائمة الحظر");
      return {
        count: Array.isArray(bans) ? bans.length : 0,
        bans: (Array.isArray(bans) ? bans : []).map((b: any) => ({
          userId: b?.user?.id,
          username: b?.user?.username,
          avatar: b?.user ? avatarUrlFrom(b.user.id, b.user.avatar) : null,
          reason: b?.reason ?? null,
        })),
      };
    }
    case "kick_guild_member": {
      const guildId = String(args?.guildId ?? "").trim();
      const userId = String(args?.userId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("معرفات غير صالحة");
      await discordSend(`/guilds/${guildId}/members/${userId}`, "DELETE", undefined, "فشل الطرد — تأكد من صلاحيات البوت وترتيبه في القائمة");
      return { kicked: true, guildId, userId };
    }
    case "set_member_nickname": {
      const guildId = String(args?.guildId ?? "").trim();
      const userId = String(args?.userId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(userId)) throw new Error("معرفات غير صالحة");
      const nick = String(args?.nick ?? "").slice(0, 32);
      await discordSend(`/guilds/${guildId}/members/${userId}`, "PATCH", nick ? { nick } : { nick: null }, "فشل ضبط الكنية");
      return { set: true, guildId, userId, nick: nick || null };
    }
    case "add_member_role":
    case "remove_member_role": {
      const guildId = String(args?.guildId ?? "").trim();
      const userId = String(args?.userId ?? "").trim();
      const roleId = String(args?.roleId ?? "").trim();
      if (!isSnowflake(guildId) || !isSnowflake(userId) || !isSnowflake(roleId)) throw new Error("معرفات غير صالحة");
      const adding = fnName === "add_member_role";
      await discordSend(`/guilds/${guildId}/members/${userId}/roles/${roleId}`, adding ? "PUT" : "DELETE", undefined, adding ? "فشل إضافة الرول" : "فشل إزالة الرول");
      return { done: true, action: adding ? "added" : "removed", guildId, userId, roleId };
    }
    case "list_guild_emojis": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const emojis = await discordGet(`/guilds/${guildId}/emojis`, "تعذر جلب الإيموجيات");
      return {
        count: Array.isArray(emojis) ? emojis.length : 0,
        emojis: (Array.isArray(emojis) ? emojis : []).slice(0, 30).map((e: any) => ({ id: e?.id, name: e?.name, animated: e?.animated === true, url: e?.id ? `https://cdn.discordapp.com/emojis/${e.id}.${e?.animated === true ? "gif" : "png"}` : null })),
      };
    }
    case "list_guild_invites": {
      const guildId = String(args?.guildId ?? "").trim();
      if (!isSnowflake(guildId)) throw new Error("معرف السيرفر غير صالح");
      const invites = await discordGet(`/guilds/${guildId}/invites`, "تعذر جلب الدعوات");
      return {
        count: Array.isArray(invites) ? invites.length : 0,
        invites: (Array.isArray(invites) ? invites : []).slice(0, 20).map((i: any) => ({
          code: i?.code,
          url: i?.code ? `https://discord.gg/${i.code}` : null,
          channel: i?.channel?.name ?? null,
          inviter: i?.inviter?.username ?? null,
          uses: Number(i?.uses ?? 0),
          maxUses: i?.max_uses ?? null,
        })),
      };
    }
    case "get_doc_article": {
      const slug = String(args?.slug ?? "").trim();
      const arts = await siteContentService.listDocArticles();
      const art = arts.find((a) => a.slug === slug);
      if (!art) {
        return { found: false, message: "لم أجد مستنداً بهذا المعرف — اعرض المستندات بـ list_doc_articles", available: arts.map((a) => ({ slug: a.slug, title: a.title })) };
      }
      return art;
    }
    case "append_doc_section": {
      const slug = String(args?.slug ?? "").trim();
      const heading = String(args?.heading ?? "").trim();
      const body = String(args?.body ?? "").trim();
      if (!heading || !body) throw new Error("العنوان heading والمتن body مطلوبان");
      const arts = await siteContentService.listDocArticles();
      const art = arts.find((a) => a.slug === slug);
      if (!art) throw new Error("لم أجد المستند — اعرض المستندات بـ list_doc_articles");
      const section = `## ${heading}\n\n${body}`;
      const updated = await siteContentService.updateDocArticle(art.slug, { content: `${art.content.replace(/\s+$/, "")}\n\n${section}` });
      return { appended: true, article: updated };
    }
    case "add_doc_stats":
    case "add_doc_select":
    case "add_doc_callout":
    case "add_doc_cards":
    case "add_doc_steps":
    case "add_doc_image":
    case "add_doc_chart":
    case "add_doc_svg": {
      const slug = String(args?.slug ?? "").trim();
      const arts = await siteContentService.listDocArticles();
      const art = arts.find((a) => a.slug === slug);
      if (!art) throw new Error("لم أجد المستند — اعرض المستندات بـ list_doc_articles");
      const block = buildRichBlock(fnName.replace("add_doc_", ""), args);
      const updated = await siteContentService.updateDocArticle(art.slug, { content: `${art.content.replace(/\s+$/, "")}\n\n${block}` });
      return { added: true, blockKind: fnName.replace("add_doc_", ""), article: updated };
    }
    case "set_doc_font_size": {
      const slug = String(args?.slug ?? "").trim();
      const size = String(args?.size ?? "md");
      if (!["sm", "md", "lg", "xl"].includes(size)) throw new Error("الحجم يجب أن يكون sm أو md أو lg أو xl");
      const arts = await siteContentService.listDocArticles();
      const art = arts.find((a) => a.slug === slug);
      if (!art) throw new Error("لم أجد المستند — اعرض المستندات بـ list_doc_articles");
      const updated = await siteContentService.updateDocArticle(art.slug, { fontSize: size });
      return { set: true, fontSize: size, article: updated };
    }

    // ── News / Announcements ──
    case "list_news":
      return mongoNewsRepo.getAllForAdmin();

    case "create_news": {
      const { title, description: newsDesc, imageUrl, badge, deliveryMode, active, expiresAt, ctaLabel, ctaUrl, gradientPreset } = args ?? {};
      if (!title || !newsDesc) throw new Error("title و description مطلوبان لإنشاء إعلان");
      const VALID_PRESETS = new Set(["newsroom", "ember", "moss", "ocean", "citrus", "midnight"]);
      const safePreset = gradientPreset && VALID_PRESETS.has(String(gradientPreset)) ? String(gradientPreset) : undefined;
      return mongoNewsRepo.create({
        title: String(title),
        description: String(newsDesc),
        imageUrl: imageUrl ? String(imageUrl) : undefined,
        badge: badge ? String(badge) : undefined,
        deliveryMode: (deliveryMode as any) ?? "popup_modal",
        gradientPreset: safePreset,
        active: active !== false,
        expiresAt: expiresAt ? new Date(String(expiresAt)) : undefined,
        ctaLabel: ctaLabel ? String(ctaLabel) : undefined,
        ctaUrl: ctaUrl ? String(ctaUrl) : undefined,
      });
    }

    case "update_news": {
      const { newsId: updNewsId, ...updFields } = args ?? {};
      if (!updNewsId) throw new Error("newsId مطلوب لتعديل الإعلان");
      const updates: Record<string, any> = {};
      if (updFields.title !== undefined) updates.title = String(updFields.title);
      if (updFields.description !== undefined) updates.description = String(updFields.description);
      if (updFields.imageUrl !== undefined) updates.imageUrl = String(updFields.imageUrl);
      if (updFields.badge !== undefined) updates.badge = String(updFields.badge);
      if (updFields.deliveryMode !== undefined) updates.deliveryMode = updFields.deliveryMode;
      if (updFields.gradientPreset !== undefined) updates.gradientPreset = updFields.gradientPreset ? String(updFields.gradientPreset) : "";
      if (updFields.active !== undefined) updates.active = Boolean(updFields.active);
      if (updFields.expiresAt !== undefined) {
        updates.expiresAt = updFields.expiresAt ? new Date(String(updFields.expiresAt)) : null;
      }
      if (updFields.ctaLabel !== undefined) updates.ctaLabel = String(updFields.ctaLabel);
      if (updFields.ctaUrl !== undefined) updates.ctaUrl = String(updFields.ctaUrl);
      const result = await mongoNewsRepo.update(String(updNewsId), updates);
      if (!result) throw new Error(`لم أجد إعلاناً بالمعرف ${updNewsId} — استخدم list_news لمعرفة المعرّفات الصحيحة`);
      return result;
    }

    case "delete_news": {
      const { newsId: delNewsId } = args ?? {};
      if (!delNewsId) throw new Error("newsId مطلوب لحذف الإعلان");
      const deleted = await mongoNewsRepo.delete(String(delNewsId));
      if (!deleted) throw new Error(`لم أجد إعلاناً بالمعرف ${delNewsId}`);
      return { deleted: true, newsId: delNewsId };
    }

    case "get_news_analytics": {
      const { newsId: analyticsId } = args ?? {};
      if (!analyticsId) throw new Error("newsId مطلوب");
      const analytics = await mongoNewsRepo.getAnalytics(String(analyticsId));
      if (!analytics) throw new Error(`لم أجد إعلاناً بالمعرف ${analyticsId}`);
      return analytics;
    }

    default:
      throw new Error(`Unknown tool: ${fnName}`);
  }
}

function typeLabel_(t: number): string {
  return t === 0 ? "text" : t === 2 ? "voice" : t === 15 ? "forum" : t === 4 ? "category" : String(t);
}

export interface AdminAgentResult {
  ok: boolean;
  reply: string;
  steps: Step[];
  changes?: AdminAgentChange[];
  model?: string;
  /** The agent's visible chain-of-thought (one block per model round). */
  reasoning?: string;
  error?: string;
}

export type AdminAgentHistoryTurn = {
  role: "user" | "agent";
  text: string;
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Builds a markdown-lite rich block string (:::stats / :::chart / :::svg / …)
 * from tool args — shared by the add_blog_* and add_doc_* tool families so
 * both store the exact same syntax the client renderer understands.
 */
function buildRichBlock(kind: string, args: any): string {
  switch (kind) {
    case "stats": {
      const stats = Array.isArray(args?.stats) ? args.stats : [];
      if (!stats.length) throw new Error("قائمة الإحصائيات stats فارغة");
      return [":::stats", ...stats.map((s: any) => `${s?.value ?? "—"} | ${s?.label ?? ""}`), ":::"].join("\n");
    }
    case "select": {
      const items = Array.isArray(args?.items) ? args.items : [];
      if (!items.length) throw new Error("قائمة العناصر items فارغة");
      return [":::select", ...items.map((i: any) => `?? ${i?.title ?? ""}\n${i?.body ?? ""}`), ":::"].join("\n");
    }
    case "callout": {
      const type = ["info", "warn", "success", "danger"].includes(String(args?.type)) ? String(args.type) : "info";
      const text = String(args?.text ?? "").trim();
      if (!text) throw new Error("نص التنبيه text مطلوب");
      return [`:::callout ${type}`, text, ":::"].join("\n");
    }
    case "cards": {
      const cards = Array.isArray(args?.cards) ? args.cards : [];
      if (!cards.length) throw new Error("قائمة الكروت cards فارغة");
      return [":::cards", ...cards.map((c: any) => `${c?.title ?? ""} | ${c?.desc ?? ""}`), ":::"].join("\n");
    }
    case "steps": {
      const steps = Array.isArray(args?.steps) ? args.steps.map((s: unknown) => String(s)).filter(Boolean) : [];
      if (!steps.length) throw new Error("قائمة الخطوات steps فارغة");
      return [":::steps", ...steps, ":::"].join("\n");
    }
    case "image": {
      const url = String(args?.url ?? "").trim();
      if (!url) throw new Error("رابط الصورة url مطلوب");
      return args?.caption ? `![${String(args.caption).slice(0, 120)}](${url})` : `!${url}`;
    }
    case "chart": {
      const type = ["bar", "line", "area", "pie", "donut", "progress"].includes(String(args?.type)) ? String(args.type) : "bar";
      const data = Array.isArray(args?.data) ? args.data : [];
      if (!data.length) throw new Error("بيانات الرسم البياني data فارغة");
      const title = String(args?.title ?? "").trim();
      return [
        `:::chart ${type}${title ? ` ${title}` : ""}`,
        ...data.map((d: any) => `${String(d?.label ?? "").replace(/[|\n]/g, " ")} | ${Number(d?.value) || 0}`),
        ":::",
      ].join("\n");
    }
    case "svg": {
      const svg = sanitizeSvgCode(String(args?.svg ?? ""));
      if (!svg) throw new Error("كود SVG مطلوب");
      const caption = String(args?.caption ?? "").trim();
      return [`:::svg${caption ? ` ${caption.slice(0, 140)}` : ""}`, svg, ":::"].join("\n");
    }
    default:
      throw new Error(`نوع بلوك غير معروف: ${kind}`);
  }
}

/**
 * Minimal server-side SVG hygiene before the code is stored: strips scripts,
 * event handlers, foreignObject and javascript: URLs. The client renderer
 * re-sanitizes on render (defense in depth).
 */
function sanitizeSvgCode(raw: string): string {
  let svg = String(raw ?? "").trim();
  const start = svg.indexOf("<svg");
  if (start > 0) svg = svg.slice(start);
  const end = svg.lastIndexOf("</svg>");
  if (end !== -1) svg = svg.slice(0, end + 6);
  svg = svg
    .replace(/<script[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<script[^>]*\/?\s*>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"')
    .replace(/\n{2,}/g, "\n");
  if (!/<svg[\s>]/i.test(svg)) return "";
  if (!/viewBox=/i.test(svg)) {
    svg = svg.replace(/<svg/i, '<svg viewBox="0 0 600 400"');
  }
  return svg;
}

/**
 * Live-editor broadcast: streams the document content the agent just wrote
 * into the chat editor pane, chunk by chunk (a bounded typewriter replay —
 * ≈3s max for any length), so the admin literally watches the article being
 * written instead of only seeing the final card.
 */
async function streamEditorTyping(
  emit: AdminAgentStreamEmit,
  key: string,
  text: string,
): Promise<void> {
  const full = String(text ?? "");
  if (!full) return;
  const chunk = Math.max(14, Math.ceil(full.length / 200));
  for (let i = 0; i < full.length; i += chunk) {
    emit({ type: "editor_delta", key, delta: full.slice(i, i + chunk) });
    await sleep(14);
  }
}

/**
 * Runs a tool AND derives the user-facing change record (kind, action, real
 * view link, stored payload, previous snapshot for updates) so the chat can
 * render code / preview / JSON / diff cards without guessing.
 */
async function runToolWithChange(
  fnName: string,
  args: any,
  emit?: AdminAgentStreamEmit,
  ctx?: { discordId?: string },
): Promise<{ result: unknown; change?: AdminAgentChange }> {
  // Snapshot the previous object before updates so the UI can show a diff.
  let before: unknown;
  if ((fnName === "update_blog_post" || fnName === "add_blog_stats" || fnName === "add_blog_callout" || fnName === "add_blog_cards" || fnName === "add_blog_steps" || fnName === "add_blog_image" || fnName === "add_blog_chart" || fnName === "add_blog_svg") && args?.id !== undefined) {
    before = await siteContentService.getBlogPost(String(args.id));
  } else if (fnName === "update_doc_article" && args?.slug !== undefined) {
    before = (await siteContentService.listDocArticles()).find(
      (a) => a.slug === String(args.slug),
    );
  }

  const result = await runTool(fnName, args, ctx);

  let change: AdminAgentChange | undefined;
  switch (fnName) {
    case "add_blog_post":
    case "update_blog_post": {
      const action = fnName === "add_blog_post" ? "add" : "update";
      const title = String((result as any)?.title ?? "مقال");
      const fullContent = String((result as any)?.content ?? "");
      const written = fullContent || `${title}\n\n${String((result as any)?.excerpt ?? "")}`.trim();
      const postUrl = `/blog/${String((result as any)?.slug || (result as any)?.id || "")}`;
      if (emit) {
        const key = `ed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        try {
          emit({
            type: "editor_open",
            key,
            kind: "blog",
            title,
            action,
            before: action === "update" && before ? String((before as any)?.content ?? (before as any)?.excerpt ?? "").slice(0, 3000) : undefined,
            source: String((result as any)?.id ?? ""),
          });
          await streamEditorTyping(emit, key, written);
          emit({ type: "editor_close", key, finalLength: written.length });
        } catch { /* editor broadcast must never break execution */ }
      }
      change = {
        kind: "blog",
        action,
        id: String((result as any)?.id ?? args?.id ?? ""),
        title,
        viewUrl: postUrl,
        content: written.slice(0, MAX_CHANGE_FIELD_CHARS),
        lines: describeChangeLines(action, title, capPayload(result), before !== undefined ? capPayload(before) : undefined),
        payload: capPayload(result),
        before: before !== undefined ? capPayload(before) : undefined,
      };
      break;
    }
    case "get_blog_post":
    case "add_blog_stats":
    case "add_blog_callout":
    case "add_blog_cards":
    case "add_blog_steps":
    case "add_blog_image":
    case "add_blog_chart":
    case "add_blog_svg": {
      const r = result as any;
      const post = r?.post ?? r;
      if (post?.id || post?.slug) {
        const labels: Record<string, string> = {
          get_blog_post: "قراءة المقال",
          add_blog_stats: "بلوك إحصائيات",
          add_blog_callout: "تنبيه ملوّن",
          add_blog_cards: "كروت ميزات",
          add_blog_steps: "خطوات مرقّمة",
          add_blog_image: "صورة داخل المقال",
          add_blog_chart: "رسم بياني",
          add_blog_svg: "رسم SVG من تصميم الوكيل",
        };
        change = {
          kind: "blog",
          action: fnName === "get_blog_post" ? "info" : "update",
          id: String(post.id ?? args?.id ?? ""),
          title: String(post.title ?? "مقال"),
          viewUrl: `/blog/${String(post.slug || post.id || "")}`,
          content: String(post.content ?? "").slice(0, MAX_CHANGE_FIELD_CHARS),
          lines: [
            fnName === "get_blog_post"
              ? `تم فتح المقال (${String(post.content ?? "").length} حرفاً من المحتوى).`
              : `تمت إضافة ${labels[fnName] ?? "بلوك"} إلى المقال «${post.title}» في صفحة القراءة.`,
          ],
          payload: capPayload(result),
        };
      }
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
      const written = String((result as any)?.content ?? "");
      if (emit) {
        const key = `ed-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
        try {
          emit({
            type: "editor_open",
            key,
            kind: "doc",
            title,
            action,
            before: action === "update" && before ? String((before as any)?.content ?? "").slice(0, 3000) : undefined,
            source: String((result as any)?.slug ?? ""),
          });
          await streamEditorTyping(emit, key, written);
          emit({ type: "editor_close", key, finalLength: written.length });
        } catch { /* editor broadcast must never break execution */ }
      }
      change = {
        kind: "doc",
        action,
        slug: String((result as any)?.slug ?? args?.slug ?? ""),
        title,
        viewUrl: "/docs",
        content: written.slice(0, MAX_CHANGE_FIELD_CHARS),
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

    /* ── Expanded skills change cards ─────────────────────────────────── */
    case "get_doc_article":
    case "append_doc_section":
    case "add_doc_stats":
    case "add_doc_select":
    case "add_doc_callout":
    case "add_doc_cards":
    case "add_doc_steps":
    case "add_doc_image":
    case "add_doc_chart":
    case "add_doc_svg":
    case "set_doc_font_size": {
      const r = result as any;
      const art = r?.article ?? r;
      if (art?.slug) {
        const labels: Record<string, string> = {
          get_doc_article: "قراءة المستند",
          append_doc_section: "قسم جديد",
          add_doc_stats: "بلوك إحصائيات",
          add_doc_select: "بلوك سيلكتات",
          add_doc_callout: "تنبيه ملوّن",
          add_doc_cards: "كروت ميزات",
          add_doc_steps: "خطوات مرقّمة",
          add_doc_image: "صورة داخل المحتوى",
          add_doc_chart: "رسم بياني",
          add_doc_svg: "رسم SVG من تصميم الوكيل",
          set_doc_font_size: "حجم خط",
        };
        change = {
          kind: "doc",
          action: fnName === "get_doc_article" ? "info" : "update",
          slug: String(art.slug),
          title: String(art.title ?? "مستند"),
          viewUrl: "/docs",
          content: String(art.content ?? "").slice(0, MAX_CHANGE_FIELD_CHARS),
          lines: [
            fnName === "get_doc_article"
              ? `تم فتح المستند (${String(art.content ?? "").length} حرفاً).`
              : `تمت إضافة ${labels[fnName] ?? "بلوك"} إلى المستند «${art.title}».`,
            fnName === "set_doc_font_size" ? `الحجم الآن: ${r?.fontSize ?? "md"}.` : "",
          ].filter(Boolean),
          payload: capPayload(result),
        };
      }
      break;
    }
    case "list_ai_providers":
    case "add_ai_provider":
    case "update_ai_provider":
    case "delete_ai_provider":
    case "set_provider_key":
    case "test_ai_provider":
    case "list_ai_models":
    case "add_ai_model":
    case "update_ai_model":
    case "delete_ai_model":
    case "toggle_ai_model":
    case "set_primary_model":
    case "test_ai_model": {
      const r = result as any;
      const isModel = fnName.includes("model");
      const action: AdminAgentChange["action"] =
        fnName.startsWith("add_ai") || fnName === "set_provider_key" ? "add"
        : fnName.startsWith("delete") ? "delete"
        : fnName.startsWith("update") || fnName === "toggle_ai_model" || fnName === "set_primary_model" ? "update"
        : "info";
      const lines: string[] = [];
      if (fnName === "list_ai_providers" && Array.isArray(r?.providers)) {
        for (const p of r.providers.slice(0, 8)) lines.push(`**${p.name}** — ${p.baseUrl}${p.isActive ? "" : " (معطل)"}`);
      } else if (fnName === "list_ai_models" && Array.isArray(r?.models)) {
        for (const m of r.models.slice(0, 10)) lines.push(`**${m.displayName}** (${m.modelId}) — ${m.role}${m.isEnabled === false ? " · معطل" : ""}${m.status ? ` · ${m.status}` : ""}`);
      } else if (fnName === "add_ai_provider") lines.push(`تم إنشاء المزود **${r?.provider?.name}** — ${r?.provider?.baseUrl}`);
      else if (fnName === "add_ai_model") lines.push(`تم إضافة النموذج **${r?.model?.displayName}** (${r?.model?.modelId})${r?.model?.role ? ` — دور ${r.model.role}` : ""}`);
      else if (fnName === "set_provider_key") lines.push(`تم حفظ المفتاح (${r?.label}) مشفراً: ${r?.keyMasked ?? "•••"}`);
      else if (fnName === "test_ai_provider" || fnName === "test_ai_model") lines.push(`${r?.success ? "الاختبار نجح ✓" : "الاختبار فشل ✗"}${r?.latency != null ? ` — ${r.latency}ms` : ""}${r?.error ? ` — ${r.error}` : ""}`);
      else if (fnName === "toggle_ai_model") lines.push(r?.isEnabled === true ? "النموذج مُفعّل الآن." : "تم تعطيل النموذج.");
      else if (fnName === "set_primary_model") lines.push("أصبح النموذج الأساسي في المنصة.");
      else if (Array.isArray(r?.models) || Array.isArray(r?.providers)) lines.push(`${r?.count ?? 0} عنصر.`);
      if (lines.length === 0) lines.push("تم تنفيذ العملية على النماذج/المزودين.");
      change = {
        kind: isModel ? "model" : "provider",
        action,
        id: String(r?.id ?? r?.provider?.id ?? r?.model?.id ?? ""),
        title: String(r?.provider?.name ?? r?.model?.displayName ?? args?.displayName ?? args?.name ?? "نماذج AI"),
        lines,
        payload: capPayload(result),
      };
      break;
    }
    case "list_image_models":
    case "add_image_model":
    case "delete_image_model":
    case "set_default_image_size": {
      const r = result as any;
      const lines: string[] = [];
      if (Array.isArray(r?.models)) for (const m of r.models.slice(0, 8)) lines.push(`${m === r.models[0] ? "①" : "·"} ${m}`);
      if (r?.added) lines.unshift(`تمت إضافة **${r?.modelId}** في مقدمة القائمة.`);
      if (r?.deleted) lines.unshift(`تم حذف **${r?.modelId}** من القائمة.`);
      if (r?.defaultSize) lines.push(`الأبعاد الافتراضية: ${r.defaultSize}`);
      change = {
        kind: "model",
        action: r?.added ? "add" : r?.deleted ? "delete" : r?.set ? "update" : "info",
        title: "نماذج توليد الصور",
        lines: lines.length ? lines : ["تم تحديث قائمة نماذج الصور."],
        payload: capPayload(result),
      };
      break;
    }
    case "get_bot_config":
    case "set_bot_config": {
      const r = result as any;
      const cfg = r?.config ?? r ?? {};
      const lines = Object.entries(cfg).slice(0, 10).map(([k, v]) => `**${k}**: ${fmtVal(v)}`);
      change = {
        kind: "botConfig",
        action: fnName === "set_bot_config" ? "update" : "info",
        title: fnName === "set_bot_config" ? "تحديث إعدادات البوت" : "إعدادات البوت العامة",
        lines: lines.length ? lines : ["لا توجد إعدادات محفوظة بعد."],
        payload: capPayload(result),
      };
      break;
    }
    case "get_op_costs":
    case "update_op_cost":
    case "list_model_tiers":
    case "update_model_tier": {
      const r = result as any;
      const isTier = fnName.includes("tier");
      const raw = isTier ? r?.tiers ?? [] : r;
      const lines = Array.isArray(raw)
        ? raw.slice(0, 10).map((o: any) => `**${o?.key ?? o?.tier ?? "?"}**: ${fmtVal(o)}`)
        : [`**${r?.opCost?.key ?? args?.key ?? "?"}**: ${fmtVal(r?.opCost ?? {})}`, `**${r?.tier?.tier ?? args?.tier ?? "?"}**: ${fmtVal(r?.tier ?? {})}`];
      change = {
        kind: "opCost",
        action: fnName.startsWith("update") ? "update" : "info",
        title: isTier ? "طبقات النماذج" : "تكاليف الاستهلاك",
        lines,
        payload: capPayload(result),
      };
      break;
    }
    case "create_credit_code": {
      const r = result as any;
      change = {
        kind: "creditCode",
        action: "add",
        title: `كود رصيد ${r?.creditAmount ?? ""}`.trim(),
        code: String(r?.code ?? ""),
        lines: [
          "تم إنشاء كود رصيد جديد.",
          `الكود: ${r?.code ?? "—"}`,
          `يمنح: **${r?.creditAmount}** وحدة رصيد استهلاك.`,
          `${r?.maxRedemptions ? `أقصى استخدامات: ${r.maxRedemptions}. ` : "بلا حد للاستخدامات. "}${r?.oncePerUser ? "مرة لكل مستخدم. " : ""}${r?.oncePerGuild ? "مرة لكل سيرفر." : ""}`,
          "يُستبدل من صفحة الشحن ويُضاف لرصيد السيرفر.",
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "list_credit_codes": {
      const r = result as any;
      const list = Array.isArray(r?.codes) ? r.codes : [];
      change = {
        kind: "creditCode",
        action: "info",
        title: `أكواد الرصيد (${r?.count ?? 0})`,
        code: list.length === 1 ? String(list[0]?.code ?? "") : undefined,
        lines: list.slice(0, 12).map((c: any) => `${c.status} · **${c.code}** · يمنح ${c.creditAmount}${c.maxRedemptions ? ` · استُخدم ${c.redeemedCount}/${c.maxRedemptions}` : ""}`),
        payload: capPayload(result),
      };
      break;
    }
    case "revoke_credit_code": {
      const r = result as any;
      change = {
        kind: "creditCode",
        action: "delete",
        title: "إلغاء كود رصيد",
        lines: [r?.revoked ? `تم إلغاء الكود **${r?.code}** فوراً (كان يمنح ${r?.creditAmount}).` : `الكود **${r?.code}** منتهي بالفعل.`],
        payload: capPayload(result),
      };
      break;
    }
    case "get_guild_balance":
    case "adjust_guild_credit": {
      const r = result as any;
      const plus = Number(r?.adjusted ?? 0) > 0;
      change = {
        kind: "balance",
        action: fnName === "adjust_guild_credit" ? (plus ? "add" : "update") : "info",
        id: String(r?.guildId ?? ""),
        title: `رصيد السيرفر ${r?.guildId ?? ""}`,
        lines: [
          fnName === "adjust_guild_credit"
            ? `${plus ? "تم إضافة" : "تم خصم"} **${Math.abs(Number(r?.adjusted ?? 0))}** وحدة ${plus ? "إلى" : "من"} رصيد السيرفر.`
            : "قراءة رصيد الاستهلاك الحالي.",
          `الرصيد الحالي: **${r?.balance ?? 0}**`,
        ],
        payload: capPayload(result),
      };
      break;
    }
    case "list_recent_transactions": {
      const r = result as any;
      const list = Array.isArray(r?.transactions) ? r.transactions : [];
      change = {
        kind: "balance",
        action: "info",
        title: `حركات الرصيد (${r?.count ?? 0})`,
        lines: list.slice(0, 10).map((t: any) => `${t?.amount >= 0 ? "+" : ""}${t?.amount} · ${t?.type ?? "?"}${t?.description ? ` · ${String(t.description).slice(0, 60)}` : ""}`),
        payload: capPayload(result),
      };
      break;
    }
    case "list_lavalink_nodes":
    case "add_lavalink_node":
    case "update_lavalink_node":
    case "delete_lavalink_node":
    case "ping_lavalink_node":
    case "reload_lavalink_nodes": {
      const r = result as any;
      const lines: string[] = [];
      if (Array.isArray(r?.nodes)) {
        for (const n of r.nodes.slice(0, 8)) lines.push(`**${n.name}** — ${n.host}:${n.port}${n.secure ? " (آمن)" : ""}${n.isEnabled === false ? " · معطلة" : ""} · ${n.password}`);
      } else if (r?.created) lines.push(`تم إنشاء العقدة **${r?.node?.name}** — ${r?.node?.host}:${r?.node?.port}`);
      else if (r?.updated) lines.push(`تم تعديل العقدة **${r?.node?.name}**.`);
      else if (r?.deleted) lines.push("تم حذف العقدة.");
      else if (r?.tested) lines.push(`${r?.success ? "العقدة تعمل ✓" : "العقدة لا تستجيب ✗"}${r?.latency != null ? ` — ${r.latency}ms` : ""}${r?.version ? ` — ${r.version}` : ""}${r?.error ? ` — ${r.error}` : ""}`);
      else if (r?.reloaded) lines.push("أُعيد تحميل العُقد على البوت الحي.");
      change = {
        kind: "lavalink",
        action: r?.created ? "add" : r?.deleted ? "delete" : r?.updated || r?.reloaded ? "update" : "info",
        title: "عُقد لافالينك",
        lines: lines.length ? lines : ["تم تنفيذ العملية على عُقد لافالينك."],
        payload: capPayload(result),
      };
      break;
    }
    case "list_guild_roles":
    case "create_guild_role":
    case "delete_guild_role": {
      const r = result as any;
      const lines: string[] = [];
      if (Array.isArray(r?.roles)) {
        for (const ro of r.roles.slice(0, 10)) lines.push(ro.color ? `${ro.color} · **${ro.name}**` : `**${ro.name}**`);
      } else if (r?.created) lines.push(`تم إنشاء الرول **${r?.role?.name}**${r?.role?.color ? ` بلون ${r.role.color}` : ""} — المعرف ${r?.role?.id ?? "—"}`);
      else if (r?.deleted) lines.push("تم حذف الرول نهائياً.");
      change = {
        kind: "role",
        action: r?.created ? "add" : r?.deleted ? "delete" : "info",
        id: String(r?.role?.id ?? args?.roleId ?? ""),
        title: r?.role?.name ? `الرول ${r.role.name}` : "أدوار السيرفر",
        lines: lines.length ? lines : ["تم تنفيذ العملية على الأدوار."],
        payload: capPayload(result),
      };
      break;
    }
    case "list_guild_channels":
    case "create_guild_channel":
    case "delete_guild_channel":
    case "send_guild_message": {
      const r = result as any;
      const lines: string[] = [];
      if (Array.isArray(r?.channels)) {
        for (const c of r.channels.slice(0, 12)) lines.push(`**${c.name}** (${c.type}) — ${c.id}`);
      } else if (r?.created) lines.push(`تم إنشاء القناة **${r?.channel?.name}** (${r?.channel?.type}) — ${r?.channel?.id ?? ""}`);
      else if (r?.deleted) lines.push("تم حذف القناة.");
      else if (r?.sent) lines.push("تم إرسال الرسالة إلى القناة.");
      change = {
        kind: "channel",
        action: r?.created ? "add" : r?.deleted ? "delete" : r?.sent ? "info" : "info",
        id: String(r?.channel?.id ?? args?.channelId ?? ""),
        title: r?.channel?.name ? `القناة ${r.channel.name}` : "قنوات السيرفر",
        lines: lines.length ? lines : ["تم تنفيذ العملية على القنوات."],
        payload: capPayload(result),
      };
      break;
    }
    case "ban_guild_member":
    case "unban_guild_member":
    case "kick_guild_member":
    case "set_member_nickname":
    case "add_member_role":
    case "remove_member_role": {
      const r = result as any;
      const verb: Record<string, string> = {
        ban_guild_member: "تم حظر العضو من السيرفر.",
        unban_guild_member: "تم رفع الحظر عن العضو.",
        kick_guild_member: "تم طرد العضو من السيرفر.",
        set_member_nickname: `تم ضبط الكنية: ${r?.nick ?? "(أُزيلت)"}`,
        add_member_role: "تمت إضافة الرول للعضو.",
        remove_member_role: "تمت إزالة الرول من العضو.",
      };
      change = {
        kind: "moderation",
        action: fnName === "ban_guild_member" || fnName === "kick_guild_member" ? "delete" : fnName === "unban_guild_member" ? "add" : "update",
        id: String(r?.userId ?? ""),
        title: String(r?.userId ?? "عضو"),
        lines: [verb[fnName] ?? "تم تنفيذ الإجراء الإشرافي.", `السيرفر: ${r?.guildId ?? "—"}`],
        payload: capPayload(result),
      };
      break;
    }
    case "list_guild_bans": {
      const r = result as any;
      const list = Array.isArray(r?.bans) ? r.bans : [];
      change = {
        kind: "candidates",
        action: "info",
        title: `المحظورون (${r?.count ?? 0})`,
        items: list.slice(0, 8).map((b: any) => ({
          type: "user" as const,
          id: String(b?.userId ?? ""),
          name: String(b?.username ?? b?.userId ?? "?"),
          avatarUrl: b?.avatar ?? undefined,
          meta: b?.reason ? String(b.reason).slice(0, 40) : undefined,
        })),
        payload: capPayload(result),
      };
      break;
    }
    case "list_guild_emojis":
    case "list_guild_invites": {
      const r = result as any;
      const isEmo = fnName === "list_guild_emojis";
      const lines: string[] = Array.isArray(r?.emojis)
        ? r.emojis.slice(0, 12).map((e: any) => `${e?.name} — ${e?.url}`)
        : Array.isArray(r?.invites)
          ? r.invites.slice(0, 10).map((i: any) => `${i?.url} · #${i?.channel ?? "?"}${i?.uses != null ? ` · ${i.uses} استخدام` : ""}`)
          : [];
      change = {
        kind: "guild",
        action: "info",
        title: isEmo ? `إيموجيات السيرفر (${r?.count ?? 0})` : `دعوات السيرفر (${r?.count ?? 0})`,
        lines,
        payload: capPayload(result),
      };
      break;
    }
  }
  return { result, change };
}

/* ── Reasoning stream sanitizer ─────────────────────────────────────────────
   Some models (z-ai/glm-4.5-flash observed live) leak literal <thinking> /
   </thinking> tags INTO the reasoning stream, so users see raw tags in the
   thinking panel (user-reported). Tags are stripped from every reasoning
   delta BEFORE it reaches the client; the closing tag may split across two
   deltas ("<thinki" + "ng>"), so the last few chars of the pending buffer
   are kept back until we know they're not a tag fragment. */
function createReasoningSanitizer(): (delta: string) => string {
  let pending = "";
  return (delta: string) => {
    pending += delta;
    // Fast path: no '<' anywhere → nothing can be a tag fragment.
    if (!pending.includes("<")) return pending;
    let out = "";
    for (;;) {
      const lt = pending.indexOf("<");
      if (lt === -1) {
        out += pending;
        pending = "";
        break;
      }
      out += pending.slice(0, lt);
      pending = pending.slice(lt);
      const close = pending.indexOf(">");
      if (close !== -1) {
        // Whole tag present (opening or closing) → drop it entirely.
        pending = pending.slice(close + 1);
      } else {
        // Partial tag at the end → hold back the fragment (max real tag
        // length here is len("</thinking>") = 12); emit the rest.
        if (pending.length > 24) {
          out += pending.slice(0, pending.length - 24);
          pending = pending.slice(-24);
        }
        break;
      }
    }
    return out;
  };
}

/* ── Tool-call sanitation ───────────────────────────────────────────────────
   Some reasoning models (z-ai/glm-4.5-flash observed live) occasionally glue
   the think block / surrounding prose into the streamed tool-call name, e.g.
   "...reasoning.....</thinking> generate_image", and the args JSON may
   ride along with reasoning text. Recover the real tool name by matching a
   known tool name inside the polluted string, and salvage the outermost
   {...} JSON object from polluted args. */
const TOOL_NAMES: string[] = TOOLS.map((t) => t.function.name);

function sanitizeToolName(raw: string): string {
  const name = (raw || "").trim();
  if (TOOL_NAMES.includes(name)) return name;
  for (const t of TOOL_NAMES) {
    if (name.includes(t)) return t;
  }
  return name; // unknown → the normal per-mode guard reports it properly
}

function parseToolArgs(raw: string): any {
  const s = (raw || "").trim();
  if (!s) return {};
  try {
    return JSON.parse(s);
  } catch {}
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start > -1 && end > start) {
    try {
      return JSON.parse(s.slice(start, end + 1));
    } catch {}
  }
  return {};
}

async function callModel(
  candidate: ResolvedModel,
  messages: unknown[],
  tools: ToolDef[] = TOOLS,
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
        tools,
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
              name: sanitizeToolName(tc.function?.name || ""),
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
 * Incremental <think> splitter used while streaming model output: anything
 * the model writes between <think> and </think> — even when the tags arrive
 * split across SSE chunk boundaries — is routed to the reasoning callback,
 * the rest to the normal text callback. A small tail buffer is held back so
 * a partially received tag never leaks into the visible reply.
 */
function makeThinkSplitter(onText: (t: string) => void, onThink: (t: string) => void) {
  let buf = "";
  let inThink = false;
  const OPEN_RE = /<think(?=[\s>]|$)/i;
  const CLOSE_RE = /<\/think(?=[\s>]|$)/i;

  // If the tail of the buffer could be the beginning of a tag, hold it back
  // until the next chunk resolves it (case-insensitive).
  const partialTailLen = (): number => {
    const maxHold = Math.min(buf.length, "</think".length + 1);
    for (let hold = maxHold; hold > 0; hold--) {
      const tail = buf.slice(buf.length - hold).toLowerCase();
      if ("<think".startsWith(tail) || "</think".startsWith(tail)) return hold;
    }
    return 0;
  };

  const process = (final: boolean) => {
    while (true) {
      if (inThink) {
        const m = CLOSE_RE.exec(buf);
        if (!m) {
          if (final) {
            if (buf) onThink(buf);
            buf = "";
            return;
          }
          const hold = partialTailLen();
          if (hold > 0) {
            onThink(buf.slice(0, buf.length - hold));
            buf = buf.slice(buf.length - hold);
          } else {
            onThink(buf);
            buf = "";
          }
          return;
        }
        onThink(buf.slice(0, m.index));
        // Keep the tag itself in the buffer (text before it is consumed) so
        // waiting for ">" never re-emits the prefix on the next chunk.
        buf = buf.slice(m.index);
        const gt = buf.indexOf(">");
        if (gt === -1) {
          // The "</think" tag is in view but its ">" has not arrived yet —
          // keep the buffer and wait for the next chunk.
          if (final) {
            buf = "";
            inThink = false;
            return;
          }
          return;
        }
        buf = buf.slice(gt + 1);
        inThink = false;
      } else {
        const m = OPEN_RE.exec(buf);
        if (!m) {
          if (final) {
            if (buf) onText(buf);
            buf = "";
            return;
          }
          const hold = partialTailLen();
          if (hold > 0) {
            onText(buf.slice(0, buf.length - hold));
            buf = buf.slice(buf.length - hold);
          } else {
            onText(buf);
            buf = "";
          }
          return;
        }
        onText(buf.slice(0, m.index));
        // Same as above: hold the tag, wait for its ">".
        buf = buf.slice(m.index);
        const gt = buf.indexOf(">");
        if (gt === -1) {
          if (final) {
            buf = "";
            inThink = true;
            return;
          }
          return;
        }
        buf = buf.slice(gt + 1);
        inThink = true;
      }
    }
  };

  return {
    feed(chunk: string) {
      buf += chunk;
      process(false);
    },
    end() {
      process(true);
      buf = "";
    },
  };
}

/** Removes <think>…</think> blocks from a complete model reply. */
function stripThinkBlocks(text: string): string {
  return text
    .replace(/<think[\s\S]*?<\/think\s*>/gi, "")
    .replace(/<\/?think[^>]*>/gi, "")
    .trim();
}

/**
 * Streaming variant of callModel: opens the model request with stream:true
 * and calls onDelta for every visible content token as it arrives, so the
 * chat can show the agent writing its answer live. Thinking is streamed too:
 * native reasoning tokens (delta.reasoning_content / reasoning / thinking)
 * AND <think>…</think> blocks inside the content are routed to onReasoning
 * word-by-word. Tool calls are accumulated from the delta chunks (OpenAI-
 * style index-based tool_call deltas). The returned `content` excludes the
 * think blocks; `reasoning` holds the full visible chain-of-thought.
 */
async function callModelStreaming(
  candidate: ResolvedModel,
  messages: unknown[],
  onDelta: (delta: string) => void,
  onReasoning?: (delta: string) => void,
  tools: ToolDef[] = TOOLS,
): Promise<{
  content: string;
  toolCalls: { id: string; name: string; args: string }[];
  reasoning: string;
}> {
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
        tools,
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
    let reasoning = "";
    const toolAcc = new Map<number, { id: string; name: string; args: string }>();

    const pushReasoning = (t: string) => {
      if (!t) return;
      reasoning += t;
      onReasoning?.(t);
    };
    const splitter = makeThinkSplitter(
      (t) => {
        if (!t) return;
        content += t;
        onDelta(t);
      },
      pushReasoning,
    );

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
          // Native reasoning tokens (DeepSeek/GLM: reasoning_content,
          // OpenRouter: reasoning, others: thinking).
          const nativeReasoning = delta.reasoning_content ?? delta.reasoning ?? delta.thinking;
          if (typeof nativeReasoning === "string" && nativeReasoning) {
            pushReasoning(nativeReasoning);
          }
          if (typeof delta.content === "string" && delta.content) {
            splitter.feed(delta.content);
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
    splitter.end();

    const toolCalls = Array.from(toolAcc.values())
      .filter((tc) => tc.name)
      .map((tc) => ({
        id: tc.id || `call_${Math.random().toString(36).slice(2)}`,
        name: sanitizeToolName(tc.name),
        args: tc.args || "{}",
      }));
    return { content, toolCalls, reasoning: reasoning.trim() };
  } finally {
    clearTimeout(timeoutId);
  }
}

export class AdminAgentService {
  async run(
    command: string,
    history?: AdminAgentHistoryTurn[],
    opts?: AgentRunOptions,
  ): Promise<AdminAgentResult> {
    const trimmed = (command || "").trim();
    if (!trimmed) return { ok: false, reply: "", steps: [], error: "Empty command" };

    const mode: AgentRunMode = opts?.mode === "user" ? "user" : "admin";
    const systemPrompt = mode === "user" ? USER_SYSTEM_PROMPT : SYSTEM_PROMPT;
    const activeTools =
      mode === "user"
        ? TOOLS.filter((t) => USER_ALLOWED_TOOL_NAMES.has(t.function.name))
        : TOOLS;

    const activeModels = await getActiveModelsList();
    const candidates = sortModelsByHealthAndSpeed(activeModels);
    if (candidates.length === 0) {
      return { ok: false, reply: "", steps: [], error: "لا توجد نماذج AI متاحة حالياً" };
    }

    const messages: any[] = [{ role: "system", content: systemPrompt }];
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
          const { content, toolCalls } = await callModel(candidate, messages, activeTools);
          const cleanContent = stripThinkBlocks(content);
          // A blank answer with zero tool calls is a silent model failure —
          // some reasoning models stop right after thinking (glm-4.5-flash
          // does it occasionally under a long tool list). Treat it like any
          // other model error and fall through to the next candidate.
          if (!cleanContent.trim() && toolCalls.length === 0) {
            throw new Error(`${candidate.modelId}: empty reply after reasoning`);
          }
          // The reply shown to the user must never contain <think> blocks.
          reply = cleanContent;
          succeeded = true;

          if (toolCalls.length === 0) {
            return { ok: true, reply: reply || "تم.", steps, changes, model: candidate.modelId };
          }

          messages.push({
            role: "assistant",
            content: stripThinkBlocks(content) || null,
            tool_calls: toolCalls.map((tc) => ({
              id: tc.id,
              type: "function",
              function: { name: tc.name, arguments: tc.args },
            })),
          });

          for (const call of toolCalls) {
            let args: any = {};
            try {
              args = parseToolArgs(call.args);
            } catch {}

            const step: Step = {
              fn: call.name,
              text: describeStep(call.name, args),
              status: "done",
            };
            try {
              if (mode === "user" && !USER_ALLOWED_TOOL_NAMES.has(call.name)) {
                throw new Error("Cet outil n'est pas disponible dans l'agent personnel");
              }
              const { result, change } = await runToolWithChange(call.name, args, undefined, { discordId: opts?.discordId });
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
    opts?: AgentRunOptions,
  ): Promise<AdminAgentResult> {
    const trimmed = (command || "").trim();
    if (!trimmed) return { ok: false, reply: "", steps: [], error: "Empty command" };

    const stopped = () => shouldStop?.() === true;
    const mode: AgentRunMode = opts?.mode === "user" ? "user" : "admin";
    const systemPrompt = mode === "user" ? USER_SYSTEM_PROMPT : SYSTEM_PROMPT;
    const activeTools =
      mode === "user"
        ? TOOLS.filter((t) => USER_ALLOWED_TOOL_NAMES.has(t.function.name))
        : TOOLS;
    const activeModels = await getActiveModelsList();
    const candidates = sortModelsByHealthAndSpeed(activeModels);
    if (candidates.length === 0) {
      // Emit the error as a stream event too — a bare return never reaches the
      // job poller (createAgentJob only resolves jobs via events), so the chat
      // would hang on "الوكيل يفكر" forever when no AI key is configured.
      emit({ type: "error", error: "لا توجد نماذج AI متاحة حالياً" });
      return { ok: false, reply: "", steps: [], error: "لا توجد نماذج AI متاحة حالياً" };
    }

    const messages: any[] = [{ role: "system", content: systemPrompt }];
    for (const h of (history ?? []).slice(-10)) {
      const text = String(h?.text ?? "").slice(0, 4000).trim();
      if (!text) continue;
      messages.push({ role: h.role === "agent" ? "assistant" : "user", content: text });
    }
    messages.push({ role: "user", content: trimmed });

    const steps: Step[] = [];
    const changes: AdminAgentChange[] = [];
    const reasonings: string[] = [];
    const MAX_ROUNDS = 6;
    let reply = "";
    let lastError = "";

    for (let round = 0; round < MAX_ROUNDS; round++) {
      if (stopped()) return { ok: false, reply: "", steps, changes, error: "Diffusion annulée" };
      let succeeded = false;

      for (const candidate of candidates) {
        if (stopped()) return { ok: false, reply: "", steps, changes, error: "Diffusion annulée" };
        try {
          // New model round → the client closes the previous blocks and shows
          // the thinking state until the first token arrives.
          emit({ type: "thinking", model: candidate.modelId, round });
          reply = "";
          let roundReasoning = "";
          let reasoningStartAt = 0;
          const cleanReasoning = createReasoningSanitizer();
          const { content, toolCalls } = await callModelStreaming(
            candidate,
            messages,
            (delta) => {
              reply += delta;
              emit({ type: "reply_delta", delta });
            },
            (delta) => {
              // The agent's visible chain-of-thought, streamed word-by-word
              // the moment the model produces it — with <thinking> tags
              // stripped (some models leak them into the stream).
              if (!reasoningStartAt) reasoningStartAt = Date.now();
              roundReasoning += delta;
              const clean = cleanReasoning(delta);
              if (clean) emit({ type: "reasoning_delta", delta: clean });
            },
            activeTools,
          );
          if (roundReasoning.trim()) {
            reasonings.push(roundReasoning.trim());
            emit({
              type: "reasoning_done",
              ...(reasoningStartAt ? { durationMs: Date.now() - reasoningStartAt } : {}),
            });
          }
          succeeded = true;

          // Blank streamed answer with no tool calls = silent reasoning-model
          // failure (glm-4.5-flash occasionally stops right after thinking).
          // Fall through to the next candidate — the next round's "thinking"
          // emit closes the stray empty block on the client, ChatGPT-style.
          if (toolCalls.length === 0 && !stripThinkBlocks(reply).trim()) {
            throw new Error(`${candidate.modelId}: empty reply after reasoning`);
          }

          if (toolCalls.length === 0) {
            const result: AdminAgentResult = {
              ok: true,
              reply: reply || "تم.",
              steps,
              changes,
              model: candidate.modelId,
              ...(reasonings.length ? { reasoning: reasonings.join("\n\n") } : {}),
            };
            emit({ type: "done", result });
            return result;
          }

          messages.push({
            role: "assistant",
            content: stripThinkBlocks(content) || null,
            tool_calls: toolCalls.map((tc) => ({
              id: tc.id,
              type: "function",
              function: { name: tc.name, arguments: tc.args },
            })),
          });

          for (const call of toolCalls) {
            if (stopped()) return { ok: false, reply: "", steps, changes, error: "Diffusion annulée" };
            let args: any = {};
            try {
              args = parseToolArgs(call.args);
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
              if (mode === "user" && !USER_ALLOWED_TOOL_NAMES.has(call.name)) {
                throw new Error("Cet outil n'est pas disponible dans l'agent personnel");
              }
              const { result, change } = await runToolWithChange(call.name, args, emit, { discordId: opts?.discordId });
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

    const result: AdminAgentResult = {
      ok: true,
      reply: reply || "تم تنفيذ الطلب.",
      steps,
      changes,
      ...(reasonings.length ? { reasoning: reasonings.join("\n\n") } : {}),
    };
    emit({ type: "done", result });
    return result;
  }
}

export const adminAgentService = new AdminAgentService();

/* ── Polling job store (proxy-safe live streaming) ───────────────────────
   The z.ai preview gateway BUFFERS streamed responses end-to-end (verified:
   SSE arrives as one final burst through it), so the client can't rely on
   SSE. Instead the agent runs as a server-side JOB: every stream event is
   appended to an in-memory buffer and the client pulls new events with
   cursor-based JSON GETs every ~350ms — plain request/response flows through
   any proxy, and tokens render in rapid bursts (live to the eye). The SSE
   endpoint stays available for direct/curl usage. */
type AgentJob = {
  id: string;
  events: AdminAgentStreamEvent[];
  done: boolean;
  result?: AdminAgentResult;
  error?: string;
  lastPollAt: number;
  createdAt: number;
};

const agentJobs = new Map<string, AgentJob>();
const AGENT_JOB_TTL_MS = 30 * 60 * 1000;
const AGENT_JOB_MAX = 60;

function gcAgentJobs(): void {
  const now = Date.now();
  for (const [id, job] of agentJobs) {
    if (now - job.createdAt > AGENT_JOB_TTL_MS) agentJobs.delete(id);
  }
  while (agentJobs.size > AGENT_JOB_MAX) {
    const oldest = [...agentJobs.values()].sort((a, b) => a.createdAt - b.createdAt)[0];
    if (!oldest) break;
    agentJobs.delete(oldest.id);
  }
}

/** Starts an agent run as a background job; events accumulate in the buffer.
 *  `opts.mode = "user"` runs the admin-free personal variant (see
 *  AgentRunOptions) — used by the hidden user agent routes. */
export function createAgentJob(
  command: string,
  history: AdminAgentHistoryTurn[],
  opts?: AgentRunOptions,
): string {
  gcAgentJobs();
  const id = `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const job: AgentJob = { id, events: [], done: false, lastPollAt: Date.now(), createdAt: Date.now() };
  agentJobs.set(id, job);

  const push = (evt: AdminAgentStreamEvent) => {
    job.events.push(evt);
    if (job.events.length > 5000) job.events.splice(0, job.events.length - 5000);
    if (evt.type === "done") {
      job.done = true;
      job.result = evt.result;
    }
    if (evt.type === "error") {
      job.done = true;
      job.error = evt.error;
    }
  };

  // If the client stops polling (tab closed / navigated away) for >25s the
  // run cancels itself at the next loop boundary.
  void adminAgentService
    .runStreaming(command, history, push, () => Date.now() - job.lastPollAt > 25_000, opts)
    .catch((err: any) => {
      if (!job.done) push({ type: "error", error: err?.message || "Agent failed" });
    });

  return id;
}

/** New events since `cursor` (cursor = how many events the client has seen). */
export function getAgentJobEvents(id: string, cursor: number) {
  const job = agentJobs.get(id);
  if (!job) return null;
  job.lastPollAt = Date.now();
  return {
    events: job.events.slice(cursor),
    nextCursor: job.events.length,
    done: job.done,
    ...(job.result ? { result: job.result } : {}),
    ...(job.error ? { error: job.error } : {}),
  };
}

// Boot: restore runtime-granted admin-panel users from Postgres so the
// dynamic admin allowlist survives process restarts (fire-and-forget).
void hydrateDynamicAdmins();
