import {
  getActiveModelsList,
  sortModelsByHealthAndSpeed,
  type ResolvedModel,
} from "../lib/ai-model-resolver.js";
import { AdminBillingService } from "./admin-billing.service.js";
import { adminPanelService } from "./admin-panel.service.js";
import { siteContentService } from "./site-content.service.js";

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
- المستخدمون: list_users (قراءة فقط).

قواعد صارمة:
1. نفّذ الطلب فوراً بأدواتك دون أسئلة زائدة، إلا إذا كان فيه غموض حرج يمنع التنفيذ الصحيح.
2. قبل أي تعديل على خطة أو باقة أو كود، اقرأ القائمة أولاً بـ list_* لتعرف المعرّفات الصحيحة.
3. لا تخترع نتائج أبداً؛ استخدم مخرجات الأدوات الحقيقية فقط، وإذا فشلت أداة أخبر المستخدم بالسبب بصدق.
4. ردّك النهائي بالعربية دائماً (إلا إذا كتب المستخدم طلبه بالإنجليزية فرد بلغته)، موجزاً وواضحاً: ماذا نفّذت + أين سيظهر التغيير للمستخدم.
5. عند كتابة مقال مدونة أو مستند docs اكتب محتوى عربياً غنياً واحترافياً (عنوان جذاب، مقتطف مركّز، محتوى منظم بعناوين ونقاط).
6. المعرفات: id مقالات المدونة رقم نصي، slug المستندات نص لاتيني، code الخطط مثل monthly/max_monthly/free.
7. لا تنفّذ أبداً أي شيء خارج قدراتك المذكورة؛ اعتذر واقترح البديل.`;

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
        },
        required: ["slug"],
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
];

type Step = {
  fn: string;
  label: string;
  status: "done" | "error";
  error?: string;
  /** Compact sanitized JSON of the tool arguments (long strings capped). */
  args?: string;
  /** Compact JSON of the tool result (for the chat "reasoning" panel). */
  result?: string;
};

/** A user-visible site mutation the agent performed (drives the change cards). */
export interface AdminAgentChange {
  kind: "blog" | "doc" | "plan" | "topup" | "discount" | "billing";
  action: "add" | "update" | "delete";
  id?: string;
  slug?: string;
  title: string;
  /** Real page on the site where the result of this change is visible. */
  viewUrl?: string;
  /** Final stored object (JSON view). */
  payload?: unknown;
  /** Previous object for updates (field-level diff view). */
  before?: unknown;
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

/** Shrink long strings inside tool args so the reasoning panel stays readable. */
function summarizeArgs(args: unknown): unknown {
  if (args === null || typeof args !== "object") return args;
  const out: any = Array.isArray(args) ? [] : {};
  for (const [k, v] of Object.entries(args as Record<string, unknown>)) {
    if (typeof v === "string" && v.length > 220) out[k] = `${v.slice(0, 220)}…`;
    else if (v && typeof v === "object") out[k] = summarizeArgs(v);
    else out[k] = v;
  }
  return out;
}

function truncate(obj: unknown, max = 2600): string {
  try {
    const s = JSON.stringify(obj);
    return s && s.length > max ? `${s.slice(0, max)}…[truncated]` : s || "null";
  } catch {
    return "\"unserializable\"";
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
    case "update_blog_post":
      change = {
        kind: "blog",
        action: fnName === "add_blog_post" ? "add" : "update",
        id: String((result as any)?.id ?? args?.id ?? ""),
        title: String((result as any)?.title ?? "مقال"),
        viewUrl: "/blog",
        payload: capPayload(result),
        before: before !== undefined ? capPayload(before) : undefined,
      };
      break;
    case "delete_blog_post":
      change = {
        kind: "blog",
        action: "delete",
        id: String(args?.id ?? ""),
        title: String(args?.title ?? args?.id ?? "مقال"),
        viewUrl: "/blog",
      };
      break;
    case "add_doc_article":
    case "update_doc_article":
      change = {
        kind: "doc",
        action: fnName === "add_doc_article" ? "add" : "update",
        slug: String((result as any)?.slug ?? args?.slug ?? ""),
        title: String((result as any)?.title ?? "مستند"),
        viewUrl: "/docs",
        payload: capPayload(result),
        before: before !== undefined ? capPayload(before) : undefined,
      };
      break;
    case "delete_doc_article":
      change = {
        kind: "doc",
        action: "delete",
        slug: String(args?.slug ?? ""),
        title: String(args?.title ?? args?.slug ?? "مستند"),
        viewUrl: "/docs",
      };
      break;
    case "update_plan":
      change = {
        kind: "plan",
        action: "update",
        id: String(args?.code ?? ""),
        title: String(args?.code ?? "خطة"),
        viewUrl: "/pricing",
        payload: capPayload(result),
      };
      break;
    case "upsert_topup_package":
      change = {
        kind: "topup",
        action: "update",
        title: String((result as any)?.title ?? args?.title ?? "حزمة شحن"),
        viewUrl: "/pricing",
        payload: capPayload(result),
      };
      break;
    case "delete_topup_package":
      change = {
        kind: "topup",
        action: "delete",
        id: String(args?.id ?? ""),
        title: String(args?.title ?? args?.id ?? "حزمة شحن"),
        viewUrl: "/pricing",
      };
      break;
    case "upsert_discount_code":
      change = {
        kind: "discount",
        action: "update",
        title: String((result as any)?.code ?? args?.code ?? "كود خصم"),
        viewUrl: "/pricing",
        payload: capPayload(result),
      };
      break;
    case "delete_discount_code":
      change = {
        kind: "discount",
        action: "delete",
        id: String(args?.code ?? ""),
        title: String(args?.code ?? "كود خصم"),
        viewUrl: "/pricing",
      };
      break;
    case "update_billing_config":
      change = {
        kind: "billing",
        action: "update",
        title: "تكوين الفوترة",
        viewUrl: "/pricing",
        payload: capPayload(result),
      };
      break;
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

export class AdminAgentService {
  async run(command: string): Promise<AdminAgentResult> {
    const trimmed = (command || "").trim();
    if (!trimmed) return { ok: false, reply: "", steps: [], error: "Empty command" };

    const activeModels = await getActiveModelsList();
    const candidates = sortModelsByHealthAndSpeed(activeModels);
    if (candidates.length === 0) {
      return { ok: false, reply: "", steps: [], error: "لا توجد نماذج AI متاحة حالياً" };
    }

    const messages: any[] = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: trimmed },
    ];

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

            const step: Step = { fn: call.name, label: call.name.replace(/_/g, " "), status: "done" };
            try {
              const { result, change } = await runToolWithChange(call.name, args);
              step.status = "done";
              step.args = truncate(summarizeArgs(args), 900);
              step.result = truncate(result, 900);
              if (change) changes.push(change);
              messages.push({ tool_call_id: call.id, role: "tool", name: call.name, content: truncate(result) });
            } catch (err: any) {
              step.status = "error";
              step.error = err?.message || "Tool failed";
              step.args = truncate(summarizeArgs(args), 900);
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
}

export const adminAgentService = new AdminAgentService();
