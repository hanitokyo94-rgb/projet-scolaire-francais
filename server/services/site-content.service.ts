import fs from "node:fs";
import path from "node:path";

/* ── Site Content Store ──────────────────────────────────────────────────
   Agent-managed public content (blog posts + docs articles) persisted to a
   JSON file so the AI admin agent can create/edit it at runtime and the
   public /blog + /docs pages render it live. File-based = survives restarts,
   no migration needed, trivially inspectable. */

export interface SiteBlogPost {
  id: string;
  title: string;
  excerpt: string;
  date: string;
  read: string;
  author: string;
  featured?: boolean;
}

export interface SiteDocArticle {
  slug: string;
  title: string;
  content: string; // markdown-lite: #/## headings, "-" bullets, paragraphs
  updatedAt: string;
}

interface SiteContentFile {
  blogPosts: SiteBlogPost[];
  docArticles: SiteDocArticle[];
}

/* Seed = the editorial posts the blog launched with, so first read is
   identical to the static page and the agent can then edit them live. */
const DEFAULT_POSTS: SiteBlogPost[] = [
  {
    id: "1",
    featured: true,
    title: "درع دروكس: كيف يُصدّ الرايد والنوك قبل أن يطرقوا بابك",
    excerpt:
      "حللنا مئات الهجمات الحقيقية على سيرفرات ديسكورد لبناء طبقة حماية تستشعر الخطر قبل وقوعه. في هذا التقرير نفتح لك الصندوق الأسود: كيف يعمل كشف الرايد في أجزاء من الثانية، ولماذا نجمع بين التوقيع السلوكي وسرعة ردّ الفعل، وما الذي يجب أن تفعله أنت كمالك للسيرفر قبل أي شيء آخر.",
    date: "١٢ شوال ٢٠٢٦",
    read: "٨ دقائق",
    author: "فريق الحماية",
  },
  {
    id: "2",
    title: "Lite أم Ultra؟ كيف تختار النموذج المناسب لسيرفرك",
    excerpt:
      "أربعة نماذج، أربع شخصيات مختلفة. دليل عملي قصير يشرح متى تكفي Lite السريعة، ومتى تستحق Ultra استهلاكها الأعلى — بمقارنات واقعية من سيرفرات فعلية.",
    date: "٤ شوال ٢٠٢٦",
    read: "٦ دقائق",
    author: "ليان",
  },
  {
    id: "3",
    title: "اقتصاد الرصيد: خطة شهرية بأقل استهلاك ممكن",
    excerpt:
      "الرصيد الذكي فنٌّ لا رفاهية. نجمع قواعد الاستهلاك الحقيقية، وحيل التوجيه التي تخفض التكلفة، وكيف تجعل كل دولار من رصيدك يعمل أضعاف ما يعمله الآن.",
    date: "٢٨ رمضان ٢٠٢٦",
    read: "٥ دقائق",
    author: "عمر",
  },
  {
    id: "4",
    title: "جديد: لوحة تذاكر أسرع بثلاثة أضعاف",
    excerpt:
      "أعدنا بناء لوحة التذاكر من الصفر: زمن استجابة أقل، تنظيم أذكى للأزرار، وتحكم أدق في الصلاحيات. جولة مصوّرة في كل ما تغيّر في هذا الإصدار.",
    date: "٢٠ رمضان ٢٠٢٦",
    read: "٤ دقائق",
    author: "فريق المنتج",
  },
  {
    id: "5",
    title: "أول ٣٠ ثانية: هندسة رسالة الترحيب المثالية",
    excerpt:
      "الانطباع الأول لا يُعوَّض. قوالب جاهزة، أمثلة من مجتمعات مزدهرة، والأخطاء السبعة التي تطرد العضو الجديد قبل أن يتكلّم.",
    date: "١٢ رمضان ٢٠٢٦",
    read: "٧ دقائق",
    author: "سارة",
  },
  {
    id: "6",
    title: "من النشاط إلى الولاء: نظام المستويات بعينٍ ذكية",
    excerpt:
      "المستويات ليست أرقاماً؛ إنها قصة عضو داخل مجتمعك. كيف تضبط المكافآت بحيث يصعد النشاط تلقائياً والولاء يتحوّل إلى عادة يومية.",
    date: "٣ رمضان ٢٠٢٦",
    read: "٦ دقائق",
    author: "عمر",
  },
  {
    id: "7",
    title: "خلف الكواليس: كيف تدرّبنا الوكلاء على سيرفرك",
    excerpt:
      "من خامات البيانات إلى حدود الأمان: رحلة بناء وكيل دروكس الذي يفهم سياق مجتمعك دون أن يطالبه بخبرة تقنية.",
    date: "٢٥ شعبان ٢٠٢٦",
    read: "٩ دقائق",
    author: "فريق دروكس",
  },
];

const EMPTY_FILE: SiteContentFile = { blogPosts: DEFAULT_POSTS, docArticles: [] };

function filePath(): string {
  const dir = process.env.SITE_CONTENT_DIR || path.join(process.cwd(), "server", "data");
  return path.join(dir, "site-content.json");
}

let writeQueue: Promise<unknown> = Promise.resolve();

function readFileSync_(): SiteContentFile {
  try {
    const raw = fs.readFileSync(filePath(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      blogPosts: Array.isArray(parsed.blogPosts) ? parsed.blogPosts : DEFAULT_POSTS,
      docArticles: Array.isArray(parsed.docArticles) ? parsed.docArticles : [],
    };
  } catch {
    return { ...EMPTY_FILE };
  }
}

function writeFileSync_(data: SiteContentFile): void {
  const fp = filePath();
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  const tmp = `${fp}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, fp);
}

// Serialize writes so concurrent agent tool calls never clobber each other.
function queuedWrite(data: SiteContentFile): Promise<void> {
  writeQueue = writeQueue.then(() => writeFileSync_(data)).catch(() => {});
  return writeQueue;
}

export class SiteContentService {
  // ── Blog ────────────────────────────────────────────────────────────────
  async listBlogPosts(): Promise<SiteBlogPost[]> {
    return readFileSync_().blogPosts;
  }

  async addBlogPost(data: Partial<SiteBlogPost> & { title: string }): Promise<SiteBlogPost> {
    const store = readFileSync_();
    const maxId = store.blogPosts.reduce((m, p) => Math.max(m, Number(p.id) || 0), 0);
    const post: SiteBlogPost = {
      id: String(maxId + 1),
      title: String(data.title),
      excerpt: String(data.excerpt ?? ""),
      date: String(data.date ?? new Date().toISOString().slice(0, 10)),
      read: String(data.read ?? "٥ دقائق"),
      author: String(data.author ?? "فريق دروكس"),
      featured: data.featured === true,
    };
    store.blogPosts.unshift(post);
    await queuedWrite(store);
    return post;
  }

  async updateBlogPost(id: string, updates: Partial<SiteBlogPost>): Promise<SiteBlogPost> {
    const store = readFileSync_();
    const idx = store.blogPosts.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error(`Blog post not found: ${id}`);
    const allowed: (keyof SiteBlogPost)[] = ["title", "excerpt", "date", "read", "author", "featured"];
    for (const k of allowed) {
      if ((updates as Record<string, unknown>)[k] !== undefined) {
        (store.blogPosts[idx] as Record<string, unknown>)[k] = (updates as Record<string, unknown>)[k];
      }
    }
    await queuedWrite(store);
    return store.blogPosts[idx];
  }

  async deleteBlogPost(id: string): Promise<{ success: true }> {
    const store = readFileSync_();
    const before = store.blogPosts.length;
    store.blogPosts = store.blogPosts.filter((p) => p.id !== id);
    if (store.blogPosts.length === before) throw new Error(`Blog post not found: ${id}`);
    await queuedWrite(store);
    return { success: true };
  }

  // ── Docs articles ───────────────────────────────────────────────────────
  async listDocArticles(): Promise<SiteDocArticle[]> {
    return readFileSync_().docArticles;
  }

  private slugify(input: string): string {
    const base = input
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48);
    return base || `article-${Date.now()}`;
  }

  async addDocArticle(data: { title: string; content: string; slug?: string }): Promise<SiteDocArticle> {
    const store = readFileSync_();
    let slug = data.slug ? this.slugify(data.slug) : this.slugify(data.title);
    if (store.docArticles.some((a) => a.slug === slug)) slug = `${slug}-${Date.now().toString(36)}`;
    const article: SiteDocArticle = {
      slug,
      title: String(data.title),
      content: String(data.content ?? ""),
      updatedAt: new Date().toISOString(),
    };
    store.docArticles.unshift(article);
    await queuedWrite(store);
    return article;
  }

  async updateDocArticle(slug: string, updates: { title?: string; content?: string }): Promise<SiteDocArticle> {
    const store = readFileSync_();
    const idx = store.docArticles.findIndex((a) => a.slug === slug);
    if (idx === -1) throw new Error(`Doc article not found: ${slug}`);
    if (updates.title !== undefined) store.docArticles[idx].title = String(updates.title);
    if (updates.content !== undefined) store.docArticles[idx].content = String(updates.content);
    store.docArticles[idx].updatedAt = new Date().toISOString();
    await queuedWrite(store);
    return store.docArticles[idx];
  }

  async deleteDocArticle(slug: string): Promise<{ success: true }> {
    const store = readFileSync_();
    const before = store.docArticles.length;
    store.docArticles = store.docArticles.filter((a) => a.slug !== slug);
    if (store.docArticles.length === before) throw new Error(`Doc article not found: ${slug}`);
    await queuedWrite(store);
    return { success: true };
  }
}

export const siteContentService = new SiteContentService();
